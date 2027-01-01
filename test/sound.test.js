// Checks that every sound and song only asks the browser for things it allows.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sound } from '../src/audio.js';

const ok = (v) => assert.ok(Number.isFinite(v), `got ${v}`);
const param = () => ({ set value(v) { ok(v); }, setValueAtTime: (v, t) => { ok(v); ok(t); assert.ok(t >= 0); }, setTargetAtTime: (v, t) => { ok(v); ok(t); }, exponentialRampToValueAtTime: (v, t) => { ok(t); assert.ok(v > 0, `ramp to ${v}`); } });
const node = () => ({ gain: param(), frequency: param(), Q: param(), connect() {}, start: ok2, stop: ok2 });
function ok2(t = 0) { ok(t); }
class FakeAudio {
  constructor() { this.currentTime = 1; this.sampleRate = 8000; this.state = 'running'; this.destination = {}; this.notes = 0; }
  createGain() { return node(); } createBiquadFilter() { return node(); } createDynamicsCompressor() { return node(); } createBufferSource() { this.notes++; return node(); }
  createOscillator() { this.notes++; return node(); }
  createBuffer(_, n) { const d = new Float32Array(n); return { getChannelData: () => d }; }
}

test('sounds, engine and all three songs run without a bad value', () => {
  globalThis.AudioContext = FakeAudio;
  const s = new Sound(); s.wake(); assert.ok(s.ctx);
  for (const name of ['swing', 'punch', 'kick', 'whack', 'crash', 'splash', 'thud', 'bump', 'landing', 'moo', 'coin', 'click', 'win', 'lose', 'scrape', 'quiet']) s[name]();
  for (const type of ['lorry', 'bus', 'car', 'rickshaw']) s.horn(type);
  s.light(true); s.light(false);
  for (const song of ['backwater', 'tea', 'harbour']) { s.play(song); const before = s.ctx.notes; for (let i = 0; i < 1200; i++) { s.ctx.currentTime += 1 / 60; s.ride({ v: i % 60, top: 51, gas: i % 2 > 0, air: i % 7 === 0, riding: true, rain: 1 }); s.tick(); } assert.ok(s.ctx.notes - before > 200, song); }
  s.mute(true); s.mute(false);
});
