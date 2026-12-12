// Seeded RNG (mulberry32) so every run is reproducible from its seed.
export function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export class Rng {
  constructor(seed) { this.s = typeof seed === 'string' ? hashSeed(seed) : (seed >>> 0) || 1; }
  next() {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  int(a, b) { return a + Math.floor(this.next() * (b - a + 1)); }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
  chance(p) { return this.next() < p; }
  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  weighted(pairs) { // [[value, weight], ...]
    let total = 0; for (const [, w] of pairs) total += w;
    let r = this.next() * total;
    for (const [v, w] of pairs) { r -= w; if (r <= 0) return v; }
    return pairs[pairs.length - 1][0];
  }
}
export function randomSeedWord(rng) {
  const a = ['MOON', 'PAPER', 'POST', 'DAWN', 'INK', 'STAMP', 'ROUTE', 'LETTER', 'NIGHT', 'SEAL'];
  const b = ['FOX', 'CRANE', 'BELL', 'MAP', 'KEY', 'STAR', 'WING', 'ROAD', 'SONG', 'GATE'];
  return rng.pick(a) + '-' + rng.pick(b) + '-' + rng.int(10, 99);
}
