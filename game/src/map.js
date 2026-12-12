// Branching district maps: 8 rows of rooms, paths converging on the boss.
// Node types: battle, elite, event, shop, rest, boss.
export function generateMap(rng, act) {
  const rows = 8, cols = 5;
  const nodes = [];
  for (let r = 0; r < rows; r++) {
    const count = r === 0 ? rng.int(2, 3) : rng.int(3, 4);
    const used = new Set();
    const row = [];
    while (row.length < count) {
      const c = rng.int(0, cols - 1);
      if (used.has(c)) continue;
      used.add(c);
      row.push({ row: r, col: c, type: 'battle', next: [], visited: false,
        x: 0, y: 0, jitter: rng.next() });
    }
    row.sort((a, b) => a.col - b.col);
    nodes.push(row);
  }
  // Connect each node to 1-2 nodes in the next row (nearest columns).
  for (let r = 0; r < rows - 1; r++) {
    for (const n of nodes[r]) {
      const sorted = [...nodes[r + 1]].sort((a, b) =>
        Math.abs(a.col - n.col) - Math.abs(b.col - n.col));
      n.next.push(sorted[0]);
      if (sorted[1] && rng.chance(0.55)) n.next.push(sorted[1]);
    }
    // Guarantee every next-row node is reachable.
    for (const m of nodes[r + 1]) {
      if (!nodes[r].some(n => n.next.includes(m))) {
        const nearest = [...nodes[r]].sort((a, b) =>
          Math.abs(a.col - m.col) - Math.abs(b.col - m.col))[0];
        nearest.next.push(m);
      }
    }
  }
  // Assign room types with gentle pacing rules.
  for (let r = 0; r < rows; r++) {
    for (const n of nodes[r]) {
      if (r === 0) n.type = 'battle';
      else if (r === rows - 1) n.type = rng.weighted([['rest', 3], ['shop', 2], ['event', 1]]);
      else if (r === 3) n.type = rng.weighted([['event', 3], ['shop', 2], ['battle', 2], ['rest', 1]]);
      else n.type = rng.weighted([
        ['battle', 10], ['elite', r >= 2 ? 3 : 0], ['event', 3],
        ['shop', 2], ['rest', r >= 4 ? 2 : 1]]);
    }
  }
  // Ensure at least one shop and one rest per district.
  const flat = nodes.flat();
  if (!flat.some(n => n.type === 'shop')) rng.pick(nodes[4]).type = 'shop';
  if (!flat.some(n => n.type === 'rest')) rng.pick(nodes[6]).type = 'rest';
  const boss = { row: rows, col: 2, type: 'boss', next: [], visited: false, x: 0, y: 0, jitter: 0.5 };
  for (const n of nodes[rows - 1]) n.next = [boss];
  return { act, rows: nodes, boss, current: null, path: [] };
}

export function availableNodes(map) {
  if (!map.current) return map.rows[0];
  return map.current.next;
}
export const NODE_LABEL = {
  battle: 'Battle', elite: 'ELITE', event: 'Mystery', shop: 'Post Shop',
  rest: 'Rest Stop', boss: 'BOSS',
};
