// Small helpers shared by every module.

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
/** Frame-rate independent "move towards": rate is roughly how many times a second the gap closes. */
export const approach = (v, target, rate, dt) => target + (v - target) * Math.exp(-rate * dt);

/** Seeded random numbers, so a road looks the same every time and tests repeat. */
export function makeRng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (lo, hi) => lo + next() * (hi - lo);
  next.pick = (list) => list[Math.floor(next() * list.length)];
  return next;
}

/** A stable random number for an integer, for details that must not flicker between frames. */
export function hash(n) {
  n = Math.imul((n | 0) ^ 0x5bd1e995, 0x27d4eb2d);
  n ^= n >>> 15;
  n = Math.imul(n, 0x85ebca6b);
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296;
}

const parsed = new Map();
export function rgb(hex) {
  let c = parsed.get(hex);
  if (!c) {
    const n = parseInt(hex.slice(1), 16);
    c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    parsed.set(hex, c);
  }
  return c;
}

const mixed = new Map();
/** Mix two #rrggbb colours. t is rounded to 1/24 so the results can be cached. */
export function mix(a, b, t) {
  const q = Math.round(clamp(t, 0, 1) * 24);
  if (q === 0) return a;
  if (q === 24) return b;
  const key = a + b + q;
  let out = mixed.get(key);
  if (!out) {
    const A = rgb(a), B = rgb(b), k = q / 24;
    out = '#' + [0, 1, 2].map((i) => Math.round(A[i] + (B[i] - A[i]) * k).toString(16).padStart(2, '0')).join('');
    mixed.set(key, out);
  }
  return out;
}

export const rupees = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
