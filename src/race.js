// The race itself: riding, traffic, fighting, crashing, finishing.
// Positions are in road space: s metres along the road, x metres right of the centre, y metres up.
// Nothing here draws or makes a sound. It reports what happened through this.events.
import { approach, clamp, makeRng } from './util.js';
import { CRASH_COST, FIGHT, GRAVITY, LANES, REWARDS, RIVALS, ROAD_HALF } from './config.js';

export const TRAFFIC = {
  rickshaw: { len: 2.7, wid: 1.45, high: 1.8, speed: [10, 14] },
  car: { len: 3.9, wid: 1.75, high: 1.5, speed: [16, 22] },
  bus: { len: 10, wid: 2.55, high: 3.2, speed: [14, 18] },
  lorry: { len: 8, wid: 2.5, high: 3.4, speed: [12, 16] },
};
const TRAFFIC_MIX = ['rickshaw', 'rickshaw', 'rickshaw', 'car', 'car', 'car', 'bus', 'lorry', 'lorry'];
const HORIZON = 420;
const KEEP_UP = 0.965;  // the fastest rival's top speed compared with yours, at the least

export class Race {
  constructor({ track, bike, feuds = {}, seed = 1, demo = false }) {
    this.track = track;
    this.rng = makeRng(seed);
    this.demo = demo;
    this.time = 0;
    this.running = false;
    this.over = false;
    this.events = [];
    this.earned = { takedowns: 0, shaves: 0, flyovers: 0 };
    this.feuds = { ...feuds };

    this.player = this.makeRider({ id: 'you', name: 'You', size: 1 }, bike, true);
    this.riders = [this.player];
    // Rivals keep up with a better bike, so there is always somebody to fight.
    const top = Math.max(track.def.rivalTop, bike.top * KEEP_UP);
    for (const who of RIVALS) {
      const r = this.makeRider(who, { top: top * who.pace, acc: 12.5, grip: 10, tough: 1e9 }, false);
      r.stamina = r.maxStamina = who.grit;
      if (who.umbrella) r.umbrella = 99;
      this.riders.push(r);
    }
    // Grid: two columns, you at the back.
    const order = [...this.riders.slice(1)].sort((a, b) => b.who.pace - a.who.pace).concat(this.player);
    order.forEach((r, i) => {
      r.s = track.start + (order.length - 1 - i) * 4.5;
      r.x = i % 2 ? -1.6 : -4.6;
      r.y = track.heightAt(r.s);
    });
    this.rank();

    this.traffic = [];
    this.obstacles = [];
    this.mooT = 0;
    this.nextSame = track.start + 150;
    this.nextOncoming = track.start + 190;
    this.spawnTraffic();
  }

  makeRider(who, bike, isPlayer) {
    return {
      who, bike, isPlayer, id: who.id,
      s: 0, x: 0, y: 0, v: 0, vy: 0, air: false, airTime: 0,
      steer: 0, sideways: 0, push: 0, lean: 0,
      stamina: 100, maxStamina: 100, health: bike.tough, restT: 9,
      state: 'riding', downT: 0, downFor: 0, body: null,
      attack: null, cooldown: 0, umbrella: 0, wobble: 0, safeT: 0,
      hitBy: null, hitT: 9, shoved: 0, place: 1, finishT: null, wrecked: false,
      // rivals only
      wantX: -3, thinkT: 0, foe: null, foeT: 0, calmT: 2 + this.rng() * 4, habitX: -3, habitT: 0,
    };
  }

  emit(type, data = {}) { this.events.push({ type, ...data }); }

  /** input: { steer: -1..1, gas, brake, punch, kick }. punch and kick are true only on the frame they are pressed. */
  step(dt, input) {
    if (!this.running) return;
    this.time += dt;
    for (const r of this.riders) {
      r.cooldown -= dt; r.safeT -= dt; r.wobble -= dt; r.shoved -= dt; r.hitT += dt; r.restT += dt;
      if (r.restT > 2.5) r.stamina = Math.min(r.maxStamina, r.stamina + 5 * dt);
      if (r.state === 'down') this.tumble(r, dt);
      else if (r.isPlayer && !this.demo && r.finishT === null) this.ride(r, dt, input);
      else this.ride(r, dt, this.think(r, dt));
      if (r.attack) this.swing(r, dt);
    }
    this.moveTraffic(dt);
    this.bumpRiders();
    this.checkHazards();
    this.rank();
    this.checkFinish();
  }

  // ------------------------------------------------------------------ riding

  ride(r, dt, input) {
    const { track } = this;
    const offRoad = Math.abs(r.x) > ROAD_HALF;
    const slope = track.slopeAt(r.s);

    // Engine and brakes.
    if (!r.air) {
      if (input.brake) r.v -= 27 * dt;
      else if (input.gas) r.v += r.bike.acc * Math.max(0, 1 - (r.v / (input.top ?? r.bike.top)) ** 2) * dt;
      else r.v -= 3.5 * dt;
      if (r.v > (input.top ?? r.bike.top)) r.v -= 7 * dt;
      r.v -= slope * 9 * dt;
      if (offRoad && r.v > 20) r.v = approach(r.v, 20, 1.1, dt);
    }
    r.v = clamp(r.v, 0, r.bike.top * 1.08);

    // Steering. Bends push you to the outside, harder the faster you go.
    const wobble = r.wobble > 0 ? Math.sin(this.time * 31) * 0.5 * Math.min(1, r.wobble * 2) : 0;
    r.steer = approach(r.steer, clamp(input.steer, -1, 1), Math.abs(input.steer) > 0.05 ? 7 : 11, dt);
    const grip = r.bike.grip * Math.min(1, r.v / 13) * (r.air ? 0.35 : offRoad ? 0.75 : 1);
    r.sideways = approach(r.sideways, (r.steer + wobble) * grip, 10, dt);
    const bend = track.bendAt(r.s);
    const drift = r.isPlayer ? -bend * r.v * r.v * 0.36 : 0;
    r.push *= Math.exp(-4.2 * dt);
    r.x += (r.sideways + drift + r.push) * dt;
    r.lean = approach(r.lean, clamp(r.steer * 0.42 + bend * r.v * 0.75, -0.72, 0.72), 9, dt);

    this.holdEdge(r);

    // Forward, and up: if the road falls away faster than gravity, you fly.
    r.s += r.v * dt;
    const ground = track.heightAt(r.s);
    if (r.air) {
      r.vy -= GRAVITY * dt;
      r.y += r.vy * dt;
      r.airTime += dt;
      if (r.y <= ground) {
        r.y = ground; r.air = false;
        if (r.airTime > 0.25) this.emit('land', { r, hard: r.airTime });
      }
    } else {
      const climb = (ground - r.y) / dt;
      if (climb < r.vy - GRAVITY * dt - 0.15 && r.v > 15) {
        r.air = true; r.airTime = 0;
        r.vy -= GRAVITY * dt;
        r.y += r.vy * dt;
      } else { r.y = ground; r.vy = climb; }
    }

    if (input.punch) this.startAttack(r, r.umbrella ? 'umbrella' : 'punch', input.side);
    else if (input.kick) this.startAttack(r, 'kick', input.side);
  }

  holdEdge(r) {
    const side = Math.sign(r.x) || 1;
    const edge = this.track.edge(side, r.s);
    if (Math.abs(r.x) < edge.x) return;
    const speedOut = (r.sideways + r.push) * side;
    r.x = side * edge.x;
    if (edge.kind === 'water') { if (r.isPlayer || r.shoved > 0) return this.crash(r, 'water'); r.x = side * (edge.x - 1); return; }
    if (speedOut > 9 && r.v > 22 && r.shoved > 0) return this.crash(r, 'wall');
    r.push = -side * 3;
    r.v *= 0.985;
    if (r.v > 8) this.emit('scrape', { r, side });
  }

  // ------------------------------------------------------------------ rivals

  /** Decide where a rival (or the demo rider) wants to be, and turn that into the same input a player gives. */
  think(r, dt) {
    const { rng, player } = this;
    if (r.finishT !== null) return { steer: clamp((-3.4 - r.x) * 0.4, -1, 1), gas: false, brake: r.v > 14 };

    // Pick a fight, or cool off.
    r.foeT -= dt; r.calmT -= dt;
    if (r.foe && (r.foeT <= 0 || r.foe.state !== 'riding' || Math.abs(r.foe.s - r.s) > 16)) {
      r.foe = null;
      r.calmT = (4 + rng() * 5) * (1.4 - this.temper(r));
    }
    if (!r.foe && r.calmT <= 0) {
      const busy = this.riders.filter((o) => o.foe === player).length;
      const near = this.riders.filter((o) => o !== r && o.state === 'riding' && o.finishT === null && Math.abs(o.s - r.s) < 11);
      const choice = near.includes(player) && busy < 2 ? player : near.find((o) => !o.isPlayer && rng() < 0.3);
      if (choice && rng() < this.temper(r)) { r.foe = choice; r.foeT = 3.5 + rng() * 3.5; }
      else r.calmT = 1 + rng();
    }

    // Keep the pack loosely together so there is always someone to race.
    const gap = player.s - r.s;
    let top = r.bike.top * (1 + (r.isPlayer ? 0 : clamp(gap / (gap > 0 ? 260 : 600), -0.06, 0.18)));
    const bend = this.track.bendAt(r.s + r.v * 0.6);
    top = Math.min(top, Math.sqrt(r.bike.grip * 2.5 / Math.max(Math.abs(bend), 1e-4)));

    // Choose a line.
    r.habitT -= dt;
    if (r.habitT <= 0) { r.habitT = 2 + rng() * 4; r.habitX = rng.range(-5.6, 1.2) + Math.sign(bend) * Math.min(2, Math.abs(bend) * 300); }
    let goal = r.habitX, side = 0;
    if (r.foe) {
      side = Math.sign(r.foe.x - r.x) || 1;
      goal = r.foe.x - side * 1.35;
      const ds = r.foe.s - r.s;
      if (Math.abs(ds) < 14) top = Math.min(r.bike.top * 1.16, r.foe.v + clamp(ds * 1.6, -9, 9));
    }
    r.thinkT -= dt;
    if (r.thinkT <= 0) { r.thinkT = 0.12; r.wantX = this.pickLine(r, goal); }

    const hold = r.isPlayer ? (bend * r.v * r.v * 0.36) / (r.bike.grip * Math.min(1, r.v / 13) + 0.01) : 0;
    const out = { steer: clamp((r.wantX - r.x) * 0.55 + hold, -1, 1), gas: r.v < top, brake: r.v > top + 7 || r.mustBrake, top, side };

    // Throw something at anyone close enough.
    const target = r.foe || (r.isPlayer ? this.nearest(r, 2.3) : null);
    if (target && r.cooldown <= 0 && !r.attack) {
      const dx = Math.abs(target.x - r.x), ds = Math.abs(target.s - r.s);
      if (dx < 2.1 && ds < 1.7 && rng() < dt * 5) {
        out.side = Math.sign(target.x - r.x) || 1;
        if (rng() < 0.3) out.kick = true; else out.punch = true;
      }
    }
    return out;
  }

  temper(r) { return clamp((r.who.temper ?? 0.5) + 0.15 * (this.feuds[r.id] || 0), 0, 1.2); }

  /** Score a few positions across the road and take the cheapest one. */
  pickLine(r, goal) {
    r.mustBrake = false;
    let best = r.x, bestCost = Infinity, bestTime = 9;
    for (let x = -6.1; x <= 6.2; x += 1.2) {
      let cost = Math.abs(x - goal) * 1.0 + Math.abs(x - r.x) * 0.5 + (x > 1 ? 2.5 : 0), soonest = 9;
      for (const c of this.obstacles) {
        const ahead = c.s - r.s, closing = r.v - c.v;
        if (ahead < -c.len || ahead > 130 || (closing <= 0 && ahead > 6)) continue;
        const room = c.wid / 2 + 0.75, t = Math.max(0, ahead - c.len / 2 - 1) / Math.max(closing, 1);
        if (t > 2.6) continue;
        const clear = Math.abs(x - c.x) - room;
        const crosses = (c.x - r.x) * (c.x - x) < 0 && t < 0.8; // would have to cut through it
        if (clear < 0 || crosses) { cost += 60 / (0.3 + t); soonest = Math.min(soonest, t); }
      }
      if (cost < bestCost) { bestCost = cost; best = x; bestTime = soonest; }
    }
    if (bestTime < 1.1) r.mustBrake = true;
    return best;
  }

  nearest(r, reach) {
    let best = null, bestD = reach;
    for (const o of this.riders) {
      if (o === r || o.state !== 'riding') continue;
      const d = Math.hypot(o.x - r.x, (o.s - r.s) * 0.8);
      if (d < bestD) { bestD = d; best = o; }
    }
    return best;
  }

  // ------------------------------------------------------------------ fighting

  startAttack(r, type, side) {
    if (r.cooldown > 0 || r.attack || r.state !== 'riding') return;
    if (!side) {
      const near = this.nearest(r, 4.5);
      side = near ? Math.sign(near.x - r.x) || 1 : Math.sign(r.steer) || 1;
      // A small pull towards the target, so a good swing feels like one.
      if (near && Math.abs(near.x - r.x) > 1.3 && type !== 'kick') r.push += side * 3;
    }
    const wind = r.isPlayer ? FIGHT.playerWindup : FIGHT.rivalWindup;
    r.attack = { type, side, t: 0, wind, end: wind + FIGHT[type].end, landed: false };
    r.cooldown = r.attack.end + (r.isPlayer ? 0.06 : 0.5 + this.rng() * 0.7);
    this.emit('swing', { r, attack: type });
  }

  swing(r, dt) {
    const a = r.attack;
    a.t += dt;
    if (a.t >= a.end) { r.attack = null; return; }
    if (a.landed || a.t < a.wind || a.t > a.wind + 0.16) return;
    const { reach } = FIGHT[a.type];
    for (const o of this.riders) {
      const dx = (o.x - r.x) * a.side;
      if (o === r || o.state !== 'riding' || o.safeT > 0 || Math.abs(o.s - r.s) > 2.1 || dx < 0 || dx > reach || Math.abs(o.y - r.y) > 1.3) continue;
      a.landed = true;
      this.land(r, o, a);
      return;
    }
  }

  land(r, o, a) {
    const hit = FIGHT[a.type];
    if (r.isPlayer) this.feuds[o.id] = Math.min(3, (this.feuds[o.id] || 0) + 0.12);

    // Punch someone while their umbrella is up and it becomes yours.
    if (r.isPlayer && a.type === 'punch' && o.umbrella && o.attack?.type === 'umbrella' && !o.attack.landed) {
      o.umbrella = 0; o.attack = null; o.wobble = 0.5;
      r.umbrella = FIGHT.umbrellaHits;
      this.emit('steal', { r, o });
      return;
    }
    o.stamina -= hit.damage * (r.isPlayer ? 1 : FIGHT.rivalDamage);
    o.restT = 0; o.hitT = 0; o.hitBy = r; o.hitSide = a.side;
    o.attack = null;
    o.wobble = a.type === 'kick' ? 0.55 : 0.4;
    o.shoved = 1.6;
    o.push += a.side * hit.shove;
    o.v *= 0.965;
    if (!o.isPlayer && r.isPlayer && !o.foe) { o.foe = r; o.foeT = 4; }
    this.emit('hit', { r, o, attack: a.type, side: a.side });
    if (a.type === 'umbrella' && r.isPlayer && --r.umbrella === 0) this.emit('snap', { r });
    if (o.stamina <= 0) this.crash(o, 'knocked');
  }

  // ------------------------------------------------------------------ crashing

  crash(r, cause) {
    if (r.state !== 'riding') return;
    const speed = r.v;
    r.state = 'down';
    r.downT = 0;
    r.downFor = r.isPlayer ? 2.3 : 3.2;
    r.attack = null; r.foe = null; r.air = false;
    const side = cause === 'water' ? Math.sign(r.x) : Math.sign(r.push || r.sideways || r.x) || 1;
    // The rider flies on, the bike slides after them.
    r.body = { s: r.s + 0.5, x: r.x, y: r.y + 1, v: speed * 0.62 + 3, vx: side * (cause === 'water' ? 6 : 1.6), vy: 4.5 + speed * 0.07, turn: 0, bounced: 0, wet: cause === 'water' };
    r.v = speed * 0.55;
    r.sideways = side * (cause === 'water' ? 7 : 2.2);
    r.push = 0; r.spin = 0;
    const by = r.hitT < 2.6 ? r.hitBy : null;
    if (r.isPlayer) {
      r.health -= CRASH_COST[cause] ?? 15;
      if (r.health <= 0) { r.health = 0; r.wrecked = true; }
    } else if (by === this.player) {
      this.earned.takedowns++;
      this.feuds[r.id] = Math.min(3, (this.feuds[r.id] || 0) + 1);
    }
    this.emit('crash', { r, cause, speed, by });
  }

  tumble(r, dt) {
    r.downT += dt;
    const b = r.body, edge = this.track.edge(Math.sign(b.x) || 1, b.s);
    b.v = approach(b.v, 0, 1.5, dt);
    b.s += b.v * dt;
    b.x += b.vx * dt;
    if (!b.wet) { b.x = clamp(b.x, -edge.x, edge.x); b.vx *= Math.exp(-1.2 * dt); }
    b.vy -= GRAVITY * dt;
    b.y += b.vy * dt;
    b.turn += (2 + b.v * 0.35) * dt;
    const ground = b.wet && Math.abs(b.x) > edge.x ? -2 : this.track.heightAt(b.s);
    if (b.y < ground + 0.2) {
      if (b.wet && ground === -2) { if (!b.splashed) this.emit('splash', { r }); b.splashed = true; b.y = -2.4; b.v *= 0.9; b.vy = 0; b.vx = 0; }
      else { b.y = ground + 0.2; if (b.vy < -4) this.emit('thud', { r }); b.vy = b.bounced++ < 3 ? -b.vy * 0.38 : 0; }
    }
    r.v = approach(r.v, 0, 1.7, dt);
    r.s += r.v * dt;
    r.x = clamp(r.x + r.sideways * dt, -14, 14);
    r.sideways *= Math.exp(-1.5 * dt);
    r.spin += r.v * 0.16 * dt;
    r.y = Math.abs(r.x) > edge.x && b.wet ? -2.3 : this.track.heightAt(r.s);
    if (r.downT < r.downFor) return;
    if (r.wrecked) { if (r.isPlayer && !this.over) { this.over = true; this.emit('wrecked', { r }); } return; }
    // Back on the bike, in the clearest lane going our way.
    r.state = 'riding';
    r.x = this.clearLane(r.s);
    r.y = this.track.heightAt(r.s);
    r.v = 12; r.vy = 0; r.steer = r.sideways = r.push = r.wobble = r.lean = 0;
    r.safeT = 1.8;
    r.stamina = r.maxStamina * (r.isPlayer ? 0.7 : 0.6);
    r.body = null;
    this.emit('remount', { r });
  }

  clearLane(s) {
    const room = (x) => Math.min(...this.traffic.map((c) => (Math.abs(c.x - x) < 2 ? Math.abs(c.s - s) : 999)), 999);
    return room(-5.1) >= room(-1.7) ? -5.1 : -1.7;
  }

  // ------------------------------------------------------------------ traffic and hazards

  spawnTraffic() {
    const { rng, track } = this, horizon = this.player.s + HORIZON, density = track.def.density;
    const add = (s, oncoming) => {
      const type = rng.pick(TRAFFIC_MIX), spec = TRAFFIC[type];
      const lane = oncoming ? rng.pick([2, 3]) : rng.pick([0, 1]);
      const speed = rng.range(...spec.speed);
      this.traffic.push({ id: this.trafficId = (this.trafficId || 0) + 1, type, s, x: LANES[lane] + rng.range(-0.25, 0.25), v: oncoming ? -speed : speed, cruise: speed, len: spec.len, wid: spec.wid, high: spec.high, paint: Math.floor(rng() * 4), passed: false });
    };
    while (this.nextSame < horizon) { if (this.nextSame < track.finish + 60) add(this.nextSame, false); this.nextSame += rng.range(70, 165) / density; }
    while (this.nextOncoming < horizon) { if (this.nextOncoming < track.length - 60) add(this.nextOncoming, true); this.nextOncoming += rng.range(75, 190) / density; }
  }

  moveTraffic(dt) {
    const { player } = this;
    this.nextOncoming = Math.max(this.nextOncoming, player.s + 120);
    for (const c of this.traffic) {
      const dir = Math.sign(c.v) || 1;
      let speed = c.cruise;
      for (const o of this.traffic) {
        const ahead = (o.s - c.s) * dir;
        if (o !== c && ahead > 0 && ahead < 20 && Math.abs(o.x - c.x) < 2) speed = Math.min(speed, Math.abs(o.v) * (ahead < 13 ? 0.8 : 1));
      }
      c.v = dir * approach(Math.abs(c.v), speed, 2, dt);
      c.s += c.v * dt;
      if (Math.abs(c.s - player.s) < 60 && !c.honked && c.v < 0 && Math.abs(c.x - player.x) < 1.8 && player.state === 'riding') { c.honked = true; this.emit('horn', { c }); }
    }
    this.traffic = this.traffic.filter((c) => c.s > player.s - 90 && c.s > 20 && c.s < player.s + 700);
    this.spawnTraffic();
    // What riders steer around: traffic, cows, and anyone lying in the road.
    this.obstacles = this.traffic.concat(this.track.cows.map((c) => ({ s: c.s, x: c.x, v: 0, len: 2, wid: 2 })));

    for (const r of this.riders) {
      if (r.state !== 'riding') continue;
      for (const c of this.traffic) this.hitTraffic(r, c, dt);
    }
  }

  hitTraffic(r, c, dt) {
    const ds = c.s - r.s, dx = c.x - r.x, closing = r.v - c.v;
    const longways = c.len / 2 + 0.95, sideways = c.wid / 2 + 0.34;
    if (r.isPlayer && !c.passed && ds < 0) { // just went by
      c.passed = true;
      const gap = Math.abs(dx) - sideways;
      if (Math.abs(ds) < longways && gap > 0 && gap < 0.75 && closing > 20 && !r.air) { this.earned.shaves++; this.emit('shave', { r, c }); }
    }
    if (Math.abs(ds) > longways || Math.abs(dx) > sideways) return;
    if (r.y - this.track.heightAt(c.s) > c.high * 0.72) {
      if (r.isPlayer && !c.jumped) { c.jumped = true; this.earned.flyovers++; this.emit('flyover', { r, c }); }
      return;
    }
    if (r.safeT > 0) return;
    const overlapX = sideways - Math.abs(dx), overlapS = longways - Math.abs(ds);
    const headOn = overlapS < Math.abs(closing) * dt * 2.5 + 0.3 && overlapX > 0.28;
    const away = -Math.sign(dx) || 1;
    if (headOn && Math.abs(closing) > 9) {
      // Rivals only hit traffic when someone put them there.
      if (r.isPlayer || r.shoved > 0) return this.crash(r, 'traffic');
      r.x += away * overlapX; r.v *= 0.97; return;
    }
    if (headOn) { r.v = Math.max(2, c.v - 2); r.s = c.s - Math.sign(ds) * (longways + 0.1); r.wobble = 0.3; this.emit('bump', { r }); return; }
    r.x = c.x + away * (sideways + 0.05);
    r.push = away * 4; r.wobble = 0.35; r.v *= 0.95;
    if (r.shoved > 0 && !r.isPlayer) return this.crash(r, 'traffic');
    this.emit('bump', { r });
  }

  checkHazards() {
    for (const r of this.riders) {
      if (r.state !== 'riding' || r.air) continue;
      for (const c of this.track.cows) {
        if (Math.abs(c.s - r.s) < 1.2 && Math.abs(c.x - r.x) < 1.25 && r.safeT <= 0) {
          if (this.time > this.mooT) { this.mooT = this.time + 1.5; this.emit('moo', { c }); }
          if (r.v > 14 && (r.isPlayer || r.shoved > 0)) this.crash(r, 'cow');
          else if (r.isPlayer) { r.v = 3; r.s = c.s - 1.4; }
        }
      }
      if (!r.isPlayer) continue;
      for (const p of this.track.potholes) {
        if (Math.abs(p.s - r.s) < 0.9 && Math.abs(p.x - r.x) < p.r + 0.15 && r.lastHole !== p && r.v > 10) {
          r.lastHole = p; r.wobble = 0.55; r.v *= 0.9;
          this.emit('pothole', { r });
        }
      }
    }
  }

  bumpRiders() {
    const list = this.riders;
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      if (a.state !== 'riding' || b.state !== 'riding') continue;
      const dx = b.x - a.x, ds = b.s - a.s;
      if (Math.abs(ds) > 1.9 || Math.abs(dx) > 0.8 || Math.abs(a.y - b.y) > 1) continue;
      const dir = Math.sign(dx) || 1, fix = (0.8 - Math.abs(dx)) / 2;
      a.x -= dir * fix; b.x += dir * fix;
      a.push -= dir * 0.7; b.push += dir * 0.7;
    }
  }

  // ------------------------------------------------------------------ order and finish

  rank() {
    const key = (r) => (r.finishT !== null ? 1e6 - r.finishT : r.wrecked ? -1e6 : r.s);
    this.order = [...this.riders].sort((a, b) => key(b) - key(a));
    this.order.forEach((r, i) => { r.place = i + 1; });
  }

  checkFinish() {
    for (const r of this.riders) {
      if (r.finishT === null && r.state === 'riding' && r.s >= this.track.finish) {
        r.finishT = this.time;
        r.foe = null;
        this.rank();
        if (r.isPlayer) { this.over = true; this.emit('finish', { r, place: r.place }); }
      }
    }
  }

  /** Let the rest of the field ride home, so the results can show everyone's time. */
  runOn(limit = 60) {
    const until = this.time + limit;
    while (this.time < until && this.riders.some((r) => !r.isPlayer && r.finishT === null)) { this.step(1 / 30, {}); this.events.length = 0; }
  }

  /** What the race paid. Top three get prize money; fighting and nerve pay a little on top. */
  payout() {
    const place = this.player.place, finished = this.player.finishT !== null;
    const prize = finished ? this.track.def.prize[place - 1] || 0 : 0;
    const lines = [
      ['Prize', prize],
      [`Takedowns × ${this.earned.takedowns}`, this.earned.takedowns * REWARDS.takedown],
      [`Close shaves × ${this.earned.shaves}`, this.earned.shaves * REWARDS.closeShave],
      [`Flyovers × ${this.earned.flyovers}`, this.earned.flyovers * REWARDS.flyover],
    ];
    return { place, finished, podium: finished && place <= 3, lines, total: lines.reduce((n, l) => n + l[1], 0) };
  }
}
