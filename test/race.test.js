import test from 'node:test';
import assert from 'node:assert/strict';
import { BIKES, ROADS } from '../src/config.js';
import { Race } from '../src/race.js';
import { Track } from '../src/track.js';

const track = new Track(ROADS[0]);
const go = { steer: 0, gas: true, brake: false, punch: false, kick: false };
function race({ empty = true, ...rest } = {}) {
  const r = new Race({ track, bike: BIKES[0], seed: 4, ...rest });
  r.running = true;
  if (empty) { r.spawnTraffic = () => {}; r.traffic = []; r.riders = [r.player]; track.cows = []; }
  return r;
}
const ride = (r, seconds, input = go) => { const seen = []; for (let t = 0; t < seconds; t += 1 / 60) { r.step(1 / 60, input); seen.push(...r.events.splice(0)); } return seen; };
const beside = (r, i = 1, dx = 1.4) => { const o = r.riders[i]; Object.assign(r.player, { s: 400, x: -3, v: 30 }); Object.assign(o, { s: 400, x: -3 + dx, v: 30, y: track.heightAt(400) }); r.riders = [r.player, o]; r.traffic = []; r.spawnTraffic = () => {}; return o; };

test('the throttle reaches top speed and the brake stops the bike', () => {
  const r = race(); ride(r, 9);
  assert.ok(r.player.v > BIKES[0].top * 0.95 && r.player.v <= BIKES[0].top * 1.08, `v ${r.player.v}`);
  ride(r, 2.5, { ...go, gas: false, brake: true });
  assert.ok(r.player.v < 1);
});

test('steering goes the way you press and settles when you let go', () => {
  const r = race(); ride(r, 3); const x = r.player.x;
  ride(r, 0.4, { ...go, steer: 1 }); assert.ok(r.player.x > x + 1.5);
  ride(r, 0.4); const rest = r.player.x; ride(r, 0.3); assert.ok(Math.abs(r.player.x - rest) < 0.3);
  ride(r, 0.5, { ...go, steer: -1 }); assert.ok(r.player.x < rest - 1.5);
});

test('a punch hurts a rider beside you, and enough of them knock the rider off', () => {
  const r = race({ empty: false }), o = beside(r); r.think = () => ({ steer: 0, gas: false, brake: false });
  const full = o.stamina;
  let seen = ride(r, 0.3, { ...go, gas: false, punch: true });
  assert.ok(seen.some((e) => e.type === 'hit')); assert.ok(o.stamina < full);
  for (let i = 0; i < 12 && o.state === 'riding'; i++) { o.x = r.player.x + 1.4; o.s = r.player.s; o.push = o.sideways = 0; seen = seen.concat(ride(r, 0.45, { ...go, gas: false, punch: true })); }
  assert.equal(o.state, 'down'); assert.equal(r.earned.takedowns, 1);
});

test('a kick shoves further than a punch', () => {
  const shove = (type) => { const r = race({ empty: false }), o = beside(r); r.think = () => ({ steer: 0, gas: false, brake: false }); const x = o.x; ride(r, 0.5, { ...go, gas: false, [type]: true }); return o.x - x; };
  assert.ok(shove('kick') > shove('punch') + 0.5);
});

test('punching a raised umbrella takes it', () => {
  const r = race({ empty: false }), o = beside(r, 2); r.think = () => ({ steer: 0, gas: false, brake: false });
  assert.ok(o.umbrella); r.startAttack(o, 'umbrella', -1);
  const seen = ride(r, 0.2, { ...go, gas: false, punch: true });
  assert.ok(seen.some((e) => e.type === 'steal')); assert.ok(r.player.umbrella > 0); assert.equal(o.umbrella, 0);
});

test('a rival can knock you off', () => {
  const r = race({ empty: false }), o = beside(r); r.player.stamina = 5; r.think = () => ({ steer: 0, gas: false, brake: false });
  r.startAttack(o, 'punch', -1); ride(r, 0.6, { ...go, gas: false });
  assert.equal(r.player.state, 'down');
});

test('hitting a lorry throws you off, costs bike health, and you get going again', () => {
  const r = race(); ride(r, 4);
  r.traffic = [{ id: 1, type: 'lorry', s: r.player.s + 40, x: r.player.x, v: -14, cruise: 14, len: 8, wid: 2.5, high: 3.4, paint: 0 }];
  const seen = ride(r, 1.2);
  assert.ok(seen.some((e) => e.type === 'crash' && e.cause === 'traffic')); assert.equal(r.player.state, 'down'); assert.ok(r.player.health < 100);
  r.traffic = []; ride(r, 2); assert.equal(r.player.state, 'riding');
});

test('humpback bridges throw a fast bike into the air, and not a slow one', () => {
  const hop = (v) => { const r = race(); Object.assign(r.player, { s: 560, x: -3, v, y: track.heightAt(560) }); r.player.bike = { ...BIKES[0], top: v }; let air = 0; for (let t = 0; t < 4 && r.player.s < 700; t += 1 / 60) { r.step(1 / 60, go); if (r.player.air) air += 1 / 60; } return air; };
  assert.ok(hop(48) > 0.4, `air ${hop(48)}`); assert.ok(hop(12) < 0.1);
});

test('a wrecked bike ends the race without a prize', () => {
  const r = race(); r.player.health = 5; r.player.s = 500; r.player.v = 40; r.crash(r.player, 'traffic'); ride(r, 3);
  assert.ok(r.over && r.player.wrecked); assert.equal(r.payout().podium, false); assert.equal(r.payout().total, 0);
});

for (const def of ROADS) test(`${def.name}: a full field gets round without getting lost`, () => {
  const t = new Track(def), r = new Race({ track: t, bike: BIKES[2], seed: 9, demo: true }); r.running = true;
  while (!r.over && r.time < 200) { r.step(1 / 60, {}); for (const q of r.riders) assert.ok(Number.isFinite(q.s + q.x + q.y + q.v) && Math.abs(q.x) < 15); r.events.length = 0; }
  assert.ok(r.over); r.runOn(); assert.ok(r.riders.filter((q) => q.finishT !== null).length >= 7);
  assert.ok(Math.max(...t.heading.map(Math.abs)) < 1.9, 'the road must not turn back on itself');
});
