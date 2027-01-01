// Every sound is made here with oscillators and noise. There are no audio files.
import { clamp } from './util.js';

// Tunes: one letter-free grid per song. Numbers are steps in the song's scale, '.' is a rest.
const SONGS = {
  backwater: { bpm: 126, root: 146.8, scale: [0, 2, 4, 7, 9], bass: '0..0..3.0..0.4.2', lead: '5.7.8.7.5.4.2...5.7.9.8.7.5.4...', low: 'x..x..x.x..x..x.', high: '..x...xx..x.x.xx', wave: 'triangle' },
  tea: { bpm: 108, root: 130.8, scale: [0, 2, 3, 7, 8], bass: '0...0.2.3...2.0.', lead: '5...4.3.2...3...5...7.8.7.5.4...', low: 'x.....x.x...x...', high: '..xx....x.xx..x.', wave: 'sine' },
  harbour: { bpm: 140, root: 110, scale: [0, 1, 4, 5, 7, 8, 10], bass: '0.0.0.0.1.1.0.5.', lead: '7.8.7.4...5.4.1.7.8.10.8.7.5.4...', low: 'x...x...x...x.x.', high: '..x...x...x.x.x.', wave: 'sawtooth' },
};
const steps = (text) => { const out = []; for (let i = 0; i < text.length; i++) { if (text[i] === '.') out.push(null); else if (text[i] === '1' && text[i + 1] === '0') { out.push(10); i++; } else out.push(text[i] === 'x' ? 1 : Number(text[i])); } return out; };

export class Sound {
  constructor() { this.ctx = null; this.muted = false; this.song = null; }

  /** Browsers only allow sound after a tap or key press, so this is called from one. */
  wake() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume?.(); return; }
    const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Ctx) return;
    try { this.build(new Ctx()); } catch { this.ctx = null; }
  }

  build(ctx) {
    this.ctx = ctx;
    const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
    const squeeze = ctx.createDynamicsCompressor(); squeeze.connect(ctx.destination);
    this.master = gain(this.muted ? 0 : 0.8, squeeze);
    this.fx = gain(0.9, this.master);
    this.musicOut = gain(0.3, this.master);

    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noise = noise;

    // Engine: two rough waves through a filter that opens as the revs rise.
    this.engineFilter = ctx.createBiquadFilter(); this.engineFilter.type = 'lowpass'; this.engineFilter.Q.value = 2;
    this.engineGain = gain(0, this.master); this.engineFilter.connect(this.engineGain);
    this.engine = [['sawtooth', 1], ['square', 0.5]].map(([type, ratio]) => { const o = ctx.createOscillator(); o.type = type; o.ratio = ratio; o.connect(this.engineFilter); o.start(); return o; });

    const loop = (type, freq, q) => { const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = gain(0, this.master); src.buffer = noise; src.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; src.connect(f); f.connect(g); src.start(); return g; };
    this.wind = loop('bandpass', 700, 0.5);
    this.rain = loop('highpass', 2600, 0.3);
    this.scrapeGain = loop('bandpass', 2400, 3);
    this.beat = 0; this.nextBeat = 0;
    if (this.song) this.play(this.song.name);
  }

  mute(on) { this.muted = on; if (this.ctx) this.master.gain.setTargetAtTime(on ? 0 : 0.8, this.ctx.currentTime, 0.03); }

  // ------------------------------------------------------------ continuous sounds

  /** Call every frame while riding. rev is 0..1 of top speed. */
  ride({ v, top, gas, air, riding, rain }) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime, k = clamp(v / top, 0, 1), gear = Math.min(4, Math.floor(k * 5)), rev = k * 5 - gear;
    const freq = (46 + gear * 7 + rev * (52 - gear * 3)) * (air ? 1.35 : 1);
    for (const o of this.engine) o.frequency.setTargetAtTime(freq * o.ratio * 1.6, now, 0.04);
    this.engineFilter.frequency.setTargetAtTime(260 + rev * 900 + (gas ? 500 : 0), now, 0.05);
    this.engineGain.gain.setTargetAtTime(riding ? (gas ? 0.11 : 0.06) : 0.02, now, 0.06);
    this.wind.gain.setTargetAtTime(k * k * 0.12, now, 0.1);
    this.rain.gain.setTargetAtTime(rain * 0.05, now, 0.3);
    this.scrapeGain.gain.setTargetAtTime(0, now, 0.05);
  }
  scrape() { if (this.ctx) this.scrapeGain.gain.setTargetAtTime(0.16, this.ctx.currentTime, 0.01); }
  quiet() { if (!this.ctx) return; for (const g of [this.engineGain, this.wind, this.rain, this.scrapeGain]) g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08); }

  // ------------------------------------------------------------ one-off sounds

  tone(type, from, to, time, vol, { at = 0, out = this.fx } = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + at, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + time);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + time);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + time + 0.05);
  }
  hiss(type, freq, time, vol, { at = 0, q = 0.8, out = this.fx } = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + at, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + time);
    s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + time + 0.05);
  }

  swing() { this.hiss('bandpass', 1400, 0.13, 0.22, { q: 1.5 }); }
  punch() { this.tone('sine', 190, 55, 0.18, 0.8); this.hiss('lowpass', 1800, 0.09, 0.7); this.tone('square', 320, 90, 0.05, 0.16); }
  kick() { this.tone('sine', 130, 38, 0.26, 0.9); this.hiss('lowpass', 900, 0.14, 0.6); }
  whack() { this.tone('triangle', 420, 120, 0.14, 0.6); this.hiss('bandpass', 2600, 0.12, 0.7); this.tone('sine', 150, 45, 0.2, 0.7); }
  crash() { this.hiss('lowpass', 1400, 0.7, 1); this.tone('sine', 110, 28, 0.5, 0.9); for (let i = 0; i < 5; i++) this.hiss('bandpass', 1800 + Math.random() * 2600, 0.12, 0.45, { at: 0.08 + i * 0.1, q: 5 }); }
  splash() { this.hiss('lowpass', 2200, 0.8, 0.9); this.hiss('highpass', 3000, 0.5, 0.35, { at: 0.06 }); }
  thud() { this.tone('sine', 95, 40, 0.16, 0.6); }
  bump() { this.tone('triangle', 150, 60, 0.12, 0.5); this.hiss('bandpass', 900, 0.1, 0.35); }
  landing() { this.tone('sine', 120, 45, 0.18, 0.55); this.hiss('highpass', 1800, 0.16, 0.2); }
  moo() { this.tone('sawtooth', 165, 118, 0.9, 0.22); this.tone('triangle', 168, 120, 0.9, 0.35); }
  coin() { this.tone('square', 880, 880, 0.07, 0.13); this.tone('square', 1318, 1318, 0.16, 0.13, { at: 0.07 }); }
  click() { this.tone('square', 520, 380, 0.05, 0.14); }
  light(go) { this.tone('square', go ? 880 : 440, go ? 880 : 440, go ? 0.5 : 0.18, 0.2); }
  win() { [0, 4, 7, 12, 7, 12].forEach((n, i) => this.tone('square', 330 * 2 ** (n / 12), 330 * 2 ** (n / 12), 0.2, 0.16, { at: i * 0.12 })); }
  lose() { [7, 5, 3, 0].forEach((n, i) => this.tone('sawtooth', 165 * 2 ** (n / 12), 160 * 2 ** (n / 12), 0.32, 0.16, { at: i * 0.24 })); }
  horn(type) {
    if (type === 'lorry') [0, 4, 7, 4, 9, 7].forEach((n, i) => this.tone('square', 392 * 2 ** (n / 12), 392 * 2 ** (n / 12), 0.1, 0.1, { at: i * 0.1 }));
    else { const f = type === 'bus' ? 233 : type === 'car' ? 415 : 520; for (const k of [1, 1.26]) this.tone('square', f * k, f * k * 0.96, type === 'bus' ? 0.55 : 0.28, 0.1); }
  }

  // ------------------------------------------------------------ music

  play(name) {
    const s = SONGS[name];
    this.song = { ...s, name, bassNotes: steps(s.bass), leadNotes: steps(s.lead), lowHits: steps(s.low), highHits: steps(s.high) };
    this.beat = 0; this.nextBeat = this.ctx ? this.ctx.currentTime + 0.1 : 0;
  }
  level(v) { if (this.ctx) this.musicOut.gain.setTargetAtTime(v, this.ctx.currentTime, 0.2); }

  /** Queue the next few notes. Called every frame; does nothing when it is already ahead. */
  tick() {
    if (!this.ctx || !this.song || this.ctx.state !== 'running') return;
    const { song, ctx } = this, len = 15 / song.bpm;
    if (this.nextBeat < ctx.currentTime - 0.3) this.nextBeat = ctx.currentTime + 0.05; // came back from a pause
    while (this.nextBeat < ctx.currentTime + 0.18) {
      const i = this.beat++, at = this.nextBeat - ctx.currentTime, out = this.musicOut, bar = Math.floor(i / 16) % 8;
      this.nextBeat += len;
      const pitch = (n, octave) => song.root * 2 ** (octave + Math.floor(n / song.scale.length) + song.scale[n % song.scale.length] / 12);
      const b = song.bassNotes[i % song.bassNotes.length], l = song.leadNotes[i % song.leadNotes.length];
      if (b !== null) { const f = pitch(b, -1); this.tone('sawtooth', f, f, len * 1.7, 0.16, { at, out }); this.tone('sine', f, f, len * 1.9, 0.5, { at, out }); }
      if (l !== null && bar >= 2) { const f = pitch(l, bar >= 6 ? 1 : 0); this.tone(song.wave, f * 1.006, f, len * 2.4, song.wave === 'sawtooth' ? 0.12 : 0.34, { at, out }); this.tone('square', f * 2, f * 2, len * 0.8, 0.04, { at, out }); }
      if (song.lowHits[i % 16]) this.tone('sine', 165, 52, 0.2, 0.95, { at, out });
      if (song.highHits[i % 16]) { this.tone('triangle', 420, 300, 0.07, 0.4, { at, out }); this.hiss('bandpass', 2400, 0.05, 0.25, { at, out }); }
      if (i % 2 === 0) this.hiss('highpass', 7000, 0.03, i % 4 ? 0.14 : 0.07, { at, out });
    }
  }
}
