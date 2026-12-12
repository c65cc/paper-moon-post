// Screen layouts: title, map, battle, reward, shop, event, rest, summary,
// plus overlays (help, deck viewer, pause). Buttons register into G.buttons;
// main.js dispatches the actions.
import { W, H, INK, INK2, PAPER, RED, GOLD, MOON, TEAL, ACTS, clamp } from './config.js';
import { CARDS, RELICS, STAMPS } from './cards.js';
import {
  rr, text, wrap, drawBackdrop, drawCard, drawCourier, drawEnemyArt, drawIcon,
  button, drawTopBar, drawStamps, drawFloaters, statusChips, drawIntent, hpBar,
  handLayout, enemyPos, PLAYER_POS, NODE_ICON, NODE_LABEL,
} from './render.js';

function panel(c, x, y, w, h) {
  c.fillStyle = 'rgba(8,12,24,0.55)'; rr(c, x + 5, y + 7, w, h, 18); c.fill();
  c.fillStyle = 'rgba(246,236,215,0.96)'; rr(c, x, y, w, h, 18); c.fill();
  c.strokeStyle = INK; c.lineWidth = 3; rr(c, x, y, w, h, 18); c.stroke();
  c.strokeStyle = RED; c.lineWidth = 1.6; c.setLineDash([6, 5]);
  rr(c, x + 9, y + 9, w - 18, h - 18, 13); c.stroke(); c.setLineDash([]);
}

export function drawTitle(G, c) {
  drawBackdrop(c, G, 0);
  drawCourier(c, 905, 545, 1.55, G.time);
  // decorative fan of real cards
  const fan = ['final_delivery', 'moon_postmark', 'chain_letter'];
  fan.forEach((id, i) => {
    drawCard(c, { id, up: i === 1 }, 1078 + (i - 1) * 86, 592, 124, { rot: (i - 1) * 0.16 });
  });
  text(c, 'PAPER MOON', 395, 148, 88, PAPER);
  text(c, 'P O S T', 395, 232, 88, MOON);
  c.fillStyle = RED; c.beginPath(); c.arc(662, 218, 34, 0, 7); c.fill();
  c.strokeStyle = PAPER; c.lineWidth = 2.4; c.beginPath(); c.arc(662, 218, 26, 0, 7); c.stroke();
  text(c, '月', 662, 219, 30, PAPER);
  text(c, 'A roguelike deckbuilder about one last letter', 395, 292, 22, 'rgba(246,236,215,0.92)', 'center', 'normal');
  text(c, 'Deliver it across 3 districts before dawn — or be returned to sender.', 395, 322, 18, 'rgba(246,236,215,0.75)', 'center', 'normal');
  text(c, '39 cards · 12 relics · 15 foes · seeded runs · stamp album', 395, 352, 15.5, GOLD);
  button(G, c, 235, 388, 320, 62, '▶  Begin the Night Run', 'newRun', { size: 23 });
  button(G, c, 235, 464, 320, 50, 'How to Play', 'help', { size: 19 });
  button(G, c, 235, 526, 152, 44, `Seed: ${G.seedChoice}`, 'rerollSeed', { size: 14.5, accent: INK2 });
  button(G, c, 403, 526, 152, 44, `Overtime: ${'★'.repeat(G.overtime) || 'Off'}`, 'overtime', { size: 15, accent: INK2 });
  // stamp album (meta progression)
  const m = G.meta;
  c.fillStyle = 'rgba(10,15,30,0.66)'; rr(c, 120, 596, 550, 96, 14); c.fill();
  c.strokeStyle = 'rgba(244,201,93,0.6)'; c.lineWidth = 2; rr(c, 120, 596, 550, 96, 14); c.stroke();
  text(c, '✉  STAMP ALBUM', 146, 622, 16, GOLD, 'left');
  text(c, `Runs ${m.runs} · Deliveries ${m.wins} · Best score ${m.bestScore}`, 146, 648, 15.5, PAPER, 'left', 'normal');
  const unlocked = G.unlockedRelics().length;
  text(c, unlocked
    ? `${unlocked} starting relic${unlocked > 1 ? 's' : ''} unlocked — choose one each run. Win runs to unlock more.`
    : 'Win a run to unlock starting relics for future nights.', 146, 672, 14.5, 'rgba(246,236,215,0.8)', 'left', 'normal');
  text(c, 'Mouse / touch to play · 1–9 select card · Enter end turn · D deck · M mute', 640, 706, 14, 'rgba(246,236,215,0.6)', 'center', 'normal');
  drawFloaters(G, c);
}

export function drawMap(G, c) {
  const run = G.run, map = run.map;
  drawBackdrop(c, G, run.act);
  drawTopBar(G, c);
  text(c, ACTS[run.act].name, 640, 88, 30, PAPER);
  text(c, 'Choose your route — every road ends at the boss.', 640, 118, 16.5, 'rgba(246,236,215,0.8)', 'center', 'normal');
  const pos = n => ({
    x: 245 + n.col * 158 + (n.jitter - 0.5) * 34,
    y: n.type === 'boss' ? 182 : 642 - n.row * 56,
  });
  const avail = new Set(G.availableNodes());
  // paths
  for (const row of map.rows) for (const n of row) {
    const a = pos(n);
    for (const m of n.next) {
      const b = pos(m);
      const taken = n.visited && m.visited;
      c.strokeStyle = taken ? GOLD : 'rgba(246,236,215,0.4)';
      c.lineWidth = taken ? 4 : 2.4;
      c.setLineDash(taken ? [] : [6, 7]);
      c.beginPath(); c.moveTo(a.x, a.y);
      c.quadraticCurveTo((a.x + b.x) / 2, (a.y + b.y) / 2 - 14, b.x, b.y);
      c.stroke(); c.setLineDash([]);
    }
  }
  const drawNode = n => {
    const p = pos(n);
    const isAvail = avail.has(n);
    const r = n.type === 'boss' ? 40 : 27;
    if (isAvail) {
      const pulse = 1 + Math.sin(G.time * 4) * 0.1;
      c.fillStyle = 'rgba(244,201,93,0.35)';
      c.beginPath(); c.arc(p.x, p.y, r * 1.45 * pulse, 0, 7); c.fill();
    }
    c.fillStyle = n.visited ? GOLD : isAvail ? PAPER : 'rgba(246,236,215,0.55)';
    c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.fill();
    c.strokeStyle = n.type === 'boss' || n.type === 'elite' ? RED : INK;
    c.lineWidth = isAvail ? 3.6 : 2.4;
    c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.stroke();
    drawIcon(c, NODE_ICON[n.type], p.x, p.y, n.type === 'boss' ? 52 : 36,
      n.type === 'elite' || n.type === 'boss' ? RED : INK);
    if (n.visited) text(c, '✓', p.x + r - 4, p.y - r + 4, 20, TEAL);
    if (map.current === n) drawCourier(c, p.x - 52, p.y + 26, 0.34, G.time);
    if (isAvail) {
      G.buttons.push({ x: p.x - r, y: p.y - r, w: r * 2, h: r * 2, action: 'node', data: n });
      text(c, NODE_LABEL[n.type], p.x, p.y + r + 15, 14, PAPER);
    }
    if (Math.hypot(G.mouse.x - p.x, G.mouse.y - p.y) < r) {
      G.tooltip = NODE_LABEL[n.type] + (n.type === 'elite' ? ' — hard fight, relic reward'
        : n.type === 'boss' ? ' — defeat it to reach the next district'
        : n.type === 'rest' ? ' — heal or upgrade a card'
        : n.type === 'shop' ? ' — buy cards, relics, stamps'
        : n.type === 'event' ? ' — a mystery on the route' : ' — earn gold and a card');
    }
  };
  for (const row of map.rows) for (const n of row) drawNode(n);
  drawNode(map.boss);
  // legend
  c.fillStyle = 'rgba(10,15,30,0.66)'; rr(c, 1018, 150, 226, 300, 14); c.fill();
  text(c, 'ROUTE LEGEND', 1131, 178, 16, GOLD);
  Object.keys(NODE_LABEL).forEach((t, i) => {
    const y = 214 + i * 38;
    c.fillStyle = PAPER; c.beginPath(); c.arc(1056, y, 15, 0, 7); c.fill();
    drawIcon(c, NODE_ICON[t], 1056, y, 21, t === 'elite' || t === 'boss' ? RED : INK);
    text(c, NODE_LABEL[t], 1084, y + 1, 16, PAPER, 'left', 'normal');
  });
  text(c, `Deck: ${run.deck.length} cards`, 1131, 472, 15.5, PAPER, 'center', 'normal');
  drawStamps(G, c, 1046, 520);
  // district progress
  for (let i = 0; i < 3; i++) {
    c.fillStyle = i < run.act ? GOLD : i === run.act ? PAPER : 'rgba(246,236,215,0.3)';
    c.beginPath(); c.arc(70 + i * 44, 660, 15, 0, 7); c.fill();
    text(c, ['I', 'II', 'III'][i], 70 + i * 44, 661, 14, INK);
  }
  text(c, 'DISTRICTS', 114, 628, 12, 'rgba(246,236,215,0.75)');
  drawFloaters(G, c);
}

export function drawBattle(G, c) {
  const run = G.run, combat = G.combat;
  drawBackdrop(c, G, run.act);
  // courier
  const hurt = G.playerFlash || 0;
  drawCourier(c, PLAYER_POS.x, PLAYER_POS.y, 1.18, G.time, hurt);
  text(c, 'THE NIGHT COURIER', PLAYER_POS.x, PLAYER_POS.y + 30, 15, PAPER);
  hpBar(c, PLAYER_POS.x, PLAYER_POS.y + 44, 170, run.hp, run.maxHp, combat.block);
  statusChips(c, combat.pst, PLAYER_POS.x, PLAYER_POS.y + 74, true);
  // powers
  const powerNames = { inkwell: 'Inkwell', express: 'Express', thorns: 'Return', crane: 'Crane', energy: '+Energy', draw: '+Draw', postmarkBlock: 'Postmark+', postmarkFast: 'Fast Chain' };
  Object.entries(combat.powers).forEach(([k, v], i) => {
    const y = 150 + i * 34;
    c.fillStyle = 'rgba(91,58,99,0.85)'; rr(c, 26, y, 150, 28, 14); c.fill();
    text(c, `✦ ${powerNames[k] || k} ${v > 1 || k !== 'postmarkFast' ? '×' + v : ''}`, 101, y + 15, 14, PAPER);
  });
  drawStamps(G, c, 26, 318);
  // enemies
  combat.enemies.forEach((e, i) => {
    if (e.dead) return;
    const p = enemyPos(i, combat.enemies.length);
    const lunge = e.lunge > 0 ? Math.sin(e.lunge * Math.PI) * -46 : 0;
    const targeted = G.selected !== null && CARDS[combat.hand[G.selected]?.id]?.target === 'enemy';
    const hovered = Math.hypot(G.mouse.x - p.x, G.mouse.y - (p.y - 80)) < 95;
    if (targeted) {
      c.strokeStyle = hovered ? RED : 'rgba(244,201,93,0.85)';
      c.lineWidth = hovered ? 4.5 : 3;
      c.setLineDash([9, 7]); c.lineDashOffset = -G.time * 30;
      c.beginPath(); c.ellipse(p.x, p.y - 78, 92, 108, 0, 0, 7); c.stroke(); c.setLineDash([]);
      if (hovered) text(c, 'DELIVER HERE', p.x, p.y - 208, 16, GOLD);
    }
    drawEnemyArt(c, e.art, p.x + lunge, p.y, e.scale, G.time, e.flash, i * 1.7);
    if (e.elite) { text(c, '♛ ELITE', p.x + 86, p.y - 120 * e.scale, 17, GOLD); }
    drawIntent(c, e, e.boss ? p.x - 104 : p.x, p.y - 178 * Math.min(e.scale, 1.28) - 18, G.time);
    text(c, e.name, p.x, p.y + 30, 16.5, PAPER);
    hpBar(c, p.x, p.y + 44, 168, e.hp, e.maxHp, e.block);
    statusChips(c, e.st, p.x, p.y + 74);
    if (targeted) G.buttons.push({ x: p.x - 92, y: p.y - 190, w: 184, h: 220, action: 'target', data: e });
  });
  drawTopBar(G, c);
  // postmark chain meter
  const every = combat.powers.postmarkFast ? 2 : 3;
  const filled = combat.chain % every;
  c.fillStyle = 'rgba(10,15,30,0.7)'; rr(c, 492, 64, 296, 46, 23); c.fill();
  text(c, 'POSTMARK CHAIN', 566, 88, 14.5, GOLD);
  for (let i = 0; i < every; i++) {
    const x = 668 + i * 38;
    c.fillStyle = filled > i || (combat.chain > 0 && filled === 0) ? RED : 'rgba(246,236,215,0.25)';
    c.beginPath(); c.arc(x, 87, 14, 0, 7); c.fill();
    if (filled > i) text(c, '月', x, 88, 13, PAPER);
  }
  text(c, combat.phase === 'player'
    ? `play ${every - filled} more: draw 1, +1⚡ next turn`
    : 'enemies are moving…', 640, 126, 14.5, 'rgba(246,236,215,0.9)', 'center', 'normal');
  // energy orbs
  text(c, 'ENERGY', 96, 402, 13, 'rgba(246,236,215,0.85)');
  for (let i = 0; i < Math.max(combat.maxEnergy, combat.energy); i++) {
    const x = 52 + i * 44, on = i < combat.energy;
    c.fillStyle = on ? GOLD : 'rgba(246,236,215,0.2)';
    c.beginPath(); c.arc(x, 436, 19, 0, 7); c.fill();
    c.strokeStyle = on ? '#fff0c8' : 'rgba(246,236,215,0.4)'; c.lineWidth = 2.4;
    c.beginPath(); c.arc(x, 436, 19, 0, 7); c.stroke();
    if (on) text(c, '⚡', x, 437, 17, INK);
  }
  text(c, `${combat.energy} / ${combat.maxEnergy}${combat.pendingEnergy ? '  (+' + combat.pendingEnergy + ' banked)' : ''}`,
    196, 437, 16, PAPER, 'left');
  // piles
  drawPile(c, 66, 592, combat.drawPile.length, 'DRAW', INK2);
  drawPile(c, 1214, 592, combat.discardPile.length, 'DISCARD', '#5b4a3a');
  text(c, `Exhausted ${combat.exhaustPile.length}`, 1214, 692, 13, 'rgba(246,236,215,0.7)', 'center', 'normal');
  text(c, `Turn ${combat.turn}`, 66, 692, 13, 'rgba(246,236,215,0.7)', 'center', 'normal');
  // end turn
  button(G, c, 1062, 66, 186, 54, combat.phase === 'player' ? 'End Turn ▸' : '…', 'endTurn',
    { size: 21, disabled: combat.phase !== 'player' });
  if (G.selected !== null) {
    text(c, 'Choose a target — right-click / Esc to cancel', 640, 152, 19, GOLD);
  }
  // hand fan
  const layout = handLayout(G);
  G.handRects = layout;
  const drawOrder = layout.map((s2, i) => i).sort((a, b) =>
    ((a === G.hoverCard || a === G.selected) ? 1 : 0) - ((b === G.hoverCard || b === G.selected) ? 1 : 0));
  for (const i of drawOrder) { const slot = layout[i];
    if (G.drag && G.drag.idx === i) return;
    const isHover = G.hoverCard === i && combat.phase === 'player';
    const isSel = G.selected === i;
    const lift = isSel ? 66 : isHover ? 44 : 0;
    const w = slot.w * (isHover || isSel ? 1.22 : 1);
    drawCard(c, slot.card, slot.x, slot.y - lift, w, {
      rot: isHover || isSel ? 0 : slot.rot,
      playable: combat.canPlay(slot.card),
      dim: !combat.canPlay(slot.card) && combat.phase === 'player',
      glow: isSel,
    });
    if (combat.phase === 'player') {
      G.buttons.push({ x: slot.x - 62, y: slot.y - 96 - lift, w: 124, h: 190, action: 'card', data: i, cardBtn: true });
    }
    text(c, String(i + 1), slot.x, slot.y + 92 - lift, 13, 'rgba(246,236,215,0.65)');
  }
  if (G.drag) {
    const card = combat.hand[G.drag.idx];
    if (card) drawCard(c, card, G.mouse.x, G.mouse.y - 30, 168, { glow: true });
  }
  drawFloaters(G, c);
}
function drawPile(c, x, y, count, label, color) {
  c.save(); c.translate(x, y); c.rotate(-0.06);
  c.fillStyle = 'rgba(5,8,18,0.45)'; rr(c, -34, -44, 72, 100, 9); c.fill();
  c.fillStyle = color; rr(c, -38, -50, 72, 100, 9); c.fill();
  c.strokeStyle = PAPER; c.lineWidth = 2.2; rr(c, -38, -50, 72, 100, 9); c.stroke();
  c.fillStyle = MOON; c.beginPath(); c.arc(-2, -14, 17, 0, 7); c.fill();
  drawIcon(c, 'crane', -2, -14, 30, INK);
  text(c, String(count), -2, 24, 22, PAPER);
  c.restore();
  text(c, label, x, y + 66, 12.5, 'rgba(246,236,215,0.85)');
}

export function drawReward(G, c) {
  drawBackdrop(c, G, G.run.act);
  drawTopBar(G, c);
  const r = G.reward;
  panel(c, 190, 96, 900, 540);
  text(c, r.title, 640, 150, 40, INK);
  text(c, r.subtitle, 640, 192, 18, '#5b4a3a', 'center', 'normal');
  if (r.relic) {
    c.fillStyle = 'rgba(244,201,93,0.35)'; rr(c, 440, 212, 400, 54, 12); c.fill();
    drawIcon(c, RELICS[r.relic].icon, 478, 239, 40, INK);
    text(c, `Relic: ${RELICS[r.relic].name}`, 512, 232, 18, INK, 'left');
    text(c, RELICS[r.relic].text, 512, 254, 13.5, '#5b4a3a', 'left', 'normal');
  }
  const cards = r.cards;
  const spacing = cards.length > 3 ? 196 : 216;
  cards.forEach((id, i) => {
    const x = 640 + (i - (cards.length - 1) / 2) * spacing;
    const hover = Math.abs(G.mouse.x - x) < 82 && Math.abs(G.mouse.y - 430) < 120;
    drawCard(c, { id, up: false }, x, hover ? 414 : 432, hover ? 178 : 164, { glow: hover });
    G.buttons.push({ x: x - 84, y: 312, w: 168, h: 240, action: 'rewardCard', data: id });
  });
  text(c, 'Choose a card for your deck', 640, 578, 17, INK, 'center', 'normal');
  button(G, c, 1060, 560, 150, 52, 'Skip ▸', 'skipReward', { size: 18 });
  drawFloaters(G, c);
}

export function drawRelicChoice(G, c) {
  drawBackdrop(c, G, G.run ? G.run.act : 0);
  drawTopBar(G, c);
  panel(c, 190, 120, 900, 470);
  text(c, G.relicChoice.title, 640, 178, 36, INK);
  text(c, G.relicChoice.subtitle, 640, 218, 17.5, '#5b4a3a', 'center', 'normal');
  G.relicChoice.ids.forEach((id, i) => {
    const x = 640 + (i - (G.relicChoice.ids.length - 1) / 2) * 272;
    const hover = Math.abs(G.mouse.x - x) < 118 && Math.abs(G.mouse.y - 400) < 110;
    c.fillStyle = hover ? '#fff6e0' : PAPER2; rr(c, x - 118, 282, 236, 236, 16); c.fill();
    c.strokeStyle = hover ? GOLD : INK; c.lineWidth = hover ? 4 : 2.6;
    rr(c, x - 118, 282, 236, 236, 16); c.stroke();
    c.fillStyle = 'rgba(244,201,93,0.4)'; c.beginPath(); c.arc(x, 352, 44, 0, 7); c.fill();
    drawIcon(c, RELICS[id].icon, x, 352, 72, INK);
    wrap(c, RELICS[id].name, x, 424, 210, 24, 21, INK);
    wrap(c, RELICS[id].text, x, 466, 204, 20, 15.5, '#5b4a3a');
    G.buttons.push({ x: x - 118, y: 282, w: 236, h: 236, action: 'relicChoice', data: id });
  });
  drawFloaters(G, c);
}

export function drawShop(G, c) {
  drawBackdrop(c, G, G.run.act);
  drawTopBar(G, c);
  const shop = G.shop, run = G.run;
  panel(c, 70, 78, 1140, 596);
  text(c, '✉  The Night Post Shop', 640, 122, 34, INK);
  text(c, `"No refunds after dawn, courier."  ·  You have ${run.gold} gold`, 640, 156, 16.5, '#5b4a3a', 'center', 'normal');
  shop.cards.forEach((item, i) => {
    const x = 205 + i * 218;
    const afford = run.gold >= item.price && !item.sold;
    const hover = Math.abs(G.mouse.x - x) < 80 && Math.abs(G.mouse.y - 330) < 118;
    drawCard(c, { id: item.id, up: false }, x, hover && afford ? 316 : 330, hover && afford ? 164 : 152,
      { dim: item.sold || !afford, glow: hover && afford });
    if (item.sold) text(c, 'SOLD', x, 330, 26, RED);
    drawIcon(c, 'coin', x - 34, 472, 28, GOLD);
    text(c, String(item.price), x - 14, 473, 19, afford ? INK : RED, 'left');
    if (!item.sold) G.buttons.push({ x: x - 80, y: 212, w: 160, h: 286, action: 'buyCard', data: i });
  });
  // bottom row: relic, stamp, remove
  const services = [];
  if (shop.relic) services.push({ kind: 'relic', ...shop.relic });
  services.push({ kind: 'stamp', ...shop.stamp });
  services.push({ kind: 'remove', price: shop.removePrice, sold: shop.removeUsed });
  services.forEach((s, i) => {
    const x = 250 + i * 390, y = 512;
    const afford = run.gold >= s.price && !s.sold;
    c.fillStyle = s.sold ? 'rgba(160,150,130,0.5)' : 'rgba(244,201,93,0.28)';
    rr(c, x - 170, y, 340, 118, 14); c.fill();
    c.strokeStyle = INK; c.lineWidth = 2.4; rr(c, x - 170, y, 340, 118, 14); c.stroke();
    if (s.kind === 'relic') {
      drawIcon(c, RELICS[s.id].icon, x - 122, y + 44, 56, INK);
      text(c, RELICS[s.id].name, x - 82, y + 34, 18, INK, 'left');
      wrap(c, RELICS[s.id].text, x + 30, y + 62, 240, 18, 13.5, '#5b4a3a');
    } else if (s.kind === 'stamp') {
      drawIcon(c, STAMPS[s.id].icon, x - 122, y + 44, 56, INK);
      text(c, STAMPS[s.id].name, x - 82, y + 34, 18, INK, 'left');
      wrap(c, STAMPS[s.id].text, x + 30, y + 62, 240, 18, 13.5, '#5b4a3a');
    } else {
      drawIcon(c, 'junk', x - 122, y + 44, 56, RED);
      text(c, 'Shred a Card', x - 82, y + 34, 18, INK, 'left');
      wrap(c, 'Remove one card from your deck, forever.', x + 30, y + 62, 240, 18, 13.5, '#5b4a3a');
    }
    drawIcon(c, 'coin', x - 40, y + 98, 26, GOLD);
    text(c, s.sold ? 'SOLD' : String(s.price), x - 20, y + 99, 18, afford ? INK : RED, 'left');
    if (!s.sold) G.buttons.push({ x: x - 170, y, w: 340, h: 118, action: 'buyService', data: s.kind });
  });
  button(G, c, 1058, 88, 128, 48, 'Leave ▸', 'leaveShop', { size: 18 });
  drawFloaters(G, c);
}

export function drawEvent(G, c) {
  drawBackdrop(c, G, G.run.act);
  drawTopBar(G, c);
  const ev = G.event;
  panel(c, 240, 110, 800, 500);
  c.fillStyle = INK2; rr(c, 290, 196, 300, 264, 16); c.fill();
  c.fillStyle = MOON; c.beginPath(); c.arc(540, 232, 26, 0, 7); c.fill();
  if (['mimic', 'thief', 'crane', 'warden'].includes(ev.def.art)) {
    drawEnemyArt(c, ev.def.art, 440, 446, 1.15, G.time, 0, 1);
  } else {
    drawIcon(c, ev.def.art, 440, 328, 150, ev.def.art === 'seal' ? RED : PAPER);
  }
  text(c, ev.def.title, 640, 152, 34, INK);
  wrap(c, ev.def.body, 800, 222, 400, 26, 18, '#3c4257');
  if (ev.result) {
    c.fillStyle = 'rgba(46,125,116,0.16)'; rr(c, 620, 300, 360, 130, 12); c.fill();
    wrap(c, ev.result, 800, 340, 330, 24, 17.5, INK);
    button(G, c, 700, 470, 200, 56, 'Onward ▸', 'eventContinue', { size: 20 });
  } else {
    ev.def.choices.forEach((choice, i) => {
      button(G, c, 620, 320 + i * 76, 380, 62, choice.label, 'eventChoice',
        { data: i, size: choice.label.length > 38 ? 15 : 17.5, accent: TEAL });
    });
  }
  drawFloaters(G, c);
}

export function drawRest(G, c) {
  drawBackdrop(c, G, G.run.act);
  drawTopBar(G, c);
  panel(c, 290, 110, 700, 500);
  text(c, '☾  Rest Stop', 640, 168, 38, INK);
  text(c, 'A bench under the paper moon. The city holds its breath.', 640, 208, 17.5, '#5b4a3a', 'center', 'normal');
  drawCourier(c, 640, 440, 1.05, G.time);
  const healAmt = Math.round(G.run.maxHp * 0.3);
  button(G, c, 360, 478, 260, 64, `Rest — heal ${healAmt} HP`, 'restHeal', { size: 19, accent: TEAL });
  button(G, c, 660, 478, 260, 64, 'Upgrade a card', 'restUpgrade', { size: 19 });
  text(c, `HP ${G.run.hp}/${G.run.maxHp} · Deck ${G.run.deck.length} cards`, 640, 578, 16, '#5b4a3a', 'center', 'normal');
  drawFloaters(G, c);
}

export function drawSummary(G, c) {
  const run = G.run, s = G.summary;
  drawBackdrop(c, G, s.victory ? 0 : 2);
  if (s.victory) drawCourier(c, 640, 300, 1.5, G.time);
  else drawEnemyArt(c, 'king', 640, 320, 1.5, G.time, 0, 3);
  panel(c, 340, 330, 600, 330);
  text(c, s.victory ? '✉ DELIVERED BEFORE DAWN' : 'RETURNED TO SENDER', 640, 378, 32, s.victory ? TEAL : RED);
  text(c, s.victory
    ? 'The last letter reaches its reader as the sky turns gold.'
    : `Your route ends in ${ACTS[run.act].name}. The moon keeps the letter safe.`,
    640, 414, 16.5, '#5b4a3a', 'center', 'normal');
  const rows = [
    ['Rooms visited', run.stats.rooms], ['Foes delivered', run.stats.kills],
    ['Elites beaten', run.stats.elites], ['Bosses beaten', run.stats.bosses],
    ['Cards played', run.stats.cardsPlayed], ['Deck size', run.deck.length],
    ['Seed', run.seed], ['SCORE', s.score],
  ];
  rows.forEach(([k, v], i) => {
    const x = 440 + (i % 2) * 300, y = 452 + Math.floor(i / 2) * 36;
    text(c, k, x, y, 16, '#5b4a3a', 'left', 'normal');
    text(c, String(v), x + 190, y, 17, k === 'SCORE' ? RED : INK, 'right');
  });
  if (s.unlocked) text(c, `★ Stamp Album: new starting relic unlocked — ${RELICS[s.unlocked].name}!`, 640, 606, 16.5, TEAL);
  button(G, c, 400, 668, 220, 46, 'New Run', 'newRun', { size: 18 });
  button(G, c, 660, 668, 220, 46, 'Title Screen', 'title', { size: 18, accent: INK2 });
  drawFloaters(G, c);
}

// ---------- overlays ----------
export function drawHelp(G, c) {
  c.fillStyle = 'rgba(6,9,18,0.78)'; c.fillRect(0, 0, W, H);
  panel(c, 140, 60, 1000, 600);
  text(c, 'How to Play — Paper Moon Post', 640, 108, 32, INK);
  const left = [
    ['The Route', 'Cross 3 districts on a branching map. Battle, elite, mystery, shop and rest rooms all lead to a boss. Beat the Dead Letter King before dawn.'],
    ['Combat', 'Each turn: 3 Energy, draw 5. Click a card (or press 1–9), then click an enemy if it needs a target. Enemies telegraph their INTENT above their heads — plan around it. Block absorbs damage and fades next turn.'],
    ['Postmark Chain ★', 'Every 3rd card you play in a turn triggers a Postmark: draw 1 and bank +1 Energy next turn. Cheap cards first, finishers last!'],
  ];
  const right = [
    ['Addressed + Delivery ★', 'Mark foes ADDRESSED, then hit them with DELIVERY cards for +50% damage.'],
    ['Sealed Cards ★', 'SEALED cards are overpowered, but each one shuffles a Junk Mail into your discard pile. Power now, clutter later.'],
    ['Statuses', 'Vulnerable: +50% damage taken. Weak: -25% damage dealt. Frail: -25% Block. Ink: poison that ticks each enemy turn. Strength: +damage on every hit.'],
    ['Stamps & Relics', 'Stamps are one-use consumables (top-left in battle). Relics bend the rules all run. Rest to heal or upgrade; shops shred cards. The Stamp Album unlocks starting relics across runs.'],
  ];
  const col = (items, x) => {
    let y = 152;
    for (const [h, body] of items) {
      text(c, h, x, y, 19, RED, 'left'); y += 26;
      c.font = '15.5px Georgia, serif';
      const words = body.split(' '); let line = '';
      for (const w of words) {
        if (c.measureText(line + ' ' + w).width > 430 && line) {
          text(c, line, x, y, 15.5, '#2c3448', 'left', 'normal'); line = w; y += 21;
        } else line = line ? line + ' ' + w : w;
      }
      if (line) { text(c, line, x, y, 15.5, '#2c3448', 'left', 'normal'); y += 21; }
      y += 16;
    }
  };
  col(left, 190); col(right, 680);
  button(G, c, 540, 592, 200, 50, 'Close', 'closeOverlay', { size: 18 });
}

export function drawCardGrid(G, c) {
  c.fillStyle = 'rgba(6,9,18,0.82)'; c.fillRect(0, 0, W, H);
  panel(c, 90, 56, 1100, 608);
  text(c, G.grid.title, 640, 102, 30, INK);
  text(c, G.grid.subtitle || '', 640, 134, 16, '#5b4a3a', 'center', 'normal');
  const deck = G.run.deck;
  const perRow = 8, cw = 118, ch = cw * 1.42;
  const rowsVisible = 3;
  const maxScroll = Math.max(0, Math.ceil(deck.length / perRow) - rowsVisible);
  G.gridScroll = clamp(G.gridScroll || 0, 0, maxScroll);
  deck.forEach((card, i) => {
    const row = Math.floor(i / perRow) - G.gridScroll;
    if (row < 0 || row >= rowsVisible) return;
    const x = 205 + (i % perRow) * 128;
    const y = 258 + row * 172;
    const hover = Math.abs(G.mouse.x - x) < 58 && Math.abs(G.mouse.y - y) < 82;
    const selectable = G.grid.action === 'close' || (G.grid.action === 'upgrade' ? !card.up : true);
    drawCard(c, card, x, y, hover && selectable ? 130 : cw, { glow: hover && selectable, dim: !selectable });
    if (G.grid.action !== 'close' && selectable) {
      G.buttons.push({ x: x - 60, y: y - 84, w: 120, h: 168, action: 'gridCard', data: i });
    }
  });
  if (maxScroll > 0) text(c, `Scroll for more · row ${G.gridScroll + 1}/${maxScroll + 1}`, 640, 618, 14.5, '#5b4a3a', 'center', 'normal');
  button(G, c, 540, 628, 200, 44, G.grid.action === 'close' ? 'Close' : 'Cancel', 'closeOverlay', { size: 17 });
}

export function drawPause(G, c) {
  c.fillStyle = 'rgba(6,9,18,0.72)'; c.fillRect(0, 0, W, H);
  panel(c, 440, 170, 400, 380);
  text(c, '☾ Paused', 640, 228, 36, INK);
  text(c, `Seed ${G.run ? G.run.seed : ''} · ${G.run ? ACTS[G.run.act].name : ''}`, 640, 266, 15.5, '#5b4a3a', 'center', 'normal');
  button(G, c, 520, 300, 240, 54, 'Resume', 'closeOverlay', { size: 19, accent: TEAL });
  button(G, c, 520, 368, 240, 54, 'How to Play', 'help', { size: 19 });
  button(G, c, 520, 436, 240, 54, G.audio.muted ? 'Unmute ♪' : 'Mute ♪', 'mute', { size: 19, accent: INK2 });
  button(G, c, 520, 504 - 24, 240, 54, 'Abandon Run', 'title', { size: 19 });
}
