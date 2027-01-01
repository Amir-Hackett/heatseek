// Neon pixel lettering and soft light.
import { glyph, metrics, textWidth, fitSize } from './font.js';

/** A blank offscreen canvas. */
export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

/** A soft round light: halos, engines, and the light a hot thing throws on what is near. */
export function bloom(g, x, y, r, colour, alpha = 1) {
  if (r <= 0 || alpha <= 0) return;
  g.save();
  g.globalAlpha = Math.min(1, alpha);
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, colour);
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(x - r, y - r, r * 2, r * 2);
  g.restore();
}

const paths = new Map();
/** The cells of a line of text as one path of squares, left edge at 0, cap height centred on 0, each cell snapped
 *  to whole pixels so the letters stay crisp (cached). */
function textPath(text, size, weight, wide) {
  const k = `${text}|${size}|${weight}|${wide}`;
  let hit = paths.get(k);
  if (hit) return hit;
  const m = metrics(size, weight, wide);
  const p = new Path2D();
  const R = Math.round, top = -size / 2;
  let cx = 0;
  for (const ch of String(text)) {
    const rows = glyph(ch);
    rows.forEach((row, r) => {
      for (let c = 0; c < row.length; c++) {
        if (row[c] !== '1') continue;
        let e = c;
        while (row[e + 1] === '1') e++;
        const x0 = R(cx + c * m.ux), y0 = R(top + r * m.u);
        p.rect(x0, y0, R(cx + (e + 1) * m.ux) - x0, R(top + (r + 1) * m.u) - y0);
        c = e;
      }
    });
    cx += (rows[0].length + 1) * m.ux;
  }
  hit = { p, m };
  if (paths.size > 600) paths.clear();
  paths.set(k, hit);
  return hit;
}

/** One fill for every letter when set (the contrast test finds the words by it). */
export const TEXT = { fill: null };
/**
 * Neon pixel lettering, cap height centred on y. Options: fill (a colour, or colours in hard bands top to bottom),
 * ink and ow (a dark edge round the cells), depth [dx, dy, colour] (a stepped block shadow), glow and glowBlur,
 * shine (a bright top row of cells), slant, align, alpha. Returns the width drawn.
 */
export function letter(g, text, x, y, size, o = {}) {
  const weight = o.weight ?? 0.2, wide = o.wide ?? 1.2;
  const w = textWidth(text, size, weight, wide);
  const left = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x;
  const { p, m } = textPath(text, size, weight, wide);
  g.save();
  if (o.alpha !== undefined) g.globalAlpha *= o.alpha;
  g.translate(Math.round(left), Math.round(y));
  if (o.slant) g.transform(1, 0, -o.slant, 1, 0, 0);
  g.lineJoin = 'miter';
  const ow = o.ow ?? Math.max(1.5, size * 0.07);
  const ink = o.ink === undefined ? '#07010f' : o.ink;
  if (o.depth) {
    const [dx, dy, col] = o.depth;
    const n = Math.max(1, Math.round(Math.max(Math.abs(dx), Math.abs(dy)) / m.u));
    g.fillStyle = col;
    for (let i = n; i >= 1; i--) { g.save(); g.translate(Math.round((dx * i) / n), Math.round((dy * i) / n)); if (ink) { g.strokeStyle = ink; g.lineWidth = ow * 2; g.stroke(p); } g.fill(p); g.restore(); }
  }
  if (ink) {
    g.strokeStyle = ink;
    g.lineWidth = ow * 2;
    g.stroke(p);
  }
  let fill = TEXT.fill ?? o.fill ?? '#ffffff';
  if (Array.isArray(fill)) {
    // One colour per band of cell rows, hard-edged, as old cabinets shaded their logos.
    const gr = g.createLinearGradient(0, -size / 2, 0, size / 2);
    fill.forEach((c, i) => { gr.addColorStop(i / fill.length, c); gr.addColorStop((i + 1) / fill.length - 0.001, c); });
    fill = gr;
  }
  if (o.glow) { g.shadowColor = o.glow; g.shadowBlur = o.glowBlur ?? size * 0.5; }
  g.fillStyle = fill;
  g.fill(p);
  g.shadowBlur = 0;
  if (o.shine) {
    g.beginPath();
    g.rect(-size, -size / 2, w + size * 2, m.u * 0.5);
    g.clip();
    g.fillStyle = o.shine;
    g.globalAlpha *= 0.8;
    g.fill(p);
  }
  g.restore();
  return w;
}

export { textWidth, fitSize };
