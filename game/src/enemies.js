// Enemy roster: 12 regulars across 3 districts + 3 bosses.
// Every enemy telegraphs its next move (intent) before it acts.
// Move kinds: attack, multi, block, buff (strength), debuff, junk, summon, heal.
const A = (dmg, hits = 1) => ({ kind: hits > 1 ? 'multi' : 'attack', dmg, hits });
const B = amt => ({ kind: 'block', amt });
const S = amt => ({ kind: 'buff', amt });
const D = (status, amt) => ({ kind: 'debuff', status, amt });
const J = amt => ({ kind: 'junk', amt });

export const ENEMIES = {
  // District I — Rooftop Rows
  paper_crane: { name: 'Paper Crane', act: 0, hp: [21, 26], art: 'crane', scale: 0.9,
    moves: [A(5, 2), A(8), B(7), A(5, 2)] },
  junk_sprite: { name: 'Junk-Mail Sprite', act: 0, hp: [25, 31], art: 'sprite', scale: 0.95,
    moves: [A(7), J(1), A(9), D('weak', 1)] },
  ink_blot: { name: 'Ink Blot', act: 0, hp: [28, 34], art: 'blot', scale: 1,
    moves: [A(8), D('frail', 1), A(11), B(9)] },
  parcel_golem: { name: 'Parcel Golem', act: 0, hp: [38, 44], art: 'golem', scale: 1.15,
    moves: [A(12), B(12), A(9, 2), S(2)] },
  // District II — The Sorting Yards
  address_thief: { name: 'Address Thief', act: 1, hp: [36, 43], art: 'thief', scale: 1,
    moves: [A(10), D('weak', 2), A(7, 2), A(14)] },
  postbox_mimic: { name: 'Postbox Mimic', act: 1, hp: [48, 56], art: 'mimic', scale: 1.1,
    moves: [A(13), B(14), A(8, 2), J(2)] },
  red_tape_serpent: { name: 'Red-Tape Serpent', act: 1, hp: [41, 49], art: 'serpent', scale: 1.05,
    moves: [D('frail', 2), A(12), A(6, 3), B(10)] },
  sorting_hound: { name: 'Sorting Hound', act: 1, hp: [34, 41], art: 'hound', scale: 1,
    moves: [A(6, 3), A(13), S(2), A(6, 3)] },
  // District III — Dead Letter Depths
  undelivered_knight: { name: 'Undelivered Knight', act: 2, hp: [61, 71], art: 'knight', scale: 1.15,
    moves: [A(16), B(16), A(10, 2), S(2)] },
  wax_warden: { name: 'Wax-Seal Warden', act: 2, hp: [54, 64], art: 'warden', scale: 1.1,
    moves: [D('vulnerable', 2), A(15), B(18), A(9, 2)] },
  forgotten_herald: { name: 'Forgotten Herald', act: 2, hp: [49, 59], art: 'herald', scale: 1.05,
    moves: [J(2), A(8, 2), D('weak', 2), A(17)] },
  dead_letter_ghost: { name: 'Dead-Letter Ghost', act: 2, hp: [46, 54], art: 'ghost', scale: 1,
    moves: [A(9, 2), D('frail', 2), A(18), { kind: 'heal', amt: 10 }] },
};

export const BOSSES = [
  { id: 'undelivered_parcel', name: 'The Undelivered Parcel', hp: [97, 97], art: 'parcel_boss', scale: 1.35,
    moves: [A(13), J(2), A(8, 2), B(16), S(2), A(18)],
    phase2: [A(10, 2), A(20), J(2), S(3), A(10, 2)] },
  { id: 'sorting_engine', name: 'The Sorting Engine', hp: [138, 138], art: 'engine', scale: 1.4,
    moves: [A(9, 3), B(20), D('weak', 2), A(22), S(2)],
    phase2: [A(11, 3), A(26), D('frail', 2), S(3), B(24)] },
  { id: 'dead_letter_king', name: 'The Dead Letter King', hp: [187, 187], art: 'king', scale: 1.45,
    moves: [A(18), J(2), D('vulnerable', 2), A(11, 2), B(22), S(2)],
    phase2: [A(13, 3), A(30), J(3), S(3), A(13, 3), D('weak', 2)] },
];

// Encounter tables per act: arrays of enemy ids, picked by the run RNG.
export const ENCOUNTERS = [
  [['paper_crane', 'junk_sprite'], ['ink_blot'], ['paper_crane', 'paper_crane'],
   ['junk_sprite', 'ink_blot'], ['parcel_golem'], ['paper_crane', 'ink_blot']],
  [['address_thief', 'sorting_hound'], ['postbox_mimic'], ['red_tape_serpent', 'address_thief'],
   ['sorting_hound', 'sorting_hound'], ['postbox_mimic', 'junk_sprite'], ['red_tape_serpent']],
  [['undelivered_knight'], ['wax_warden', 'dead_letter_ghost'], ['forgotten_herald', 'undelivered_knight'],
   ['dead_letter_ghost', 'dead_letter_ghost'], ['wax_warden', 'forgotten_herald']],
];
export const ELITES = [
  ['parcel_golem', 'paper_crane'],
  ['postbox_mimic', 'sorting_hound'],
  ['undelivered_knight', 'wax_warden'],
];

export function makeEnemy(id, rng, opts = {}) {
  const def = opts.boss ? BOSSES.find(b => b.id === id) : ENEMIES[id];
  const hpMul = (opts.elite ? 1.3 : 1) * (opts.hpMul || 1);
  const hp = Math.round(rng.int(def.hp[0], def.hp[1]) * hpMul);
  return {
    id, name: (opts.elite ? 'Elite ' : '') + def.name, art: def.art, scale: def.scale * (opts.elite ? 1.12 : 1),
    hp, maxHp: hp, block: 0, elite: !!opts.elite, boss: !!opts.boss,
    st: { vulnerable: 0, weak: 0, ink: 0, strength: opts.elite ? 1 : 0, addressed: 0 },
    moves: def.moves, phase2: def.phase2 || null, moveIdx: rng.int(0, def.moves.length - 1),
    intent: null, flash: 0, lunge: 0, dead: false, phase: 1,
  };
}
export function rollIntent(e, rng) {
  const list = e.phase === 2 && e.phase2 ? e.phase2 : e.moves;
  e.intent = list[e.moveIdx % list.length];
  e.moveIdx++;
  return e.intent;
}
export function intentText(e) {
  const m = e.intent; if (!m) return '';
  const str = e.st.strength || 0;
  switch (m.kind) {
    case 'attack': return `${m.dmg + str}`;
    case 'multi': return `${m.dmg + str}×${m.hits}`;
    case 'block': return `${m.amt}`;
    case 'buff': return `+${m.amt} STR`;
    case 'debuff': return { weak: 'WEAK', frail: 'FRAIL', vulnerable: 'VULN' }[m.status] || m.status.toUpperCase();
    case 'junk': return `JUNK×${m.amt}`;
    case 'heal': return `+${m.amt} HP`;
    default: return '?';
  }
}
