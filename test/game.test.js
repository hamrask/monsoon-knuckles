// Plays the real game, screens and all, through key presses and touches.
import test from 'node:test';
import assert from 'node:assert/strict';
import { driver, newGame, play, tap } from './fake-page.js';

const career = (more = {}) => ({ cash: 0, bikes: ['myna'], bike: 'myna', road: 'backwater', open: ['backwater'], best: {}, feuds: {}, muted: false, races: 3, ...more });
const untilResults = (game, drive) => play(game, 200, () => { drive?.(); return game.screen !== 'results'; });
const start = (game) => { game.frame(1 / 60); tap(game, 'play'); game.frame(1 / 60); tap(game, 'race'); game.frame(1 / 60); assert.equal(game.screen, 'race'); };

test('with the keyboard a race can be started, won, and raced again', () => {
  let won = false;
  for (let go = 0; go < 4 && !won; go++) {
    const game = newGame(); game.frame(1 / 60);
    game.keyDown('Enter'); game.frame(1 / 60); assert.equal(game.screen, 'hub');
    game.keyDown('Enter'); game.frame(1 / 60); assert.equal(game.screen, 'race');
    assert.ok(!game.race.running); play(game, 3.2); assert.ok(game.race.running);
    untilResults(game, driver(game)); assert.equal(game.screen, 'results');
    won = game.result.pay.place === 1;
    if (!won) continue;
    assert.ok(game.state.cash >= 1500); assert.ok(game.state.open.includes('teaghat'));
    game.frame(1 / 60); tap(game, 'again'); game.frame(1 / 60); assert.equal(game.screen, 'race'); assert.equal(game.race.time, 0);
  }
  assert.ok(won);
});

test('on a phone, one thumb and the punch button are enough to reach the podium', () => {
  const places = [1, 2, 3].map(() => { const game = newGame(390, 844, career()); start(game); untilResults(game, driver(game, { touch: true })); return game.result.pay.place; });
  assert.ok(Math.min(...places) <= 3, `places ${places}`);
});

test('a slow ride loses: last place, no prize, next road stays shut', () => {
  const game = newGame(1280, 720, career()); start(game);
  untilResults(game, driver(game, { limit: 28, fight: false }));
  assert.equal(game.screen, 'results'); assert.ok(game.result.pay.place > 3 || !game.result.pay.finished); assert.equal(game.result.pay.lines[0][1], 0); assert.deepEqual(game.state.open, ['backwater']);
});

test('pause stops the clock; carry on, start again and leave all work', () => {
  const game = newGame(1280, 720, career()); start(game); play(game, 5, driver(game));
  game.keyDown('KeyP'); const t = game.race.time; play(game, 1); assert.equal(game.race.time, t);
  tap(game, 'resume'); play(game, 0.5); assert.ok(game.race.time > t);
  game.pause(); game.frame(1 / 60); tap(game, 'restart'); game.frame(1 / 60); assert.equal(game.race.time, 0); assert.equal(game.screen, 'race');
  game.pause(); game.frame(1 / 60); tap(game, 'quit'); game.frame(1 / 60); assert.equal(game.screen, 'hub');
});

test('bikes cost money, and locked roads stay locked', () => {
  const game = newGame(1280, 720, career({ cash: 4100 })); game.frame(1 / 60); tap(game, 'play'); game.frame(1 / 60);
  tap(game, 'road:harbour'); assert.equal(game.state.road, 'backwater');
  tap(game, 'bike:hornbill'); game.frame(1 / 60); assert.throws(() => tap(game, 'buy')); assert.equal(game.state.bike, 'myna');
  tap(game, 'bike:drongo'); game.frame(1 / 60); tap(game, 'buy'); assert.equal(game.state.cash, 100); assert.equal(game.state.bike, 'drongo');
});

test('mashing everything at odd frame rates and sizes never breaks it', () => {
  const codes = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyJ', 'KeyK', 'Enter', 'KeyP', 'Escape', 'KeyM', 'Space'];
  for (const [W, H] of [[390, 844], [844, 390], [360, 640], [1920, 1080], [320, 568], [768, 1024]]) {
    const game = newGame(W, H, career({ open: ['backwater', 'teaghat', 'harbour'], road: ['backwater', 'teaghat', 'harbour'][W % 3] }));
    for (let i = 0; i < 1500; i++) {
      const code = codes[Math.floor(Math.random() * codes.length)];
      if (Math.random() < 0.2) Math.random() < 0.5 ? game.keyDown(code) : game.keyUp(code);
      if (Math.random() < 0.1) game.pointerDown(i % 4, Math.random() * W, Math.random() * H, true);
      if (Math.random() < 0.1) game.pointerUp(i % 4, Math.random() * W, Math.random() * H);
      if (game.race && Math.random() < 0.01) game.race.player.s += 300;
      game.frame(1 / 140 + Math.random() ** 4 * 0.3);
    }
  }
});

test('every button is big enough for a thumb and stays on the screen', () => {
  for (const [W, H] of [[390, 844], [844, 390], [360, 640], [1280, 720]]) {
    const game = newGame(W, H, career()); const check = () => { for (const s of game.ui.spots) { assert.ok(s.h >= 40 && s.w >= 44, `${s.id} at ${W}x${H} is ${s.w | 0}x${s.h | 0}`); assert.ok(s.x >= 0 && s.y >= 0 && s.x + s.w <= W + 1 && s.y + s.h <= H + 1, `${s.id} leaves the ${W}x${H} screen`); } };
    game.frame(1 / 60); check(); tap(game, 'play'); game.frame(1 / 60); check(); tap(game, 'race'); game.frame(1 / 60); check(); game.pause(); game.frame(1 / 60); check();
    const pads = game.input.layout(W, H), P = Object.entries(pads);
    for (const [n, a] of P) { assert.ok(a.x - a.r >= 0 && a.x + a.r <= W && a.y + a.r <= H, `${n} leaves ${W}x${H}`); for (const [m, b] of P) if (n < m) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > a.r + b.r - 1, `${n} overlaps ${m}`); }
  }
});
