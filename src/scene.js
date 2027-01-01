// Draws one frame of the race: sky, road, scenery, traffic, riders and effects, far things first.
import { Camera, NEAR, frameAt } from './camera.js';
import { PLAYER_LOOK, ROAD_HALF } from './config.js';
import { dress, paintBackdrop } from './themes.js';
import { drawBike, drawTumbler } from './rig.js';
import { glow, SpriteSet } from './sprites.js';
import { letter } from './lettering.js';
import { STEP } from './track.js';
import { approach, clamp, hash, lerp, mix } from './util.js';

const RIDER_SIZE = 1.14; // riders are drawn slightly larger than life so fights read well
const PANORAMA = 2.4;    // radians covered by one copy of the far hills

// Side outlines as [position along, height], and the colour of each top edge, from the end nearest you.
const SHAPES = {
  car_away: { outline: [[0, 0.3], [0, 0.95], [0.07, 1.48], [0.56, 1.5], [0.78, 0.98], [1, 0.86], [1, 0.3]], tops: [null, 'body', 'glass', 'body'], art: 'car_back' },
  car_near: { outline: [[0, 0.3], [0, 0.86], [0.22, 0.98], [0.44, 1.5], [0.93, 1.48], [1, 0.95], [1, 0.3]], tops: [null, 'body', 'glass', 'body'], art: 'car_front' },
  rickshaw_away: { outline: [[0, 0.3], [0, 1.7], [0.08, 1.8], [0.7, 1.78], [0.86, 1.1], [1, 0.7], [1, 0.3]], tops: [null, '#d9a318', 'glass', '#26402c'], art: 'rickshaw_back' },
  rickshaw_near: { outline: [[0, 0.3], [0, 1.7], [0.2, 1.8], [0.95, 1.78], [1, 1.5], [1, 0.3]], tops: [null, '#d9a318'], art: 'rickshaw_front' },
  bus_away: { outline: [[0, 0.5], [0, 3.15], [1, 3.15], [1, 0.5]], tops: [null], art: 'bus_back' },
  bus_near: { outline: [[0, 0.5], [0, 3.15], [1, 3.15], [1, 0.5]], tops: [null], art: 'bus_front' },
  lorry_away: { outline: [[0, 0.7], [0, 2.75], [0.72, 2.75], [0.73, 3.35], [1, 3.3], [1, 0.7]], tops: [null], art: 'lorry_back' },
  lorry_near: { outline: [[0, 0.6], [0, 3.35], [0.27, 3.35], [0.28, 2.75], [1, 2.75], [1, 0.6]], tops: [null], art: 'lorry_front' },
};
const BODY = { car: ['#d9dde0', '#b5332a', '#3c6fa8', '#e7c14c'], rickshaw: ['#f2b81c'], bus: ['#c9302c'], lorry: ['#b5451f'] };

export class Scene {
  constructor(track) {
    this.track = track;
    Object.assign(this, dress(track));
    const { theme } = this;
    this.sprites = new SpriteSet({ haze: theme.haze, night: theme.night });
    this.backdrop = paintBackdrop(theme, 2048, 512);
    this.cam = new Camera();
    this.particles = [];
    this.words = [];
    this.shake = 0;
    this.reach = 1; // how far to draw: main lowers this on slow devices
    this.pull = 0;
    this.time = 0;
    this.camX = 0; this.camY = null; this.tilt = 0; this.room = 0;
  }

  // ---------------------------------------------------------------- camera

  aim(W, H, race, dt, calm) {
    const { track, cam } = this, p = race.player;
    const upright = H > W;
    const back = upright ? 5.7 : 6.1, high = upright ? 2.75 : 2.45;
    const focus = p.state === 'down' ? { s: lerp(p.s, p.body.s, 0.45), x: lerp(p.x, p.body.x, 0.45), y: track.heightAt(p.s) } : p;
    this.room = approach(this.room, p.state === 'down' ? 3 : 0, 4, dt); // step back to watch a fall
    this.camS = focus.s - back - this.room;
    if (this.camY === null) { this.camY = focus.y; this.camX = focus.x; }
    this.camX = approach(this.camX, focus.x * 0.9, 9, dt);
    this.camY = approach(this.camY, focus.y * 0.8 + track.heightAt(focus.s) * 0.2, 11, dt);
    this.tilt = approach(this.tilt, calm ? 0 : p.lean * 0.13, 6, dt);
    const speed = p.v / 64;
    this.pull = approach(this.pull, calm ? 0 : speed * speed * 0.16, 3, dt);
    this.shake = Math.max(0, this.shake - dt * 2.4);
    const jolt = calm ? 0 : this.shake * this.shake * 0.28, t = this.time;
    const here = track.point(this.camS, this.camX, 0, {}), ahead = track.point(focus.s + 16, this.camX * 0.75, 0, {});
    const yaw = Math.atan2(ahead.x - here.x, -(ahead.z - here.z));
    const ground = track.heightAt(this.camS);
    const y = Math.max(this.camY + high, ground + 1.3) + Math.sin(t * 47) * jolt;
    const climb = (track.heightAt(focus.s + 22) - track.heightAt(focus.s)) / 22;
    cam.set(here.x + Math.sin(t * 61) * jolt * 0.6, y, here.z, yaw, clamp(climb * 0.55, -0.2, 0.2) - 0.03);
    const f = Math.min(H * 0.98, W * (upright ? 1.12 : 0.62)) * (1 - this.pull);
    cam.lens(f, W / 2, H * (upright ? 0.4 : 0.41));
  }

  // ---------------------------------------------------------------- frame

  draw(ctx, W, H, race, dt, { calm = false, aside = 0 } = {}) {
    this.time += dt;
    this.W = W; this.H = H; this.race = race;
    this.aim(W, H, race, dt, calm);
    this.cam.cx += W * aside; // the title screen pushes the action to one side
    ctx.save();
    ctx.translate(W / 2, H / 2); ctx.rotate(-this.tilt); ctx.scale(1.0 + Math.abs(this.tilt) * 0.9, 1.0 + Math.abs(this.tilt) * 0.9); ctx.translate(-W / 2, -H / 2);
    this.drawSky(ctx, W, H);
    this.drawWorld(ctx, race);
    this.drawParticles(ctx, dt);
    ctx.restore();
    this.drawWeather(ctx, W, H, race, calm);
    this.drawWords(ctx, dt);
  }

  drawSky(ctx, W, H) {
    const { cam, theme, backdrop } = this;
    const horizon = cam.cy + Math.tan(cam.pitch) * cam.f, pad = W * 0.1;
    ctx.drawImage(backdrop.sky, -pad, horizon - H * 0.75, W + pad * 2, H * 0.75 + 2);
    ctx.fillStyle = theme.sky[0]; ctx.fillRect(-pad, -H * 0.2, W + pad * 2, Math.max(0, horizon - H * 0.75 + H * 0.2) + 1);
    const wide = cam.f * PANORAMA;
    const strip = (img, h, base, speed = 1) => {
      let x = cam.cx - cam.yaw * cam.f * speed - wide / 2;
      x = ((x % wide) + wide) % wide - wide;
      for (; x < W + pad; x += wide) if (x + wide > -pad) ctx.drawImage(img, x, base - h, wide + 1, h);
    };
    strip(backdrop.clouds, H * 0.6, horizon - H * 0.04, 0.9);
    if (theme.sun) {
      const x = cam.cx + (theme.sun.at - cam.yaw) * cam.f, y = horizon - theme.sun.up * H, r = theme.sun.size * H, halo = r * 9;
      ctx.globalAlpha = theme.night ? 0.3 : 0.75; ctx.drawImage(glow(theme.night ? '#c8a0ff' : '#ffc46a'), x - halo / 2, y - halo / 2, halo, halo); ctx.globalAlpha = 1;
      ctx.fillStyle = theme.sun.color; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    }
    backdrop.layers.forEach((img) => strip(img, H * 0.5, horizon + 2));
    ctx.fillStyle = theme.haze; ctx.fillRect(-pad, horizon, W + pad * 2, H);
  }

  /** How far a depth has faded into the haze, 0 to 1. */
  fade(depth) { const k = depth / this.theme.far; return 1 - Math.exp(-k * k * 1.9); }

  drawWorld(ctx, race) {
    const { track, theme, cam } = this;
    const first = Math.ceil((this.camS + NEAR + 0.3) / STEP), last = Math.min(track.count - 2, first + Math.round((theme.far * 1.25 * this.reach) / STEP));
    const P = {}, rings = [];

    // One cross-section of the ground per road step, already projected.
    const section = (s) => {
      const y0 = track.heightAt(s);
      const put = (x, y) => { track.point(s, x, y, P); return cam.project(P.x, P.y, P.z); };
      const sides = [-1, 1].map((side) => theme.ground(side, track, s, y0).map(([x, y, a, b]) => ({ p: put(side * x, y), a, b })));
      const ring = { s, y0, put, sides, l: put(-ROAD_HALF, y0), r: put(ROAD_HALF, y0) };
      ring.fade = this.fade(Math.max(0, ring.l[3]));
      return ring;
    };
    rings.push(section(this.camS + NEAR + 0.2));
    for (let i = first; i <= last; i++) rings.push(section(i * STEP));

    // Things that move, sorted into the same steps.
    const movers = new Map();
    const put = (s, draw) => { const i = clamp(Math.ceil((s - first * STEP) / STEP), 0, rings.length - 2); if (!movers.has(i)) movers.set(i, []); movers.get(i).push({ s, draw }); };
    for (const c of race.traffic) if (c.s - c.len / 2 > this.camS + 0.5 && c.s < last * STEP) put(c.s - c.len / 2, () => this.drawVehicle(ctx, c));
    for (const r of race.riders) {
      if (r.s < this.camS + 1 || r.s > last * STEP) continue;
      let key = r.s - 1.1; // the back wheel reaches this far, so draw after the ground under it
      for (const c of race.traffic) { // riding alongside something long: draw after it if we are on the near side
        const near = c.s - c.len / 2;
        if (r.s > near && r.s < c.s + c.len / 2 && Math.abs(r.x - this.camX) < Math.abs(c.x - this.camX)) key = Math.min(key, near - 0.1);
      }
      put(key, () => this.drawRider(ctx, r));
      if (r.body && r.body.s > this.camS + 1) put(r.body.s, () => this.drawFallen(ctx, r));
    }
    for (const c of track.cows) if (c.s > this.camS + 1 && c.s < last * STEP) put(c.s, () => this.drawSprite(ctx, { s: c.s, x: c.x, sprite: 'cow', flip: c.flip }));
    for (const s of [track.start + 41, track.finish]) if (s > this.camS + 1 && s < last * STEP) put(s, () => this.drawGantry(ctx, s, s === track.finish));

    for (let k = rings.length - 2; k >= 0; k--) {
      const near = rings[k], far = rings[k + 1], i = first + k - 1;
      if (far.l[3] < NEAR) continue;
      this.drawGround(ctx, near, far, i);
      if (k > 0) {
        if (this.walls) this.drawWalls(ctx, near, far, i);
        this.drawBarriers(ctx, near, far, i);
        for (const o of this.at[i] || []) this.drawSprite(ctx, o);
        if (this.poles.has(i)) this.drawPole(ctx, i);
      }
      const list = movers.get(k);
      if (list) { list.sort((a, b) => b.s - a.s); for (const m of list) m.draw(); }
    }
  }

  drawGround(ctx, near, far, i) {
    const { theme, track } = this, band = Math.floor(i / 2) & 1, t = near.fade, haze = theme.haze;
    const quad = (a, b, c, d, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(a[0], a[1] + 1); ctx.lineTo(b[0], b[1] + 1); ctx.lineTo(c[0], c[1] - 0.6); ctx.lineTo(d[0], d[1] - 0.6); ctx.fill(); };
    near.sides.forEach((list, si) => {
      const other = far.sides[si], side = si ? 1 : -1, grow = side * 0.8;
      for (let j = list.length - 1; j >= 0; j--) {
        const inner = j ? list[j - 1].p : si ? near.r : near.l, innerFar = j ? other[j - 1].p : si ? far.r : far.l, o = list[j];
        quad([inner[0] - grow, inner[1]], o.p, other[j].p, [innerFar[0] - grow, innerFar[1]], mix(band ? o.a : o.b, haze, t));
      }
      if (t < 0.55 && theme.water(side, track, near.s)) { // glints on the water
        ctx.strokeStyle = theme.night ? '#ff9a7a' : '#d8fff0'; ctx.globalAlpha = (0.55 - t) * 0.9;
        for (let n = 0; n < 3; n++) {
          const h = hash(i * 7 + n * 131 + si * 17), blink = Math.sin(this.time * 2 + h * 40);
          if (blink < 0) continue;
          const g = near.put(side * lerp(17, 75, h), -1.68), w = g[2] * (0.4 + blink * 0.9);
          ctx.lineWidth = Math.max(0.7, g[2] * 0.05); ctx.beginPath(); ctx.moveTo(g[0] - w, g[1]); ctx.lineTo(g[0] + w, g[1]); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    });
    quad([near.l[0] - 0.5, near.l[1]], [near.r[0] + 0.5, near.r[1]], [far.r[0] + 0.5, far.r[1]], [far.l[0] - 0.5, far.l[1]], mix(theme.road[band], haze, t));
    if (t > 0.8) return;
    const strip = (x, w, color) => quad(near.put(x - w, near.y0), near.put(x + w, near.y0), far.put(x + w, far.y0), far.put(x - w, far.y0), mix(color, haze, t));
    if (theme.night) for (const x of [-1.7, 1.7]) strip(x, 0.9, mix(theme.road[band], '#5b4a86', 0.35)); // wet shine
    strip(0, 0.07, '#f6c21f'); 
    if (t < 0.6) { strip(-6.35, 0.08, theme.line); strip(6.35, 0.08, theme.line); }
    if (i % 3 === 0) { strip(-3.4, 0.07, theme.line); strip(3.4, 0.07, theme.line); }
    const line = Math.round(track.finish / STEP);
    if (i === line || i === Math.round((track.start + 40) / STEP)) for (let c = 0; c < 8; c++) strip(-ROAD_HALF + 0.85 + c * 1.7, 0.43, '#fff1cf');
    for (const p of track.potholes) if (p.s > near.s && p.s <= far.s) {
      const a = near.put(p.x, near.y0), b = far.put(p.x, far.y0), y = (a[1] + b[1]) / 2, sc = (a[2] + b[2]) / 2, flat = Math.max(1, Math.abs(a[1] - b[1]) / STEP * p.r);
      ctx.fillStyle = mix(mix(theme.road[0], '#191226', 0.45), haze, t); ctx.beginPath(); ctx.ellipse(a[0], y, sc * p.r, flat, 0, 0, 7); ctx.fill();
      ctx.fillStyle = mix(theme.rain ? mix(theme.sky[2], theme.road[0], 0.35) : '#3a3044', haze, t); ctx.beginPath(); ctx.ellipse(a[0], y + flat * 0.12, sc * p.r * 0.8, flat * 0.72, 0, 0, 7); ctx.fill();
    }
  }

  drawBarriers(ctx, near, far, i) {
    for (const side of [-1, 1]) {
      const b = this.theme.barrier(side, this.track, near.s);
      if (!b) continue;
      const g = near.put(side * b.x, near.y0), h = far.put(side * b.x, far.y0), g2 = near.put(side * b.x, near.y0 + b.high), h2 = far.put(side * b.x, far.y0 + b.high);
      ctx.fillStyle = mix(b.colors[i & 1], this.theme.haze, near.fade); ctx.beginPath(); ctx.moveTo(g[0], g[1]); ctx.lineTo(h[0], h[1]); ctx.lineTo(h2[0], h2[1]); ctx.lineTo(g2[0], g2[1]); ctx.fill();
      ctx.strokeStyle = mix(b.top, this.theme.haze, near.fade); ctx.lineWidth = Math.max(0.8, g2[2] * 0.12); ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(g2[0], g2[1]); ctx.lineTo(h2[0], h2[1]); ctx.stroke();
    }
  }

  drawWalls(ctx, near, far, i) {
    const { haze } = this.theme, t = near.fade;
    [-1, 1].forEach((side, si) => {
      const b = this.walls[si][i];
      if (!b) return;
      const x = side * b.setback, high = b.floors * 3.3 + 1, base = this.track.heightAt(b.from * STEP), paint = mix(b.paint, haze, t);
      const at = (ring, h) => ring.put(x, base + h);
      const a = at(near, -3), c = at(far, -3), a2 = at(near, high), c2 = at(far, high);
      const quad = (p, q, r, s, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.lineTo(r[0], r[1]); ctx.lineTo(s[0], s[1]); ctx.fill(); };
      quad([a[0] + side, a[1]], c, c2, [a2[0] + side, a2[1]], paint);
      if (t < 0.7) for (let f = 0; f < b.floors; f++) { // one window per floor per step
        const lit = hash(b.seed + i * 31 + f * 7), y = f * 3.3 + 1.2, shop = f === 0;
        const color = shop ? ['#ffb24a', '#58e6ff', '#ff5f9a', '#ffd98a'][(b.seed + i) % 4] : lit < 0.42 ? '#ffd98a' : mix(b.paint, '#0f1030', 0.5);
        const w = (ring, v, back) => { const p = at(ring, v), q = at(back, v); return [lerp(p[0], q[0], 0.22), lerp(p[1], q[1], 0.22)]; };
        quad(w(near, y, far), w(far, y, near), w(far, y + (shop ? 1.7 : 1.5), near), w(near, y + (shop ? 1.7 : 1.5), far), mix(color, haze, t * 0.8));
      }
      if (i === b.from || !this.walls[si][i - 1]) { // the end of the building that faces you
        const o = near.put(side * (b.setback + 16), base - 3), o2 = near.put(side * (b.setback + 16), base + high);
        quad(a, o, o2, a2, mix(mix(b.paint, '#0f1030', 0.35), haze, t));
        if (t < 0.5) for (let f = 1; f < b.floors; f++) for (let w = 0; w < 4; w++) if (hash(b.seed + f * 13 + w) < 0.3) {
          const q = near.put(side * (b.setback + 2 + w * 3.6), base + f * 3.3 + 2.7); ctx.fillStyle = mix('#ffcf80', haze, t); ctx.fillRect(q[0], q[1], side * q[2] * 1.4, q[2] * 1.4);
        }
      }
    });
  }

  spot(s, x, y) { const P = this.track.point(s, x, y, {}); return this.cam.project(P.x, P.y, P.z); }

  drawSprite(ctx, o) {
    const y = o.y ?? this.track.heightAt(o.s) + (o.lift || 0), p = this.spot(o.s, o.x, y), def = this.sprites.size(o.sprite);
    if (p[3] < 2) return;
    const w = def.w * p[2], h = def.h * p[2];
    if (p[0] + w < -60 || p[0] - w > this.W + 60 || h < 1.2) return;
    const fade = this.fade(p[3]), img = this.sprites.get(o.sprite, fade);
    if (o.flip) { ctx.save(); ctx.translate(p[0], 0); ctx.scale(-1, 1); ctx.drawImage(img, -w / 2, p[1] - h, w, h); ctx.restore(); } else ctx.drawImage(img, p[0] - w / 2, p[1] - h, w, h);
    if (o.glow) {
      ctx.globalCompositeOperation = 'lighter';
      const g = glow(o.glow), r = p[2] * 2.6, gx = p[0] + (o.glowX || 0) * p[2];
      ctx.globalAlpha = 0.5 * (1 - fade); ctx.drawImage(g, gx - r, p[1] - o.glowY * p[2] - r, r * 2, r * 2);
      if (o.pool) { // light lying on the wet road, stretched towards you
        const q = this.spot(o.s, o.x * 0.55, this.track.heightAt(o.s)), rw = q[2] * 2.3; ctx.globalAlpha = 0.34 * (1 - fade); ctx.drawImage(g, q[0] - rw, q[1] - rw * 0.3, rw * 2, rw * 0.9);
      }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    }
  }

  drawPole(ctx, i) {
    const s = i * STEP, next = (i + this.poleGap) * STEP;
    for (const side of [-1]) {
      const x = side * 10.6;
      if (this.track.bridgeAt(s)) continue;
      this.drawSprite(ctx, { s, x, sprite: 'pole' });
      const y = this.track.heightAt(s) + 6.6, y2 = this.track.heightAt(next) + 6.6;
      ctx.strokeStyle = '#3a3448'; ctx.globalAlpha = 0.55 * (1 - this.fade(s - this.camS));
      for (const dx of [-0.7, 0.7]) { const a = this.spot(s, x + dx, y), m = this.spot((s + next) / 2, x + dx, (y + y2) / 2 - 1.6), b = this.spot(next, x + dx, y2); ctx.lineWidth = clamp(a[2] * 0.03, 0.5, 2); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(m[0], m[1], b[0], b[1]); ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
  }

  drawGantry(ctx, s, finish) {
    const y = this.track.heightAt(s), L = this.spot(s, -8.4, y), R = this.spot(s, 8.4, y), k = L[2], top = 6.4 * k, tall = 1.7 * k, f = this.fade(L[3]), haze = (c) => mix(c, this.theme.haze, f);
    ctx.fillStyle = haze('#3a3048'); ctx.fillRect(L[0] - k * 0.15, L[1] - top, k * 0.3, top); ctx.fillRect(R[0] - k * 0.15, R[1] - top, k * 0.3, top);
    const w = R[0] - L[0], lean = R[1] - L[1];
    ctx.save(); ctx.transform(1, lean / w, 0, 1, L[0], L[1] - top);
    ctx.fillStyle = haze(finish ? '#c9302c' : '#0d8a86'); ctx.fillRect(0, 0, w, tall);
    const n = 20; for (let i = 0; i < n; i++) { ctx.fillStyle = haze(i % 2 ? '#f6c21f' : '#fff1cf'); ctx.beginPath(); ctx.arc((i + 0.5) * (w / n), tall, w / n / 2, 0, Math.PI); ctx.fill(); }
    letter(ctx, finish ? 'Finish' : 'Monsoon Knuckles', w / 2, tall * 0.24, tall * 0.5, { fill: haze('#fff1cf'), align: 'center', maxWidth: w * 0.9 });
    ctx.restore();
  }

  tintAt(depth) { const { theme } = this, t = this.fade(depth); return (c) => mix(theme.night ? mix(c, '#150f35', theme.night * 0.45) : c, theme.haze, t); }

  drawVehicle(ctx, c) {
    const { track } = this, away = c.v > 0, shape = SHAPES[c.type + (away ? '_away' : '_near')], half = c.wid / 2;
    const origin = track.point(c.s, c.x, track.heightAt(c.s), {}), yaw = track.headingAt(c.s), slope = Math.atan(track.slopeAt(c.s));
    const place = frameAt(this.cam, origin, yaw, slope, 0), depth = place(0, 0, -c.len / 2)[3];
    if (depth < 1.2) return;
    const tint = this.tintAt(depth), body = BODY[c.type][c.paint % BODY[c.type].length], along = (u) => (u - 0.5) * c.len;
    const fill = (pts, color, line) => { ctx.fillStyle = tint(color); ctx.beginPath(); pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1])); ctx.closePath(); ctx.fill(); if (line) { ctx.strokeStyle = tint('#191226'); ctx.lineWidth = clamp(pts[0][2] * 0.045, 0.6, 4); ctx.lineJoin = 'round'; ctx.stroke(); } };
    // shadow
    ctx.globalAlpha = 0.35; fill([[-half - 0.15, 0], [half + 0.15, 0], [half + 0.15, 1], [-half - 0.15, 1]].map(([x, u]) => place(x, 0.02, along(u))), '#191226'); ctx.globalAlpha = 1;
    // top edges, far to near
    const o = shape.outline;
    for (let k = o.length - 3; k >= 1; k--) {
      const kind = shape.tops[k] ?? 'body', color = kind === 'body' ? mix(body, '#ffffff', 0.14) : kind === 'glass' ? '#7f9fae' : kind;
      fill([place(-half, o[k][1], along(o[k][0])), place(half, o[k][1], along(o[k][0])), place(half, o[k + 1][1], along(o[k + 1][0])), place(-half, o[k + 1][1], along(o[k + 1][0]))], color, true);
    }
    // the side you can see
    const rel = Math.cos(yaw) * (this.cam.x - origin.x) + Math.sin(yaw) * (this.cam.z - origin.z);
    if (Math.abs(rel) > half) {
      const x = Math.sign(rel) * half, at = (u, v) => place(x, v, along(u)), dark = mix(body, '#191226', 0.22);
      fill(o.map(([u, v]) => at(u, v)), c.type === 'rickshaw' ? '#26402c' : dark, true);
      const panel = (u, v, u2, v2, color) => fill([at(u, v), at(u2, v), at(u2, v2), at(u, v2)], color);
      const flip = (u) => (away ? u : 1 - u);
      if (c.type === 'bus') { panel(0.01, 1.3, 0.99, 1.7, '#f6dfa2'); for (let k = 0; k < 7; k++) panel(0.04 + k * 0.135, 1.95, 0.145 + k * 0.135, 2.75, '#37475a'); }
      if (c.type === 'lorry') { for (let k = 0; k < 4; k++) { const u = flip(0.03 + k * 0.17), u2 = flip(0.17 + k * 0.17); panel(u, 1.1, u2, 2.55, k % 2 ? '#0d8a86' : '#f6c21f'); panel(lerp(u, u2, 0.15), 1.25, lerp(u, u2, 0.85), 2.4, k % 2 ? '#f7739f' : '#1f4f9a'); } panel(flip(0.77), 0.8, flip(0.99), 3.2, '#e8801f'); panel(flip(0.81), 1.9, flip(0.95), 2.8, '#a8ccd4'); }
      if (c.type === 'car') { const g = away ? [[0.09, 1], [0.13, 1.4], [0.54, 1.42], [0.72, 1]] : [[0.28, 1], [0.46, 1.42], [0.87, 1.4], [0.91, 1]]; fill(g.map(([u, v]) => at(u, v)), '#50687a'); }
      if (c.type === 'rickshaw') { panel(flip(0.02), 1.05, flip(0.3), 1.7, '#f2b81c'); panel(flip(0.34), 0.75, flip(0.74), 1.68, '#3a3044'); panel(0.02, 1.68, 0.8, 1.8, '#f2b81c'); }
      for (const u of c.type === 'bus' || c.type === 'lorry' ? [0.16, 0.82] : [0.18, 0.82]) { const r = c.type === 'bus' || c.type === 'lorry' ? 0.48 : 0.3; const ring = []; for (let k = 0; k < 10; k++) { const a = (k / 10) * 6.283; ring.push(place(x, r + Math.sin(a) * r, along(u) + Math.cos(a) * r)); } fill(ring, '#1c1626'); }
    }
    // the flat end facing you
    const name = shape.art + (c.type === 'car' ? c.paint % 4 : ''), def = this.sprites.size(name), img = this.sprites.get(name, this.fade(depth));
    const bl = place(-def.w / 2, 0, -c.len / 2), br = place(def.w / 2, 0, -c.len / 2), tl = place(-def.w / 2, def.h, -c.len / 2);
    ctx.save(); ctx.transform((br[0] - bl[0]) / img.width, (br[1] - bl[1]) / img.width, (bl[0] - tl[0]) / img.height, (bl[1] - tl[1]) / img.height, tl[0], tl[1]); ctx.drawImage(img, 0, 0); ctx.restore();
    if (this.theme.night) {
      ctx.globalCompositeOperation = 'lighter'; const g = glow(away ? '#ff4a35' : '#ffe6a8'), up = c.type === 'bus' || c.type === 'lorry' ? 0.9 : 0.65;
      for (const s of [-1, 1]) { const p = place(s * half * 0.75, up, -c.len / 2), r = p[2] * (away ? 0.5 : 1.15); ctx.globalAlpha = 0.75 * (1 - this.fade(depth)); ctx.drawImage(g, p[0] - r, p[1] - r, r * 2, r * 2); const q = place(s * half * 0.75, 0, -c.len / 2 - 1); ctx.globalAlpha *= 0.5; ctx.drawImage(g, q[0] - r, q[1] - r * 0.3, r * 2, r * 1.4); }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    }
  }

  look(r) { return r.isPlayer ? PLAYER_LOOK : r.who; }

  shadow(ctx, s, x, w) { const p = this.spot(s, x, this.track.heightAt(s) + 0.02); ctx.globalAlpha = 0.35 * (1 - this.fade(p[3])); ctx.fillStyle = '#191226'; ctx.beginPath(); ctx.ellipse(p[0], p[1], p[2] * w, p[2] * w * 0.3, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }

  drawRider(ctx, r) {
    const { track } = this, down = r.state === 'down';
    if (r.safeT > 0 && r.state === 'riding' && Math.floor(this.time * 14) % 2 && r.safeT < 1.6) return;
    const origin = track.point(r.s, r.x, r.y, {}), depth = this.cam.project(origin.x, origin.y, origin.z)[3];
    if (depth < 1.2) return;
    const yaw = track.headingAt(r.s) + (down ? r.spin : r.steer * 0.1), pitch = Math.atan(track.slopeAt(r.s)) + (r.air ? 0.16 - r.airTime * 0.25 : 0);
    const roll = down ? 1.35 * Math.min(1, r.downT * 5) : r.lean;
    const place = frameAt(this.cam, origin, yaw, pitch, roll, RIDER_SIZE), scale = this.cam.f / depth, look = this.look(r);
    this.shadow(ctx, r.s, r.x, 0.55);
    if (this.theme.night && r.isPlayer && !down) this.drawHeadlight(ctx, r);
    const colors = r.isPlayer ? r.bike : { color: look.bike, trim: '#fff1cf' };
    const flinch = r.hitT < 0.35 ? r.hitSide * (1 - r.hitT / 0.35) : 0;
    const blocking = !r.isPlayer && r.s < this.race.player.s - 1.6; // between the camera and you: show it faintly
    const on = blocking ? this.blank() : ctx;
    drawBike(on, place, { ...colors, braking: this.braking && r.isPlayer, night: !!this.theme.night, tint: this.tintAt(depth), riderless: down, scale: scale * RIDER_SIZE }, { who: look, time: this.time + r.who.size * 9, pose: { crouch: clamp(r.v / 48, 0, 1), attack: r.attack, flinch, steer: r.steer, carry: r.umbrella > 0 } });
    if (blocking) { ctx.globalAlpha = 0.4; ctx.drawImage(this.scratch, 0, 0, this.W, this.H); ctx.globalAlpha = 1; }
  }

  /** An empty layer the size of the screen, for things that must fade as one piece. */
  blank() {
    this.scratch ??= document.createElement('canvas');
    if (this.scratch.width !== Math.ceil(this.W) || this.scratch.height !== Math.ceil(this.H)) { this.scratch.width = Math.ceil(this.W); this.scratch.height = Math.ceil(this.H); }
    const c = this.scratch.getContext('2d');
    c.clearRect(0, 0, this.W, this.H);
    return c;
  }

  drawHeadlight(ctx, r) {
    const a = this.spot(r.s + 1.5, r.x, this.track.heightAt(r.s)), L = this.spot(r.s + 32, r.x - 4.5, this.track.heightAt(r.s + 32)), R = this.spot(r.s + 32, r.x + 4.5, this.track.heightAt(r.s + 32));
    if (L[3] < 2) return;
    const g = ctx.createLinearGradient(0, a[1], 0, L[1]); g.addColorStop(0, 'rgba(255,230,170,.3)'); g.addColorStop(1, 'rgba(255,230,170,0)');
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(a[0] - a[2] * 0.25, a[1]); ctx.lineTo(L[0], L[1]); ctx.lineTo(R[0], R[1]); ctx.lineTo(a[0] + a[2] * 0.25, a[1]); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
  }

  drawFallen(ctx, r) {
    const b = r.body, origin = this.track.point(b.s, b.x, b.y, {}), depth = this.cam.project(origin.x, origin.y, origin.z)[3];
    if (depth < 1.2 || b.splashed) return;
    if (!b.wet) this.shadow(ctx, b.s, b.x, 0.5);
    drawTumbler(ctx, frameAt(this.cam, origin, this.track.headingAt(b.s) + b.turn * 0.3, b.turn, 0.5, RIDER_SIZE), this.look(r), this.tintAt(depth), this.cam.f / depth, this.time);
  }

  // ---------------------------------------------------------------- effects

  /** kind: 'dust' | 'spark' | 'spray' | 'bit' */
  burst(kind, n, s, x, y, { v = 0, color = null, power = 1 } = {}) {
    if (this.particles.length > 260) return;
    const R = Math.random;
    for (let i = 0; i < n; i++) {
      const base = { kind, s: s + R() - 0.5, x: x + R() * 0.6 - 0.3, y: y + R() * 0.3, t: 0 };
      if (kind === 'dust') Object.assign(base, { vs: v * 0.35 + R() * 3, vx: (R() - 0.5) * 3 * power, vy: 0.6 + R() * 1.6, life: 0.5 + R() * 0.6, size: 0.25 + R() * 0.3, grow: 1.5, color: color || '#c98a62', g: 0 });
      if (kind === 'spark') Object.assign(base, { vs: v * 0.7 + R() * 6, vx: (R() - 0.5) * 9 * power, vy: 1 + R() * 5, life: 0.25 + R() * 0.35, size: 0.035, grow: 0, color: color || '#ffd24a', g: 14 });
      if (kind === 'spray') Object.assign(base, { vs: v * 0.55, vx: (R() - 0.5) * 4 * power, vy: 1.5 + R() * 4 * power, life: 0.35 + R() * 0.4, size: 0.02 + R() * 0.035, grow: 0, color: color || '#e6f4f2', g: 12 });
      if (kind === 'bit') Object.assign(base, { vs: v * 0.6 + R() * 8, vx: (R() - 0.5) * 10 * power, vy: 2 + R() * 6, life: 0.7 + R() * 0.6, size: 0.07 + R() * 0.09, grow: 0, color: color || '#c9302c', g: 16 });
      this.particles.push(base);
    }
  }

  drawParticles(ctx, dt) {
    const { track, cam, theme } = this, P = {};
    this.particles = this.particles.filter((p) => (p.t += dt) < p.life);
    for (const p of this.particles) {
      p.vy -= p.g * dt; p.s += p.vs * dt; p.x += p.vx * dt; p.y = Math.max(track.heightAt(p.s) + 0.03, p.y + p.vy * dt);
      track.point(p.s, p.x, p.y, P);
      const [x, y, scale, depth] = cam.project(P.x, P.y, P.z);
      if (depth < 1.5) continue;
      const k = p.t / p.life, r = Math.min(scale * (p.size + p.grow * p.t), this.H * 0.09);
      ctx.globalAlpha = (p.kind === 'dust' ? 0.34 : 0.95) * (1 - k) * clamp((depth - 1.5) / 2.5, 0, 1); ctx.fillStyle = mix(p.color, theme.haze, this.fade(depth));
      if (p.kind === 'spark') { ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(1, r); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - p.vx * scale * 0.035, y + p.vy * scale * 0.035); ctx.stroke(); } else { ctx.beginPath(); ctx.arc(x, y, Math.max(0.6, r), 0, 7); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
  }

  /** A comic-book word that pops up where something landed. */
  shout(text, s, x, y, { color = '#f6c21f', size = 1, follow = null } = {}) { this.words.push({ text, s, x, y, color, size, follow, t: 0, turn: (Math.random() - 0.5) * 0.3, dy: Math.random() * 0.3 }); if (this.words.length > 5) this.words.shift(); }

  drawWords(ctx, dt) {
    this.words = this.words.filter((w) => (w.t += dt) < 0.85);
    for (const w of this.words) {
      const s = w.follow ? w.follow.s : w.s, x = w.follow ? w.follow.x : w.x, p = this.spot(s, x, (w.follow ? w.follow.y : 0) + w.y + w.t * 0.9 + w.dy);
      if (p[3] < 2) continue;
      const pop = w.t < 0.1 ? 0.4 + (w.t / 0.1) * 0.8 : 1.2 - Math.min(0.2, (w.t - 0.1) * 2), size = clamp(p[2] * 0.3, 15, Math.min(this.W, this.H) * 0.075) * pop * w.size;
      ctx.save(); ctx.globalAlpha = Math.min(1, (0.85 - w.t) * 5); const half = Math.min(this.W / 2, size * w.text.length * 0.6); ctx.translate(clamp(p[0], half, this.W - half), Math.max(p[1], size * 2)); ctx.rotate(w.turn);
      ctx.fillStyle = '#191226'; ctx.beginPath(); for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.283, r = i % 2 ? 1 : 1.35 + hash(i) * 0.3; ctx.lineTo(Math.cos(a) * size * w.text.length * 0.5 * r, Math.sin(a) * size * 1.25 * r); } ctx.fill();
      ctx.fillStyle = w.color; ctx.beginPath(); for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.283, r = i % 2 ? 0.92 : 1.25 + hash(i) * 0.3; ctx.lineTo(Math.cos(a) * size * w.text.length * 0.5 * r, Math.sin(a) * size * 1.25 * r); } ctx.fill();
      letter(ctx, w.text, 0, -size / 2, size, { fill: '#c9302c', outline: '#fff1cf', align: 'center', slant: 0.12, weight: 1.4, maxWidth: size * w.text.length * 0.86 });
      ctx.restore();
    }
  }

  drawWeather(ctx, W, H, race, calm) {
    const v = race.player.v, { rain } = this.theme, cx = W / 2, cy = this.cam.cy;
    if (rain) {
      ctx.strokeStyle = this.theme.night ? '#b9b0e8' : '#eef6f0'; ctx.globalAlpha = 0.34; ctx.lineWidth = Math.max(1, H / 620); ctx.beginPath();
      for (let i = 0, n = 110 * rain; i < n; i++) { // drops rush outwards as you go faster
        const a = hash(i) * 6.283, k = (hash(i * 3 + 1) + this.time * (0.9 + hash(i + 9) * 0.5)) % 1, d = (0.12 + k * k) * Math.max(W, H) * 0.8, L = (0.02 + v * 0.0012) * d + 7;
        const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.9 + k * H * 0.12; ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * L - 1, y + Math.sin(a) * L + H * 0.018);
      }
      ctx.stroke(); ctx.globalAlpha = 1;
    }
    if (!calm && v > 40) { // streaks at the edges when you are really moving
      ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = clamp((v - 40) / 60, 0, 0.3); ctx.lineWidth = Math.max(1.5, H / 420); ctx.beginPath();
      for (let i = 0; i < 16; i++) { const a = hash(i + Math.floor(this.time * 15) * 16) * 6.283, d = Math.hypot(W, H) * (0.4 + hash(i * 5 + Math.floor(this.time * 15)) * 0.1); ctx.moveTo(cx + Math.cos(a) * d, H / 2 + Math.sin(a) * d); ctx.lineTo(cx + Math.cos(a) * d * 1.22, H / 2 + Math.sin(a) * d * 1.22); }
      ctx.stroke(); ctx.globalAlpha = 1;
    }
  }

  /** Name and stamina above a rival's head. */
  tag(ctx, r, hot) {
    const p = this.spot(r.s, r.x, r.y + 2.35 * (r.who.size || 1)); if (p[3] < 3) return;
    const w = clamp(p[2] * 0.95, 44, 92), y = p[1] - 8;
    ctx.globalAlpha = 0.95; letter(ctx, r.who.short, p[0], y - 17, w * 0.13, { fill: '#fff1cf', outline: '#191226', outlineWidth: 1.6, align: 'center' });
    ctx.fillStyle = '#191226'; ctx.fillRect(p[0] - w / 2 - 2, y - 7, w + 4, 9); ctx.fillStyle = hot ? '#ff5a3c' : '#f6a821'; ctx.fillRect(p[0] - w / 2, y - 5, w * clamp(r.stamina / r.maxStamina, 0, 1), 5); ctx.globalAlpha = 1;
  }
}
