// The three places you race through: sky, ground, and what stands beside the road.
import { clamp, lerp, makeRng, mix, smooth } from './util.js';
import { ROAD_HALF } from './config.js';
import { STEP } from './track.js';

const EDGE = ROAD_HALF;

export const THEMES = {
  backwater: {
    sky: ['#2b93a8', '#8ed0c0', '#ffe2a8'], haze: '#ffdca6', far: 270, sun: { at: 0.35, up: 0.13, size: 0.075, color: '#fffbe6' },
    clouds: '#fff0cf', road: ['#6a6070', '#655b6b'], line: '#fff1cf', night: 0, rain: 0,
    layers: [{ color: '#a9cfae', height: 0.05, rough: 3, seed: 4 }, { color: '#6fae93', height: 0.032, rough: 9, seed: 9, palms: true }],
    ground(side, track, s, y0) {
      const wet = track.bridgeAt(s) ? 1 : smooth((track.openSide(s) * side + 1) / 2), water = -1.7;
      return [
        [9.4, y0 - 0.05, '#c4683f', '#bb6039'],
        [12, y0 - 0.25, '#6fa84a', '#67a045'],
        [15, lerp(Math.min(y0 - 0.5, 0), water, wet), mix('#7db552', '#8a5a3a', wet), mix('#76ad4d', '#83543a', wet)],
        [32, lerp(-0.5, water, wet), mix('#9cc653', '#2aa39c', wet), mix('#8fbb4c', '#2aa39c', wet)],
        [70, lerp(-0.5, water, wet), mix('#7fb04a', '#2fa9a0', wet), mix('#8dbd50', '#2fa9a0', wet)],
        [240, lerp(-0.5, water, wet), mix('#a5cb5c', '#37b0a5', wet), mix('#a5cb5c', '#37b0a5', wet)],
      ];
    },
    water: (side, track, s) => track.bridgeAt(s) || track.openSide(s) * side > 0.6,
    barrier: (side, track, s) => (track.bridgeAt(s) ? { x: 7.9, high: 0.85, colors: ['#f4ead2', '#e6d9bb'], top: '#c9302c' } : null),
    populate(track, rng, add) {
      for (let s = 20; s < track.length; s += 7) for (const side of [-1, 1]) {
        if (track.bridgeAt(s)) continue;
        const wet = track.openSide(s) * side > 0.3, r = rng();
        if (wet) {
          if (r < 0.34) add(s, side * rng.range(12.6, 13.6), rng.pick(['palm1', 'palm2', 'palm3']));
          else if (r < 0.42) add(s, side * rng.range(12.5, 13.5), 'bush');
          else if (r < 0.5) add(s, side * rng.range(26, 60), 'boat', { y: -1.7 });
          else if (r < 0.53) add(s, side * rng.range(36, 75), 'houseboat', { y: -1.7 });
        } else {
          if (r < 0.3) add(s, side * rng.range(13.6, 17), rng.pick(['palm1', 'palm2', 'palm3', 'banana']));
          else if (r < 0.4) add(s, side * rng.range(13.4, 15), rng.pick(['bush', 'flowers']));
          else if (r < 0.5) add(s, side * rng.range(19, 23), rng.pick(['hut1', 'hut2', 'hut3']));
          else if (r < 0.54) add(s, side * 15.6, 'stall');
          else if (r < 0.57) add(s, side * 13.4, 'shrine');
          else if (r < 0.8) add(s, side * rng.range(36, 80), rng.pick(['palm1', 'palm2', 'palm3']), { y: -0.5 });
        }
      }
      for (let s = 200, i = 0; s < track.finish; s += rng.range(330, 460), i++) add(s, (i % 2 ? 1 : -1) * 14.5, ['sign1', 'sign5', 'sign3', 'sign6'][i % 4]);
    },
    poles: 42,
  },

  tea: {
    sky: ['#7f9c9a', '#a9bdb0', '#dbe4d2'], haze: '#c3d3c2', far: 175, sun: null,
    clouds: '#cfdacb', road: ['#5b5a66', '#565561'], line: '#f2eee0', night: 0, rain: 1,
    layers: [{ color: '#a9beb0', height: 0.17, rough: 2, seed: 12 }, { color: '#8fab9b', height: 0.11, rough: 3, seed: 31 }, { color: '#789a86', height: 0.06, rough: 5, seed: 8 }],
    ground(side, track, s, y0) {
      const up = smooth((1 - track.openSide(s) * side) / 2), rise = (x) => lerp(-(x - 9) * 0.42, 2.5 + Math.min(x - 11, 40) * 0.42 + Math.max(0, x - 51) * 0.12, up);
      const out = [[8.9, y0 - 0.05, '#a8583a', '#a05236'], [11, y0 + rise(11), mix('#5c8a48', '#a04f34', up), mix('#56833f', '#98492f', up)]];
      const rows = [14, 17.5, 21.5, 26, 31.5, 38, 46, 57, 72, 100, 180];
      rows.forEach((x, i) => out.push([x, y0 + rise(x) + (i % 2 ? 0 : 0.5), i % 2 ? '#2f6e42' : '#5fa04c', i % 2 ? '#2c693f' : '#599a48']));
      return out;
    },
    water: () => false,
    barrier: (side, track, s) => (track.openSide(s) * side > 0 ? { x: 8.75, high: 0.75, colors: ['#f4f0e0', '#2b2b38'], top: '#f4f0e0' } : null),
    populate(track, rng, add) {
      for (let s = 20; s < track.length; s += 6) for (const side of [-1, 1]) {
        const up = track.openSide(s) * side < 0, r = rng();
        const lift = (x) => (up ? 2.5 + Math.min(x - 11, 40) * 0.42 : -(x - 9) * 0.42);
        if (r < 0.3) { const x = rng.range(13, 44); add(s, side * x, rng.pick(['oak', 'oak2']), { lift: lift(x) }); }
        else if (r < 0.62) { const x = rng.range(12, 20); add(s, side * x, 'teabush', { lift: lift(x) }); }
        else if (r < 0.66 && up) add(s, side * 10.4, 'rock', { lift: 1.2 });
        else if (r < 0.7 && up) add(s, side * 11.4, 'flowers', { lift: 2.4 });
      }
      for (let s = 260, i = 0; s < track.finish; s += rng.range(360, 480), i++) { const side = track.openSide(s) > 0 ? -1 : 1; add(s, side * 12.6, ['sign2', 'sign4', 'sign5', 'sign3'][i % 4], { lift: 1.4 }); }
    },
    poles: 0,
  },

  harbour: {
    sky: ['#0f1030', '#3a1b5e', '#d9556f'], haze: '#4a2158', far: 250, sun: { at: -0.25, up: 0.3, size: 0.045, color: '#f7e9c8' },
    clouds: '#5b2a6e', road: ['#2c2740', '#28233a'], line: '#d8cfe8', night: 0.5, rain: 0.35,
    layers: [{ color: '#3d2260', height: 0.11, rough: 0, seed: 14, skyline: true }, { color: '#271747', height: 0.07, rough: 0, seed: 27, skyline: true }],
    ground(side, track, s, y0) {
      const dock = smooth((track.openSide(s) * side + 0.2) / 0.8);
      return [
        [7.15, y0 + 0.17, '#8f86a0', '#3c3552'],
        [12.2, y0 + 0.17, '#3d3656', '#372f4f'],
        [24, lerp(y0, -0.5, dock), '#2a2344', '#261f3f'],
        [60, lerp(y0 - 1, -2, dock), mix('#221c3a', '#1b2a52', dock), mix('#221c3a', '#1b2a52', dock)],
        [220, -2.2, mix('#1d1834', '#1d3160', dock), mix('#1d1834', '#1d3160', dock)],
      ];
    },
    water: (side, track, s) => track.openSide(s) * side > 0.6,
    barrier: (side, track, s) => (track.openSide(s) * side > 0.1 ? { x: 11.3, high: 0.9, colors: ['#6a5f86', '#584e74'], top: '#8f86a0' } : null),
    populate(track, rng, add) {
      for (let s = 30; s < track.length; s += 30) for (const side of [-1, 1]) {
        add(s + (side > 0 ? 15 : 0), side * 8.6, 'lamp', { flip: side > 0, glow: '#ffcf80', glowX: side * -0.8, glowY: 7, pool: true });
        if (track.openSide(s) * side > 0.4) {
          if (rng() < 0.6) add(s + 8, side * rng.range(19, 26), 'containers', { y: -0.4 });
          if (rng() < 0.3) add(s + 14, side * rng.range(48, 80), 'crane', { y: -2 });
          if (rng() < 0.2) add(s + 4, side * rng.range(30, 50), 'boat', { y: -2 });
        } else if (rng() < 0.22) add(s + 10, side * 10.6, rng.pick(['stall', 'crowd1', 'crowd2']));
      }
      const neon = [['neon1', '#ff5f7a'], ['neon2', '#58e6ff'], ['neon3', '#ffb24a'], ['neon4', '#c8ff6a']];
      for (let s = 150, i = 0; s < track.finish; s += rng.range(110, 190), i++) { const side = i % 2 ? 1 : -1, [name, color] = neon[i % 4]; add(s, side * 10.4, name, { glow: color, glowY: 3.7, pool: true }); }
    },
    poles: 0,
    /** Rows of buildings along the closed side. One entry per road step, null where there is a gap. */
    walls(track, rng) {
      const paints = ['#4d3a78', '#6b3566', '#37457d', '#7a4256', '#2f5068', '#58407a'];
      return [-1, 1].map((side) => {
        const list = new Array(track.count).fill(null);
        for (let i = 4; i < track.count;) {
          const n = 3 + Math.floor(rng() * 5), block = { floors: 2 + Math.floor(rng() * 5), paint: rng.pick(paints), seed: Math.floor(rng() * 1e5), from: i, to: i + n, setback: 12.4 + rng() * 1.5 };
          for (let k = i; k < i + n && k < track.count; k++) if (track.openSide(k * STEP) * side < -0.1) list[k] = block;
          i += n + (rng() < 0.3 ? 2 : 0);
        }
        return list;
      });
    },
  },
};

/** Put scenery, warning arrows, poles and crowds along the road, grouped by road step. */
export function dress(track) {
  const theme = THEMES[track.def.theme], rng = makeRng(track.def.seed), at = Array.from({ length: track.count }, () => []);
  const add = (s, x, sprite, extra = {}) => { const i = Math.round(s / STEP); if (i > 0 && i < track.count) at[i].push({ s, x, sprite, ...extra }); };
  theme.populate(track, rng, add);
  const beside = track.def.theme === 'tea' ? 9.6 : 9.2;
  for (let i = 12; i < track.count - 12; i++) { // arrows on the outside of tight bends
    const b = track.bend[i];
    if (Math.abs(b) > 0.0052 && i % 5 === 0 && track.heightAt(i * STEP) >= 0) add(i * STEP, -Math.sign(b) * beside, b > 0 ? 'chevR' : 'chevL');
  }
  for (const s of [track.start + 22, track.start + 34, track.finish - 16, track.finish - 4, track.finish + 10]) { add(s, -11, 'crowd1'); add(s + 3, 11, 'crowd2'); }
  for (let km = 500; km < track.finish; km += 500) add(km, -8.1, 'stone');
  const poles = [];
  if (theme.poles) for (let s = 30; s < track.length; s += theme.poles) poles.push(s);
  return { theme, at, poles: new Set(poles.map((s) => Math.round(s / STEP))), poleGap: Math.round(theme.poles / STEP) || 1, walls: theme.walls ? theme.walls(track, rng) : null };
}

/** The sky and the far hills, painted once as a strip that wraps round. */
export function paintBackdrop(theme, width, height) {
  const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const sky = make(8, height), sc = sky.getContext('2d'), g = sc.createLinearGradient(0, 0, 0, height);
  g.addColorStop(0, theme.sky[0]); g.addColorStop(0.55, theme.sky[1]); g.addColorStop(0.95, theme.sky[2]); g.addColorStop(1, theme.haze);
  sc.fillStyle = g; sc.fillRect(0, 0, 8, height);

  const clouds = make(width, height), cc = clouds.getContext('2d'), rng = makeRng(77);
  for (let i = 0; i < 9; i++) {
    const x = (i + rng()) * (width / 9), y = height * rng.range(0.25, 0.82), w = width * rng.range(0.05, 0.12), h = w * rng.range(0.07, 0.13);
    for (const dx of [-width, 0, width]) for (let k = 0; k < 4; k++) { cc.globalAlpha = 0.34; cc.fillStyle = theme.clouds; cc.beginPath(); cc.ellipse(x + dx + (k - 1.5) * w * 0.32, y - (k % 2) * h * 0.9, w * (0.55 - k * 0.07), h, 0, 0, 7); cc.fill(); }
  }
  if (theme.night) for (let i = 0; i < 160; i++) { cc.globalAlpha = rng.range(0.2, 0.9); cc.fillStyle = '#fff'; cc.fillRect(rng() * width, rng() * height * 0.6, 1.5, 1.5); }

  const layers = theme.layers.map((L) => {
    const h = Math.ceil(height * 0.5), c = make(width, h), x = c.getContext('2d'), r = makeRng(L.seed), high = L.height * height * 2;
    x.fillStyle = L.color; x.beginPath(); x.moveTo(0, h);
    if (L.skyline) {
      const lights = [];
      for (let px = 0; px < width;) { const w = r.range(14, 46), top = h - high * r.range(0.35, 1); x.lineTo(px, top); x.lineTo(px + w, top); for (let ly = top + 5; ly < h - 3; ly += 7) for (let lx = px + 4; lx < px + w - 4; lx += 7) if (r() < 0.28) lights.push([lx, ly]); px += w; }
      x.lineTo(width, h); x.fill(); x.fillStyle = '#ffcf80'; x.globalAlpha = 0.75; for (const [lx, ly] of lights) x.fillRect(lx, ly, 2.4, 3);
    } else {
      const waves = Array.from({ length: 5 }, (_, i) => [Math.round(L.rough * (i + 1) * 0.8 + 1), r() * 7, 1 / (i + 1)]);
      for (let px = 0; px <= width; px += 3) { let v = 0; for (const [f, p, a] of waves) v += Math.sin((px / width) * Math.PI * 2 * f + p) * a; x.lineTo(px, h - high * clamp(0.5 + v * 0.24, 0.12, 1)); }
      x.lineTo(width, h); x.fill();
      if (L.palms) for (let i = 0; i < 90; i++) { const px = r() * width, top = h - high * r.range(0.9, 1.5); x.fillRect(px, top, 1.6, h - top); for (let k = 0; k < 7; k++) { const a = (k / 6) * Math.PI; x.beginPath(); x.ellipse(px + Math.cos(a) * 6, top - Math.sin(a) * 2.5 + 1, 6.5, 1.5, -a * 0.35 + 0.5, 0, 7); x.fill(); } }
      const mist = x.createLinearGradient(0, h - high, 0, h); mist.addColorStop(0, theme.haze + '00'); mist.addColorStop(1, theme.haze + 'dd'); x.globalCompositeOperation = 'source-atop'; x.fillStyle = mist; x.fillRect(0, 0, width, h);
    }
    return c;
  });
  return { sky, clouds, layers };
}
