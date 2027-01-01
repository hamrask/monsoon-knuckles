// Flat painted pictures: trees, houses, signs, and the front and back of every vehicle.
// Each one is drawn once in metres (0,0 is the middle of the bottom edge, up is negative y),
// then kept as a small stack of images, each a little further into the haze.
import { makeRng, mix } from './util.js';
import { letter } from './lettering.js';

const INK = '#191226';
const HAZE_STEPS = 7;
const poly = (c, color, ...pts) => { c.fillStyle = color; c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); c.fill(); };
const box = (c, color, x, y, w, h) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
const disc = (c, color, x, y, rx, ry = rx) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); };
const line = (c, color, width, ...pts) => { c.strokeStyle = color; c.lineWidth = width; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.stroke(); };
const shade = (c, w = 1.2) => disc(c, 'rgba(25,18,38,0.28)', 0, -0.04, w, 0.14);

const SPRITES = {
  ...palms(), ...greenery(), ...buildings(), ...signs(), ...people(), ...vehicles(),
};

function palms() {
  const palm = (seed, lean, tall) => ({ w: 7.5, h: tall + 2.6, px: 46, draw(c) {
    const rng = makeRng(seed), tipX = lean, tipY = -tall;
    shade(c, 0.9);
    for (const [w, col] of [[0.42, '#5b3f35'], [0.24, '#8a6a50']]) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -0.1); c.quadraticCurveTo(lean * 0.1, -tall * 0.55, tipX, tipY); c.stroke(); }
    for (let i = 0; i < 13; i++) {
      const a = -2.9 + (i / 12) * 5.9 - Math.PI / 2 + rng.range(-0.1, 0.1), len = rng.range(2.3, 3.1), droop = rng.range(0.7, 1.5);
      const ex = tipX + Math.cos(a) * len, ey = tipY + Math.sin(a) * len * 0.55 + droop, mx = tipX + Math.cos(a) * len * 0.55, my = tipY + Math.sin(a) * len * 0.75 - 0.35;
      c.fillStyle = ['#1f5f3a', '#2c7a44', '#3f9650', '#5cae55'][Math.min(3, Math.floor(rng() * 2 + (i % 3)))];
      c.beginPath(); c.moveTo(tipX, tipY); c.quadraticCurveTo(mx, my - 0.28, ex, ey); c.quadraticCurveTo(mx, my + 0.42, tipX, tipY); c.fill();
      c.strokeStyle = 'rgba(20,50,35,.55)'; c.lineWidth = 0.035; c.beginPath(); c.moveTo(tipX, tipY); c.quadraticCurveTo(mx, my + 0.05, ex, ey); c.stroke();
    }
    for (const [x, y] of [[-0.2, 0.2], [0.18, 0.28], [0, 0.42]]) disc(c, '#c98a2b', tipX + x, tipY + y, 0.17, 0.2);
  } });
  return { palm1: palm(3, 1.1, 7.4), palm2: palm(8, -1.4, 8.6), palm3: palm(21, 0.3, 6.2) };
}

function greenery() {
  const clump = (c, seed, n, w, h, colors) => { const r = makeRng(seed); for (let i = 0; i < n; i++) { const t = i / n; disc(c, colors[Math.min(colors.length - 1, Math.floor(t * colors.length))], r.range(-w, w) * (1 - t * 0.35), -h * (0.25 + t * 0.6) + r.range(-0.1, 0.1), r.range(0.2, 0.36) * w, r.range(0.18, 0.3) * h); } };
  return {
    bush: { w: 3, h: 1.7, px: 60, draw(c) { shade(c, 1.3); clump(c, 4, 16, 1, 1.3, ['#22593a', '#2f7a42', '#4d9a4a', '#7dbb55']); } },
    flowers: { w: 2.6, h: 1.8, px: 60, draw(c) { shade(c, 1.1); clump(c, 9, 14, 0.9, 1.4, ['#1f5a3c', '#2f7a42', '#3f8f48']); const r = makeRng(5); for (let i = 0; i < 26; i++) disc(c, r() < 0.5 ? '#e8418a' : '#f7739f', r.range(-1, 1), -r.range(0.4, 1.55), 0.08); } },
    banana: { w: 4, h: 3.8, px: 50, draw(c) { shade(c, 0.9); line(c, '#6f8f3f', 0.28, 0, -0.1, 0.05, -1.5); for (let i = 0; i < 8; i++) { const a = -2.6 + i * 0.72 - 1.2, L = 1.9; const x = Math.cos(a) * L, y = -1.6 + Math.sin(a) * L * 0.8 - 0.3; c.fillStyle = i % 2 ? '#4fa04a' : '#7cc257'; c.beginPath(); c.moveTo(0, -1.4); c.quadraticCurveTo(x * 0.4 - 0.3, y - 0.7, x, y + 0.5); c.quadraticCurveTo(x * 0.5 + 0.35, y + 0.35, 0, -1.4); c.fill(); } } },
    oak: { w: 4.4, h: 10.5, px: 40, draw(c) { shade(c, 1); line(c, '#6e6a62', 0.26, 0, 0, 0.1, -8); clump(c, 31, 34, 1.15, 10.4, ['#3e6253', '#527a62', '#6c9473', '#93b489']); } },
    oak2: { w: 3.6, h: 8.4, px: 40, draw(c) { shade(c, 0.9); line(c, '#6e6a62', 0.22, 0, 0, -0.1, -6.4); clump(c, 77, 26, 0.95, 8.3, ['#36594c', '#4b745c', '#68906e']); } },
    teabush: { w: 2.4, h: 1.25, px: 60, draw(c) { disc(c, '#1f5138', 0, -0.45, 1.1, 0.5); disc(c, '#2f7344', 0, -0.62, 1.02, 0.42); disc(c, '#58a04e', -0.1, -0.8, 0.8, 0.22); } },
    rock: { w: 2.4, h: 1.5, px: 50, draw(c) { shade(c, 1.1); poly(c, '#6e6670', -1, 0, -0.8, -0.8, -0.1, -1.3, 0.7, -1, 1, 0); poly(c, '#8f8790', -0.8, -0.8, -0.1, -1.3, 0.2, -0.7, -0.3, -0.3); } },
    boat: { w: 7, h: 1.9, px: 40, draw(c) { disc(c, 'rgba(20,80,85,.4)', 0, -0.05, 3.3, 0.14); poly(c, '#4b2d26', -3.3, -0.85, -2.4, -0.05, 2.4, -0.05, 3.3, -0.95, 2.2, -0.5, -2.2, -0.5); disc(c, '#2b2438', 0.9, -1.55, 0.16); line(c, '#e0e0d8', 0.34, 0.9, -1.25, 0.9, -0.7); line(c, '#8a6a50', 0.06, 1.25, -1.5, 1.7, -0.1); } },
    houseboat: { w: 15, h: 5.4, px: 30, draw(c) { disc(c, 'rgba(20,80,85,.4)', 0, -0.05, 7, 0.2); poly(c, '#3f2721', -7.2, -1.6, -5.6, -0.05, 5.6, -0.05, 7.2, -1.8, 5.6, -1.1, -5.6, -1.1); box(c, '#c98f4b', -4.6, -2.9, 9.2, 1.8); c.fillStyle = '#a86f35'; c.beginPath(); c.moveTo(-5.2, -2.7); c.quadraticCurveTo(-4.4, -5.2, 0, -5.1); c.quadraticCurveTo(4.4, -5.2, 5.2, -2.7); c.fill(); for (let i = 0; i < 9; i++) line(c, '#8a5626', 0.06, -4.6 + i * 1.15, -2.8, -3.4 + i * 0.85, -4.9); for (let i = 0; i < 4; i++) box(c, '#3b2a3a', -3.8 + i * 2.1, -2.5, 1.2, 0.9); } },
  };
}

function buildings() {
  const hut = (wall, roof, door) => ({ w: 9.5, h: 5.2, px: 44, draw(c) {
    shade(c, 4.2); box(c, wall, -3.6, -2.7, 7.2, 2.7); box(c, mix(wall, '#191226', 0.25), -3.6, -0.5, 7.2, 0.5);
    poly(c, mix(roof, '#191226', 0.3), -4.5, -2.45, 4.5, -2.45, 4.4, -2.75, -4.4, -2.75); poly(c, roof, -4.5, -2.6, -2.5, -4.8, 2.5, -4.8, 4.5, -2.6);
    for (let i = 0; i < 6; i++) line(c, mix(roof, '#191226', 0.22), 0.05, -4.3 + i * 0.36, -2.9 - i * 0.36, 4.3 - i * 0.36, -2.9 - i * 0.36);
    box(c, door, -0.5, -2.1, 1, 2.1); for (const x of [-2.5, 2.5]) { box(c, '#fff1cf', x - 0.6, -2, 1.2, 1.05); box(c, '#37506b', x - 0.48, -1.88, 0.96, 0.82); line(c, '#fff1cf', 0.07, x, -1.9, x, -1.05); }
    for (const x of [-3.3, -1.3, 1.3, 3.3]) box(c, '#fff1cf', x - 0.09, -2.5, 0.18, 2.5);
  } });
  return {
    hut1: hut('#3fa6a0', '#b9502f', '#7a3b25'), hut2: hut('#f0b657', '#a5432b', '#2f6d6a'), hut3: hut('#d86a8a', '#8f3f2e', '#3b4f7a'),
    stall: { w: 6, h: 4, px: 54, draw(c) { shade(c, 2.6); for (const x of [-2.4, 2.4]) line(c, '#6b4a33', 0.12, x, 0, x, -2.6); box(c, '#3b2a3a', -2.3, -2.4, 4.6, 1.3); for (let i = 0; i < 5; i++) { box(c, ['#f6a821', '#c9302c', '#4fa04a', '#f7e3b0', '#e8418a'][i], -2 + i * 0.86, -2.1, 0.4, 0.5); } box(c, '#8a5a3a', -2.5, -1.15, 5, 1.15); box(c, '#a87449', -2.6, -1.3, 5.2, 0.2); poly(c, '#0d8a86', -3, -2.5, 3, -2.5, 2.5, -3.1, -2.5, -3.1); for (let i = 0; i < 6; i++) poly(c, i % 2 ? '#0d8a86' : '#fff1cf', -3 + i, -2.5, -2 + i, -2.5, -2.5 + i, -2.15); box(c, '#c9302c', -2, -3.85, 4, 0.72); letter(c, 'Tea & Regret', 0, -3.68, 0.36, { fill: '#fff1cf', align: 'center', maxWidth: 3.7 }); } },
    shrine: { w: 3, h: 3.6, px: 50, draw(c) { shade(c, 1.2); box(c, '#f4efe2', -0.9, -0.5, 1.8, 0.5); line(c, '#c9a24a', 0.16, 0, -0.5, 0, -2.9); for (const y of [-1.1, -1.7, -2.3, -2.9]) { disc(c, '#e0b95a', 0, y, 0.5 + (y + 2.9) * 0.1, 0.1); } for (const y of [-1.2, -1.8, -2.4]) for (const x of [-0.4, 0.4]) disc(c, '#fff3b0', x, y - 0.1, 0.07, 0.12); } },
    pole: { w: 2, h: 7.2, px: 30, draw(c) { line(c, '#5a5560', 0.18, 0, 0, 0, -7); line(c, '#5a5560', 0.12, -0.8, -6.5, 0.8, -6.5); for (const x of [-0.7, 0.7]) disc(c, '#cfd8d8', x, -6.65, 0.1); } },
    lamp: { w: 3.4, h: 7.4, px: 30, draw(c) { line(c, '#4a4560', 0.17, -0.9, 0, -0.9, -6.6, -0.3, -7.1, 0.7, -7.1); }, lit(c) { disc(c, '#fff0c0', 0.8, -7.02, 0.42, 0.13); } },
    containers: { w: 13, h: 8, px: 28, draw(c) { const r = makeRng(6); for (let y = 0; y < 3; y++) for (let x = 0; x < 2; x++) { if (y === 2 && x === 1) continue; const col = r.pick(['#a8402f', '#2d6b8a', '#3b7a52', '#c08a2b', '#7a3b72']); box(c, col, -6.2 + x * 6.25, -2.6 * (y + 1), 6.1, 2.55); for (let i = 0; i < 12; i++) box(c, mix(col, '#191226', 0.25), -6 + x * 6.25 + i * 0.5, -2.6 * (y + 1) + 0.2, 0.12, 2.15); } } },
    crane: { w: 26, h: 34, px: 12, draw(c) { const k = '#46406a'; line(c, k, 0.8, -5, 0, -4, -24); line(c, k, 0.8, 5, 0, 4, -24); line(c, k, 0.5, -5, -8, 5, -8, -4, -16, 4, -16); line(c, k, 0.9, -12, -24, 12, -27); line(c, k, 0.5, -12, -24, 0, -33, 12, -27); line(c, k, 0.25, 8, -26.5, 8, -14); box(c, '#a8402f', 5.5, -14, 5, 2.4); }, lit(c) { for (const [x, y] of [[0, -33], [-12, -24], [12, -27]]) disc(c, '#ff5a4a', x, y, 0.5); } },
  };
}

function signs() {
  const board = (text, bg, fg, { w = 6.4, h = 2.6, legs = 2.6, edge = '#fff1cf', neon = false } = {}) => {
    const lines = text.split('/');
    const face = (c) => {
      box(c, neon ? '#1b1533' : bg, -w / 2, -legs - h, w, h);
      c.strokeStyle = edge; c.lineWidth = 0.11; c.strokeRect(-w / 2 + 0.16, -legs - h + 0.16, w - 0.32, h - 0.32);
      const size = Math.min(0.72, (h - 0.7) / lines.length - 0.22), total = lines.length * (size + 0.24) - 0.24;
      lines.forEach((t, i) => letter(c, t, 0, -legs - h / 2 - total / 2 + i * (size + 0.24), size, { fill: fg, align: 'center', maxWidth: w - 0.9, weight: 1.25 }));
    };
    return { w: w + 0.4, h: h + legs + 0.3, px: 46, draw(c) { shade(c, w * 0.42); for (const x of [-w * 0.32, w * 0.32]) line(c, '#5d4a43', 0.17, x, 0, x, -legs - 0.2); if (!neon) face(c); }, lit: neon ? face : null };
  };
  const chevron = (dir) => ({ w: 2.2, h: 2.5, px: 50, draw(c) { line(c, '#5d5560', 0.12, 0, 0, 0, -1); box(c, '#f6c21f', -1, -2.4, 2, 1.45); for (const x of [-0.62, 0, 0.62]) { c.strokeStyle = INK; c.lineWidth = 0.2; c.lineCap = 'butt'; c.beginPath(); c.moveTo(x - 0.16 * dir, -2.2); c.lineTo(x + 0.2 * dir, -1.68); c.lineTo(x - 0.16 * dir, -1.15); c.stroke(); } } });
  return {
    sign1: board('Horn is free/teeth are not', '#c9302c', '#fff1cf'), sign2: board('This bend/remembers you', '#f6c21f', '#191226', { edge: '#191226' }),
    sign3: board('Please fall off/quietly', '#0d8a86', '#fff1cf'), sign4: board('Brakes:/try them', '#fff1cf', '#c9302c', { edge: '#c9302c' }),
    sign5: board("Auntie's tea/2 km", '#7d2a68', '#f6c21f', { edge: '#f6c21f' }), sign6: board('Cows have/right of way', '#2f6d3a', '#fff1cf'),
    neon1: board('Pickle Palace', '', '#ff5f7a', { edge: '#4be0d0', neon: true, h: 1.9 }), neon2: board('Hotel/Sleepless', '', '#58e6ff', { edge: '#ff5fb0', neon: true }),
    neon3: board('Tyre Clinic/open late', '', '#ffd24a', { edge: '#ff6a4a', neon: true }), neon4: board('Moon Bakery', '', '#c8ff6a', { edge: '#c8ff6a', neon: true, h: 1.9 }),
    chevR: chevron(1), chevL: chevron(-1),
    stone: { w: 1, h: 1.2, px: 60, draw(c) { box(c, '#f2eee0', -0.35, -0.75, 0.7, 0.75); disc(c, '#f6a821', 0, -0.75, 0.35, 0.32); } },
  };
}

function people() {
  const crowd = (seed) => ({ w: 6.4, h: 2.4, px: 60, draw(c) {
    const r = makeRng(seed); shade(c, 2.9);
    for (let i = 0; i < 9; i++) {
      const x = -2.7 + i * 0.68 + r.range(-0.1, 0.1), tall = r.range(1.45, 1.75), col = r.pick(['#c9302c', '#f6a821', '#0d8a86', '#fff1cf', '#7d3cc0', '#e8418a', '#3f7d3a']), skin = r.pick(['#8a5a3a', '#6e4329', '#a06a45']), up = r() < 0.6;
      line(c, '#3a3044', 0.15, x - 0.08, 0, x - 0.08, -0.7); line(c, '#3a3044', 0.15, x + 0.08, 0, x + 0.08, -0.7);
      line(c, col, 0.36, x, -0.8, x, -tall + 0.4); line(c, skin, 0.1, x + 0.18, -tall + 0.45, x + 0.34, up ? -tall - 0.3 : -0.8); line(c, skin, 0.1, x - 0.18, -tall + 0.45, x - 0.34, up ? -tall - 0.2 : -0.8);
      disc(c, skin, x, -tall + 0.05, 0.14); disc(c, '#1d1420', x, -tall - 0.02, 0.145, 0.1);
    }
  } });
  return {
    crowd1: crowd(2), crowd2: crowd(14),
    cow: { w: 2.9, h: 2, px: 90, draw(c) {
      shade(c, 1.2); const b = '#f3ead8', s = '#c9b79a';
      for (const x of [-0.72, -0.45, 0.45, 0.7]) line(c, x < 0 ? s : b, 0.17, x, -0.1, x, -0.8);
      c.lineWidth = 0.08; c.strokeStyle = INK; c.fillStyle = b; c.beginPath(); c.moveTo(-0.95, -1.35); c.quadraticCurveTo(-0.2, -1.5, 0.35, -1.42); c.quadraticCurveTo(0.55, -1.85, 0.8, -1.4); c.quadraticCurveTo(1, -0.9, 0.6, -0.68); c.quadraticCurveTo(-0.2, -0.5, -0.9, -0.7); c.closePath(); c.stroke(); c.fill();
      disc(c, '#a5623a', -0.35, -1.15, 0.3, 0.2); disc(c, '#a5623a', 0.25, -0.95, 0.22, 0.16);
      line(c, s, 0.07, -0.95, -1.3, -1.1, -0.8, -1.05, -0.55);
      c.fillStyle = b; c.beginPath(); c.ellipse(1.05, -1.42, 0.3, 0.19, 0.5, 0, 7); c.stroke(); c.fill(); disc(c, '#e3a79a', 1.24, -1.28, 0.1); disc(c, INK, 1.05, -1.5, 0.035);
      line(c, '#d8301f', 0.07, 0.92, -1.62, 0.98, -1.85); line(c, '#0d8a86', 0.07, 1.08, -1.6, 1.2, -1.8); line(c, '#f6a821', 0.07, 0.72, -1.1, 0.86, -1.0, 0.95, -1.15);
    } },
  };
}

/** Flat art for the end of a vehicle that faces you. The sides are built in scene.js. */
function vehicles() {
  const plate = (c, y, w = 0.6) => { box(c, '#f6e7b0', -w / 2, y, w, 0.17); box(c, INK, -w / 2 + 0.06, y + 0.06, w - 0.12, 0.05); };
  const lights = (list, color) => (c) => list.forEach(([x, y, r]) => disc(c, color, x, y, r));
  const wheels = (c, half, w, h) => { box(c, '#1c1626', -half, -h, w, h); box(c, '#1c1626', half - w, -h, w, h); };
  const out = {};
  out.rickshaw_back = { w: 1.5, h: 1.85, px: 190, draw(c) { wheels(c, 0.66, 0.16, 0.45); c.lineWidth = 0.05; c.strokeStyle = INK; c.fillStyle = '#26402c'; c.beginPath(); c.roundRect(-0.7, -1.15, 1.4, 0.92, 0.1); c.fill(); c.stroke(); c.fillStyle = '#f2b81c'; c.beginPath(); c.roundRect(-0.7, -1.8, 1.4, 0.72, [0.26, 0.26, 0.04, 0.04]); c.fill(); c.stroke(); c.fillStyle = '#3b4a58'; c.beginPath(); c.roundRect(-0.42, -1.62, 0.84, 0.36, 0.08); c.fill(); letter(c, 'Hurry? Walk', 0, -0.98, 0.14, { fill: '#f6e7b0', align: 'center', maxWidth: 1.15 }); plate(c, -0.62); box(c, '#191226', -0.62, -0.38, 1.24, 0.08); }, lit: lights([[-0.56, -0.72, 0.08], [0.56, -0.72, 0.08]], '#ff4a35') };
  out.rickshaw_front = { w: 1.5, h: 1.85, px: 190, draw(c) { box(c, '#1c1626', -0.09, -0.45, 0.18, 0.45); wheels(c, 0.66, 0.14, 0.4); c.lineWidth = 0.05; c.strokeStyle = INK; c.fillStyle = '#f2b81c'; c.beginPath(); c.roundRect(-0.68, -1.8, 1.36, 1.5, [0.28, 0.28, 0.1, 0.1]); c.fill(); c.stroke(); c.fillStyle = '#9fc4cc'; c.beginPath(); c.roundRect(-0.55, -1.55, 1.1, 0.62, 0.1); c.fill(); c.stroke(); disc(c, '#3a2a30', 0, -1.15, 0.15); box(c, '#26402c', -0.68, -0.9, 1.36, 0.3); letter(c, 'For hire', 0, -0.82, 0.14, { fill: '#f6e7b0', align: 'center' }); }, lit: lights([[0, -0.5, 0.11]], '#fff6cf') };
  const carColors = ['#d9dde0', '#b5332a', '#3c6fa8', '#e7c14c'];
  carColors.forEach((col, i) => {
    const dark = mix(col, '#191226', 0.35);
    out['car_back' + i] = { w: 1.85, h: 1.55, px: 170, draw(c) { wheels(c, 0.84, 0.22, 0.4); c.lineWidth = 0.05; c.strokeStyle = INK; c.fillStyle = col; c.beginPath(); c.roundRect(-0.86, -1.02, 1.72, 0.8, 0.14); c.fill(); c.stroke(); poly(c, INK, -0.76, -0.94, -0.6, -1.52, 0.6, -1.52, 0.76, -0.94); poly(c, '#50687a', -0.66, -0.98, -0.53, -1.42, 0.53, -1.42, 0.66, -0.98); box(c, dark, -0.84, -0.42, 1.68, 0.16); plate(c, -0.66); }, lit: lights([[-0.7, -0.78, 0.1], [0.7, -0.78, 0.1]], '#ff4a35') };
    out['car_front' + i] = { w: 1.85, h: 0.95, px: 170, draw(c) { wheels(c, 0.84, 0.22, 0.4); c.lineWidth = 0.05; c.strokeStyle = INK; c.fillStyle = col; c.beginPath(); c.roundRect(-0.86, -0.88, 1.72, 0.66, 0.16); c.fill(); c.stroke(); box(c, INK, -0.44, -0.72, 0.88, 0.2); box(c, dark, -0.84, -0.4, 1.68, 0.15); plate(c, -0.38, 0.5); }, lit: lights([[-0.64, -0.64, 0.13], [0.64, -0.64, 0.13]], '#fff6cf') };
  });
  out.bus_back = { w: 2.65, h: 3.25, px: 120, draw(c) { wheels(c, 1.15, 0.34, 0.6); c.lineWidth = 0.07; c.strokeStyle = INK; c.fillStyle = '#c9302c'; c.beginPath(); c.roundRect(-1.26, -3.2, 2.52, 2.85, 0.2); c.fill(); c.stroke(); box(c, '#f6dfa2', -1.22, -1.75, 2.44, 0.5); c.fillStyle = '#37475a'; c.beginPath(); c.roundRect(-1, -2.9, 2, 0.95, 0.12); c.fill(); c.stroke(); letter(c, 'Last bus home', 0, -1.64, 0.26, { fill: '#8f1d1d', align: 'center', maxWidth: 2.2 }); plate(c, -0.95, 0.8); for (let i = 0; i < 5; i++) box(c, '#8f1d1d', 0.35, -1.12 + i * 0.1, 0.75, 0.05); box(c, '#3a3044', -1.24, -0.55, 2.48, 0.18); }, lit: lights([[-1.06, -0.8, 0.12], [1.06, -0.8, 0.12]], '#ff4a35') };
  out.bus_front = { w: 2.65, h: 3.25, px: 120, draw(c) { wheels(c, 1.15, 0.34, 0.6); c.lineWidth = 0.07; c.strokeStyle = INK; c.fillStyle = '#c9302c'; c.beginPath(); c.roundRect(-1.26, -3.2, 2.52, 2.85, 0.2); c.fill(); c.stroke(); box(c, '#191226', -0.9, -3.08, 1.8, 0.36); c.fillStyle = '#a8ccd4'; c.beginPath(); c.roundRect(-1.1, -2.62, 2.2, 1.15, 0.12); c.fill(); c.stroke(); line(c, INK, 0.05, 0, -2.6, 0, -1.5); disc(c, '#3a2a30', 0.55, -1.75, 0.2); box(c, '#f6dfa2', -1.22, -1.35, 2.44, 0.3); for (let i = 0; i < 9; i++) disc(c, ['#f6a821', '#fff1cf', '#e8418a'][i % 3], -0.8 + i * 0.2, -1.42 + Math.sin((i / 8) * 3.14) * 0.16, 0.09); box(c, '#3a3044', -1.24, -0.55, 2.48, 0.2); plate(c, -0.9, 0.8); }, lit(c) { letter(c, 'Not yours', 0, -3, 0.2, { fill: '#ffd24a', align: 'center', maxWidth: 1.6 }); lights([[-0.95, -0.82, 0.16], [0.95, -0.82, 0.16]], '#fff6cf')(c); } };
  const lotus = (c, x, y, r, col) => { for (let i = -2; i <= 2; i++) { c.save(); c.translate(x, y); c.rotate(i * 0.55); c.fillStyle = i % 2 ? mix(col, '#ffffff', 0.35) : col; c.beginPath(); c.ellipse(0, -r * 0.55, r * 0.24, r * 0.6, 0, 0, 7); c.fill(); c.restore(); } };
  out.lorry_back = { w: 2.6, h: 2.85, px: 140, draw(c) {
    wheels(c, 1.15, 0.5, 0.75); c.lineWidth = 0.07; c.strokeStyle = INK; box(c, '#b5451f', -1.24, -2.78, 2.48, 2.1); c.strokeRect(-1.24, -2.78, 2.48, 2.1);
    for (const [x, col] of [[-1.16, '#0d8a86'], [0.05, '#1f4f9a']]) { box(c, '#f6c21f', x, -2.68, 1.11, 1.32); box(c, col, x + 0.07, -2.61, 0.97, 1.18); }
    lotus(c, -0.6, -1.72, 0.42, '#f7739f'); lotus(c, 0.6, -1.72, 0.42, '#f6a821'); disc(c, '#fff1cf', -0.6, -2.35, 0.1); disc(c, '#fff1cf', 0.6, -2.35, 0.1);
    box(c, '#fff1cf', -1.2, -1.3, 2.4, 0.36); letter(c, 'Horn OK, fists no', 0, -1.22, 0.2, { fill: '#c9302c', align: 'center', maxWidth: 2.2 });
    for (let i = 0; i < 12; i++) poly(c, i % 2 ? '#191226' : '#f6c21f', -1.24 + i * 0.207, -0.72, -1.24 + (i + 1) * 0.207, -0.72, -1.3 + (i + 1) * 0.207, -0.9, -1.3 + i * 0.207, -0.9);
    plate(c, -0.64, 0.7); for (const x of [-1.05, 1.05]) line(c, '#191226', 0.05, x, -0.6, x, -0.35);
  }, lit: lights([[-0.95, -0.58, 0.1], [0.95, -0.58, 0.1]], '#ff4a35') };
  out.lorry_front = { w: 2.7, h: 3.5, px: 120, draw(c) {
    wheels(c, 1.15, 0.4, 0.7); c.lineWidth = 0.07; c.strokeStyle = INK; c.fillStyle = '#e8801f'; c.beginPath(); c.roundRect(-1.2, -3, 2.4, 2.5, 0.14); c.fill(); c.stroke();
    c.fillStyle = '#0d8a86'; c.beginPath(); c.roundRect(-1.28, -3.42, 2.56, 0.5, 0.12); c.fill(); c.stroke(); for (let i = 0; i < 7; i++) lotus(c, -0.96 + i * 0.32, -3, 0.2, i % 2 ? '#f6c21f' : '#f7739f');
    c.fillStyle = '#a8ccd4'; c.beginPath(); c.roundRect(-1.02, -2.75, 2.04, 0.92, 0.08); c.fill(); c.stroke(); disc(c, '#3a2a30', 0.5, -2, 0.2); line(c, INK, 0.05, 0, -2.75, 0, -1.85);
    box(c, '#191226', -0.68, -1.55, 1.36, 0.55); for (let i = 0; i < 5; i++) box(c, '#c9c4d1', -0.6, -1.5 + i * 0.1, 1.2, 0.04); box(c, '#f6c21f', -1.22, -0.78, 2.44, 0.28); letter(c, 'Slow is smooth', 0, -0.72, 0.15, { fill: '#191226', align: 'center', maxWidth: 2 });
  }, lit: lights([[-0.93, -1.25, 0.17], [0.93, -1.25, 0.17]], '#fff6cf') };
  return out;
}

const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };

/** All sprites for one theme: darkened for night and faded towards the haze colour. */
export class SpriteSet {
  constructor({ haze, night = 0, dusk = '#150f35' }) { Object.assign(this, { haze, night, dusk }); this.cache = new Map(); }

  get(name, fade) {
    const level = Math.round(fade * (HAZE_STEPS - 1)), key = name + level;
    let img = this.cache.get(key);
    if (!img) { img = this.paint(SPRITES[name], level / (HAZE_STEPS - 1)); this.cache.set(key, img); }
    return img;
  }

  size(name) { return SPRITES[name]; }

  paint(def, fade) {
    const px = def.px * (1 - fade * 0.7), canvas = canvasOf(def.w * px, def.h * px), c = canvas.getContext('2d');
    c.setTransform(px, 0, 0, px, canvas.width / 2, canvas.height);
    def.draw(c);
    const wash = (color, alpha) => { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-atop'; c.globalAlpha = alpha; c.fillStyle = color; c.fillRect(0, 0, canvas.width, canvas.height); c.restore(); };
    if (this.night) wash(this.dusk, this.night);
    if (fade) wash(this.haze, fade * 0.96);
    if (def.lit) { c.globalAlpha = 1 - fade * 0.6; def.lit(c); c.globalAlpha = 1; }
    return canvas;
  }
}

/** A soft round light, drawn with 'lighter' wherever something glows. */
const glows = new Map();
export function glow(color) {
  let img = glows.get(color);
  if (!img) {
    img = canvasOf(128, 128);
    const c = img.getContext('2d'), g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, color + 'cc'); g.addColorStop(0.25, color + '66'); g.addColorStop(1, color + '00');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    glows.set(color, img);
  }
  return img;
}
