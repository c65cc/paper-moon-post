// All drawing: paper-and-ink art direction. Cream paper, ink navy,
// vermilion stamp red, gold moon. Canvas only, no image assets.
import { W, H, INK, INK2, PAPER, PAPER2, RED, GOLD, MOON, TEAL, ACTS, RARITY_COLOR, clamp, lerp } from './config.js';
import { CARDS, RELICS, STAMPS } from './cards.js';
import { intentText } from './enemies.js';
import { NODE_LABEL } from './map.js';

export const PLAYER_POS = { x: 215, y: 452 };
export function enemyPos(i, count) {
  const layouts = { 1: [910], 2: [750, 1010], 3: [690, 905, 1120] };
  return { x: (layouts[count] || layouts[3])[i] || 930, y: 452 };
}

let paperTex = null;
function makePaper() {
  paperTex = document.createElement('canvas');
  paperTex.width = W; paperTex.height = H;
  const c = paperTex.getContext('2d');
  let s = 12345;
  const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  for (let i = 0; i < 2600; i++) {
    c.fillStyle = rnd() > 0.5 ? 'rgba(255,250,235,0.05)' : 'rgba(20,25,50,0.06)';
    c.fillRect(rnd() * W, rnd() * H, 2, 2);
  }
  for (let i = 0; i < 40; i++) { // paper fibres
    c.strokeStyle = 'rgba(246,236,215,0.05)';
    c.beginPath();
    const x = rnd() * W, y = rnd() * H;
    c.moveTo(x, y); c.lineTo(x + 20 + rnd() * 40, y + (rnd() - 0.5) * 8); c.stroke();
  }
}

export function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
export function text(c, str, x, y, size, color, align = 'center', weight = 'bold', font = 'Georgia, serif') {
  c.font = `${weight} ${size}px ${font}`;
  c.textAlign = align; c.textBaseline = 'middle';
  c.fillStyle = color;
  c.fillText(str, x, y);
}
function wrap(c, str, x, y, maxW, lh, size, color) {
  c.font = `${size}px Georgia, serif`;
  const words = str.split(' ');
  let line = '', yy = y;
  for (const w of words) {
    if (c.measureText(line + ' ' + w).width > maxW && line) {
      text(c, line, x, yy, size, color, 'center', 'normal'); line = w; yy += lh;
    } else line = line ? line + ' ' + w : w;
  }
  if (line) text(c, line, x, yy, size, color, 'center', 'normal');
  return yy;
}

// ---------- background: night sky, gold moon, rooftops ----------
export function drawBackdrop(c, G, actIdx) {
  const act = ACTS[clamp(actIdx, 0, 2)];
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, act.sky[0]); g.addColorStop(1, act.sky[1]);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // stars
  let s = 777;
  const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  for (let i = 0; i < 130; i++) {
    const x = rnd() * W, y = rnd() * 430, r = rnd() * 1.8 + 0.4;
    c.fillStyle = `rgba(246,236,215,${0.25 + 0.55 * Math.abs(Math.sin(G.time * 0.7 + i))})`;
    c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  }
  // the paper moon with stamp ring
  const mx = 1055, my = 128, mr = 86;
  const glow = c.createRadialGradient(mx, my, mr * 0.4, mx, my, mr * 2.4);
  glow.addColorStop(0, 'rgba(244,201,93,0.35)'); glow.addColorStop(1, 'rgba(244,201,93,0)');
  c.fillStyle = glow; c.fillRect(mx - 220, my - 220, 440, 440);
  c.fillStyle = MOON; c.beginPath(); c.arc(mx, my, mr, 0, 7); c.fill();
  c.fillStyle = 'rgba(232,169,61,0.5)';
  for (const [dx, dy, r] of [[-30, -18, 13], [22, 26, 17], [38, -34, 9], [-8, 44, 8]]) {
    c.beginPath(); c.arc(mx + dx, my + dy, r, 0, 7); c.fill();
  }
  c.strokeStyle = RED; c.lineWidth = 3; c.setLineDash([7, 6]);
  c.beginPath(); c.arc(mx, my, mr + 13, 0, 7); c.stroke(); c.setLineDash([]);
  // drifting paper cranes
  for (let i = 0; i < 5; i++) {
    const cx = ((G.time * (14 + i * 4) + i * 300) % (W + 120)) - 60;
    const cy = 90 + i * 46 + Math.sin(G.time * 1.3 + i * 2) * 9;
    drawCrane(c, cx, cy, 0.55, 'rgba(246,236,215,0.75)', Math.sin(G.time * 6 + i) * 0.25);
  }
  // rooftops silhouette
  c.fillStyle = act.roof;
  c.beginPath(); c.moveTo(0, H);
  const roofs = [[0, 520], [120, 520], [170, 472], [300, 472], [350, 528], [520, 528],
    [575, 478], [720, 478], [770, 532], [950, 532], [1010, 486], [1150, 486], [1200, 530], [1280, 530]];
  for (const [x, y] of roofs) c.lineTo(x, y);
  c.lineTo(W, H); c.closePath(); c.fill();
  // lit windows + chimneys
  let s2 = 4242;
  const rnd2 = () => { s2 = (s2 * 1103515245 + 12345) & 0x7fffffff; return s2 / 0x7fffffff; };
  for (let i = 0; i < 46; i++) {
    const x = rnd2() * W, y = 500 + rnd2() * 180;
    c.fillStyle = rnd2() > 0.35 ? 'rgba(244,201,93,0.75)' : 'rgba(246,236,215,0.18)';
    c.fillRect(x, y, 9, 12);
  }
  c.fillStyle = 'rgba(10,14,28,0.55)';
  c.fillRect(0, 648, W, 72);
  if (!paperTex) makePaper();
  c.drawImage(paperTex, 0, 0);
}
function drawCrane(c, x, y, sc, color, flap) {
  c.save(); c.translate(x, y); c.scale(sc, sc);
  c.fillStyle = color;
  c.beginPath(); // body
  c.moveTo(-26, 4); c.lineTo(10, -2); c.lineTo(30, -14); c.lineTo(16, 2); c.lineTo(26, 10); c.lineTo(-6, 8);
  c.closePath(); c.fill();
  c.beginPath(); // wing
  c.moveTo(-4, 0); c.lineTo(-16, -26 - flap * 22); c.lineTo(12, -4); c.closePath(); c.fill();
  c.restore();
}

// ---------- icons (card art + relics + nodes) ----------
export function drawIcon(c, icon, x, y, s, color = INK) {
  c.save(); c.translate(x, y); c.scale(s / 40, s / 40);
  c.strokeStyle = color; c.fillStyle = color; c.lineWidth = 3.4; c.lineCap = 'round'; c.lineJoin = 'round';
  const P = pts => { c.beginPath(); pts.forEach(([px, py], i) => i ? c.lineTo(px, py) : c.moveTo(px, py)); };
  switch (icon) {
    case 'cut': P([[-14, -14], [14, 14]]); c.stroke(); P([[14, -14], [-14, 14]]); c.stroke();
      c.beginPath(); c.arc(-15, 15, 5, 0, 7); c.stroke(); c.beginPath(); c.arc(15, 15, 5, 0, 7); c.stroke(); break;
    case 'shield': P([[0, -17], [14, -11], [14, 4], [0, 18], [-14, 4], [-14, -11], [0, -17]]); c.fill(); break;
    case 'label': P([[-15, -9], [6, -9], [16, 0], [6, 9], [-15, 9], [-15, -9]]); c.stroke();
      c.beginPath(); c.arc(-9, 0, 3.4, 0, 7); c.fill(); break;
    case 'parcel': c.strokeRect(-15, -12, 30, 25); P([[-15, -3], [15, -3]]); c.stroke(); P([[0, -12], [0, 13]]); c.stroke(); break;
    case 'stamp': c.strokeRect(-11, -16, 22, 32); c.beginPath(); c.arc(0, -2, 7, 0, 7); c.stroke();
      P([[-7, 10], [7, 10]]); c.stroke(); break;
    case 'ink': c.beginPath(); c.moveTo(0, -17); c.quadraticCurveTo(13, 2, 10, 9);
      c.quadraticCurveTo(7, 17, 0, 17); c.quadraticCurveTo(-7, 17, -10, 9);
      c.quadraticCurveTo(-13, 2, 0, -17); c.fill(); break;
    case 'swipe': for (let i = -1; i <= 1; i++) { c.beginPath(); c.arc(-4, i * 9, 17, -0.9, 0.9); c.stroke(); } break;
    case 'map': P([[-16, -12], [-5, -16], [6, -12], [16, -16], [16, 12], [6, 16], [-5, 12], [-16, 16], [-16, -12]]); c.stroke();
      P([[-5, -16], [-5, 12]]); c.stroke(); P([[6, -12], [6, 16]]); c.stroke(); break;
    case 'seal': c.beginPath(); c.arc(0, 0, 15, 0, 7); c.fill();
      c.strokeStyle = PAPER; c.lineWidth = 2.6; c.beginPath(); c.arc(0, 0, 9.5, 0, 7); c.stroke();
      text(c, '月', 0, 1, 13, PAPER); break;
    case 'boot': P([[-6, -16], [6, -16], [6, 4], [16, 10], [16, 16], [-6, 16], [-6, -16]]); c.fill(); break;
    case 'coin': c.beginPath(); c.arc(0, 0, 15, 0, 7); c.stroke(); text(c, 'G', 0, 1, 19, color); break;
    case 'pen': P([[12, -16], [16, -12], [-8, 12], [-15, 15], [-12, 8], [12, -16]]); c.fill(); break;
    case 'plane': P([[-17, 2], [17, -13], [4, 15], [0, 4], [-17, 2]]); c.stroke(); P([[0, 4], [17, -13]]); c.stroke(); break;
    case 'envelope': c.strokeRect(-17, -11, 34, 23); P([[-17, -11], [0, 4], [17, -11]]); c.stroke(); break;
    case 'chain': c.beginPath(); c.arc(-7, 0, 8, 0, 7); c.stroke(); c.beginPath(); c.arc(7, 0, 8, 0, 7); c.stroke(); break;
    case 'moon': c.beginPath(); c.arc(2, 0, 15, 0.7, 5.6); c.quadraticCurveTo(-8, 0, 2 + 15 * Math.cos(0.7), -15 * Math.sin(0.7)); c.fill(); break;
    case 'book': c.strokeRect(-13, -16, 26, 32); P([[-13, -16], [-7, -16], [-7, 16], [-13, 16]]); c.stroke(); break;
    case 'album': c.strokeRect(-15, -13, 30, 26); c.strokeRect(-9, -7, 8, 10); c.strokeRect(3, -7, 8, 10); break;
    case 'crane': drawCrane(c, 0, 2, 0.85, color, 0.2); break;
    case 'sun': c.beginPath(); c.arc(0, 0, 9, 0, 7); c.fill();
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; P([[Math.cos(a) * 13, Math.sin(a) * 13], [Math.cos(a) * 18, Math.sin(a) * 18]]); c.stroke(); } break;
    case 'storm': for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(-8 + i * 4, -9 + i * 9, 13, 0.4, 4.6); c.stroke(); } break;
    case 'junk': P([[-13, -13], [13, 13]]); c.stroke(); P([[13, -13], [-13, 13]]); c.stroke();
      c.strokeRect(-16, -16, 32, 32); break;
    case 'heart': c.beginPath(); c.moveTo(0, 15); c.bezierCurveTo(-20, 0, -12, -16, 0, -7);
      c.bezierCurveTo(12, -16, 20, 0, 0, 15); c.fill(); break;
    case 'horn': P([[-15, -4], [8, -13], [8, 13], [-15, 4], [-15, -4]]); c.fill();
      c.beginPath(); c.arc(13, 0, 6, -1.2, 1.2); c.stroke(); break;
    case 'bell': c.beginPath(); c.arc(0, 2, 13, Math.PI, 0); c.lineTo(15, 12); c.lineTo(-15, 12); c.closePath(); c.fill();
      c.beginPath(); c.arc(0, 16, 3.6, 0, 7); c.fill(); break;
    default: c.beginPath(); c.arc(0, 0, 10, 0, 7); c.fill();
  }
  c.restore();
}

// ---------- characters ----------
export function drawCourier(c, x, y, s, t, hurt = 0) {
  const bob = Math.sin(t * 2.2) * 3;
  c.save(); c.translate(x, y + bob); c.scale(s, s);
  c.fillStyle = 'rgba(0,0,0,0.35)';
  c.beginPath(); c.ellipse(0, 6 - bob, 44, 10, 0, 0, 7); c.fill();
  // scarf flowing
  c.fillStyle = RED;
  c.beginPath(); c.moveTo(-6, -96);
  c.quadraticCurveTo(-52, -88 + Math.sin(t * 3) * 7, -74, -66 + Math.sin(t * 3 + 1) * 9);
  c.quadraticCurveTo(-40, -72, -8, -80); c.closePath(); c.fill();
  // legs / boots
  c.fillStyle = INK;
  c.fillRect(-17, -44, 12, 42); c.fillRect(6, -44, 12, 42);
  c.fillStyle = '#3a2a1c'; c.fillRect(-20, -6, 19, 7); c.fillRect(4, -6, 19, 7);
  // coat
  c.fillStyle = TEAL;
  c.beginPath(); c.moveTo(-24, -102); c.lineTo(24, -102); c.lineTo(30, -36); c.lineTo(-30, -36); c.closePath(); c.fill();
  c.fillStyle = PAPER; c.fillRect(-3, -102, 6, 66);
  c.fillStyle = GOLD;
  for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(0, -88 + i * 18, 3.2, 0, 7); c.fill(); }
  // satchel full of letters
  c.fillStyle = '#8a5a33'; rr(c, 14, -72, 38, 34, 5); c.fill();
  c.fillStyle = PAPER;
  c.save(); c.translate(28, -76); c.rotate(-0.18); c.fillRect(-11, -14, 22, 15); c.restore();
  c.save(); c.translate(42, -74); c.rotate(0.22); c.fillRect(-10, -13, 20, 14); c.restore();
  c.fillStyle = RED; c.beginPath(); c.arc(33, -58, 6, 0, 7); c.fill();
  text(c, '月', 33, -57, 8, PAPER);
  // arm holding the last letter
  c.strokeStyle = TEAL; c.lineWidth = 11; c.lineCap = 'round';
  c.beginPath(); c.moveTo(20, -94); c.lineTo(48, -70); c.stroke();
  c.save(); c.translate(58, -66); c.rotate(-0.15);
  c.fillStyle = PAPER; c.fillRect(-17, -11, 34, 22);
  c.strokeStyle = INK; c.lineWidth = 1.6; c.strokeRect(-17, -11, 34, 22);
  c.beginPath(); c.moveTo(-17, -11); c.lineTo(0, 2); c.lineTo(17, -11); c.stroke();
  c.fillStyle = RED; c.beginPath(); c.arc(0, 4, 5, 0, 7); c.fill();
  c.restore();
  // head + cap
  c.fillStyle = '#f2c99a'; c.beginPath(); c.arc(0, -122, 21, 0, 7); c.fill();
  c.fillStyle = INK;
  c.beginPath(); c.arc(-7, -120, 2.6, 0, 7); c.fill();
  c.beginPath(); c.arc(9, -120, 2.6, 0, 7); c.fill();
  c.strokeStyle = INK; c.lineWidth = 2.2;
  c.beginPath(); c.arc(1, -112, 6, 0.15, Math.PI - 0.4); c.stroke();
  c.fillStyle = INK2;
  c.beginPath(); c.arc(0, -130, 22, Math.PI, 0); c.closePath(); c.fill();
  c.fillRect(-4, -134, 34, 6);
  c.fillStyle = GOLD; c.beginPath(); c.arc(0, -140, 6, 0, 7); c.fill();
  text(c, '月', 0, -139, 8, INK);
  if (hurt > 0) { c.fillStyle = `rgba(198,59,42,${hurt * 0.45})`; c.beginPath(); c.arc(0, -80, 62, 0, 7); c.fill(); }
  c.restore();
}

export function drawEnemyArt(c, art, x, y, s, t, flash = 0, seed = 0) {
  const bob = Math.sin(t * 1.8 + seed * 2.1) * 4;
  c.save(); c.translate(x, y + bob); c.scale(s, s);
  c.fillStyle = 'rgba(0,0,0,0.35)';
  c.beginPath(); c.ellipse(0, 6 - bob, 52, 11, 0, 0, 7); c.fill();
  const body = flash > 0.4 ? '#fff3e0' : INK;
  const body2 = flash > 0.4 ? '#ffe1c2' : INK2;
  const eye = (ex, ey, r = 4) => {
    c.fillStyle = '#ffd76a'; c.beginPath(); c.arc(ex, ey, r, 0, 7); c.fill();
    c.fillStyle = INK; c.beginPath(); c.arc(ex, ey, r * 0.45, 0, 7); c.fill();
  };
  c.lineJoin = 'round'; c.lineCap = 'round';
  switch (art) {
    case 'crane': {
      c.fillStyle = PAPER;
      const flap = Math.sin(t * 7 + seed) * 16;
      c.beginPath(); c.moveTo(-8, -52); c.lineTo(-58, -96 - flap); c.lineTo(6, -66); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(6, -56); c.lineTo(44, -104 - flap); c.lineTo(20, -58); c.closePath();
      c.fillStyle = PAPER2; c.fill();
      c.fillStyle = PAPER;
      c.beginPath(); c.moveTo(-46, -34); c.lineTo(18, -58); c.lineTo(52, -78); c.lineTo(30, -44); c.lineTo(44, -26); c.lineTo(-12, -30); c.closePath(); c.fill();
      c.fillStyle = RED; c.beginPath(); c.arc(38, -70, 5, 0, 7); c.fill();
      eye(30, -62, 3.4);
      break; }
    case 'sprite': { // envelope gremlin
      c.fillStyle = PAPER; rr(c, -46, -96, 92, 66, 6); c.fill();
      c.strokeStyle = INK; c.lineWidth = 3; rr(c, -46, -96, 92, 66, 6); c.stroke();
      c.beginPath(); c.moveTo(-46, -96); c.lineTo(0, -58); c.lineTo(46, -96); c.stroke();
      c.fillStyle = RED; c.fillRect(26, -90, 15, 19);
      text(c, 'AD', 33, -80, 9, PAPER);
      eye(-16, -46, 5); eye(12, -46, 5);
      c.strokeStyle = INK; c.lineWidth = 3;
      c.beginPath(); c.arc(-2, -34, 10, 0.2, Math.PI - 0.2); c.stroke();
      c.strokeStyle = body; c.lineWidth = 8;
      c.beginPath(); c.moveTo(-20, -30); c.lineTo(-30, -4); c.stroke();
      c.beginPath(); c.moveTo(18, -30); c.lineTo(30, -4); c.stroke();
      break; }
    case 'blot': {
      c.fillStyle = body;
      c.beginPath();
      for (let i = 0; i <= 10; i++) {
        const a = i / 10 * Math.PI * 2;
        const r = 46 + Math.sin(a * 3 + t * 2 + seed) * 9;
        const px = Math.cos(a) * r, py = -52 + Math.sin(a) * r * 0.92;
        i ? c.lineTo(px, py) : c.moveTo(px, py);
      }
      c.closePath(); c.fill();
      c.fillStyle = body2;
      c.beginPath(); c.arc(-34, -14, 10, 0, 7); c.fill();
      c.beginPath(); c.arc(30, -8, 8, 0, 7); c.fill();
      eye(-15, -60, 6); eye(15, -60, 6);
      c.fillStyle = PAPER;
      for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-15 + i * 10, -38); c.lineTo(-10 + i * 10, -28); c.lineTo(-5 + i * 10, -38); c.fill(); }
      break; }
    case 'golem': case 'parcel_boss': {
      const big = art === 'parcel_boss';
      c.fillStyle = '#a9743f'; rr(c, -52, -118, 104, 104, 8); c.fill();
      c.fillStyle = '#8a5a33'; rr(c, -52, -118, 104, 26, 8); c.fill();
      c.strokeStyle = '#6e4525'; c.lineWidth = 5;
      c.beginPath(); c.moveTo(0, -118); c.lineTo(0, -14); c.stroke();
      c.beginPath(); c.moveTo(-52, -66); c.lineTo(52, -66); c.stroke();
      c.fillStyle = PAPER; rr(c, -34, -104, 42, 30, 3); c.fill();
      text(c, big ? 'RETURN?' : 'FRAGILE', -13, -89, big ? 11 : 10, RED);
      eye(24, -88, 6); eye(24, -58, 5);
      c.strokeStyle = '#8a5a33'; c.lineWidth = 17;
      c.beginPath(); c.moveTo(-52, -92); c.lineTo(-78, -44 + Math.sin(t * 2 + seed) * 6); c.stroke();
      c.beginPath(); c.moveTo(52, -92); c.lineTo(78, -44 - Math.sin(t * 2 + seed) * 6); c.stroke();
      c.fillStyle = '#6e4525'; c.fillRect(-40, -16, 26, 16); c.fillRect(14, -16, 26, 16);
      if (big) { c.fillStyle = RED; c.beginPath(); c.arc(0, -132, 17, 0, 7); c.fill(); text(c, '封', 0, -131, 17, PAPER); }
      break; }
    case 'thief': {
      c.fillStyle = body;
      c.beginPath(); c.moveTo(-34, 0); c.quadraticCurveTo(-40, -104, 0, -124);
      c.quadraticCurveTo(40, -104, 34, 0); c.closePath(); c.fill();
      c.fillStyle = '#0e1626'; c.beginPath(); c.ellipse(0, -96, 21, 25, 0, 0, 7); c.fill();
      eye(-8, -98, 4); eye(9, -98, 4);
      c.fillStyle = PAPER; c.save(); c.translate(36, -52); c.rotate(0.3); c.fillRect(-16, -10, 32, 20); c.restore();
      c.strokeStyle = body; c.lineWidth = 11;
      c.beginPath(); c.moveTo(24, -72); c.lineTo(42, -54); c.stroke();
      c.fillStyle = RED; c.fillRect(-30, -30, 60, 7);
      break; }
    case 'mimic': {
      c.fillStyle = RED; rr(c, -42, -122, 84, 112, 26); c.fill();
      c.fillStyle = '#a52e20'; rr(c, -42, -122, 84, 34, 26); c.fill();
      c.fillStyle = INK; rr(c, -30, -104, 60, 13, 6); c.fill(); // mouth slot
      c.fillStyle = PAPER;
      for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(-26 + i * 13, -91); c.lineTo(-20 + i * 13, -80); c.lineTo(-14 + i * 13, -91); c.fill(); }
      eye(-17, -66, 6); eye(17, -66, 6);
      c.fillStyle = PAPER; rr(c, -24, -50, 48, 26, 3); c.fill();
      text(c, 'POST', 0, -37, 15, INK);
      c.strokeStyle = '#a52e20'; c.lineWidth = 12;
      c.beginPath(); c.moveTo(-42, -70); c.lineTo(-66, -34); c.stroke();
      c.beginPath(); c.moveTo(42, -70); c.lineTo(66, -34); c.stroke();
      break; }
    case 'serpent': {
      c.strokeStyle = TEAL; c.lineWidth = 26;
      c.beginPath(); c.moveTo(-56, -6);
      c.bezierCurveTo(-20, -34, 34, -18, 22, -58);
      c.bezierCurveTo(14, -86, -16, -92, -4, -118); c.stroke();
      c.strokeStyle = RED; c.lineWidth = 7; c.setLineDash([12, 16]);
      c.beginPath(); c.moveTo(-56, -6);
      c.bezierCurveTo(-20, -34, 34, -18, 22, -58);
      c.bezierCurveTo(14, -86, -16, -92, -4, -118); c.stroke(); c.setLineDash([]);
      c.fillStyle = TEAL; c.beginPath(); c.ellipse(2, -122, 24, 17, -0.2, 0, 7); c.fill();
      eye(-4, -128, 4.5);
      c.strokeStyle = RED; c.lineWidth = 3.4;
      c.beginPath(); c.moveTo(-20, -116); c.lineTo(-36, -110); c.stroke();
      c.beginPath(); c.moveTo(-36, -110); c.lineTo(-43, -116); c.moveTo(-36, -110); c.lineTo(-42, -103); c.stroke();
      c.fillStyle = PAPER; c.save(); c.translate(34, -34); c.rotate(-0.4); c.fillRect(-15, -9, 30, 18); c.restore();
      break; }
    case 'hound': {
      c.fillStyle = body;
      c.beginPath(); c.ellipse(0, -52, 52, 30, 0, 0, 7); c.fill();
      c.beginPath(); c.ellipse(-48, -76, 24, 19, -0.3, 0, 7); c.fill();
      c.beginPath(); c.moveTo(-62, -90); c.lineTo(-56, -118); c.lineTo(-42, -94); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(-38, -92); c.lineTo(-26, -116); c.lineTo(-20, -88); c.closePath(); c.fill();
      c.strokeStyle = body; c.lineWidth = 10;
      for (const lx of [-34, -14, 22, 40]) { c.beginPath(); c.moveTo(lx, -32); c.lineTo(lx, -2); c.stroke(); }
      c.lineWidth = 8; c.beginPath(); c.moveTo(50, -62);
      c.quadraticCurveTo(78, -84 + Math.sin(t * 8 + seed) * 8, 84, -58); c.stroke();
      eye(-54, -80, 4.4);
      c.fillStyle = RED; c.fillRect(-44, -64, 26, 8);
      c.fillStyle = GOLD; c.beginPath(); c.arc(-31, -50, 5, 0, 7); c.fill();
      c.fillStyle = PAPER; c.save(); c.translate(-66, -62); c.rotate(0.25); c.fillRect(-14, -8, 28, 16); c.restore();
      break; }
    case 'knight': {
      c.fillStyle = body2;
      c.beginPath(); c.moveTo(-32, 0); c.lineTo(-36, -92); c.lineTo(36, -92); c.lineTo(32, 0); c.closePath(); c.fill();
      c.fillStyle = '#93a5c4'; rr(c, -24, -140, 48, 52, 12); c.fill();
      c.fillStyle = INK; c.fillRect(-18, -118, 36, 7);
      eye(-8, -114, 3.4); eye(9, -114, 3.4);
      c.fillStyle = RED;
      c.beginPath(); c.moveTo(0, -140); c.quadraticCurveTo(30, -158 + Math.sin(t * 3) * 5, 46, -132);
      c.quadraticCurveTo(22, -130, 0, -128); c.closePath(); c.fill();
      c.fillStyle = PAPER; rr(c, -58, -96, 34, 58, 6); c.fill();
      c.strokeStyle = RED; c.lineWidth = 3; rr(c, -58, -96, 34, 58, 6); c.stroke();
      text(c, '✉', -41, -72, 22, RED);
      text(c, 'NO', -41, -48, 12, INK);
      c.strokeStyle = '#c9d4e8'; c.lineWidth = 7;
      c.beginPath(); c.moveTo(38, -84); c.lineTo(72, -128); c.stroke();
      c.strokeStyle = GOLD; c.lineWidth = 5;
      c.beginPath(); c.moveTo(30, -92); c.lineTo(46, -76); c.stroke();
      break; }
    case 'warden': {
      c.fillStyle = body;
      c.beginPath(); c.moveTo(-40, 0); c.quadraticCurveTo(-46, -96, 0, -108);
      c.quadraticCurveTo(46, -96, 40, 0); c.closePath(); c.fill();
      c.fillStyle = RED; c.beginPath(); c.arc(0, -128, 34, 0, 7); c.fill();
      c.strokeStyle = PAPER; c.lineWidth = 3;
      c.beginPath(); c.arc(0, -128, 25, 0, 7); c.stroke();
      text(c, '封', 0, -127, 30, PAPER);
      eye(-13, -84, 5); eye(13, -84, 5);
      c.strokeStyle = body; c.lineWidth = 13;
      c.beginPath(); c.moveTo(-36, -70); c.lineTo(-64, -30); c.stroke();
      c.beginPath(); c.moveTo(36, -70); c.lineTo(64, -30); c.stroke();
      c.fillStyle = GOLD; c.fillRect(-28, -34, 56, 8);
      break; }
    case 'herald': {
      c.fillStyle = '#4a3560';
      c.beginPath(); c.moveTo(-32, 0); c.quadraticCurveTo(-38, -100, 0, -118);
      c.quadraticCurveTo(38, -100, 32, 0); c.closePath(); c.fill();
      c.fillStyle = PAPER; c.beginPath(); c.ellipse(0, -104, 19, 23, 0, 0, 7); c.fill();
      c.fillStyle = INK;
      c.beginPath(); c.ellipse(-7, -108, 4, 6, 0, 0, 7); c.fill();
      c.beginPath(); c.ellipse(8, -108, 4, 6, 0, 0, 7); c.fill();
      c.beginPath(); c.ellipse(0, -90, 5, 7, 0, 0, 7); c.fill();
      // posthorn
      c.strokeStyle = GOLD; c.lineWidth = 7;
      c.beginPath(); c.arc(38, -78, 20, 0.6, 5.4); c.stroke();
      c.fillStyle = GOLD;
      c.beginPath(); c.moveTo(52, -96); c.lineTo(76, -108); c.lineTo(76, -80); c.closePath(); c.fill();
      c.fillStyle = 'rgba(246,236,215,0.85)';
      for (let i = 0; i < 3; i++) {
        const a = t * 1.4 + i * 2.1;
        c.save(); c.translate(Math.cos(a) * 52, -70 + Math.sin(a) * 26); c.rotate(a * 0.4);
        c.fillRect(-11, -7, 22, 14); c.restore();
      }
      break; }
    case 'ghost': {
      c.fillStyle = 'rgba(220,230,250,0.88)';
      c.beginPath(); c.moveTo(-36, -8);
      c.quadraticCurveTo(-42, -104, 0, -122);
      c.quadraticCurveTo(42, -104, 36, -8);
      for (let i = 0; i < 4; i++) c.quadraticCurveTo(27 - i * 18, -22 + Math.sin(t * 4 + i) * 5, 18 - i * 18, -8);
      c.closePath(); c.fill();
      c.fillStyle = INK;
      c.beginPath(); c.ellipse(-13, -88, 5.5, 8, 0, 0, 7); c.fill();
      c.beginPath(); c.ellipse(13, -88, 5.5, 8, 0, 0, 7); c.fill();
      c.beginPath(); c.ellipse(0, -64, 7, 10, 0, 0, 7); c.fill();
      c.fillStyle = PAPER; c.save(); c.translate(0, -38); c.rotate(Math.sin(t * 2) * 0.12);
      c.fillRect(-19, -12, 38, 24); c.strokeStyle = INK; c.lineWidth = 2; c.strokeRect(-19, -12, 38, 24);
      c.fillStyle = RED; c.beginPath(); c.arc(0, 3, 5.5, 0, 7); c.fill(); c.restore();
      break; }
    case 'engine': {
      c.fillStyle = '#3d4a6b'; rr(c, -66, -136, 132, 122, 12); c.fill();
      c.fillStyle = INK; rr(c, -50, -120, 100, 44, 8); c.fill();
      eye(-24, -98, 8); eye(24, -98, 8);
      c.fillStyle = PAPER;
      for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(-42 + i * 17, -76); c.lineTo(-34 + i * 17, -62); c.lineTo(-26 + i * 17, -76); c.fill(); }
      // gears
      for (const [gx, gy, gr, dir] of [[-44, -40, 21, 1], [6, -34, 26, -1], [50, -44, 17, 1]]) {
        c.save(); c.translate(gx, gy); c.rotate(t * dir * 0.9);
        c.fillStyle = GOLD;
        for (let i = 0; i < 8; i++) { c.rotate(Math.PI / 4); c.fillRect(-4, -gr - 6, 8, 12); }
        c.beginPath(); c.arc(0, 0, gr, 0, 7); c.fill();
        c.fillStyle = '#3d4a6b'; c.beginPath(); c.arc(0, 0, gr * 0.42, 0, 7); c.fill();
        c.restore();
      }
      c.strokeStyle = '#3d4a6b'; c.lineWidth = 16;
      c.beginPath(); c.moveTo(-66, -96); c.lineTo(-96, -50); c.stroke();
      c.beginPath(); c.moveTo(66, -96); c.lineTo(96, -50); c.stroke();
      c.fillStyle = RED; c.fillRect(-66, -148, 132, 14);
      text(c, 'SORT · STAMP · SHRED', 0, -141, 12, PAPER);
      break; }
    case 'king': {
      c.fillStyle = '#241a38';
      c.beginPath(); c.moveTo(-52, 0); c.quadraticCurveTo(-60, -128, 0, -142);
      c.quadraticCurveTo(60, -128, 52, 0); c.closePath(); c.fill();
      c.strokeStyle = GOLD; c.lineWidth = 4;
      c.beginPath(); c.moveTo(-52, -6); c.quadraticCurveTo(0, 8, 52, -6); c.stroke();
      // crown of stamps
      c.fillStyle = GOLD;
      c.beginPath();
      c.moveTo(-34, -158); c.lineTo(-34, -188); c.lineTo(-17, -168); c.lineTo(0, -196);
      c.lineTo(17, -168); c.lineTo(34, -188); c.lineTo(34, -158); c.closePath(); c.fill();
      c.fillStyle = RED;
      for (const cx of [-20, 0, 20]) { c.beginPath(); c.arc(cx, -166, 5, 0, 7); c.fill(); }
      c.fillStyle = PAPER; c.beginPath(); c.ellipse(0, -128, 27, 31, 0, 0, 7); c.fill();
      c.fillStyle = INK;
      c.beginPath(); c.ellipse(-10, -134, 5, 8, 0, 0, 7); c.fill();
      c.beginPath(); c.ellipse(11, -134, 5, 8, 0, 0, 7); c.fill();
      c.strokeStyle = INK; c.lineWidth = 3;
      c.beginPath(); c.arc(0, -106, 11, Math.PI + 0.3, -0.3); c.stroke();
      // scepter: giant stamp
      c.strokeStyle = '#8a5a33'; c.lineWidth = 9;
      c.beginPath(); c.moveTo(48, -70); c.lineTo(78, -128); c.stroke();
      c.fillStyle = RED; rr(c, 56, -168, 46, 44, 6); c.fill();
      text(c, '王', 79, -145, 30, PAPER);
      c.fillStyle = PAPER;
      for (let i = 0; i < 4; i++) {
        const a = t * 0.9 + i * 1.7;
        c.save(); c.translate(Math.cos(a) * 74, -84 + Math.sin(a) * 40); c.rotate(a * 0.5);
        c.globalAlpha = 0.75; c.fillRect(-13, -8, 26, 16); c.globalAlpha = 1; c.restore();
      }
      break; }
    default: {
      c.fillStyle = body; c.beginPath(); c.arc(0, -60, 46, 0, 7); c.fill(); eye(-14, -66, 5); eye(14, -66, 5);
    }
  }
  c.restore();
}

// ---------- cards ----------
export function drawCard(c, card, x, y, w, opts = {}) {
  const def = CARDS[card.id];
  const h = w * 1.42;
  c.save(); c.translate(x, y); c.rotate(opts.rot || 0);
  if (opts.shadow !== false) {
    c.fillStyle = 'rgba(5,8,18,0.45)';
    rr(c, -w / 2 + 4, -h / 2 + 7, w, h, 12); c.fill();
  }
  const grad = c.createLinearGradient(0, -h / 2, 0, h / 2);
  if (def.rarity === 'status') { grad.addColorStop(0, '#cfc8b8'); grad.addColorStop(1, '#a89f8a'); }
  else { grad.addColorStop(0, '#fbf3df'); grad.addColorStop(1, '#efdfc0'); }
  c.fillStyle = grad; rr(c, -w / 2, -h / 2, w, h, 12); c.fill();
  c.strokeStyle = opts.glow ? GOLD : INK; c.lineWidth = opts.glow ? 4 : 2.6;
  rr(c, -w / 2, -h / 2, w, h, 12); c.stroke();
  c.strokeStyle = RARITY_COLOR[def.rarity]; c.lineWidth = 2;
  rr(c, -w / 2 + 5, -h / 2 + 5, w - 10, h - 10, 9); c.stroke();
  // art window
  const aw = w - 22, ah = h * 0.34;
  const ag = c.createLinearGradient(0, -h / 2 + 34, 0, -h / 2 + 34 + ah);
  ag.addColorStop(0, INK2); ag.addColorStop(1, '#101c36');
  c.fillStyle = ag; rr(c, -aw / 2, -h / 2 + 36, aw, ah, 7); c.fill();
  c.fillStyle = MOON; c.beginPath(); c.arc(aw / 2 - 17, -h / 2 + 52, 10, 0, 7); c.fill();
  drawIcon(c, def.icon, 0, -h / 2 + 36 + ah / 2 + 2, w * 0.42, PAPER);
  if (def.sealed) {
    c.fillStyle = RED; c.beginPath(); c.arc(aw / 2 - 4, -h / 2 + 40 + ah, 13, 0, 7); c.fill();
    text(c, '封', aw / 2 - 4, -h / 2 + 41 + ah, 14, PAPER);
  }
  // name
  const nameSize = w * (def.name.length > 15 ? 0.08 : def.name.length > 11 ? 0.092 : 0.104);
  text(c, def.name + (card.up ? '+' : ''), 11, -h / 2 + 19, nameSize, card.up ? TEAL : INK);
  // cost orb
  if (def.cost >= 0) {
    const playable = opts.playable !== false;
    c.fillStyle = playable ? RED : '#8a7a6a';
    c.beginPath(); c.arc(-w / 2 + 17, -h / 2 + 17, 15, 0, 7); c.fill();
    c.strokeStyle = PAPER; c.lineWidth = 2.4; c.beginPath(); c.arc(-w / 2 + 17, -h / 2 + 17, 15, 0, 7); c.stroke();
    text(c, String(def.cost), -w / 2 + 17, -h / 2 + 18, 19, PAPER);
  }
  // type ribbon
  const typeLabel = def.type.toUpperCase() + (def.delivery ? ' · DELIVERY' : '') + (def.sealed ? ' · SEALED' : '');
  c.fillStyle = def.type === 'attack' ? RED : def.type === 'power' ? '#5b3a63' : TEAL;
  if (def.rarity === 'status') c.fillStyle = '#6b6b6b';
  rr(c, -w / 2 + 10, -h / 2 + 40 + ah, w - 20, 17, 8); c.fill();
  text(c, typeLabel, 0, -h / 2 + 49 + ah, Math.min(11.5, (w - 24) / (typeLabel.length * 0.6)), PAPER);
  // rules text
  wrap(c, def.text(card.up), 0, -h / 2 + 72 + ah, w - 24, w * 0.105, w * 0.092, INK);
  // rarity gem
  c.fillStyle = RARITY_COLOR[def.rarity];
  c.save(); c.translate(0, h / 2 - 13); c.rotate(Math.PI / 4); c.fillRect(-5, -5, 10, 10); c.restore();
  if (opts.dim) { c.fillStyle = 'rgba(20,24,40,0.45)'; rr(c, -w / 2, -h / 2, w, h, 12); c.fill(); }
  c.restore();
  return h;
}

export function handLayout(G) {
  const combat = G.combat;
  if (!combat) return [];
  const n = combat.hand.length;
  const spacing = n <= 5 ? 122 : n <= 7 ? 104 : 86;
  const cx = W / 2 + 30;
  return combat.hand.map((card, i) => {
    const off = i - (n - 1) / 2;
    return {
      card, i,
      x: cx + off * spacing,
      y: 604 + Math.abs(off) * 8,
      rot: off * 0.055,
      w: 134,
    };
  });
}

// ---------- shared UI ----------
export function button(G, c, x, y, w, h, label, action, opts = {}) {
  const hover = G.mouse.x >= x && G.mouse.x <= x + w && G.mouse.y >= y && G.mouse.y <= y + h;
  G.buttons.push({ x, y, w, h, action, data: opts.data, disabled: opts.disabled });
  c.save();
  c.fillStyle = 'rgba(5,8,18,0.4)'; rr(c, x + 3, y + 5, w, h, 10); c.fill();
  c.fillStyle = opts.disabled ? '#6a7085' : hover ? '#fff6e0' : PAPER;
  rr(c, x, y, w, h, 10); c.fill();
  c.strokeStyle = opts.accent || RED; c.lineWidth = hover && !opts.disabled ? 3.4 : 2.4;
  rr(c, x, y, w, h, 10); c.stroke();
  text(c, label, x + w / 2, y + h / 2 + 1, opts.size || 19, opts.disabled ? '#3c4257' : INK);
  c.restore();
  return hover;
}

export function drawTopBar(G, c) {
  const run = G.run;
  c.fillStyle = 'rgba(10,15,30,0.72)'; c.fillRect(0, 0, W, 54);
  c.fillStyle = 'rgba(244,201,93,0.5)'; c.fillRect(0, 54, W, 2);
  drawCourierMini(c, 34, 28);
  text(c, 'PAPER MOON POST', 58, 28, 17, PAPER, 'left');
  if (run) {
    drawIcon(c, 'heart', 262, 27, 30, RED);
    text(c, `${Math.max(0, run.hp)}/${run.maxHp}`, 284, 28, 19, PAPER, 'left');
    // hp bar
    c.fillStyle = 'rgba(246,236,215,0.22)'; rr(c, 284, 40, 100, 7, 3); c.fill();
    c.fillStyle = run.hp / run.maxHp > 0.3 ? TEAL : RED;
    rr(c, 284, 40, 100 * clamp(run.hp / run.maxHp, 0, 1), 7, 3); c.fill();
    drawIcon(c, 'coin', 414, 27, 30, GOLD);
    text(c, String(run.gold), 436, 28, 19, PAPER, 'left');
    text(c, `${ACTS[run.act].name} · Room ${run.floor}`, 652, 28, 15.5, 'rgba(246,236,215,0.9)');
    // relics
    run.relics.slice(0, 6).forEach((id, i) => {
      const x = 862 + i * 37;
      c.fillStyle = 'rgba(246,236,215,0.14)';
      c.beginPath(); c.arc(x, 27, 17, 0, 7); c.fill();
      drawIcon(c, RELICS[id].icon, x, 27, 27, GOLD);
      if (Math.hypot(G.mouse.x - x, G.mouse.y - 27) < 18) G.tooltip = RELICS[id].name + ' — ' + RELICS[id].text;
    });
  }
  // utility buttons
  const util = [
    ['deck', 'Deck', 1092], ['help', '?', 1162], ['mute', G.audio.muted ? '♪̸' : '♪', 1200], ['pause', 'II', 1238],
  ];
  if (!run) util.splice(0, 1);
  for (const [action, label, x] of util) {
    const wdt = action === 'deck' ? 64 : 32;
    const hover = G.mouse.x >= x && G.mouse.x <= x + wdt && G.mouse.y >= 10 && G.mouse.y <= 44;
    G.buttons.push({ x, y: 10, w: wdt, h: 34, action });
    c.fillStyle = hover ? 'rgba(246,236,215,0.3)' : 'rgba(246,236,215,0.13)';
    rr(c, x, 10, wdt, 34, 8); c.fill();
    text(c, label, x + wdt / 2, 28, 16, PAPER);
  }
}
function drawCourierMini(c, x, y) {
  c.fillStyle = MOON; c.beginPath(); c.arc(x, y, 17, 0, 7); c.fill();
  c.fillStyle = RED; c.beginPath(); c.arc(x + 6, y + 6, 8, 0, 7); c.fill();
  text(c, '月', x + 6, y + 7, 9, PAPER);
  drawCrane(c, x - 4, y - 3, 0.42, INK, 0.1);
}

export function drawStamps(G, c, x, y) {
  const run = G.run;
  run.stamps.forEach((id, i) => {
    const sx = x + i * 56;
    c.fillStyle = id ? PAPER : 'rgba(246,236,215,0.14)';
    rr(c, sx, y, 48, 48, 8); c.fill();
    c.strokeStyle = id ? RED : 'rgba(246,236,215,0.4)';
    c.lineWidth = 2; c.setLineDash(id ? [] : [5, 4]);
    rr(c, sx, y, 48, 48, 8); c.stroke(); c.setLineDash([]);
    if (id) {
      drawIcon(c, STAMPS[id].icon, sx + 24, y + 24, 36, INK);
      G.buttons.push({ x: sx, y, w: 48, h: 48, action: 'stamp', data: i });
      if (G.mouse.x >= sx && G.mouse.x <= sx + 48 && G.mouse.y >= y && G.mouse.y <= y + 48) {
        G.tooltip = STAMPS[id].name + ' — ' + STAMPS[id].text + ' (click to use)';
      }
    }
  });
  text(c, 'STAMPS', x + 80, y - 12, 12, 'rgba(246,236,215,0.75)');
}

export function drawFloaters(G, c) {
  for (const f of G.floaters) {
    const a = clamp(1 - f.t / f.life, 0, 1);
    c.save(); c.globalAlpha = a;
    c.font = `bold ${f.size}px Georgia, serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 4; c.strokeStyle = 'rgba(10,14,28,0.85)';
    const y = f.y - f.t * 46;
    c.strokeText(f.text, f.x, y);
    c.fillStyle = f.color; c.fillText(f.text, f.x, y);
    c.restore();
  }
  for (const p of G.particles) {
    const a = clamp(1 - p.t / p.life, 0, 1);
    c.save(); c.globalAlpha = a; c.translate(p.x, p.y); c.rotate(p.rot);
    c.fillStyle = p.color;
    if (p.shape === 'paper') c.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
    else { c.beginPath(); c.arc(0, 0, p.size / 2, 0, 7); c.fill(); }
    c.restore();
  }
  if (G.banner && G.time < G.banner.until) {
    const remain = G.banner.until - G.time;
    const a = clamp(Math.min(remain, 0.35) / 0.35, 0, 1);
    c.save(); c.globalAlpha = a;
    c.fillStyle = 'rgba(10,15,30,0.55)';
    const wdt = Math.max(340, G.banner.text.length * 17);
    rr(c, W / 2 - wdt / 2, 140, wdt, 52, 12); c.fill();
    text(c, G.banner.text, W / 2, 167, 27, PAPER);
    c.restore();
  }
  if (G.tooltip) {
    c.font = '15px Georgia, serif';
    const wdt = Math.min(430, c.measureText(G.tooltip).width + 26);
    const x = clamp(G.mouse.x + 16, 8, W - wdt - 8);
    const y = clamp(G.mouse.y + 22, 60, H - 70);
    c.fillStyle = 'rgba(246,236,215,0.97)'; rr(c, x, y, wdt, 44, 9); c.fill();
    c.strokeStyle = INK; c.lineWidth = 2; rr(c, x, y, wdt, 44, 9); c.stroke();
    wrap(c, G.tooltip, x + wdt / 2, y + 15, wdt - 20, 17, 14.5, INK);
  }
}

export function statusChips(c, st, x, y, isPlayer = false) {
  const chips = [];
  if (st.addressed) chips.push(['ADDRESSED', RED]);
  if (st.vulnerable) chips.push([`VULN ${st.vulnerable}`, '#b3541e']);
  if (st.weak) chips.push([`WEAK ${st.weak}`, '#5b6b8c']);
  if (st.ink) chips.push([`INK ${st.ink}`, '#20242e']);
  if (st.strength) chips.push([`STR +${st.strength}`, '#7a4a12']);
  if (st.frail) chips.push([`FRAIL ${st.frail}`, '#6b5b7a']);
  let cx = clamp(x - (chips.length * 86) / 2, 6, W - chips.length * 86 - 6);
  for (const [label, color] of chips) {
    c.fillStyle = color; rr(c, cx, y, 80, 21, 10); c.fill();
    text(c, label, cx + 40, y + 11, 11.5, PAPER);
    cx += 86;
  }
  return chips.length;
}

export function drawIntent(c, e, x, y, t) {
  const m = e.intent; if (!m) return;
  const bob = Math.sin(t * 2.6 + x) * 3;
  const iy = y + bob;
  c.fillStyle = 'rgba(246,236,215,0.96)';
  rr(c, x - 52, iy - 26, 104, 46, 14); c.fill();
  c.beginPath(); c.moveTo(x - 9, iy + 19); c.lineTo(x + 9, iy + 19); c.lineTo(x, iy + 32); c.closePath(); c.fill();
  c.strokeStyle = m.kind === 'attack' || m.kind === 'multi' ? RED : INK2; c.lineWidth = 2.6;
  rr(c, x - 52, iy - 26, 104, 46, 14); c.stroke();
  const icon = { attack: 'cut', multi: 'swipe', block: 'shield', buff: 'sun', debuff: 'ink', junk: 'junk', heal: 'heart' }[m.kind] || 'junk';
  drawIcon(c, icon, x - 28, iy - 3, 34, m.kind === 'attack' || m.kind === 'multi' ? RED : INK);
  const it = intentText(e);
  text(c, it, x + 20, iy - 3, it.length > 4 ? 14.5 : 19, m.kind === 'attack' || m.kind === 'multi' ? RED : INK);
  text(c, 'INTENT', x, iy - 38, 10.5, 'rgba(246,236,215,0.8)');
}

export function hpBar(c, x, y, w, hp, maxHp, block) {
  c.fillStyle = 'rgba(8,11,22,0.75)'; rr(c, x - w / 2 - 3, y - 3, w + 6, 24, 8); c.fill();
  c.fillStyle = 'rgba(246,236,215,0.2)'; rr(c, x - w / 2, y, w, 18, 6); c.fill();
  const frac = clamp(hp / maxHp, 0, 1);
  c.fillStyle = frac > 0.45 ? TEAL : frac > 0.22 ? GOLD : RED;
  if (frac > 0) { rr(c, x - w / 2, y, Math.max(14, w * frac), 18, 6); c.fill(); }
  text(c, `${Math.max(0, hp)} / ${maxHp}`, x, y + 10, 14.5, PAPER);
  if (block > 0) {
    c.fillStyle = INK2; c.beginPath(); c.arc(x - w / 2 - 16, y + 9, 15, 0, 7); c.fill();
    c.strokeStyle = PAPER; c.lineWidth = 2; c.beginPath(); c.arc(x - w / 2 - 16, y + 9, 15, 0, 7); c.stroke();
    text(c, String(block), x - w / 2 - 16, y + 10, 15, PAPER);
  }
}
export { wrap, lerp };
export const NODE_ICON = { battle: 'cut', elite: 'sun', event: 'moon', shop: 'coin', rest: 'heart', boss: 'seal' };
export { NODE_LABEL };
