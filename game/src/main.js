// Paper Moon Post — game state machine, input and flow between screens.
import { W, H, INK, PAPER, RED, GOLD, TEAL, clamp } from './config.js';
import { Rng, randomSeedWord } from './random.js';
import { CARDS, RELICS, STAMPS, RELIC_IDS } from './cards.js';
import { ENCOUNTERS, ELITES, BOSSES, makeEnemy } from './enemies.js';
import { availableNodes } from './map.js';
import { Combat } from './combat.js';
import {
  newRun, startAct, score, rewardCards, randomRelic, gainRelic, gainStamp,
  battleGold, shopStock, EVENTS,
} from './run.js';
import { AudioEngine } from './audio.js';
import { enemyPos, PLAYER_POS, handLayout } from './render.js';
import {
  drawTitle, drawMap, drawBattle, drawReward, drawRelicChoice, drawShop,
  drawEvent, drawRest, drawSummary, drawHelp, drawCardGrid, drawPause,
} from './screens.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W; canvas.height = H;

const UNLOCK_ORDER = ['moon_wax_seal', 'brass_posthorn', 'express_boots',
  'crane_charm', 'chain_charm', 'red_ribbon', 'ink_bottle', 'album_page'];
function loadMeta() {
  try {
    const m = JSON.parse(localStorage.getItem('paperMoonPostMeta') || 'null');
    if (m && Array.isArray(m.unlocked)) return m;
  } catch { /* fresh album */ }
  return { runs: 0, wins: 0, bestScore: 0, unlocked: [] };
}

const G = {
  screen: 'title', overlay: null, overlayReturn: null,
  run: null, rng: null, combat: null, battleKind: 'battle',
  mouse: { x: 0, y: 0 }, buttons: [], handRects: [],
  hoverCard: null, selected: null, drag: null, pressBtn: null, pressPos: null,
  floaters: [], particles: [], banner: null, tooltip: null,
  shake: 0, playerFlash: 0, time: 0, enemyTimer: 0, battleEndTimer: null,
  reward: null, shop: null, event: null, relicChoice: null, summary: null,
  grid: null, gridScroll: 0, gridAfter: null,
  seedChoice: randomSeedWord(new Rng((Math.random() * 1e9) | 0)),
  overtime: 0, meta: loadMeta(), audio: new AudioEngine(), shotMode: false,
  unlockedRelics: () => G.meta.unlocked,
  availableNodes: () => (G.run && G.run.map ? availableNodes(G.run.map) : []),
};
function saveMeta() {
  try { localStorage.setItem('paperMoonPostMeta', JSON.stringify(G.meta)); } catch { /* private mode */ }
}

// ---------- fx: floaters, particles, sound ----------
function floater(x, y, text, color = PAPER, size = 26) {
  G.floaters.push({ x: x + (Math.random() - 0.5) * 30, y, text, color, size, t: 0, life: 1.15 });
}
function burst(x, y, color, n = 14, shape = 'paper') {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = 60 + Math.random() * 190;
    G.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 90,
      t: 0, life: 0.55 + Math.random() * 0.6, color,
      size: 6 + Math.random() * 9, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 9, shape,
    });
  }
}
function enemyXY(e) {
  const i = G.combat ? G.combat.enemies.indexOf(e) : 0;
  const p = enemyPos(Math.max(0, i), G.combat ? G.combat.enemies.length : 1);
  return { x: p.x, y: p.y - 90 };
}
function onCombatFx(type, d) {
  const A = G.audio;
  switch (type) {
    case 'dmg': { const p = enemyXY(d.enemy);
      floater(p.x, p.y - 30, d.amt > 0 ? `-${d.amt}` : 'BLOCKED', d.delivery ? GOLD : '#ff8a70', d.amt >= 18 ? 38 : 27);
      burst(p.x, p.y, d.delivery ? GOLD : PAPER, d.amt >= 18 ? 22 : 12);
      if (d.amt >= 18) { G.shake = Math.max(G.shake, 7); A.play('bigHit'); } else A.play('hit');
      break; }
    case 'hurt': floater(PLAYER_POS.x, PLAYER_POS.y - 150, d.amt > 0 ? `-${d.amt}` : 'BLOCKED', '#ff8a70', 28);
      if (d.amt > 0) { G.playerFlash = 1; G.shake = Math.max(G.shake, 5); A.play('hurt'); burst(PLAYER_POS.x, PLAYER_POS.y - 90, RED, 12); }
      else A.play('block');
      break;
    case 'block': floater(PLAYER_POS.x, PLAYER_POS.y - 150, `🛡 +${d.amt}`, '#9fd8ff', 23); A.play('block'); break;
    case 'eblock': { const p = enemyXY(d.enemy); floater(p.x, p.y - 40, `🛡 +${d.amt}`, '#9fd8ff', 21); break; }
    case 'heal': floater(PLAYER_POS.x, PLAYER_POS.y - 150, `+${d.amt} HP`, '#7fe0a8', 25); A.play('heal'); break;
    case 'eheal': { const p = enemyXY(d.enemy); floater(p.x, p.y - 40, `+${d.amt} HP`, '#7fe0a8', 21); break; }
    case 'ink': { const p = enemyXY(d.enemy); floater(p.x, p.y - 46, `INK -${d.amt}`, '#c9b8ff', 22); burst(p.x, p.y, INK, 10, 'dot'); break; }
    case 'status': {
      const p = d.enemy ? enemyXY(d.enemy) : { x: PLAYER_POS.x, y: PLAYER_POS.y - 60 };
      floater(p.x, p.y - 56, d.text, d.text === 'ADDRESSED' ? GOLD : '#ffd76a', 19); break; }
    case 'death': { const p = enemyXY(d.enemy); burst(p.x, p.y, PAPER, 30); burst(p.x, p.y, GOLD, 14); A.play('death'); break; }
    case 'postmark': G.banner = { text: '✉ POSTMARK CHAIN! Draw 1 · +1⚡ next turn', until: G.time + 1.5 };
      burst(640, 495, RED, 18); A.play('postmark'); break;
    case 'banner': G.banner = { text: d.text, until: G.time + 1.4 }; break;
    case 'play': A.play('card'); break;
    case 'draw': A.play('draw'); break;
    case 'gold': floater(PLAYER_POS.x, PLAYER_POS.y - 170, `+${d.amt} gold`, GOLD, 22); A.play('coin'); break;
    case 'junk': floater(1214, 540, '+JUNK MAIL', '#c9b8a8', 18); A.play('stamp'); break;
    case 'power': A.play('power'); floater(PLAYER_POS.x, PLAYER_POS.y - 170, '✦ POWER', '#d8b8ff', 22); break;
    case 'stamp': A.play('stamp'); burst(PLAYER_POS.x, PLAYER_POS.y - 90, GOLD, 16); break;
    case 'phase2': { const p = enemyXY(d.enemy); burst(p.x, p.y, RED, 26); G.shake = 8; A.play('bigHit'); break; }
    case 'won': A.play('win'); break;
    case 'lost': A.play('lose'); break;
  }
}

// ---------- run flow ----------
function startRun() {
  G.run = newRun(G.seedChoice, G.overtime);
  G.rng = new Rng(G.seedChoice);
  G.meta.runs++; saveMeta();
  G.combat = null; G.selected = null; G.overlay = null;
  const unlocked = G.meta.unlocked.filter(id => RELICS[id]);
  if (unlocked.length) {
    const ids = G.rng.shuffle([...unlocked]).slice(0, Math.min(3, unlocked.length));
    G.relicChoice = {
      title: 'Choose a Starting Relic',
      subtitle: 'From your Stamp Album — earned on previous nights.',
      ids, after: 'beginAct',
    };
    G.screen = 'relicChoice';
  } else {
    startAct(G.run, G.rng);
    G.screen = 'map';
    G.banner = { text: 'District I — Rooftop Rows. Deliver before dawn!', until: G.time + 2.2 };
  }
  G.audio.play('stamp');
}
function beginAct() {
  startAct(G.run, G.rng);
  G.screen = 'map';
  const names = ['District I — Rooftop Rows', 'District II — The Sorting Yards', 'District III — Dead Letter Depths'];
  G.banner = { text: names[G.run.act], until: G.time + 2 };
}
function enterNode(node) {
  const run = G.run;
  run.map.current = node; node.visited = true;
  run.floor++; run.stats.rooms++;
  G.audio.play('click');
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') startBattle(node.type);
  else if (node.type === 'shop') { G.shop = shopStock(G.rng, run); G.screen = 'shop'; }
  else if (node.type === 'event') {
    G.event = { def: G.rng.pick(EVENTS), result: null, pending: null };
    G.screen = 'event';
  } else if (node.type === 'rest') G.screen = 'rest';
}
function startBattle(kind) {
  const run = G.run;
  G.battleKind = kind;
  let enemies;
  if (kind === 'boss') {
    enemies = [makeEnemy(BOSSES[run.act].id, G.rng, { boss: true, hpMul: run.hpMul })];
    if (run.act === 2) enemies.push(makeEnemy('dead_letter_ghost', G.rng, { hpMul: run.hpMul }));
  } else if (kind === 'elite') {
    enemies = ELITES[run.act].map(id => makeEnemy(id, G.rng, { elite: true, hpMul: run.hpMul }));
  } else {
    enemies = G.rng.pick(ENCOUNTERS[run.act]).map(id => makeEnemy(id, G.rng, { hpMul: run.hpMul }));
  }
  G.combat = new Combat(run, enemies, G.rng, { fx: onCombatFx });
  G.selected = null; G.hoverCard = null; G.battleEndTimer = null; G.enemyTimer = 0;
  G.screen = 'battle';
  G.combat.start();
}
function battleWon() {
  const run = G.run, kind = G.battleKind;
  const gold = battleGold(G.rng, run, kind);
  run.gold += gold; run.stats.goldEarned += gold;
  if (kind === 'elite') { run.stats.elites++; if (run.relics.includes('dawn_bell')) run.hp = Math.min(run.maxHp, run.hp + 10); }
  if (kind === 'boss') {
    run.stats.bosses++;
    if (run.relics.includes('dawn_bell')) run.hp = Math.min(run.maxHp, run.hp + 10);
    if (run.act === 2) { endRun(true); return; }
  }
  let relic = null;
  if (kind === 'elite') { relic = randomRelic(G.rng, run); if (relic) gainRelic(run, relic); }
  let stampNote = '';
  if (G.rng.chance(0.35)) {
    const sid = gainStamp(run, G.rng);
    if (sid) stampNote = ` · Found a ${STAMPS[sid].name}!`;
  }
  G.reward = {
    title: kind === 'boss' ? '★ District Cleared!' : kind === 'elite' ? 'Elite Delivered!' : 'Delivered!',
    subtitle: `+${gold} gold${stampNote} · HP ${run.hp}/${run.maxHp}`,
    cards: rewardCards(G.rng, run, kind), relic,
    after: kind === 'boss' ? 'bossRelic' : 'map',
  };
  G.screen = 'reward';
  G.audio.play('coin');
}
function afterReward() {
  if (G.reward.after === 'bossRelic') {
    const ids = [];
    while (ids.length < 3) {
      const id = randomRelic(G.rng, { relics: [...G.run.relics, ...ids] });
      if (!id) break;
      ids.push(id);
    }
    if (ids.length) {
      G.relicChoice = {
        title: 'The District Thanks You',
        subtitle: 'Choose a relic before the next district. You also recover 25% HP.',
        ids, after: 'nextAct',
      };
      G.screen = 'relicChoice';
      return;
    }
    nextAct();
  } else {
    G.screen = 'map';
  }
}
function nextAct() {
  G.run.hp = Math.min(G.run.maxHp, G.run.hp + Math.round(G.run.maxHp * 0.25));
  G.run.act++;
  beginAct();
}
function endRun(victory) {
  const run = G.run;
  const sc = score(run, victory);
  let unlocked = null;
  if (victory) {
    G.meta.wins++;
    unlocked = UNLOCK_ORDER.find(id => !G.meta.unlocked.includes(id)) || null;
    if (unlocked) G.meta.unlocked.push(unlocked);
  } else if (run.act === 2 && !G.meta.unlocked.length) {
    unlocked = UNLOCK_ORDER[0]; G.meta.unlocked.push(unlocked);
  }
  G.meta.bestScore = Math.max(G.meta.bestScore, sc);
  saveMeta();
  G.summary = { victory, score: sc, unlocked };
  G.screen = 'summary';
  G.audio.play(victory ? 'win' : 'lose');
}

// ---------- actions ----------
function tryPlayCard(idx, target) {
  const combat = G.combat;
  if (!combat || combat.phase !== 'player') return;
  const card = combat.hand[idx];
  if (!card) return;
  const def = CARDS[card.id];
  if (!combat.canPlay(card)) { G.audio.play('click'); return; }
  if (def.target === 'enemy' && !target) {
    G.selected = G.selected === idx ? null : idx;
    G.audio.play('card');
    return;
  }
  G.selected = null;
  combat.playCard(idx, target || null);
}
const actions = {
  newRun: () => { G.audio.ensure(); startRun(); },
  title: () => { G.screen = 'title'; G.overlay = null; G.run = null; G.combat = null; },
  help: () => { G.overlayReturn = G.overlay; G.overlay = 'help'; },
  deck: () => {
    if (!G.run) return;
    G.grid = { title: `Your Deck (${G.run.deck.length} cards)`, subtitle: 'Everything you carry tonight.', action: 'close' };
    G.gridScroll = 0; G.overlay = 'grid';
  },
  mute: () => { G.audio.ensure(); G.audio.muted = !G.audio.muted; },
  pause: () => { if (G.run) G.overlay = 'pause'; },
  closeOverlay: () => { G.overlay = G.overlayReturn || null; G.overlayReturn = null; },
  rerollSeed: () => { G.seedChoice = randomSeedWord(new Rng((Math.random() * 1e9) | 0)); G.audio.play('click'); },
  overtime: () => { G.overtime = (G.overtime + 1) % 4; G.audio.play('click'); },
  node: node => enterNode(node),
  card: idx => tryPlayCard(idx, null),
  target: enemy => { if (G.selected !== null) tryPlayCard(G.selected, enemy); },
  endTurn: () => {
    if (G.combat && G.combat.phase === 'player') {
      G.selected = null; G.combat.endTurn(); G.enemyTimer = 0.55; G.audio.play('click');
    }
  },
  stamp: idx => { if (G.combat) G.combat.useStamp(idx); },
  rewardCard: id => { G.run.deck.push({ id, up: false }); G.audio.play('stamp'); afterReward(); },
  skipReward: () => afterReward(),
  relicChoice: id => {
    gainRelic(G.run, id);
    G.audio.play('postmark');
    if (G.relicChoice.after === 'beginAct') beginAct();
    else if (G.relicChoice.after === 'nextAct') nextAct();
  },
  buyCard: i => {
    const item = G.shop.cards[i];
    if (G.run.gold < item.price || item.sold) { G.audio.play('click'); return; }
    G.run.gold -= item.price; item.sold = true;
    G.run.deck.push({ id: item.id, up: false });
    G.audio.play('coin');
  },
  buyService: kind => {
    const shop = G.shop;
    if (kind === 'relic' && shop.relic && G.run.gold >= shop.relic.price && !shop.relic.sold) {
      G.run.gold -= shop.relic.price; shop.relic.sold = true;
      gainRelic(G.run, shop.relic.id); G.audio.play('postmark');
    } else if (kind === 'stamp' && G.run.gold >= shop.stamp.price && !shop.stamp.sold) {
      const slot = G.run.stamps.indexOf(null);
      if (slot < 0) { G.banner = { text: 'Stamp pouch is full!', until: G.time + 1.4 }; return; }
      G.run.gold -= shop.stamp.price; shop.stamp.sold = true;
      G.run.stamps[slot] = shop.stamp.id; G.audio.play('coin');
    } else if (kind === 'remove' && G.run.gold >= shop.removePrice && !shop.removeUsed) {
      G.grid = { title: 'Shred a Card', subtitle: `Costs ${shop.removePrice} gold. Choose wisely, courier.`, action: 'remove' };
      G.gridScroll = 0; G.overlay = 'grid';
    } else G.audio.play('click');
  },
  leaveShop: () => { G.screen = 'map'; },
  eventChoice: i => {
    const ev = G.event;
    const out = ev.def.choices[i].apply(G.run, G.rng);
    if (typeof out === 'string') ev.result = out;
    else { ev.result = out.text; ev.pending = out; }
    G.audio.play('stamp');
    if (G.run.hp <= 0) { G.run.hp = 0; endRun(false); }
  },
  eventContinue: () => {
    const ev = G.event;
    if (ev.pending && ev.pending.cardChoice) {
      const cards = rewardCards(G.rng, G.run, ev.pending.rare ? 'boss' : 'elite');
      G.reward = { title: 'A Strange Gift', subtitle: 'Choose a card for your deck.', cards, relic: null, after: 'map' };
      G.screen = 'reward';
    } else G.screen = 'map';
  },
  restHeal: () => {
    G.run.hp = Math.min(G.run.maxHp, G.run.hp + Math.round(G.run.maxHp * 0.3));
    G.audio.play('heal'); G.screen = 'map';
  },
  restUpgrade: () => {
    G.grid = { title: 'Upgrade a Card', subtitle: 'Fold it sharper. Upgraded cards gain a +.', action: 'upgrade' };
    G.gridScroll = 0; G.overlay = 'grid';
  },
  gridCard: i => {
    if (G.grid.action === 'upgrade') {
      G.run.deck[i].up = true;
      G.overlay = null; G.audio.play('postmark'); G.screen = 'map';
    } else if (G.grid.action === 'remove') {
      G.run.gold -= G.shop.removePrice;
      G.shop.removeUsed = true;
      G.run.deck.splice(i, 1);
      G.overlay = null; G.audio.play('stamp');
    }
  },
};

// ---------- input ----------
function toGameCoords(ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (ev.clientX - rect.left) / rect.width * W,
    y: (ev.clientY - rect.top) / rect.height * H,
  };
}
function topButton(x, y) {
  for (let i = G.buttons.length - 1; i >= 0; i--) {
    const b = G.buttons[i];
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
  }
  return null;
}
canvas.addEventListener('pointermove', ev => {
  G.mouse = toGameCoords(ev);
  if (G.pressBtn && G.pressBtn.cardBtn && !G.drag &&
      Math.hypot(G.mouse.x - G.pressPos.x, G.mouse.y - G.pressPos.y) > 16) {
    G.drag = { idx: G.pressBtn.data };
    G.selected = null;
  }
});
canvas.addEventListener('pointerdown', ev => {
  G.audio.ensure();
  G.mouse = toGameCoords(ev);
  if (ev.button === 2) { G.selected = null; G.drag = null; return; }
  G.pressPos = { ...G.mouse };
  G.pressBtn = topButton(G.mouse.x, G.mouse.y);
});
canvas.addEventListener('pointerup', ev => {
  G.mouse = toGameCoords(ev);
  if (G.drag) {
    const idx = G.drag.idx;
    const card = G.combat && G.combat.hand[idx];
    G.drag = null; G.pressBtn = null;
    if (card) {
      const def = CARDS[card.id];
      if (def.target === 'enemy') {
        const btn = topButton(G.mouse.x, G.mouse.y);
        // target buttons only exist when a card is selected; find enemy by distance
        let best = null, bestD = 130;
        G.combat.enemies.forEach((e, i) => {
          if (e.dead) return;
          const p = enemyPos(i, G.combat.enemies.length);
          const d = Math.hypot(G.mouse.x - p.x, G.mouse.y - (p.y - 80));
          if (d < bestD) { bestD = d; best = e; }
        });
        if (best) tryPlayCard(idx, best);
        else if (btn && btn.action === 'target') tryPlayCard(idx, btn.data);
      } else if (G.mouse.y < 500) tryPlayCard(idx, null);
    }
    return;
  }
  const btn = topButton(G.mouse.x, G.mouse.y);
  if (btn && G.pressBtn === btn && !btn.disabled && actions[btn.action]) {
    actions[btn.action](btn.data);
  } else if (G.screen === 'battle' && !btn) {
    G.selected = null;
  }
  G.pressBtn = null;
});
canvas.addEventListener('contextmenu', ev => ev.preventDefault());
canvas.addEventListener('wheel', ev => {
  if (G.overlay === 'grid') { G.gridScroll += ev.deltaY > 0 ? 1 : -1; ev.preventDefault(); }
}, { passive: false });
window.addEventListener('keydown', ev => {
  const k = ev.key.toLowerCase();
  if (k === 'escape') {
    if (G.overlay) actions.closeOverlay();
    else if (G.selected !== null) G.selected = null;
    else if (G.run && G.screen !== 'summary') G.overlay = 'pause';
  } else if (k === 'm') actions.mute();
  else if (k === 'h') actions.help();
  else if (k === 'd') actions.deck();
  else if (k === 'enter' || k === ' ') {
    if (G.screen === 'battle') actions.endTurn();
    else if (G.screen === 'title') actions.newRun();
    ev.preventDefault();
  } else if (/^[1-9]$/.test(k) && G.screen === 'battle' && !G.overlay) {
    tryPlayCard(Number(k) - 1, null);
  }
});
function fitCanvas() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = `${W * scale}px`;
  canvas.style.height = `${H * scale}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// ---------- main loop ----------
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (G.shotMode) dt = 0;
  G.time += dt;
  // hover card (nearest containing rect wins)
  G.hoverCard = null;
  if (G.screen === 'battle' && G.combat && !G.drag) {
    let bestD = 1e9;
    handLayout(G).forEach(slot => {
      if (Math.abs(G.mouse.x - slot.x) < 74 && G.mouse.y > slot.y - 110 && G.mouse.y < slot.y + 110) {
        const d = Math.abs(G.mouse.x - slot.x);
        if (d < bestD) { bestD = d; G.hoverCard = slot.i; }
      }
    });
  }
  // enemy phase pacing
  if (G.screen === 'battle' && G.combat && !G.shotMode) {
    if (G.combat.phase === 'enemy') {
      G.enemyTimer -= dt;
      if (G.enemyTimer <= 0) { G.combat.enemyStep(); G.enemyTimer = 0.62; }
    }
    if ((G.combat.phase === 'won' || G.combat.phase === 'lost') && G.battleEndTimer === null) {
      G.battleEndTimer = 1.15;
    }
    if (G.battleEndTimer !== null) {
      G.battleEndTimer -= dt;
      if (G.battleEndTimer <= 0) {
        const won = G.combat.phase === 'won';
        G.battleEndTimer = null;
        if (won) battleWon(); else endRun(false);
      }
    }
    for (const e of G.combat.enemies) {
      e.flash = Math.max(0, e.flash - dt * 3.2);
      e.lunge = Math.max(0, e.lunge - dt * 2.4);
    }
  }
  G.playerFlash = Math.max(0, G.playerFlash - dt * 2.6);
  G.shake = Math.max(0, G.shake - dt * 26);
  for (const f of G.floaters) f.t += dt;
  G.floaters = G.floaters.filter(f => f.t < f.life);
  for (const p of G.particles) {
    p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 420 * dt; p.rot += p.vr * dt;
  }
  G.particles = G.particles.filter(p => p.t < p.life);
  G.audio.updateMusic(dt, ['title', 'map', 'battle'].includes(G.screen));

  // draw
  G.buttons = [];
  G.tooltip = null;
  ctx.save();
  if (G.shake > 0) ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
  const draw = {
    title: drawTitle, map: drawMap, battle: drawBattle, reward: drawReward,
    relicChoice: drawRelicChoice, shop: drawShop, event: drawEvent,
    rest: drawRest, summary: drawSummary,
  }[G.screen] || drawTitle;
  draw(G, ctx);
  ctx.restore();
  if (G.overlay === 'help') { G.buttons = G.buttons.filter(b => ['mute'].includes(b.action)); drawHelp(G, ctx); }
  else if (G.overlay === 'grid') { G.buttons = []; drawCardGrid(G, ctx); }
  else if (G.overlay === 'pause') { G.buttons = []; drawPause(G, ctx); }
  const status = document.getElementById('status');
  if (status) status.textContent = G.screen + (G.run ? ` HP ${G.run.hp}/${G.run.maxHp} gold ${G.run.gold}` : '');
}

// staged screenshot scenes (?shot=cover|battle|map|boss)
const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(G, shot, { startRun, beginAct, startBattle, onCombatFx });
requestAnimationFrame(frame);
