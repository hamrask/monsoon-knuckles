// Connects the page to the game.
import { Game } from './main.js';

// Older browsers lack rounded rectangles on canvas. Square corners will do there.
CanvasRenderingContext2D.prototype.roundRect ??= function (x, y, w, h) { this.rect(x, y, w, h); };

const canvas = document.getElementById('game');
const live = document.getElementById('live');
const game = new Game(canvas, { announce: (text) => { live.textContent = text; } });

function fit() {
  const css = getComputedStyle(document.documentElement), inset = (name) => parseFloat(css.getPropertyValue(`--${name}`)) || 0;
  game.insets = { top: inset('top'), right: inset('right'), bottom: inset('bottom'), left: inset('left') };
  const phone = Math.min(innerWidth, innerHeight) < 600;
  game.resize(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, phone ? 2 : 1.5));
}
addEventListener('resize', fit);
fit();

const motion = matchMedia('(prefers-reduced-motion: reduce)');
const setMotion = () => { game.calm = motion.matches; };
motion.addEventListener?.('change', setMotion);
setMotion();

addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (game.keyDown(e.code, e.repeat)) e.preventDefault(); });
addEventListener('keyup', (e) => game.keyUp(e.code));
canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); canvas.focus(); try { canvas.setPointerCapture(e.pointerId); } catch { /* already gone */ } game.pointerDown(e.pointerId, e.offsetX, e.offsetY, e.pointerType !== 'mouse'); });
canvas.addEventListener('pointermove', (e) => game.pointerMove(e.pointerId, e.offsetX));
for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, (e) => game.pointerUp(e.pointerId, type === 'pointerup' ? e.offsetX : -1, e.offsetY));
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
const away = () => { game.input.release(); game.pause(); };
addEventListener('blur', away);
document.addEventListener('visibilitychange', () => { if (document.hidden) { away(); game.sound.ctx?.suspend?.(); } else game.sound.ctx?.resume?.(); });

let last = performance.now();
function loop(now) {
  const dt = (now - last) / 1000;
  last = now;
  requestAnimationFrame(loop);
  game.frame(Math.max(0, dt));
}
requestAnimationFrame((now) => { last = now; loop(now); });
document.getElementById('wait').remove();
canvas.focus();
