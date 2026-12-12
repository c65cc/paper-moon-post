// Paper Moon Post — shared constants and the paper-and-ink palette.
export const W = 1280, H = 720;
export const INK = '#1d2a4a', INK2 = '#2c3e66', PAPER = '#f6ecd7', PAPER2 = '#efe0c3';
export const RED = '#c63b2a', GOLD = '#e8a93d', MOON = '#f4c95d', TEAL = '#2e7d74';
export const PLUM = '#5b3a63', SKY1 = '#16233f', SKY2 = '#24365e';
export const ACTS = [
  { name: 'District I — Rooftop Rows', sky: ['#101c36', '#2a3f6e'], roof: '#1b2a4d', accent: GOLD },
  { name: 'District II — The Sorting Yards', sky: ['#1d1838', '#4a3560'], roof: '#2a2145', accent: '#e07a5f' },
  { name: 'District III — Dead Letter Depths', sky: ['#0c1226', '#33222e'], roof: '#181226', accent: RED },
];
export const RARITY_COLOR = { starter: '#8a7a5c', common: '#7d8aa5', uncommon: TEAL, rare: GOLD, status: '#6b6b6b' };
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
