// Starts the game, runs the clock, and moves between the title, garage, race and results.
import { BIKES, REWARDS, ROADS } from './config.js';
import { Input } from './input.js';
import { Race } from './race.js';
import { Scene } from './scene.js';
import { Sound } from './audio.js';
import { Track } from './track.js';
import { UI, ordinal } from './ui.js';
import { load, save } from './save.js';

const MAX_STEP = 1 / 60;
const HIT_WORDS = ['DHISHUM!', 'PATAAK!', 'THWACK!', 'DHUM!'];

export class Game {
  constructor(canvas, { announce = () => {} } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.announce = announce; // tells screen readers what is on screen
    this.ui = new UI(this.ctx);
    this.input = new Input();
    this.sound = new Sound();
    this.state = load();
    this.sound.mute(this.state.muted);
    this.look = this.state.bike; // the bike being looked at in the garage
    this.tracks = new Map();
    this.insets = { top: 0, right: 0, bottom: 0, left: 0 };
    this.calm = false;           // reduced motion
    this.sharp = 1;              // lowered on slow devices
    this.slow = 0;
    this.toasts = [];
    this.show('title');
  }

  // ------------------------------------------------------------ screens

  show(name) {
    this.screen = name;
    this.ui.focus = 0;
    this.input.release();
    if (name === 'title') { this.startRace({ demo: true }); this.sound.play('backwater'); this.sound.level(0.22); this.announce('Monsoon Knuckles. Press Enter to ride.'); }
    if (name === 'hub') { this.sound.quiet(); this.sound.level(0.2); this.takePictures(); this.wantFocus = 'race'; this.announce('Garage. Pick a road and a bike, then race. Use the arrow keys and Enter.'); }
    if (name === 'race') { this.sound.play(this.track.def.theme); this.sound.level(0.26); this.announce(`Race starting: ${this.track.def.name}.`); }
    if (name === 'paused') { this.sound.quiet(); this.sound.level(0.1); this.announce('Paused.'); }
  }

  trackFor(id) {
    if (!this.tracks.has(id)) this.tracks.set(id, new Track(ROADS.find((r) => r.id === id)));
    return this.tracks.get(id);
  }

  startRace({ demo = false } = {}) {
    const bike = BIKES.find((b) => b.id === this.state.bike), road = demo ? 'backwater' : this.state.road;
    this.track = this.trackFor(road);
    this.race = new Race({ track: this.track, bike, feuds: this.state.feuds, seed: demo ? 5 : (Date.now() % 1e9) | 0, demo });
    this.scene = new Scene(this.track);
    this.countdown = demo ? -9 : 3;
    this.race.running = demo;
    this.endT = 0;
    this.toasts = [];
    this.input.strikesDone();
    if (!demo) this.show('race');
  }

  finishRace() {
    const { race, state } = this, pay = race.payout();
    race.runOn();
    const id = this.track.def.id, i = ROADS.findIndex((r) => r.id === id);
    state.cash += pay.total;
    state.races++;
    state.feuds = race.feuds;
    for (const r of race.riders) if (!r.isPlayer && r.place < race.player.place) state.feuds[r.id] = Math.max(0, (state.feuds[r.id] || 0) - 0.5); // beating you calms them down
    if (pay.finished) state.best[id] = Math.min(state.best[id] || 99, pay.place);
    let opened = null;
    const following = ROADS[i + 1];
    if (pay.podium && following && !state.open.includes(following.id)) { state.open.push(following.id); opened = following.name; }
    save(state);
    this.result = { race, pay, opened, cash: state.cash, next: opened ? following : null };
    this.show('results');
    this.sound.quiet(); this.sound.level(0.16);
    if (pay.podium) this.sound.win(); else this.sound.lose();
    this.announce(pay.finished ? `You finished ${ordinal(pay.place)} and earned ${pay.total} rupees.` : 'Your bike is wrecked.');
  }

  /** Small paintings of each road for the garage, made with the real renderer. */
  takePictures() {
    const where = { backwater: 1120, teaghat: 1700, harbour: 760 };
    for (const road of ROADS) {
      if (this.ui.pictures[road.id]) continue;
      const pic = document.createElement('canvas'); pic.width = 420; pic.height = 320;
      const track = this.trackFor(road.id), scene = new Scene(track), race = { traffic: [], riders: [], time: 0, player: { s: where[road.id], x: -2, y: track.heightAt(where[road.id]), v: 0, lean: 0, state: 'riding' } };
      scene.draw(pic.getContext('2d'), 420, 320, race, 1 / 60, { calm: true });
      this.ui.pictures[road.id] = pic;
    }
  }

  // ------------------------------------------------------------ choices

  choose(id) {
    if (!id) return;
    const { state } = this, [kind, value] = id.split(':');
    this.sound.click();
    if (id === 'play') this.show('hub');
    else if (id === 'mute') this.toggleSound();
    else if (kind === 'road') { if (state.open.includes(value)) { state.road = value; save(state); } this.announce(ROADS.find((r) => r.id === value).name + (state.open.includes(value) ? ' picked.' : ' is locked.')); }
    else if (kind === 'bike') { this.look = value; if (state.bikes.includes(value)) { state.bike = value; save(state); } this.announce(BIKES.find((b) => b.id === value).name); }
    else if (id === 'buy') { const b = BIKES.find((x) => x.id === this.look); if (state.cash >= b.price && !state.bikes.includes(b.id)) { state.cash -= b.price; state.bikes.push(b.id); state.bike = b.id; save(state); this.sound.coin(); this.announce(`${b.name} is yours.`); } }
    else if (id === 'race' || id === 'again' || id === 'restart') { this.look = state.bike; this.startRace(); }
    else if (id === 'hub') { if (this.result?.next) state.road = this.result.next.id; this.show('hub'); }
    else if (id === 'pause') this.pause();
    else if (id === 'resume') { this.screen = 'race'; this.sound.level(0.26); this.announce('Racing.'); }
    else if (id === 'quit') this.show('hub');
  }

  pause() { if (this.screen === 'race' && !this.race.over) this.show('paused'); }
  toggleSound() { this.state.muted = !this.state.muted; this.sound.mute(this.state.muted); save(this.state); }

  // ------------------------------------------------------------ input events (see index.html for the wiring)

  keyDown(code, repeat = false) {
    this.sound.wake();
    this.input.touch = false;
    if (code === 'KeyM' && !repeat) { this.toggleSound(); return true; }
    if (this.screen === 'race') {
      if ((code === 'KeyP' || code === 'Escape') && !repeat) { this.pause(); return true; }
      return this.input.key(code, true);
    }
    if (this.screen === 'paused' && (code === 'KeyP' || code === 'Escape') && !repeat) { this.choose('resume'); return true; }
    const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] };
    if (arrows[code]) { this.ui.move(...arrows[code]); this.announce(this.ui.focused?.label || ''); return true; }
    if ((code === 'Enter' || code === 'Space') && !repeat) { const f = this.ui.focused; if (f && !f.off) this.choose(f.id); return true; }
    if (code === 'Escape' && this.screen === 'hub') { this.show('title'); return true; }
    return false;
  }
  keyUp(code) { return this.input.key(code, false); }

  pointerDown(id, x, y, touch) {
    this.sound.wake();
    this.ui.showFocus = false;
    if (touch) this.input.touch = true;
    const s = this.ui.hit(x, y);
    if (s) { this.pressed = { id, spot: s.id }; return; }
    if (this.screen === 'race' && touch) this.input.down(id, x, y, this.W, this.H);
  }
  pointerMove(id, x) { this.input.move(id, x); }
  pointerUp(id, x, y) {
    this.input.up(id);
    if (this.pressed?.id === id) { const s = this.ui.hit(x, y); const ok = s && s.id === this.pressed.spot; this.pressed = null; if (ok) this.choose(s.id); }
  }

  // ------------------------------------------------------------ every frame

  resize(W, H, ratio) {
    this.W = W; this.H = H; this.ratio = ratio;
    const k = ratio * this.sharp;
    this.canvas.width = Math.round(W * k); this.canvas.height = Math.round(H * k);
  }

  frame(dt) {
    this.watchSpeed(dt);
    dt = Math.min(dt, 0.1);
    const { ctx, screen } = this, k = this.ratio * this.sharp;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    this.ui.begin(this.W, this.H, this.insets);
    if (screen === 'race' || screen === 'title') this.advance(dt);
    if (screen === 'race' || screen === 'title' || screen === 'paused') {
      if (this.screen !== screen) return this.frame(0); // the race just ended
      this.scene.braking = this.braking;
      this.scene.draw(ctx, this.W, this.H, this.race, screen === 'paused' ? 0 : dt, { calm: this.calm, aside: screen === 'title' && this.W > this.H * 1.1 ? 0.2 : 0 });
      if (screen !== 'title') this.drawTags();
    }
    if (screen === 'title') this.ui.title({ muted: this.state.muted, returning: this.state.races > 0 });
    if (screen === 'hub') this.ui.hub({ ...this.state, look: this.look });
    if (screen === 'results') this.ui.results(this.result);
    if (screen === 'race') this.ui.hud({ race: this.race, input: this.input, countdown: this.countdown, toasts: this.toasts, touch: this.input.touch, firstRace: this.state.races < 2 });
    if (screen === 'paused') this.ui.pause(this.state.muted);
    if (this.wantFocus) { this.ui.focusOn(this.wantFocus); this.wantFocus = null; }
    this.sound.tick();
  }

  drawTags() {
    const p = this.race.player;
    const near = this.race.riders.filter((r) => !r.isPlayer && r.state === 'riding' && r.s > p.s - 3 && r.s < p.s + 26).sort((a, b) => Math.abs(a.s - p.s) - Math.abs(b.s - p.s)).slice(0, 3);
    const taken = [];
    for (const r of near) { // nearest first; skip a tag that would cover one already drawn
      const x = this.scene.spot(r.s, r.x, r.y + 2)[0];
      if (taken.some((t) => Math.abs(t - x) < 90)) continue;
      taken.push(x);
      this.scene.tag(this.ctx, r, r.foe === p);
    }
  }

  advance(dt) {
    const { race, sound } = this, p = race.player;
    if (!race.running) {
      const before = Math.ceil(this.countdown);
      this.countdown -= dt;
      if (Math.ceil(this.countdown) !== before || before === 3 && !this.beeped) { this.beeped = before; sound.light(this.countdown <= 0); }
      if (this.countdown <= 0) { race.running = true; this.beeped = 0; }
    } else this.countdown -= dt;

    const input = this.input.read(dt);
    this.braking = input.brake && p.state === 'riding';
    const n = Math.max(1, Math.ceil(dt / MAX_STEP - 0.01));
    for (let i = 0; i < n; i++) { race.step(dt / n, input); if (p.attack) { this.input.strikesDone(); input.punch = input.kick = false; } }
    this.react();
    this.trail(dt);
    for (const t of this.toasts) t.t += dt;
    this.toasts = this.toasts.filter((t) => t.t < t.life).slice(-3);
    if (this.screen === 'title') { if (race.over) this.startRace({ demo: true }); return; }
    sound.ride({ v: p.v, top: p.bike.top, gas: input.gas && p.state === 'riding', air: p.air, riding: p.state === 'riding', rain: this.scene.theme.rain });
    if (race.over && (this.endT += dt) > (p.wrecked ? 0.6 : 2.2)) this.finishRace();
  }

  toast(text, color) { this.toasts.push({ text, color, t: 0, life: 1.7 }); }

  /** Dust, spray and smoke that follow the riders around. */
  trail(dt) {
    for (const r of this.race.riders) {
      if (Math.abs(r.s - this.race.player.s) > 60) continue;
      const chance = dt * r.v * 0.5, ground = this.track.heightAt(r.s);
      if (r.state === 'riding' && !r.air && Math.random() < chance) {
        if (Math.abs(r.x) > 6.8) this.scene.burst('dust', 1, r.s - 1, r.x, ground, { v: r.v });
        else if (this.scene.theme.rain && Math.random() < 0.6) this.scene.burst('spray', 1, r.s - 1, r.x, ground, { v: r.v, power: 0.4 });
      }
      if (r.state === 'down' && r.v > 6 && Math.random() < dt * 40) this.scene.burst('spark', 1, r.s, r.x, ground, { v: r.v, power: 0.6 });
    }
  }

  /** Turn what happened in the race into sights, sounds and messages. */
  react() {
    const { race, scene, sound } = this, quiet = this.screen === 'title', p = race.player;
    const play = (name, ...args) => { if (!quiet) sound[name](...args); };
    const close = (r) => Math.abs(r.s - p.s) < 45;
    const buzz = (ms) => { if (!quiet && this.input.touch) try { navigator.vibrate?.(ms); } catch { /* not allowed here */ } };
    for (const e of race.events) {
      const { r, o } = e;
      if (e.type === 'swing' && close(r)) play('swing');
      if (e.type === 'hit' && close(o)) {
        play(e.attack === 'kick' ? 'kick' : e.attack === 'umbrella' ? 'whack' : 'punch');
        scene.burst('spark', 7, o.s, o.x - e.side * 0.3, o.y + 1.4, { v: o.v, color: '#fff1cf' });
        if (r.isPlayer || o.isPlayer) { scene.shout(HIT_WORDS[Math.floor(Math.random() * HIT_WORDS.length)], o.s, o.x, 1.5, { follow: o, color: o.isPlayer ? '#ff8a6a' : '#f6c21f', size: e.attack === 'umbrella' ? 1.15 : 0.9 }); scene.shake = Math.min(1, scene.shake + (o.isPlayer ? 0.55 : 0.3)); buzz(25); }
      }
      if (e.type === 'steal') { play('whack'); play('coin'); this.toast('You took the umbrella!', '#f6c21f'); }
      if (e.type === 'snap') this.toast('The umbrella broke');
      if (e.type === 'crash' && close(r)) {
        play(e.cause === 'water' ? 'bump' : 'crash');
        scene.burst('bit', 12, r.s, r.x, r.y + 0.6, { v: e.speed, color: r.isPlayer ? r.bike.color : r.who.bike }); scene.burst('dust', 8, r.s, r.x, r.y, { v: e.speed });
        if (r.isPlayer) { scene.shake = 1; buzz(120); scene.shout(e.cause === 'cow' ? 'MOO!' : 'DHADAAM!', r.s, r.x, 1.5, { size: 1.3, color: '#ff8a6a' }); if (e.cause === 'cow') this.toast('The cow is fine. You are not.'); }
        else if (e.by === p) { this.toast(`${r.who.name} is down! +₹${REWARDS.takedown}`, '#f6c21f'); play('coin'); }
      }
      if (e.type === 'splash') { play('splash'); scene.burst('spray', 26, r.body.s, r.body.x, -1.6, { power: 2.4 }); if (r.isPlayer) this.toast('Into the canal'); }
      if (e.type === 'thud' && close(r)) { play('thud'); scene.burst('dust', 4, r.body.s, r.body.x, this.track.heightAt(r.body.s), { v: r.body.v }); }
      if (e.type === 'scrape' && r.isPlayer) { if (!quiet) sound.scrape(); if (Math.random() < 0.5) scene.burst('spark', 2, r.s, r.x + e.side * 0.4, r.y + 0.5, { v: r.v }); scene.shake = Math.max(scene.shake, 0.25); }
      if (e.type === 'bump' && close(r)) { play('bump'); if (r.isPlayer) { scene.shake = Math.max(scene.shake, 0.4); buzz(20); } }
      if (e.type === 'land' && r.isPlayer) { play('landing'); scene.shake = Math.max(scene.shake, Math.min(0.5, e.hard * 0.4)); scene.burst('dust', 5, r.s, r.x, r.y, { v: r.v, color: '#b9a9a0' }); }
      if (e.type === 'pothole') { play('bump'); scene.shake = Math.max(scene.shake, 0.45); scene.burst('spray', 9, r.s, r.x, r.y, { v: r.v }); }
      if (e.type === 'moo') play('moo');
      if (e.type === 'horn') play('horn', e.c.type);
      if (e.type === 'shave') { this.toast(`Close shave +₹${REWARDS.closeShave}`); play('coin'); }
      if (e.type === 'flyover') { this.toast(`Over the top! +₹${REWARDS.flyover}`, '#f6c21f'); play('coin'); }
      if (e.type === 'finish') { this.toast(`${ordinal(e.place)} place!`, '#f6c21f'); this.announce(`Finished ${ordinal(e.place)}.`); play('coin'); }
    }
    race.events.length = 0;
  }

  /** If frames keep coming late, draw fewer pixels and a little less distance. */
  watchSpeed(dt) {
    if (this.screen !== 'race' || dt > 0.2) return;
    this.slow = this.slow * 0.98 + (dt > 1 / 42 ? 1 : 0) * 0.02;
    if (this.slow > 0.6 && this.sharp > 0.55) { this.sharp *= 0.82; this.slow = 0; this.resize(this.W, this.H, this.ratio); }
    if (this.scene) this.scene.reach = this.sharp < 0.75 ? 0.75 : 1;
  }
}
