// Bikes and riders, drawn as jointed 3D puppets with an ink outline.
// Two tools do everything: limb (a thick line between two joints) and blob (the outline around some points).
import { clamp, lerp, mix } from './util.js';

const INK = '#191226';

/** Collects shapes, then draws them from far to near. */
class Puppet {
  constructor(ctx, place, tint) { this.ctx = ctx; this.place = place; this.tint = tint; this.parts = []; }

  limb(a, b, radius, color, { bias = 0, shine = 0 } = {}) {
    const A = this.place(...a), B = this.place(...b);
    this.parts.push({ depth: (A[3] + B[3]) / 2 - bias, draw: (ctx, px) => {
      const w = radius * 2 * (A[2] + B[2]) / 2;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]);
      ctx.strokeStyle = this.tint(INK); ctx.lineWidth = w + px * 2; ctx.stroke();
      ctx.strokeStyle = this.tint(color); ctx.lineWidth = w; ctx.stroke();
      if (shine && w > 5) {
        ctx.beginPath(); ctx.moveTo(A[0] - w * 0.2, A[1] - w * 0.12); ctx.lineTo(B[0] - w * 0.2, B[1] - w * 0.12);
        ctx.strokeStyle = this.tint(mix(color, '#ffffff', shine)); ctx.lineWidth = w * 0.28; ctx.stroke();
      }
    } });
  }

  blob(points, radius, color, { bias = 0, shine = 0 } = {}) {
    const P = points.map((p) => this.place(...p));
    const depth = P.reduce((n, p) => n + p[3], 0) / P.length - bias, scale = P.reduce((n, p) => n + p[2], 0) / P.length;
    const outline = hull(P);
    this.parts.push({ depth, draw: (ctx, px) => {
      const w = radius * 2 * scale;
      ctx.lineJoin = 'round';
      ctx.beginPath(); outline.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1])); ctx.closePath();
      ctx.strokeStyle = this.tint(INK); ctx.lineWidth = w + px * 2; ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle = this.tint(color); ctx.lineWidth = Math.max(w, 0.5); ctx.fill(); ctx.stroke();
      if (shine && scale > 25) {
        ctx.save(); ctx.clip();
        ctx.fillStyle = this.tint(mix(color, '#ffffff', shine));
        ctx.beginPath(); outline.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p[0] - scale * 0.07, p[1] - scale * 0.13)); ctx.closePath(); ctx.fill();
        ctx.fillStyle = this.tint(color);
        ctx.beginPath(); outline.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p[0] + scale * 0.02, p[1] + scale * 0.06)); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    } });
  }

  wheel(y, z, r) {
    const ring = [], inner = [];
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; ring.push(this.place(0, y + Math.cos(a) * r, z + Math.sin(a) * r)); inner.push(this.place(0, y + Math.cos(a) * r * 0.45, z + Math.sin(a) * r * 0.45)); }
    const c = this.place(0, y, z);
    this.parts.push({ depth: c[3], draw: (ctx, px) => {
      const path = (pts) => { ctx.beginPath(); pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1])); ctx.closePath(); };
      ctx.lineJoin = 'round';
      path(ring); ctx.strokeStyle = this.tint(INK); ctx.lineWidth = 0.17 * c[2] + px * 2; ctx.stroke();
      ctx.strokeStyle = this.tint('#3a3348'); ctx.lineWidth = 0.15 * c[2]; ctx.stroke();
      path(inner); ctx.strokeStyle = this.tint('#a9a4b5'); ctx.lineWidth = 0.05 * c[2]; ctx.stroke();
      // tread: a lighter stripe that reads as a round tyre
      ctx.beginPath(); ctx.moveTo(ring[7][0], ring[7][1]); ctx.lineTo(ring[10][0], ring[10][1]); ctx.lineTo(ring[12][0], ring[12][1]);
      ctx.strokeStyle = this.tint('#57506a'); ctx.lineWidth = 0.05 * c[2]; ctx.stroke();
    } });
  }

  custom(at, draw, bias = 0) { const p = this.place(...at); this.parts.push({ depth: p[3] - bias, draw: (ctx, px) => draw(ctx, p, px) }); }

  finish(scale) {
    const px = clamp(scale * 0.022, 0.6, 3.2);
    this.parts.sort((a, b) => b.depth - a.depth);
    for (const p of this.parts) p.draw(this.ctx, px);
  }
}

function hull(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => { const h = []; for (const q of list) { while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); } h.pop(); return h; };
  return half(p).concat(half(p.reverse()));
}

/** Where an elbow or knee goes, given both ends and the two bone lengths. bend points the joint outwards. */
function joint(a, b, l1, l2, bend) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.max(0.01, Math.hypot(...d));
  const t = clamp((l1 * l1 - l2 * l2 + len * len) / (2 * len), 0, len), out = Math.sqrt(Math.max(0, l1 * l1 - t * t));
  const along = (bend[0] * d[0] + bend[1] * d[1] + bend[2] * d[2]) / (len * len);
  const side = bend.map((v, i) => v - d[i] * along), n = Math.hypot(...side) || 1;
  return a.map((v, i) => v + (d[i] / len) * t + (side[i] / n) * out);
}

const mixPoint = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

export function drawBike(ctx, place, { color, trim, braking = false, night = false, tint, riderless = false, scale, plate = '' }, rider) {
  const p = new Puppet(ctx, place, tint);
  const both = (x, y, z) => [[x, y, z], [-x, y, z]];
  p.wheel(0.33, 0.74, 0.33);
  p.limb([0.1, 0.33, 0.74], [0.13, 0.98, 0.46], 0.035, '#c9c4d1'); p.limb([-0.1, 0.33, 0.74], [-0.13, 0.98, 0.46], 0.035, '#c9c4d1');
  p.blob([...both(0.17, 1.0, 0.52), ...both(0.08, 1.22, 0.5), ...both(0.12, 0.72, 0.74), ...both(0.15, 0.62, 0.45)], 0.02, color);
  p.blob([...both(0.16, 0.34, -0.2), ...both(0.17, 0.62, -0.15), ...both(0.17, 0.62, 0.32), ...both(0.13, 0.3, 0.3)], 0.02, '#6a6478');
  p.blob([...both(0.17, 0.76, 0), ...both(0.13, 0.97, 0.18), ...both(0.15, 0.9, 0.44), ...both(0.1, 0.66, 0.4)], 0.03, color, { shine: 0.35 });
  p.limb([-0.37, 1.05, 0.36], [0.37, 1.05, 0.36], 0.025, '#4a4458');
  for (const s of [-1, 1]) { p.limb([s * 0.3, 1.05, 0.38], [s * 0.42, 1.24, 0.4], 0.012, '#4a4458'); p.blob([[s * 0.38, 1.22, 0.4], [s * 0.5, 1.22, 0.4], [s * 0.5, 1.3, 0.4], [s * 0.38, 1.3, 0.4]], 0.01, '#9fd0d8'); }
  p.limb([0.19, 0.36, 0.15], [0.25, 0.52, -0.78], 0.06, '#c9c4d1', { shine: 0.5 });
  p.wheel(0.33, -0.64, 0.33);
  p.blob([...both(0.13, 0.8, -0.1), ...both(0.11, 0.9, -0.4), ...both(0.07, 1.0, -0.8), ...both(0.06, 0.88, -0.82), ...both(0.12, 0.72, -0.2)], 0.025, color, { shine: 0.3, bias: 0.02 });
  p.blob([...both(0.12, 0.93, -0.05), ...both(0.11, 0.99, -0.42)], 0.03, '#2b2438');
  p.blob([...both(0.09, 0.62, -0.95), ...both(0.09, 0.76, -0.93)], 0.01, trim, { bias: 0.25 });
  p.custom([0, 0.9, -0.86], (c, [x, y, s]) => {
    c.fillStyle = braking ? '#ff5a3c' : tint('#c4271b');
    c.beginPath(); c.ellipse(x, y, s * 0.085, s * 0.045, 0, 0, 7); c.fill();
    if (braking || night) { const was = c.globalAlpha; c.globalAlpha = was * (braking ? 0.45 : 0.28); c.fillStyle = '#ff4a30'; c.beginPath(); c.arc(x, y, s * (braking ? 0.24 : 0.16), 0, 7); c.fill(); c.globalAlpha = was; }
  }, 0.3);
  if (!riderless) addRider(p, rider);
  p.finish(scale);
}

/** pose: { crouch 0..1, attack {type, side, t, wind, end}, flinch -1..1, carry, steer } */
function addRider(p, { who, pose, time }) {
  const k = who.size || 1, { suit, helmet, extra } = who;
  const low = pose.crouch, a = pose.attack;
  // 0..1..0: how far the swing is stretched out. Windup pulls back first.
  let reach = 0, pull = 0;
  if (a) {
    if (a.t < a.wind) pull = Math.min(1, a.t / (a.wind * 0.5));
    else { const q = (a.t - a.wind) / (a.end - a.wind); reach = q < 0.25 ? q / 0.25 : 1 - (q - 0.25) / 0.75; }
  }
  const side = a?.side || 1, kick = a?.type === 'kick';
  const lean = (pose.flinch || 0) * 0.16 + (a ? side * (kick ? -0.14 : 0.12) * Math.max(reach, pull * 0.3) : 0) + pose.steer * 0.05;
  const hip = (s) => [s * 0.12 * k, 0.99, -0.24];
  const shoulder = (s) => [s * 0.2 * k + lean, 1.5 * k - low * 0.16, -0.02 + low * 0.16];
  const neck = [lean * 1.1, 1.56 * k - low * 0.16, 0.04 + low * 0.18];
  const head = [lean * 1.25, 1.72 * k - low * 0.18, 0.1 + low * 0.2];

  // Legs
  const boots = '#2b2438', trousers = who.trousers || mix(suit, '#191226', 0.45);
  for (const s of [-1, 1]) {
    let foot = [s * 0.22, 0.42, -0.14], knee = null;
    if (kick && s === side) { foot = mixPoint(foot, [s * 1.0, 0.72, 0.1], reach); foot = mixPoint(foot, [s * 0.34, 0.75, 0.05], pull); }
    knee = joint(hip(s), foot, 0.46 * k, 0.44 * k, [s * 0.5, 0.35, 0.8]);
    p.limb(hip(s), knee, 0.095 * k, trousers, { shine: 0.15 }); p.limb(knee, foot, 0.075 * k, trousers);
    p.limb(foot, [foot[0] + (kick && s === side ? s * 0.06 : s * 0.02), foot[1] - 0.02, foot[2] + 0.16], 0.06, boots);
  }

  // Torso
  p.blob([...[-1, 1].map(hip), ...[-1, 1].map(shoulder), [lean, 1.28, -0.16], [lean, 1.2, 0.1]], 0.09 * k, suit, { shine: 0.18 });
  decorate(p, who, { lean, low, k, time, neck, head });

  // Arms
  for (const s of [-1, 1]) {
    let hand = [s * 0.35, 1.07, 0.36];
    if (a && !kick && s === side) {
      const back = [s * 0.46, 1.62 * k, -0.28], out = [s * 1.02, 1.36 * k, 0.16];
      hand = mixPoint(mixPoint(hand, back, pull), out, reach);
    }
    const elbow = joint(shoulder(s), hand, 0.34 * k, 0.33 * k, [s * 0.9, -0.5, -0.2]);
    p.limb(shoulder(s), elbow, 0.075 * k, suit, { shine: 0.15 }); p.limb(elbow, hand, 0.062 * k, suit);
    const fist = a && !kick && s === side;
    p.blob([hand, [hand[0] + s * 0.05, hand[1], hand[2] + 0.02]], fist ? 0.085 : 0.06, extra === 'knuckles' ? '#f6a821' : '#2b2438');
    if (fist && a.type === 'umbrella') {
      const tip = mixPoint([hand[0] + s * 0.1, hand[1] + 0.95, hand[2] - 0.15], [hand[0] + s * 0.95, hand[1] + 0.05, hand[2] + 0.12], reach);
      umbrella(p, hand, tip);
    }
  }
  if (pose.carry && !(a && a.type === 'umbrella')) umbrella(p, [0.26 * k, 1.0, -0.3], [-0.22 * k, 1.72 * k, -0.24]);

  // Head
  p.limb(neck, head, 0.07 * k, '#8a5a3a');
  p.blob([[head[0] - 0.05, head[1] + 0.03, head[2]], [head[0] + 0.05, head[1] + 0.03, head[2]], [head[0], head[1] + 0.06, head[2] - 0.04], [head[0], head[1] - 0.05, head[2] - 0.03]], 0.125 * k, helmet, { shine: 0.45, bias: 0.05 });
  p.limb([head[0], head[1] + 0.17 * k, head[2] + 0.02], [head[0], head[1] - 0.02, head[2] - 0.17 * k], 0.022, who.stripe || mix(helmet, '#191226', 0.55), { bias: 0.2 });
}

function umbrella(p, from, to) {
  p.limb(from, mixPoint(from, to, 0.28), 0.018, '#8a5a3a', { bias: 0.1 });
  p.limb(mixPoint(from, to, 0.25), mixPoint(from, to, 0.9), 0.042, '#2b2b38', { bias: 0.1, shine: 0.3 });
  p.limb(mixPoint(from, to, 0.9), to, 0.014, '#c9c4d1', { bias: 0.1 });
}

/** The one thing that lets you recognise each rival from behind. */
function decorate(p, who, { lean, low, k, time, neck, head }) {
  const wave = (i, speed = 11) => Math.sin(time * speed + i * 1.3);
  const cloth = (points, width, color, edge) => {
    const at = points.map((q) => p.place(...q));
    p.parts.push({ depth: at[at.length - 1][3] - 0.1, draw: (ctx, px) => {
      for (const [w, c] of [[px * 2, INK], [0, color]]) {
        ctx.beginPath();
        at.forEach((q, i) => ctx[i ? 'lineTo' : 'moveTo'](q[0] - width(i) * q[2], q[1]));
        [...at].reverse().forEach((q, j) => ctx.lineTo(q[0] + width(at.length - 1 - j) * q[2], q[1]));
        ctx.closePath(); ctx.lineJoin = 'round';
        if (w) { ctx.strokeStyle = p.tint(c); ctx.lineWidth = w; ctx.stroke(); } else { ctx.fillStyle = p.tint(c); ctx.fill(); }
      }
      if (edge) { ctx.beginPath(); at.forEach((q, i) => ctx[i ? 'lineTo' : 'moveTo'](q[0] + width(i) * q[2] * 0.72, q[1])); ctx.strokeStyle = p.tint(edge); ctx.lineWidth = at[0][2] * 0.045; ctx.stroke(); }
    } });
  };
  switch (who.extra) {
    case 'sari':
      cloth([0, 1, 2, 3, 4].map((i) => [lean * (1 - i / 4) - 0.1 + wave(i) * 0.05 * i, 1.48 - low * 0.14 - i * 0.07 + wave(i + 1) * 0.02 * i, -0.18 - i * 0.24]), (i) => 0.13 + i * 0.035, '#e8418a', '#f6c445'); break;
    case 'tie':
      cloth([0, 1, 2, 3].map((i) => [lean + 0.06 + i * 0.05 + wave(i, 15) * 0.04 * i, 1.5 - low * 0.14 + i * 0.045, -0.12 - i * 0.15]), (i) => 0.025 + i * 0.016, '#c9302c'); break;
    case 'scarf':
      cloth([0, 1, 2, 3, 4].map((i) => [neck[0] - 0.05 + wave(i) * 0.05 * i, neck[1] + 0.02 - i * 0.015 + wave(i + 2) * 0.03 * i, -0.06 - i * 0.2]), () => 0.065, '#d9b23c', '#a8281c'); break;
    case 'cape':
      cloth([0, 1, 2, 3, 4].map((i) => [lean * (1 - i / 4) + wave(i, 8) * 0.04 * i, 1.5 - low * 0.14 - i * 0.12 + wave(i + 1, 8) * 0.02 * i, -0.16 - i * 0.17]), (i) => 0.2 + i * 0.05, '#7d3cc0', '#f2c9ff'); break;
    case 'chilli':
      p.limb([head[0], head[1] + 0.17, head[2]], [head[0] + 0.05, head[1] + 0.33, head[2] - 0.04], 0.045, '#d8301f', { shine: 0.4, bias: 0.1 });
      p.limb([head[0] + 0.05, head[1] + 0.33, head[2] - 0.04], [head[0] + 0.12, head[1] + 0.4, head[2] - 0.02], 0.02, '#4b8b2a', { bias: 0.1 }); break;
    case 'spikes':
      for (let i = 0; i < 9; i++) { const q = [lean + ((i % 3) - 1) * 0.15, 1.2 + Math.floor(i / 3) * 0.16, -0.24]; p.blob([[q[0] - 0.03, q[1], q[2]], [q[0] + 0.03, q[1], q[2]], [q[0], q[1] + 0.05, q[2]]], 0.006, '#8fb04a', { bias: 0.12 }); } break;
    case 'sun':
      p.custom([lean, 1.32 - low * 0.05, -0.26], (c, [x, y, s]) => { c.fillStyle = p.tint('#d8501f'); c.beginPath(); for (let i = 0; i < 20; i++) { const r = s * (i % 2 ? 0.085 : 0.14), q = (i / 20) * 6.283; c.lineTo(x + Math.cos(q) * r, y + Math.sin(q) * r); } c.fill(); }, 0.15); break;
    case 'knuckles':
      p.custom([lean, 1.33 - low * 0.05, -0.26], (c, [x, y, s]) => { c.fillStyle = p.tint('#f6a821'); for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(x + (i - 1.5) * s * 0.062, y - s * 0.035, s * 0.034, 0, 7); c.fill(); } c.fillRect(x - s * 0.125, y - s * 0.02, s * 0.25, s * 0.085); }, 0.15); break;
  }
}

/** A rider in the air or rolling along the road. */
export function drawTumbler(ctx, place, who, tint, scale, time) {
  const p = new Puppet(ctx, place, tint), k = who.size || 1, flail = (i) => Math.sin(time * 13 + i * 2) * 0.22;
  for (const s of [-1, 1]) {
    const foot = [s * 0.3 + flail(s), -0.72 * k, 0.1 + flail(s + 3)], hand = [s * 0.62, 0.5 + flail(s + 5), 0.12 + flail(s)];
    p.limb([s * 0.12, -0.1, 0], [s * 0.22, -0.42, 0.14], 0.09 * k, mix(who.suit, '#191226', 0.45)); p.limb([s * 0.22, -0.42, 0.14], foot, 0.075 * k, mix(who.suit, '#191226', 0.45));
    p.limb(foot, [foot[0], foot[1] - 0.05, foot[2] + 0.12], 0.06, '#2b2438');
    p.limb([s * 0.2, 0.38, 0], [s * 0.42, 0.34, 0.1], 0.075 * k, who.suit); p.limb([s * 0.42, 0.34, 0.1], hand, 0.062 * k, who.suit);
    p.blob([hand, [hand[0], hand[1] + 0.04, hand[2]]], 0.06, '#2b2438');
  }
  p.blob([[0.12, -0.1, 0], [-0.12, -0.1, 0], [0.2, 0.38, 0], [-0.2, 0.38, 0]], 0.1 * k, who.suit, { shine: 0.2 });
  p.blob([[-0.05, 0.62, 0], [0.05, 0.62, 0], [0, 0.68, 0.03], [0, 0.6, -0.04]], 0.13 * k, who.helmet, { shine: 0.45 });
  p.finish(scale);
}

/** A rival's head for menus: helmet and shoulders, facing away like they do on the road. */
export function drawPortrait(ctx, x, y, size, who) {
  const place = (r, u, f) => [x + r * size, y - (u - 1.35) * size, size, 5 - f];
  const p = new Puppet(ctx, place, (c) => c);
  addRider(p, { who, pose: { crouch: 0, attack: null, flinch: 0, steer: 0, carry: !!who.umbrella }, time: 1.2 });
  p.finish(size);
}
