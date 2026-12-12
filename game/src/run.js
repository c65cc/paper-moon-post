// Run state and everything between battles: rewards, shop, events, rest.
import { CARDS, CARD_POOL, RELIC_IDS, STAMP_IDS, startingDeck } from './cards.js';
import { generateMap } from './map.js';

export function newRun(seed, overtime = 0) {
  return {
    seed, overtime,
    hp: 80, maxHp: 80, gold: 99,
    deck: startingDeck(), relics: [], stamps: [null, null, null],
    act: 0, map: null, floor: 0,
    hpMul: 1 + overtime * 0.12, dmgMul: 1 + overtime * 0.08,
    stats: { kills: 0, elites: 0, bosses: 0, cardsPlayed: 0, goldEarned: 0, rooms: 0 },
    startedAt: Date.now(),
  };
}
export function startAct(run, rng) {
  run.map = generateMap(rng, run.act);
}
export function score(run, victory) {
  const s = run.stats;
  return Math.round(
    s.rooms * 40 + s.kills * 25 + s.elites * 150 + s.bosses * 400 +
    run.gold + Math.max(0, run.hp) * 2 + (victory ? 1000 : 0) +
    run.overtime * 300);
}

export function rewardCards(rng, run, kind) {
  const n = run.relics.includes('album_page') ? 4 : 3;
  const out = [];
  const rareChance = kind === 'boss' ? 0.6 : kind === 'elite' ? 0.25 : 0.08;
  while (out.length < n) {
    const rarity = rng.weighted([
      ['rare', rareChance], ['uncommon', 0.37], ['common', 1 - rareChance - 0.37]]);
    const pool = CARD_POOL.filter(id => CARDS[id].rarity === rarity && !out.includes(id));
    if (pool.length) out.push(rng.pick(pool));
  }
  return out;
}
export function randomRelic(rng, run) {
  const pool = RELIC_IDS.filter(id => !run.relics.includes(id));
  return pool.length ? rng.pick(pool) : null;
}
export function gainRelic(run, id) {
  if (!id || run.relics.includes(id)) return;
  run.relics.push(id);
  if (id === 'reinforced_satchel') { run.maxHp += 12; run.hp = Math.min(run.maxHp, run.hp + 12); }
}
export function gainStamp(run, rng) {
  const slot = run.stamps.indexOf(null);
  if (slot < 0) return null;
  const id = rng.pick(STAMP_IDS);
  run.stamps[slot] = id;
  return id;
}
export function battleGold(rng, run, kind) {
  let g = kind === 'boss' ? rng.int(70, 95) : kind === 'elite' ? rng.int(35, 55) : rng.int(14, 26);
  if (run.relics.includes('lucky_stamp')) g = Math.round(g * 1.25);
  return g;
}

export function shopStock(rng, run) {
  const discount = run.relics.includes('parcel_scale') ? 0.8 : 1;
  const price = base => Math.round(base * discount * rng.next() * 0.3 + base * discount * 0.85);
  const cards = [];
  while (cards.length < 5) {
    const rarity = rng.weighted([['rare', 0.15], ['uncommon', 0.4], ['common', 0.45]]);
    const pool = CARD_POOL.filter(id => CARDS[id].rarity === rarity && !cards.some(c => c.id === id));
    if (!pool.length) continue;
    const id = rng.pick(pool);
    cards.push({ id, price: price(rarity === 'rare' ? 150 : rarity === 'uncommon' ? 75 : 45), sold: false });
  }
  const relicId = randomRelic(rng, run);
  return {
    cards,
    relic: relicId ? { id: relicId, price: price(160), sold: false } : null,
    stamp: { id: rng.pick(STAMP_IDS), price: price(50), sold: false },
    removePrice: price(75), removeUsed: false,
  };
}

// Mystery events: each choice mutates the run and returns a result line.
// A choice may set `cardChoice: true` to offer a 1-of-3 card reward after.
export const EVENTS = [
  { title: 'The Rooftop Postbox', art: 'mimic',
    body: 'An old postbox hums on the roof edge. Something inside is knocking — politely, in Morse.',
    choices: [
      { label: 'Open it gently', apply: (run, rng) => {
          if (rng.chance(0.6)) { const g = rng.int(40, 80); run.gold += g; return `Inside: a nest of lost coins. +${g} gold.`; }
          run.hp -= 8; return 'It bites! You wrench free, minus 8 HP and some dignity.'; } },
      { label: 'Leave a stamp and walk on', apply: run => {
          run.hp = Math.min(run.maxHp, run.hp + 10); return 'The knocking settles into a lullaby. Heal 10 HP.'; } },
    ] },
  { title: 'The Ink Merchant', art: 'thief',
    body: 'A figure in a paper mask offers a vial of midnight ink. "First taste is free, courier."',
    choices: [
      { label: 'Drink the ink (-6 HP, gain a card)', apply: run => { run.hp -= 6; return { text: 'It tastes like thunder. New routes bloom in your mind.', cardChoice: true }; } },
      { label: 'Buy a round of tea instead (30g, heal 16)', apply: run => {
          if (run.gold < 30) return 'You cannot afford the tea. The merchant shrugs.';
          run.gold -= 30; run.hp = Math.min(run.maxHp, run.hp + 16); return 'Warm, smoky, perfect. Heal 16 HP.'; } },
      { label: 'Walk away', apply: () => 'The mask watches you go. Nothing happens.' },
    ] },
  { title: 'A Letter Addressed to You', art: 'envelope',
    body: 'In a dead-end alley, an envelope bears your name in your own handwriting. It is still warm.',
    choices: [
      { label: 'Read it (upgrade a random card)', apply: (run, rng) => {
          const pool = run.deck.filter(c => !c.up);
          if (!pool.length) return 'The page is blank. Somehow that is worse.';
          const c = rng.pick(pool); c.up = true;
          return `It only says: "Trust the ${CARDS[c.id].name}." That card is upgraded.`; } },
      { label: 'Burn it unopened (+50 gold)', apply: run => { run.gold += 50; return 'Ashes drift up like tiny grey cranes. +50 gold.'; } },
    ] },
  { title: 'The Sorting Shrine', art: 'seal',
    body: 'Thousands of undelivered letters are stacked into a shrine. A bell waits to be rung.',
    choices: [
      { label: 'Ring the bell (gain a relic, -10 HP)', apply: (run, rng) => {
          run.hp -= 10; const id = randomRelic(rng, run);
          if (id) { gainRelic(run, id); return { text: 'The shrine answers with a gift.', relic: id }; }
          run.gold += 60; return 'The shrine has nothing left but coins. +60 gold.'; } },
      { label: 'Rest among the letters (heal 14)', apply: run => {
          run.hp = Math.min(run.maxHp, run.hp + 14); return 'Paper makes a surprisingly kind bed. Heal 14 HP.'; } },
    ] },
  { title: 'Paper Crane Flock', art: 'crane',
    body: 'A hundred paper cranes circle the moon, each carrying one word of a forgotten poem.',
    choices: [
      { label: 'Catch a word (gain a stamp)', apply: (run, rng) => {
          const id = gainStamp(run, rng);
          return id ? 'The word is "onward". You pocket it as a stamp.' : 'Your stamp pouch is full. The cranes circle on.'; } },
      { label: 'Race them across the roofs', apply: (run, rng) => {
          if (rng.chance(0.5)) { run.gold += 45; return 'You win by a beak! The flock pays in coins. +45 gold.'; }
          run.hp -= 7; return 'You slip on a loose tile. -7 HP, but what a view.'; } },
    ] },
  { title: 'The Sealed Door', art: 'warden',
    body: 'A door with no handle, sealed with red wax the size of a dinner plate. It smells of cinnamon.',
    choices: [
      { label: 'Break the seal (add Junk Mail, gain a rare card)', apply: (run, rng) => {
          run.deck.push({ id: 'junk_mail', up: false });
          return { text: 'Behind it: treasure and a mountain of junk mail.', cardChoice: true, rare: true }; } },
      { label: 'Knock three times and leave', apply: run => {
          run.gold += 25; return 'A coin slides out from under the door. +25 gold.'; } },
    ] },
];
