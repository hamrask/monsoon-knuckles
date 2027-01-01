// Turns a road definition into geometry. No drawing here, so the race can run without a screen.
import { clamp, lerp, smooth, makeRng } from './util.js';
import { ROAD_HALF } from './config.js';

export const STEP = 4;        // metres between samples
export const START_S = 60;    // where the grid lines up
const RUN_OUT = 420;          // road left after the finish line

export class Track {
  constructor(def) {
    this.def = def;
    const bend = [], height = [];
    let y = 0;
    for (const [length, radius, climb] of [...def.pieces, [RUN_OUT, 0, 0]]) {
      const n = Math.round(length / STEP);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        bend.push(radius ? (smooth(t / 0.3) * smooth((1 - t) / 0.3)) / radius : 0);
        height.push(y + climb * smooth(t));
      }
      y += climb;
    }
    for (const [at, length, h] of def.humps) {
      const a = Math.round(at / STEP), n = Math.round(length / STEP);
      for (let i = 0; i <= n; i++) height[a + i] += (h * (1 - Math.cos((2 * Math.PI * i) / n))) / 2;
    }
    this.count = bend.length;
    this.bend = Float32Array.from(bend);
    this.height = Float32Array.from(height);
    this.heading = new Float32Array(this.count);
    this.cx = new Float32Array(this.count);
    this.cz = new Float32Array(this.count);
    let h = 0, x = 0, z = 0;
    for (let i = 0; i < this.count; i++) {
      this.heading[i] = h; this.cx[i] = x; this.cz[i] = z;
      h += this.bend[i] * STEP;
      x += Math.sin(h) * STEP;
      z -= Math.cos(h) * STEP;
    }
    this.length = (this.count - 1) * STEP;
    this.finish = this.length - RUN_OUT + STEP;
    this.start = START_S;
    this.placeHazards();
  }

  sample(list, s) {
    const f = clamp(s / STEP, 0, this.count - 1.001), i = f | 0;
    return lerp(list[i], list[i + 1], f - i);
  }
  bendAt(s) { return this.sample(this.bend, s); }
  heightAt(s) { return this.sample(this.height, s); }
  headingAt(s) { return this.sample(this.heading, s); }
  slopeAt(s) { return (this.heightAt(s + 1.5) - this.heightAt(s - 1.5)) / 3; }

  /** World position of a point x metres right of the centre line, s metres down the road. */
  point(s, x, y, out) {
    const h = this.headingAt(s);
    out.x = this.sample(this.cx, s) + Math.cos(h) * x;
    out.z = this.sample(this.cz, s) + Math.sin(h) * x;
    out.y = y;
    return out;
  }

  /**
   * Which side drops away, from -1 (left) to 1 (right). Each theme reads it its own way:
   * water on the backwater road, the valley on the ghat, the docks in the harbour.
   */
  openSide(s) {
    const cycle = this.def.theme === 'tea' ? 900 : 1300;
    const wave = Math.sin((s / cycle) * Math.PI * 2 + this.def.seed);
    return clamp(wave * 4, -1, 1);
  }

  /** True on the humpback bridges of the backwater road, which have a low wall on both sides. */
  bridgeAt(s) {
    return this.def.theme === 'backwater' && this.def.humps.some(([at, length]) => s > at - 6 && s < at + length + 6);
  }

  /** The edge a rider cannot cross. side is -1 or 1. */
  edge(side, s) {
    const open = this.openSide(s) * side;
    if (this.bridgeAt(s)) return { x: 7.4, kind: 'wall' };
    if (this.def.theme === 'backwater') return open > 0.5 ? { x: 11.6, kind: 'water' } : { x: 12.2, kind: 'wall' };
    if (this.def.theme === 'tea') return { x: 8.2, kind: 'wall' };
    return open > 0.5 ? { x: 10.6, kind: 'wall' } : { x: 11.2, kind: 'wall' };
  }

  placeHazards() {
    const rng = makeRng(this.def.seed * 97);
    const from = START_S + 420, to = this.finish - 250;
    const spread = (n) => Array.from({ length: n }, (_, i) => from + ((i + rng()) / n) * (to - from));
    this.cows = spread(this.def.cows).map((s) => ({ s, x: rng.pick([-5.6, -3.4, 0, 3.6]), flip: rng() < 0.5 }));
    this.potholes = spread(this.def.potholes).map((s) => ({ s, x: rng.range(-ROAD_HALF + 1, ROAD_HALF - 1), r: rng.range(0.5, 0.85) }));
  }
}
