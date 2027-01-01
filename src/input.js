// Keyboard and touch, turned into the one input object the race understands.
import { clamp } from './util.js';

const KEYS = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake',
  KeyJ: 'punch', KeyZ: 'punch', KeyK: 'kick', KeyX: 'kick',
};
const STRIKE_MEMORY = 0.2; // seconds a press is remembered, so an early tap still counts

export class Input {
  constructor() {
    this.held = new Set();
    this.touch = false;          // true once a finger has been used
    this.fingers = new Map();    // pointerId -> { role, startX, x }
    this.punchFor = this.kickFor = 0;
  }

  key(code, down) {
    const name = KEYS[code];
    if (!name) return false;
    if (down && !this.held.has(name)) { if (name === 'punch') this.punchFor = STRIKE_MEMORY; if (name === 'kick') this.kickFor = STRIKE_MEMORY; }
    this.held[down ? 'add' : 'delete'](name);
    return true;
  }

  /** Where the touch controls sit for a screen of this size. */
  layout(W, H) {
    const k = clamp(Math.min(W, H) / 390, 0.85, 1.35), low = H - 22 * k;
    return {
      steer: { x: 92 * k, y: low - 62 * k, r: 60 * k },
      punch: { x: W - 64 * k, y: low - 48 * k, r: 46 * k },
      kick: { x: W - 152 * k, y: low - 30 * k, r: 36 * k },
      brake: { x: W - 58 * k, y: low - 142 * k, r: 32 * k },
    };
  }

  down(id, x, y, W, H) {
    const pads = this.layout(W, H);
    const on = (p) => Math.hypot(x - p.x, y - p.y) < p.r * 1.22;
    const role = ['punch', 'kick', 'brake'].find((n) => on(pads[n])) || (x < W * 0.5 && y > H * 0.3 ? 'steer' : null);
    if (!role) return;
    if (role === 'punch') this.punchFor = STRIKE_MEMORY;
    if (role === 'kick') this.kickFor = STRIKE_MEMORY;
    this.fingers.set(id, { role, startX: x, x, reach: pads.steer.r * 0.72 });
  }

  move(id, x) {
    const f = this.fingers.get(id);
    if (!f) return;
    f.x = x;
    // The centre follows a thumb that slides too far, so turning back is instant.
    if (f.role === 'steer') f.startX = clamp(f.startX, x - f.reach * 1.25, x + f.reach * 1.25);
  }

  up(id) { this.fingers.delete(id); }
  release() { this.held.clear(); this.fingers.clear(); this.strikesDone(); }
  strikesDone() { this.punchFor = this.kickFor = 0; }
  using(role) { for (const f of this.fingers.values()) if (f.role === role) return true; return false; }

  read(dt) {
    this.punchFor -= dt; this.kickFor -= dt;
    let steer = (this.held.has('right') ? 1 : 0) - (this.held.has('left') ? 1 : 0);
    for (const f of this.fingers.values()) if (f.role === 'steer') steer = clamp((f.x - f.startX) / f.reach, -1, 1);
    const brake = this.held.has('brake') || this.using('brake');
    // On a touch screen the throttle holds itself, so two thumbs are enough.
    return { steer, brake, gas: !brake && (this.held.has('gas') || this.touch), punch: this.punchFor > 0, kick: this.kickFor > 0 };
  }
}
