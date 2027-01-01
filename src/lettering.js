// A hand-made alphabet: every letter is a few straight brush strokes on a 4 x 6 grid.
// "x,y x,y" is one stroke, "|" starts the next. Used for titles, signs and race numbers.
const GLYPHS = {
  A: '0,6 0,2 2,0 4,2 4,6|0,4 4,4', B: '0,0 3,0 4,1 4,2 3,3 0,3|3,3 4,4 4,5 3,6 0,6 0,0', C: '4,1 3,0 1,0 0,1 0,5 1,6 3,6 4,5',
  D: '0,0 3,0 4,1 4,5 3,6 0,6 0,0', E: '4,0 0,0 0,6 4,6|0,3 3,3', F: '4,0 0,0 0,6|0,3 3,3', G: '4,1 3,0 1,0 0,1 0,5 1,6 3,6 4,5 4,3.2 2.4,3.2',
  H: '0,0 0,6|4,0 4,6|0,3 4,3', I: '0,0 0,6', J: '3,0 3,5 2,6 1,6 0,5', K: '0,0 0,6|4,0 0,3.6|1.4,2.5 4,6', L: '0,0 0,6 3.6,6',
  M: '0,6 0,0 2.5,3.2 5,0 5,6', N: '0,6 0,0 4,6 4,0', O: '1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 1,0 2,0', P: '0,6 0,0 3,0 4,1 4,2.6 3,3.6 0,3.6',
  Q: '1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 1,0 2,0|2.4,4.2 4.2,6.4', R: '0,6 0,0 3,0 4,1 4,2.6 3,3.6 0,3.6|2,3.6 4,6',
  S: '4,1 3,0 1,0 0,1 0,2 1,3 3,3 4,4 4,5 3,6 1,6 0,5', T: '0,0 4,0|2,0 2,6', U: '0,0 0,5 1,6 3,6 4,5 4,0', V: '0,0 2,6 4,0',
  W: '0,0 1.2,6 2.5,2 3.8,6 5,0', X: '0,0 4,6|4,0 0,6', Y: '0,0 2,3 4,0|2,3 2,6', Z: '0,0 4,0 0,6 4,6',
  0: '1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 1,0 2,0', 1: '0,1.2 1.4,0 1.4,6', 2: '0,1 1,0 3,0 4,1 4,2 0,6 4,6', 3: '0,1 1,0 3,0 4,1 4,2 3,3 1.6,3|3,3 4,4 4,5 3,6 1,6 0,5',
  4: '3,6 3,0 0,4 4.2,4', 5: '4,0 0,0 0,2.6 3,2.6 4,3.6 4,5 3,6 1,6 0,5', 6: '4,1 3,0 1,0 0,1 0,5 1,6 3,6 4,5 4,3.8 3,2.8 0,2.8', 7: '0,0 4,0 1.5,6',
  8: '1,3 0,2 0,1 1,0 3,0 4,1 4,2 3,3 1,3 0,4 0,5 1,6 3,6 4,5 4,4 3,3', 9: '0,5 1,6 3,6 4,5 4,1 3,0 1,0 0,1 0,2.2 1,3.2 4,3.2',
  '₹': '0,0 4,0|0,1.8 4,1.8|0,0 1.6,0 2.8,0.9 1.6,3.3 0,3.3 3.2,6', '!': '0,0 0,3.7|0,5.95 0,6', '.': '0,5.95 0,6', ',': '0.4,5.8 0,6.8', "'": '0,0 0,1.2',
  '-': '0,3 2.2,3', '/': '0,6 2.6,0', ':': '0,1.8 0,1.85|0,4.8 0,4.85', '+': '0,3 3,3|1.5,1.5 1.5,4.5', '?': '0,1 1,0 3,0 4,1 4,2 2,3.4 2,3.9|2,5.95 2,6',
  '&': '4,6 0.6,1.6 0.6,0.8 1.4,0 2.2,0 3,0.8 0,4 0,5 1,6 2.4,6 4,4', '×': '0,2 3,5|3,2 0,5', '%': '4,0 0,6|0.4,0.6 0.4,0.7|3.6,5.3 3.6,5.4',
};
const cache = new Map();
function glyph(ch) {
  let g = cache.get(ch);
  if (!g) {
    const strokes = (GLYPHS[ch] || '').split('|').filter(Boolean).map((s) => s.split(' ').map((p) => p.split(',').map(Number)));
    const width = strokes.length ? Math.max(...strokes.flat().map((p) => p[0])) : 2;
    g = { strokes, width };
    cache.set(ch, g);
  }
  return g;
}

/** Width in pixels of a line of lettering whose capitals are `size` pixels high. */
export function measure(text, size, weight = 1.3) {
  const u = size / 6, gap = weight + 0.75;
  let w = 0;
  for (const ch of String(text).toUpperCase()) w += glyph(ch).width + gap;
  return Math.max(0, (w - gap + weight) * u);
}

/**
 * Draw lettering. (x, y) is the top of the capitals at the start, middle or end of the line.
 * outline draws a second, fatter stroke behind; drop is how far a solid shadow hangs below.
 */
export function letter(ctx, text, x, y, size, { fill = '#fff', weight = 1.3, align = 'left', outline = null, outlineWidth = 1, drop = 0, dropColor = '#000', slant = 0, maxWidth = 0 } = {}) {
  text = String(text).toUpperCase();
  let width = measure(text, size, weight);
  if (maxWidth && width > maxWidth) { const k = maxWidth / width; y += (size * (1 - k)) / 2; size *= k; drop *= k; width = maxWidth; }
  const u = size / 6, gap = weight + 0.75;
  let left = align === 'center' ? x - width / 2 : align === 'right' ? x - width : x;
  left += (weight / 2) * u;
  const trace = () => {
    ctx.beginPath();
    let at = 0;
    for (const ch of text) {
      const g = glyph(ch);
      for (const s of g.strokes) s.forEach(([px, py], i) => ctx[i ? 'lineTo' : 'moveTo']((at + px) * u, py * u));
      at += g.width + gap;
    }
  };
  ctx.save();
  ctx.transform(1, 0, -slant, 1, left + slant * size, y);
  ctx.lineJoin = 'miter'; ctx.miterLimit = 2.2; ctx.lineCap = 'square';
  trace();
  if (drop) {
    ctx.strokeStyle = dropColor; ctx.lineWidth = (weight + (outline ? outlineWidth : 0)) * u;
    for (let i = Math.max(1, Math.ceil(drop / (u * 0.7))); i > 0; i--) {
      const d = (drop * i) / Math.max(1, Math.ceil(drop / (u * 0.7)));
      ctx.save(); ctx.translate(d * 0.35, d); trace(); ctx.stroke(); ctx.restore();
    }
    trace();
  }
  if (outline) { ctx.strokeStyle = outline; ctx.lineWidth = (weight + outlineWidth) * u; ctx.stroke(); }
  ctx.strokeStyle = fill; ctx.lineWidth = weight * u; ctx.stroke();
  ctx.restore();
  return width;
}
