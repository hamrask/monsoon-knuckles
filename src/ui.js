// Menus, buttons and the race display. All of it is drawn on the same canvas as the game.
// The look is the back of a painted lorry: flat enamel colours, scalloped borders, hand lettering.
import { BIKES, RIVALS, ROADS } from './config.js';
import { Camera, frameAt } from './camera.js';
import { drawBike, drawPortrait } from './rig.js';
import { letter, measure } from './lettering.js';
import { clamp, rupees } from './util.js';

export const PAINT = { red: '#b8261c', deepRed: '#7d1613', gold: '#f6b31f', cream: '#fff1cf', teal: '#0d7f7c', deepTeal: '#0a5654', ink: '#1d1220', pink: '#e8418a' };
const BODY = 'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", "Liberation Sans", sans-serif';

export class UI {
  constructor(ctx) { this.ctx = ctx; this.spots = []; this.focus = 0; this.showFocus = false; this.pictures = {}; }

  begin(W, H, insets) { this.W = W; this.H = H; this.pad = insets; this.spots = []; }

  // ------------------------------------------------------------ pressing things

  /** Register something pressable. Returns true while the keyboard is on it. */
  spot(id, label, x, y, w, h, off = false) { this.spots.push({ id, label, x, y, w, h, off }); return this.showFocus && this.spots[this.focus]?.id === id; }
  hit(x, y) { return this.spots.find((s) => !s.off && x >= s.x - 4 && x <= s.x + s.w + 4 && y >= s.y - 4 && y <= s.y + s.h + 4); }
  /** Move the keyboard to the nearest thing in a direction. */
  move(dx, dy) {
    this.showFocus = true;
    const from = this.spots[this.focus]; if (!from) { this.focus = 0; return; }
    const cx = from.x + from.w / 2, cy = from.y + from.h / 2;
    let best = -1, bestCost = Infinity;
    this.spots.forEach((s, i) => {
      const ax = s.x + s.w / 2 - cx, ay = s.y + s.h / 2 - cy, along = ax * dx + ay * dy, across = Math.abs(ax * dy) + Math.abs(ay * dx);
      if (i !== this.focus && along > 4 && along + across * 2 < bestCost) { bestCost = along + across * 2; best = i; }
    });
    if (best >= 0) this.focus = best;
  }
  next(step) { this.showFocus = true; if (this.spots.length) this.focus = (this.focus + step + this.spots.length) % this.spots.length; }
  focusOn(id) { const i = this.spots.findIndex((s) => s.id === id); this.focus = Math.max(0, i); }
  get focused() { return this.spots[this.focus]; }

  // ------------------------------------------------------------ drawing pieces

  text(str, x, y, size, { color = PAINT.ink, align = 'left', weight = 600, max = 0 } = {}) {
    const c = this.ctx; c.font = `${weight} ${size}px ${BODY}`; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'alphabetic';
    if (max) { const w = c.measureText(str).width; if (w > max) c.font = `${weight} ${Math.floor((size * max * 10) / w) / 10}px ${BODY}`; }
    c.fillText(str, x, y); c.textAlign = 'left';
  }

  panel(x, y, w, h, fill, { edge = PAINT.ink, line = 3, r = 10, ring = false } = {}) {
    const c = this.ctx; c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill();
    c.strokeStyle = edge; c.lineWidth = line; c.stroke();
    if (ring) { c.beginPath(); c.roundRect(x - 5, y - 5, w + 10, h + 10, r + 5); c.strokeStyle = '#ffffff'; c.lineWidth = 4; c.stroke(); }
  }

  button(id, label, x, y, w, h, { fill = PAINT.gold, color = PAINT.deepRed, off = false } = {}) {
    const ring = this.spot(id, label, x, y, w, h, off), c = this.ctx;
    c.beginPath(); c.roundRect(x, y + 5, w, h, 12); c.fillStyle = PAINT.ink; c.fill();
    this.panel(x, y, w, h, off ? '#a99a86' : fill, { r: 12, ring });
    const size = clamp(h * 0.36, 14, 26);
    letter(c, label, x + w / 2, y + (h - size) / 2, size, { fill: off ? '#5d5148' : color, align: 'center', maxWidth: w - 24, weight: 1.35 });
  }

  scallops(x, y, w, down, a, b) {
    const c = this.ctx, n = Math.round(w / 26), r = w / n / 2;
    for (let i = 0; i < n; i++) { c.beginPath(); c.arc(x + r + i * r * 2, y, r, down ? 0 : Math.PI, down ? Math.PI : 0); c.fillStyle = i % 2 ? a : b; c.fill(); }
  }

  flower(x, y, r) {
    const c = this.ctx;
    for (let i = -2; i <= 2; i++) { c.save(); c.translate(x, y); c.rotate(i * 0.55); c.fillStyle = i % 2 ? '#ffb3cf' : PAINT.pink; c.beginPath(); c.ellipse(0, -r * 0.55, r * 0.24, r * 0.6, 0, 0, 7); c.fill(); c.restore(); }
  }

  /** The red enamel board behind every menu. */
  board() {
    const { ctx: c, W, H } = this;
    c.fillStyle = PAINT.red; c.fillRect(0, 0, W, H);
    c.fillStyle = PAINT.teal; c.fillRect(0, 0, W, 10); c.fillRect(0, H - 10, W, 10);
    this.scallops(0, 10, W, true, PAINT.gold, PAINT.cream); this.scallops(0, H - 10, W, false, PAINT.gold, PAINT.cream);
  }

  soundButton(muted, x, y) {
    const ring = this.spot('mute', muted ? 'Turn sound on' : 'Turn sound off', x, y, 44, 44), c = this.ctx;
    this.panel(x, y, 44, 44, PAINT.deepRed, { edge: PAINT.gold, line: 2, r: 22, ring });
    c.fillStyle = c.strokeStyle = PAINT.cream; c.beginPath(); c.moveTo(x + 12, y + 18); c.lineTo(x + 17, y + 18); c.lineTo(x + 24, y + 12); c.lineTo(x + 24, y + 32); c.lineTo(x + 17, y + 26); c.lineTo(x + 12, y + 26); c.fill();
    c.lineWidth = 2.5; c.beginPath(); if (muted) { c.moveTo(x + 28, y + 18); c.lineTo(x + 35, y + 26); c.moveTo(x + 35, y + 18); c.lineTo(x + 28, y + 26); } else { c.arc(x + 24, y + 22, 7, -0.9, 0.9); c.moveTo(x + 32.5, y + 13); c.arc(x + 24, y + 22, 12, -0.85, 0.85); } c.stroke();
  }

  // ------------------------------------------------------------ screens

  title({ muted, returning }) {
    const { ctx: c, W, H, pad } = this, wide = W > H * 1.1;
    const size = wide ? Math.min(W * 0.072, H * 0.155) : W * 0.118, x = wide ? W * 0.055 + pad.left : W / 2, align = wide ? 'left' : 'center', y = wide ? H * 0.12 : H * 0.085 + pad.top;
    const opt = { align, slant: 0.12, weight: 1.55, outline: PAINT.deepRed, outlineWidth: 1.1, drop: size * 0.17, dropColor: '#4a0b10' };
    const w1 = measure('Monsoon', size, 1.55), w2 = measure('Knuckles', size, 1.55);
    letter(c, 'Monsoon', x, y, size, { ...opt, fill: PAINT.gold });
    letter(c, 'Knuckles', x, y + size * 1.42, (size * w1) / w2, { ...opt, fill: PAINT.cream });
    const bw = wide ? Math.min(300, W * 0.28) : W * 0.7, bh = clamp(H * 0.09, 52, 72), bx = wide ? x + 4 : (W - bw) / 2, by = wide ? H - bh - H * 0.17 : H - bh - H * 0.15 - pad.bottom;
    const say = 'Race seven rivals. Fists, boots and umbrellas allowed.', s = clamp(W * 0.018, 15, 21), strip = wide ? Math.min(W * 0.62, s * 27) : W - 24;
    c.fillStyle = 'rgba(29,18,32,.78)'; c.beginPath(); c.roundRect(wide ? bx - 2 : 12, by - s * 2.9, strip, s * 2.1, 8); c.fill();
    this.text(say, wide ? bx + 14 : W / 2, by - s * 1.5, s, { color: PAINT.cream, align: wide ? 'left' : 'center', max: strip - 28 });
    this.button('play', returning ? 'Carry on' : 'Ride', bx, by, bw, bh);
    this.soundButton(muted, W - 60 - pad.right, 16 + pad.top);
  }

  hub(state) {
    const { ctx: c, W, H, pad } = this, wide = W > H * 1.1, short = wide && H < 520, m = clamp(W * 0.025, 14, 36);
    this.board();
    const top = 30 + pad.top, headSize = clamp(Math.min(W, H) * 0.045, 17, 30), left = m + pad.left, right = W - m - pad.right, bottom = H - 30 - pad.bottom;
    letter(c, 'Pick a road', left, top + 6, headSize, { fill: PAINT.cream, weight: 1.35 });
    this.soundButton(state.muted, right - 44, top - 4);
    letter(c, rupees(state.cash), right - 56, top + 6, headSize, { fill: PAINT.gold, align: 'right', weight: 1.35 });
    const y0 = top + headSize + (short ? 16 : 24), body = bottom - y0;

    if (wide) {
      const gap = short ? 10 : 18, lw = (right - left) * 0.6 - gap, rx = left + lw + gap * 1.6, rw = right - rx;
      const rowH = short ? 0 : clamp(body * 0.25, 110, 170), cardH = body - (rowH ? rowH + gap : 0), cw = (lw - gap * 2) / 3;
      ROADS.forEach((road, i) => this.roadCard(road, state, left + i * (cw + gap), y0, cw, cardH, false));
      if (rowH) this.grudges(state, left, y0 + cardH + gap, lw, rowH);
      const bh = short ? 46 : 66, each = (body - bh - gap * 2.4) / 3;
      BIKES.forEach((bike, i) => this.bikeCard(bike, state, rx, y0 + i * (each + gap * 0.7), rw, each, true));
      this.goButton(state, rx, bottom - bh - 2, rw, bh);
    } else {
      const gap = 12, bh = 58, full = right - left, room = body - bh - gap;
      const grudgeH = room > 610 ? 92 : 0, rest = room - (grudgeH ? grudgeH + gap : 0), roadH = (rest * 0.58) / 3 - gap * 0.8, bikeH = rest * 0.42 - gap * 1.4, bw = (full - gap * 2) / 3;
      ROADS.forEach((road, i) => this.roadCard(road, state, left, y0 + i * (roadH + gap * 0.8), full, roadH, true));
      const by = y0 + 3 * (roadH + gap * 0.8) + gap * 0.4;
      BIKES.forEach((bike, i) => this.bikeCard(bike, state, left + i * (bw + gap), by, bw, bikeH, false));
      if (grudgeH) this.grudges(state, left, by + bikeH + gap, full, grudgeH);
      this.goButton(state, left, bottom - bh - 2, full, bh);
    }
  }

  goButton(state, x, y, w, h) {
    const bike = BIKES.find((b) => b.id === state.look), owned = state.bikes.includes(bike.id);
    if (owned) this.button('race', 'Race', x, y, w, h);
    else if (state.cash >= bike.price) this.button('buy', `Buy for ${rupees(bike.price)}`, x, y, w, h, { fill: PAINT.cream });
    else this.button('race', `${rupees(bike.price - state.cash)} short`, x, y, w, h, { off: true });
  }

  roadCard(road, state, x, y, w, h, row) {
    const c = this.ctx, open = state.open.includes(road.id), picked = state.road === road.id, ring = this.spot('road:' + road.id, road.name, x, y, w, h);
    this.panel(x, y, w, h, picked ? PAINT.gold : PAINT.cream, { ring, line: 3 });
    const pw = row ? h * 1.35 : w - 12, ph = row ? h - 12 : clamp(h - 140, h * 0.45, w * 1.35), pic = this.pictures[road.id];
    c.save(); c.beginPath(); c.roundRect(x + 6, y + 6, pw, ph, 6); c.clip(); c.fillStyle = PAINT.deepTeal; c.fillRect(x + 6, y + 6, pw, ph);
    if (pic) { const k = Math.max(pw / pic.width, ph / pic.height); c.drawImage(pic, x + 6 + (pw - pic.width * k) / 2, y + 6 + (ph - pic.height * k) / 2, pic.width * k, pic.height * k); }
    if (!open) { c.fillStyle = 'rgba(29,18,32,.66)'; c.fillRect(x + 6, y + 6, pw, ph); this.lock(x + 6 + pw / 2, y + 6 + ph / 2, Math.min(pw, ph) * 0.17); }
    c.restore();
    const tx = row ? x + pw + 18 : x + 12, tw = row ? w - pw - 28 : w - 24, ty = row ? y + h * 0.14 : y + ph + 16, size = clamp(row ? h * 0.17 : w * 0.07, 11, 20), small = clamp(row ? h * 0.155 : w * 0.065, 13, 17);
    letter(c, road.name, tx, ty, size, { fill: PAINT.deepRed, maxWidth: tw, weight: 1.35 });
    const lines = open ? [road.blurb, `First prize ${rupees(road.prize[0])}`, state.best[road.id] ? `Your best: ${ordinal(state.best[road.id])}` : 'Not raced yet'] : ['Finish in the top three', `on ${ROADS[ROADS.indexOf(road) - 1].name} to open it`];
    let ly = ty + size + small * 1.5;
    for (const t of lines) for (const part of this.wrap(t, tw, small)) { if (ly > y + h - 6) return; this.text(part, tx, ly, small, { color: '#3a2430', weight: 500 }); ly += small * 1.38; }
  }

  wrap(str, width, size) {
    const c = this.ctx; c.font = `500 ${size}px ${BODY}`;
    const out = []; let line = '';
    for (const word of str.split(' ')) { const next = line ? line + ' ' + word : word; if (line && c.measureText(next).width > width) { out.push(line); line = word; } else line = next; }
    return out.concat(line);
  }

  lock(x, y, r) { const c = this.ctx; c.strokeStyle = PAINT.cream; c.lineWidth = r * 0.35; c.beginPath(); c.arc(x, y - r * 0.3, r * 0.6, Math.PI, 0); c.lineTo(x + r * 0.6, y); c.moveTo(x - r * 0.6, y - r * 0.3); c.lineTo(x - r * 0.6, y); c.stroke(); c.fillStyle = PAINT.cream; c.fillRect(x - r, y - r * 0.1, r * 2, r * 1.4); }

  bikeCard(bike, state, x, y, w, h, row) {
    const c = this.ctx, owned = state.bikes.includes(bike.id), picked = state.look === bike.id, ring = this.spot('bike:' + bike.id, bike.name, x, y, w, h);
    this.panel(x, y, w, h, picked ? PAINT.gold : PAINT.cream, { ring });
    const pw = row ? Math.min(h * 1.3, w * 0.4) : w - 8, ph = row ? h : h * 0.46;
    const cam = new Camera(); cam.set(0, 1.1, 5, 0, -0.12); const px = Math.min(pw / 2.35, ph / 1.75); cam.lens(px * 5, x + 4 + pw / 2, y + ph * 0.5);
    drawBike(c, frameAt(cam, { x: 0, y: 0, z: 0 }, -1.05, 0, 0), { color: bike.color, trim: bike.trim, tint: (v) => v, riderless: true, scale: px });
    const tx = row ? x + pw + 12 : x + 9, tw = row ? w - pw - 24 : w - 18, size = clamp(row ? h * 0.13 : w * 0.1, 10.5, 19);
    let ty = row ? y + h * 0.12 : y + ph + 4;
    letter(c, bike.name, tx, ty, size, { fill: PAINT.deepRed, maxWidth: tw, weight: 1.35 });
    ty += size + (row ? h * 0.07 : 7);
    const bars = [['Speed', bike.top / 64], ['Grip', (bike.grip - 9) / 4.4], ['Body', bike.tough / 140]], small = clamp(row ? h * 0.1 : w * 0.105, 11, 15), step = row ? (y + h - ty - h * 0.06 - (row ? small * 1.5 : 0)) / 3 : Math.max(small + 2, (y + h - ty - small * 1.9) / 3);
    bars.forEach(([name, v], i) => { const by = ty + i * step, bx = tx + small * 3.2, bw = tw - small * 3.2; this.text(name, tx, by + small * 0.9, small, { weight: 500 }); c.fillStyle = 'rgba(29,18,32,.2)'; c.fillRect(bx, by + small * 0.3, bw, small * 0.5); c.fillStyle = PAINT.teal; c.fillRect(bx, by + small * 0.3, bw * clamp(v, 0.1, 1), small * 0.5); });
    if (owned) this.text(state.bike === bike.id ? 'Your ride' : 'Yours', tx, y + h - small * 0.6, small * 1.05, { color: PAINT.deepTeal, weight: 700, max: tw });
    else letter(c, rupees(bike.price), tx, y + h - small * 1.45, small * 0.85, { fill: PAINT.deepRed });
  }

  grudges(state, x, y, w, h) {
    const c = this.ctx, each = w / RIVALS.length;
    this.panel(x, y, w, h, PAINT.deepTeal, { edge: PAINT.gold, line: 2 });
    RIVALS.forEach((r, i) => {
      const cx = x + each * (i + 0.5), g = Math.round(state.feuds[r.id] || 0), size = h * 0.42;
      c.save(); c.beginPath(); c.rect(x + each * i + 2, y + 2, each - 4, h * 0.66); c.clip(); drawPortrait(c, cx, y + h * 0.45, size, r); c.restore();
      this.text(r.name.split(' ').slice(-1)[0], cx, y + h * 0.8, clamp(each * 0.16, 11, 14), { color: PAINT.cream, align: 'center', weight: 600, max: each - 4 });
      for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(cx + (k - 1) * 11, y + h * 0.9, 3.6, 0, 7); c.fillStyle = k < g ? '#ff6a3c' : 'rgba(255,241,207,.28)'; c.fill(); }
    });
  }

  pause(muted) {
    const { ctx: c, W, H } = this, w = Math.min(340, W - 48), h = 306, x = (W - w) / 2, y = Math.max(8, (H - h) / 2), k = Math.min(1, (H - 16) / h);
    c.fillStyle = 'rgba(29,18,32,.6)'; c.fillRect(0, 0, W, H);
    this.panel(x, y, w, h * k, PAINT.red, { edge: PAINT.gold, line: 4, r: 16 });
    letter(c, 'Paused', W / 2, y + 24 * k, 30 * k, { fill: PAINT.cream, align: 'center' });
    const items = [['resume', 'Carry on'], ['restart', 'Start again'], ['quit', 'Leave race']];
    items.forEach(([id, label], i) => this.button(id, label, x + 24, y + (76 + i * 60) * k, w - 48, 46 * k, i ? { fill: PAINT.cream } : {}));
    this.text(muted ? 'Sound is off (M)' : 'Sound is on (M)', W / 2, y + 280 * k, 14, { color: PAINT.cream, align: 'center' });
  }

  results({ race, pay, opened, cash, next }) {
    const { ctx: c, W, H, pad } = this, wide = W > H * 1.1, won = pay.finished && pay.place === 1;
    this.board();
    const m = clamp(W * 0.04, 16, 60), top = 34 + pad.top, bottom = H - 32 - pad.bottom, big = clamp(Math.min(W * 0.075, H * 0.1), 24, 58);
    const head = !pay.finished ? 'Bike wrecked' : won ? 'You won!' : pay.podium ? `${ordinal(pay.place)} place` : `${ordinal(pay.place)}. No prize`;
    letter(c, head, W / 2, top, big, { fill: won || pay.podium ? PAINT.gold : PAINT.cream, align: 'center', drop: big * 0.12, dropColor: '#4a0b10', slant: 0.1, maxWidth: W - m * 2 });
    const say = !pay.finished ? 'That bike has had enough. It will be fixed by your next race.' : opened ? `${opened} is open.` : pay.podium ? 'The top three get paid.' : 'Finish in the top three to get paid.';
    this.text(say, W / 2, top + big + 28, clamp(W * 0.02, 14, 18), { color: PAINT.cream, align: 'center', max: W - m * 2 });
    const y0 = top + big + 44, bh = clamp(H * 0.09, 44, 62), body = bottom - y0 - bh - 16, gap = 16;
    const colW = wide ? (W - m * 2 - gap) / 2 : W - m * 2, listH = wide ? body : body * 0.6, payH = wide ? body : body * 0.4 - gap;
    this.panel(m, y0, colW, listH, PAINT.cream);
    const rowH = (listH - 12) / race.order.length, t = clamp(rowH * 0.52, 11, 18);
    race.order.forEach((r, i) => {
      const y = y0 + 6 + i * rowH; if (r.isPlayer) { c.fillStyle = PAINT.gold; c.fillRect(m + 4, y, colW - 8, rowH); }
      letter(c, String(i + 1), m + 16, y + (rowH - t * 0.8) / 2, t * 0.8, { fill: PAINT.deepRed });
      this.text(r.who.name, m + 46, y + rowH / 2 + t * 0.36, t, { weight: r.isPlayer ? 800 : 500 });
      this.text(r.finishT !== null ? clock(r.finishT) : r.wrecked ? 'wrecked' : 'on the road', m + colW - 14, y + rowH / 2 + t * 0.36, t, { align: 'right', weight: 500 });
    });
    const px = wide ? m + colW + gap : m, py = wide ? y0 : y0 + listH + gap;
    this.panel(px, py, colW, payH, PAINT.deepTeal, { edge: PAINT.gold, line: 2 });
    const lineH = (payH - 12) / 6, ts = clamp(lineH * 0.56, 11, 18);
    pay.lines.forEach(([name, amount], i) => { const y = py + 6 + (i + 0.5) * lineH + ts * 0.36; this.text(name, px + 16, y, ts, { color: PAINT.cream, weight: 500 }); letter(c, rupees(amount), px + colW - 16, y - ts * 0.75, ts * 0.75, { fill: PAINT.cream, align: 'right', weight: 1.1 }); });
    const ty = py + 6 + 4 * lineH, big2 = clamp(lineH * 0.72, 13, 28);
    c.fillStyle = PAINT.gold; c.fillRect(px + 12, ty + 2, colW - 24, 2);
    letter(c, 'In hand', px + 16, ty + lineH - big2 * 0.3, big2, { fill: PAINT.gold }); letter(c, rupees(cash), px + colW - 16, ty + lineH - big2 * 0.3, big2, { fill: PAINT.gold, align: 'right' });
    const bw = (W - m * 2 - gap) / 2;
    this.button('again', 'Race again', m, bottom - bh - 2, bw, bh, next ? { fill: PAINT.cream } : {});
    this.button('hub', next ? 'Next road' : 'Garage', m + bw + gap, bottom - bh - 2, bw, bh, next ? {} : { fill: PAINT.cream });
  }

  // ------------------------------------------------------------ during the race

  hud({ race, input, countdown, toasts, touch, firstRace }) {
    const { ctx: c, W, H, pad } = this, p = race.player, tall = H > W, k = clamp(Math.min(W, H) / 600, 0.72, 1.25), x = 16 + pad.left, y = 14 + pad.top;
    const ink = { outline: PAINT.ink, outlineWidth: 1.5 };
    const w = letter(c, String(p.place), x, y, 46 * k, { fill: p.place <= 3 ? PAINT.gold : PAINT.cream, ...ink, slant: 0.1 });
    letter(c, `/${race.riders.length}`, x + w + 10 * k, y + 22 * k, 24 * k, { fill: PAINT.cream, ...ink, slant: 0.1 });

    // Progress along the road, with everyone on it.
    const bx = tall ? x : W * 0.3, bw = tall ? W - 32 - pad.left - pad.right : W * 0.4, by = tall ? y + 64 * k : y + 10, at = (s) => bx + bw * clamp((s - race.track.start) / (race.track.finish - race.track.start), 0, 1);
    c.fillStyle = 'rgba(29,18,32,.72)'; c.beginPath(); c.roundRect(bx - 6, by - 6, bw + 12, 12, 6); c.fill();
    for (const r of race.riders) if (!r.isPlayer) { c.beginPath(); c.arc(at(r.s), by, 4, 0, 7); c.fillStyle = r.who.suit; c.fill(); c.strokeStyle = PAINT.cream; c.lineWidth = 1; c.stroke(); }
    c.beginPath(); c.arc(at(p.s), by, 7, 0, 7); c.fillStyle = PAINT.gold; c.fill(); c.strokeStyle = PAINT.ink; c.lineWidth = 2; c.stroke();

    // Your stamina and your bike.
    const barW = (tall ? 104 : 150) * k, gx = touch || tall ? x : x, gy = touch || tall ? by + 18 + (tall ? 0 : 42 * k) : H - 64 * k;
    const bar = (label, v, color, i) => { const yy = gy + i * 24 * k, hh = 12 * k, lx = 46 * k; letter(c, label, gx, yy + 1, 10 * k, { fill: PAINT.cream, outline: PAINT.ink, outlineWidth: 1.8 }); c.fillStyle = 'rgba(29,18,32,.8)'; c.fillRect(gx + lx - 2, yy - 2, barW + 4, hh + 4); c.fillStyle = v < 0.3 && Math.floor(race.time * 6) % 2 ? '#ffffff' : color; c.fillRect(gx + lx, yy, barW * clamp(v, 0, 1), hh); };
    bar('You', p.stamina / p.maxStamina, '#ff6a3c', 0); bar('Bike', p.health / p.bike.tough, '#37c2ae', 1);
    if (p.umbrella) { letter(c, `Umbrella × ${p.umbrella}`, gx, touch || tall ? gy + 52 * k : gy - 24 * k, 11 * k, { fill: PAINT.gold, outline: PAINT.ink, outlineWidth: 1.8 }); }

    // Speed.
    const sx = W - 16 - pad.right, sy = touch || tall ? y + (tall ? 86 * k : 54) : H - 62 * k, size = 40 * k;
    const unit = letter(c, 'km/h', sx, sy + size - 13 * k, 13 * k, { fill: PAINT.cream, align: 'right', outline: PAINT.ink, outlineWidth: 1.6 });
    letter(c, String(Math.round(p.v * 3.6)), sx - unit - 10 * k, sy, size, { fill: PAINT.cream, align: 'right', ...ink, slant: 0.1 });

    // Pause.
    const ring = this.spot('pause', 'Pause', W - 58 - pad.right, 8 + pad.top, 46, 46); this.panel(W - 56 - pad.right, 10 + pad.top, 42, 42, 'rgba(29,18,32,.72)', { edge: PAINT.cream, line: 2, r: 21, ring });
    c.fillStyle = PAINT.cream; c.fillRect(W - 42 - pad.right, 23 + pad.top, 5, 16); c.fillRect(W - 33 - pad.right, 23 + pad.top, 5, 16);

    if (touch) this.touchPads(input);

    toasts.forEach((t, i) => { const a = Math.min(1, (t.life - t.t) * 3), s = clamp(Math.min(W, H) * 0.026, 13, 21), yy = (tall ? by + 92 * k : by + 26) + i * s * 2; c.globalAlpha = a; letter(c, t.text, W / 2, yy, s, { fill: t.color || PAINT.cream, align: 'center', outline: PAINT.ink, outlineWidth: 1.9, maxWidth: W - 30 }); c.globalAlpha = 1; });

    if (countdown > -0.7) {
      const n = Math.ceil(countdown), word = n > 0 ? String(n) : 'Go!', f = n > 0 ? countdown - n + 1 : 1, big = Math.min(W, H) * 0.2 * (1 + f * 0.25);
      letter(c, word, W / 2, H * 0.3 - big / 2, big, { fill: n > 0 ? PAINT.cream : PAINT.gold, align: 'center', outline: PAINT.deepRed, drop: big * 0.12, dropColor: '#4a0b10', slant: 0.1 });
      if (firstRace) {
        const lines = touch ? ['Drag your left thumb to steer', 'The throttle holds itself', 'Punch and kick with your right'] : ['Up or W: throttle.  Down or S: brake', 'Left and right, or A and D: steer', 'J or Z: punch.  K or X: kick.  P: pause'], s = clamp(W * 0.018, 14, 20), bh = lines.length * s * 1.55 + 20, yy = H * (tall ? 0.56 : 0.53), bw2 = Math.min(W - 24, s * 23);
        c.fillStyle = 'rgba(29,18,32,.82)'; c.beginPath(); c.roundRect((W - bw2) / 2, yy, bw2, bh, 10); c.fill();
        lines.forEach((t, i) => this.text(t, W / 2, yy + 10 + s * 1.15 + i * s * 1.55, s, { color: PAINT.cream, align: 'center', max: bw2 - 24 }));
      }
    }
  }

  touchPads(input) {
    const c = this.ctx, pads = input.layout(this.W, this.H);
    const round = (p, fill, on) => { c.beginPath(); c.arc(p.x, p.y, p.r * (on ? 0.93 : 1), 0, 7); c.globalAlpha = on ? 0.95 : 0.72; c.fillStyle = fill; c.fill(); c.globalAlpha = 1; c.strokeStyle = PAINT.cream; c.lineWidth = 3; c.stroke(); };
    const s = pads.steer; c.globalAlpha = 0.6; c.fillStyle = PAINT.ink; c.beginPath(); c.roundRect(s.x - s.r * 1.25, s.y - s.r * 0.62, s.r * 2.5, s.r * 1.24, s.r * 0.62); c.fill(); c.globalAlpha = 1; c.strokeStyle = PAINT.cream; c.lineWidth = 3; c.stroke();
    c.fillStyle = PAINT.cream; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(s.x + d * s.r * 1.08, s.y); c.lineTo(s.x + d * s.r * 0.78, s.y - s.r * 0.24); c.lineTo(s.x + d * s.r * 0.78, s.y + s.r * 0.24); c.fill(); }
    let off = 0; for (const f of input.fingers.values()) if (f.role === 'steer') off = clamp((f.x - f.startX) / f.reach, -1, 1);
    c.beginPath(); c.arc(s.x + off * s.r * 0.66, s.y, s.r * 0.44, 0, 7); c.fillStyle = PAINT.gold; c.fill(); c.strokeStyle = PAINT.ink; c.lineWidth = 3; c.stroke();
    for (const [name, fill] of [['punch', PAINT.red], ['kick', PAINT.teal], ['brake', PAINT.ink]]) { const p = pads[name]; round(p, fill, input.using(name)); letter(c, name, p.x, p.y - p.r * 0.14, p.r * 0.28, { fill: PAINT.cream, align: 'center', weight: 1.3 }); }
  }
}

export const ordinal = (n) => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th');
const clock = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
