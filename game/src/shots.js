// Staged scenes for the entry screenshots (?shot=cover|battle|map|boss).
// Each is the real game in a real, reachable state — never a mock-up.
import { makeEnemy, rollIntent } from './enemies.js';
import { Combat } from './combat.js';
import { startAct, shopStock, EVENTS } from './run.js';

function freshRun(G, helpers, seed) {
  G.meta = { runs: 7, wins: 2, bestScore: 4120, unlocked: [] };
  G.seedChoice = seed;
  G.overtime = 0;
  helpers.startRun();
  G.shotMode = true;
  G.time = 10.4;
  G.banner = null;
}
function dressRun(G, act, hp, gold, relics, stamps, deckExtra) {
  const run = G.run;
  run.act = act; run.hp = hp; run.maxHp = 84; run.gold = gold; run.floor = act * 9 + 5;
  run.relics = relics;
  run.stamps = stamps;
  for (const id of deckExtra) run.deck.push({ id, up: false });
  startAct(run, G.rng);
}
function stageBattle(G, helpers, enemies, hand, opts = {}) {
  const combat = new Combat(G.run, enemies, G.rng, { fx: helpers.onCombatFx });
  G.combat = combat;
  G.screen = 'battle';
  const intents = enemies.map(e => e.intent);
  combat.start();
  enemies.forEach((e, i) => { if (intents[i]) e.intent = intents[i]; });
  combat.hand = hand;
  combat.energy = opts.energy ?? 2;
  combat.chain = opts.chain ?? 2;
  combat.block = opts.block ?? 9;
  combat.turn = opts.turn ?? 3;
  combat.discardPile = [{ id: 'paper_cut', up: false }, { id: 'folded_shield', up: true },
    { id: 'junk_mail', up: false }, { id: 'ink_dart', up: false }, { id: 'route_map', up: false }];
  combat.powers = opts.powers || { inkwell: 1 };
  G.banner = opts.banner ? { text: opts.banner, until: G.time + 60 } : null;
  G.floaters = opts.floaters || [];
  G.particles = [];
  for (let i = 0; i < 26; i++) {
    G.particles.push({
      x: 700 + (i * 37) % 480, y: 250 + (i * 53) % 220,
      vx: 0, vy: 0, t: 0.2, life: 2, color: i % 3 ? '#f6ecd7' : '#e8a93d',
      size: 7 + (i % 4) * 2, rot: i * 0.7, vr: 0, shape: 'paper',
    });
  }
}

export function stageShot(G, name, helpers) {
  if (name === 'cover') {
    G.meta = { runs: 7, wins: 2, bestScore: 4120, unlocked: ['moon_wax_seal', 'brass_posthorn'] };
    G.seedChoice = 'MOON-FOX-42';
    G.screen = 'title';
    G.shotMode = true;
    G.time = 10.4;
    G.mouse = { x: 395, y: 419 };
    return;
  }
  if (name === 'battle') {
    freshRun(G, helpers, 'MOON-FOX-42');
    dressRun(G, 0, 58, 143,
      ['brass_posthorn', 'chain_charm', 'red_ribbon', 'crane_charm'],
      ['swift_stamp', 'ink_stamp', 'heart_stamp'],
      ['chain_letter', 'sealed_envelope', 'paper_storm', 'inkwell', 'heavy_parcel', 'address_book']);
    const crane = makeEnemy('paper_crane', G.rng, {});
    const sprite = makeEnemy('junk_sprite', G.rng, {});
    const golem = makeEnemy('parcel_golem', G.rng, { elite: true });
    crane.hp = 19; sprite.hp = 31; golem.hp = 47;
    golem.st.addressed = 1; golem.st.vulnerable = 2; golem.block = 6;
    sprite.st.ink = 4;
    crane.intent = { kind: 'multi', dmg: 5, hits: 2 };
    sprite.intent = { kind: 'junk', amt: 1 };
    golem.intent = { kind: 'attack', dmg: 14, hits: 1 };
    stageBattle(G, helpers, [crane, sprite, golem], [
      { id: 'address_label', up: false }, { id: 'special_delivery', up: true },
      { id: 'sealed_envelope', up: false }, { id: 'chain_letter', up: false },
      { id: 'moon_postmark', up: false }, { id: 'paper_storm', up: false },
    ], {
      energy: 2, chain: 2, block: 9, turn: 3,
      floaters: [
        { x: 1120, y: 300, text: '-21', color: '#e8a93d', size: 36, t: 0.25, life: 2 },
        { x: 905, y: 320, text: 'INK -4', color: '#c9b8ff', size: 21, t: 0.4, life: 2 },
      ],
    });
    G.mouse = { x: 616, y: 618 };
    return;
  }
  if (name === 'map') {
    freshRun(G, helpers, 'PAPER-CRANE-7');
    dressRun(G, 1, 64, 212,
      ['moon_wax_seal', 'lucky_stamp', 'express_boots', 'album_page', 'red_ribbon'],
      ['moon_stamp', 'shield_stamp', null],
      ['chain_letter', 'sealed_envelope', 'paper_storm', 'inkwell', 'heavy_parcel',
       'address_book', 'final_delivery', 'overnight']);
    const map = G.run.map;
    // Walk a real path four rooms deep so the route reads as travelled.
    let node = map.rows[0][0];
    for (let step = 0; step < 4 && node; step++) {
      node.visited = true;
      map.current = node;
      node = node.next[0];
    }
    G.run.floor = 14;
    G.screen = 'map';
    G.mouse = { x: 140, y: 300 };
    return;
  }
  if (name === 'boss') {
    freshRun(G, helpers, 'DAWN-BELL-13');
    dressRun(G, 2, 41, 268,
      ['moon_wax_seal', 'chain_charm', 'red_ribbon', 'dawn_bell', 'ink_bottle', 'album_page'],
      ['swift_stamp', 'address_stamp', 'heart_stamp'],
      ['final_delivery', 'moon_postmark', 'chain_letter', 'sealed_envelope', 'last_letter',
       'stampede', 'infinite_route', 'address_book', 'heavy_parcel']);
    const king = makeEnemy('dead_letter_king', G.rng, { boss: true });
    const ghost = makeEnemy('dead_letter_ghost', G.rng, {});
    king.hp = 121; king.phase = 2; king.st.addressed = 1; king.st.ink = 6; king.st.strength = 2;
    ghost.hp = 38; ghost.st.vulnerable = 1;
    king.intent = { kind: 'multi', dmg: 13, hits: 3 };
    ghost.intent = { kind: 'debuff', status: 'frail', amt: 2 };
    stageBattle(G, helpers, [ghost, king], [
      { id: 'final_delivery', up: true }, { id: 'chain_letter', up: false },
      { id: 'last_letter', up: false }, { id: 'address_label', up: true },
      { id: 'stampede', up: false }, { id: 'king_stamp', up: false },
    ], {
      energy: 3, chain: 1, block: 14, turn: 6,
      powers: { inkwell: 1, crane: 5, postmarkBlock: 4 },
      banner: 'The Dead Letter King is enraged!',
      floaters: [
        { x: 930, y: 300, text: '-34', color: '#e8a93d', size: 40, t: 0.2, life: 2 },
        { x: 855, y: 255, text: 'ADDRESSED', color: '#e8a93d', size: 19, t: 0.35, life: 2 },
      ],
    });
    G.mouse = { x: 400, y: 618 };
    return;
  }
  // Extra QA scenes (not part of the submitted screenshots).
  if (name === 'shop' || name === 'event' || name === 'reward' || name === 'help') {
    freshRun(G, helpers, 'MOON-FOX-42');
    dressRun(G, 1, 64, 212, ['lucky_stamp', 'red_ribbon'], ['moon_stamp', null, null],
      ['chain_letter', 'sealed_envelope']);
    if (name === 'shop') { G.shop = shopStock(G.rng, G.run); G.screen = 'shop'; }
    if (name === 'event') { G.event = { def: EVENTS[3], result: null, pending: null }; G.screen = 'event'; }
    if (name === 'reward') {
      G.reward = { title: 'Elite Delivered!', subtitle: '+48 gold · Found a Moon Stamp! · HP 64/84',
        cards: ['final_delivery', 'chain_letter', 'moon_postmark', 'sealed_grand'],
        relic: 'chain_charm', after: 'map' };
      G.screen = 'reward';
    }
    if (name === 'help') { G.screen = 'map'; G.overlay = 'help'; }
    G.mouse = { x: 640, y: 430 };
  }
}
