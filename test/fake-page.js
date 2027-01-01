// A stand-in for the browser, so the whole game can be played from Node.
// The canvas draws nothing, but complains about anything a real one would refuse.
const RADII = { arc: [2], ellipse: [2, 3], createRadialGradient: [2, 5] };
export function fakeContext() {
  return new Proxy({}, {
    get(t, k) {
      if (k in t) return t[k];
      return (...args) => {
        for (const a of args) if (typeof a === 'number' && !Number.isFinite(a)) throw new Error(`${String(k)} got ${args}`);
        for (const i of RADII[k] || []) if (args[i] < 0) throw new Error(`${String(k)} got a negative radius: ${args}`);
        if (k === 'drawImage' && !(args[0].width > 0 && args[0].height > 0)) throw new Error('drawImage got an empty picture');
        if (k === 'measureText') return { width: args[0].length * 8 };
        if (k.startsWith('create')) return { addColorStop() {} };
      };
    },
    set(t, k, v) { if (typeof v === 'number' && !Number.isFinite(v)) throw new Error(`${String(k)} set to ${v}`); if (typeof v === 'string' && /NaN|undefined/.test(v)) throw new Error(`${String(k)} set to ${v}`); t[k] = v; return true; },
  });
}
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), clear: () => store.clear() };
const fakeCanvas = () => { const ctx = fakeContext(); return { width: 300, height: 150, getContext: () => ctx }; };
globalThis.document = { createElement: fakeCanvas };

const { Game } = await import('../src/main.js');
export function newGame(W = 1280, H = 720, saved) {
  store.clear();
  if (saved) store.set('monsoon-knuckles-v1', JSON.stringify(saved));
  const said = [], game = new Game(fakeCanvas(), { announce: (t) => said.push(t) });
  game.said = said;
  game.resize(W, H, 1);
  return game;
}
export const play = (game, seconds, each, dt = 1 / 60) => { for (let t = 0; t < seconds; t += dt) { if (each?.(t) === false) return; game.frame(dt); } };
export const tap = (game, id) => {
  const s = game.ui.spots.find((x) => x.id === id);
  if (!s) throw new Error(`${id} is not on the ${game.screen} screen`);
  game.pointerDown(9, s.x + s.w / 2, s.y + s.h / 2, true); game.pointerUp(9, s.x + s.w / 2, s.y + s.h / 2);
};

/** Plays with real key presses or a real thumb: picks a line, holds the keys a person would. */
export function driver(game, { touch = false, fight = true, limit = 99 } = {}) {
  const held = new Set();
  const key = (code, on) => { if (on === held.has(code)) return; on ? held.add(code) : held.delete(code); on ? game.keyDown(code) : game.keyUp(code); };
  let think = 0, want = -3, cool = 0;
  return () => {
    if (game.screen !== 'race' || !game.race.running) return;
    const r = game.race, p = r.player;
    if (p.state !== 'riding' || r.over) return;
    if ((think -= 1 / 60) <= 0) { think = 0.15; want = r.pickLine(p, -3); }
    const bend = r.track.bendAt(p.s + p.v * 0.4), push = (bend * p.v * p.v * 0.36) / p.bike.grip, off = (want - p.x) * 0.5 + push;
    const target = (cool -= 1 / 60) <= 0 && fight ? r.nearest(p, 2.3) : null;
    if (touch) {
      if (!game.input.fingers.has(1)) game.pointerDown(1, 90, game.H - 90, true);
      const f = game.input.fingers.get(1); game.pointerMove(1, f.startX + Math.max(-1, Math.min(1, off)) * f.reach);
      const pad = game.input.layout(game.W, game.H);
      if (target) { cool = 0.45; game.pointerDown(2, pad.punch.x, pad.punch.y, true); game.pointerUp(2, pad.punch.x, pad.punch.y); }
    } else {
      key('ArrowUp', p.v < limit && !p.mustBrake && Math.abs(push) < 0.95); key('ArrowDown', p.mustBrake || Math.abs(push) > 1.05);
      key('ArrowLeft', off < -0.25); key('ArrowRight', off > 0.25);
      if (target) { cool = 0.45; game.keyDown('KeyJ'); game.keyUp('KeyJ'); }
    }
  };
}
