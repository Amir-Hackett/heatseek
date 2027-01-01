// The neon painter: smooth solid shapes with a dark outline, a light side and a dark side, a rim of a second colour
// and a gloss; glow from inside; heavy lettering with depth. Art is painted large, once, to offscreen canvases and
// drawn scaled down, so edges stay crisp. Every outline is drawn inside its shape, so what is solid is the hull.
import { glyph, metrics, textWidth, fitSize } from './font.js';

/** A blank offscreen canvas. */
export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

/** Trace an outline (a list of points) as the current path, shifted by (dx, dy). */
export function trace(g, poly, dx = 0, dy = 0) {
  g.beginPath();
  g.moveTo(poly[0][0] + dx, poly[0][1] + dy);
  for (let i = 1; i < poly.length; i++) g.lineTo(poly[i][0] + dx, poly[i][1] + dy);
  g.closePath();
}

const box = (poly) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of poly) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
};

/**
 * Paint one solid part: a fill from the light side (`light`, up and left) through `base` to the dark side (`dark`),
 * a deep shade along the far edges, a gloss (0..1) inside the lit edges, a rim of a second colour (`rim`) along the
 * edges facing `rimDir`, and the dark outline (`ink`, `ow` units) last, all inside the shape.
 */
export function paintBody(g, poly, o) {
  const b = box(poly);
  const span = Math.max(b.w, b.h);
  g.save();
  g.lineJoin = 'round';
  trace(g, poly);
  const gr = g.createLinearGradient(b.x0 + b.w * 0.2, b.y0, b.x0 + b.w * 0.8, b.y1);
  gr.addColorStop(0, o.light);
  gr.addColorStop(0.45, o.base);
  gr.addColorStop(1, o.dark);
  g.fillStyle = gr;
  g.fill();
  g.clip();
  if (o.shade !== 0) {
    const s = span * (o.shade ?? 0.08);
    g.filter = `blur(${Math.max(1, s * 0.5)}px)`;
    trace(g, poly, -s, -s);
    g.lineWidth = s * 2;
    g.strokeStyle = o.dark;
    g.globalAlpha = 0.85;
    g.stroke();
    g.filter = 'none';
    g.globalAlpha = 1;
  }
  if (o.gloss) {
    const s = span * 0.05;
    g.filter = `blur(${Math.max(1, s * 0.6)}px)`;
    trace(g, poly, s, s);
    g.lineWidth = s * 1.4;
    g.strokeStyle = o.glossColour ?? '#ffffff';
    g.globalAlpha = o.gloss;
    g.stroke();
    g.filter = 'none';
    g.globalAlpha = 1;
  }
  if (o.rim) {
    const [rx, ry] = o.rimDir ?? [0.5, -1];
    const rw = o.rw ?? span * 0.025;
    trace(g, poly, -rx * rw * 1.4, -ry * rw * 1.4);
    g.lineWidth = rw * 2;
    g.strokeStyle = o.rim;
    g.stroke();
  }
  if (o.ow !== 0) {
    trace(g, poly);
    g.lineWidth = (o.ow ?? 3) * 2;
    g.strokeStyle = o.ink ?? '#07010f';
    g.stroke();
  }
  g.restore();
}

/** Glow from inside: draw `fn` (which fills paths) with a coloured blur around it. */
export function glowing(g, colour, blur, fn) {
  g.save();
  g.shadowColor = colour;
  g.shadowBlur = blur;
  fn();
  g.restore();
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
/** The strokes of a line of text as one path, its left edge at 0 and its cap height centred on 0 (cached). */
function textPath(text, size, weight, wide) {
  const k = `${text}|${size}|${weight}|${wide}`;
  let hit = paths.get(k);
  if (hit) return hit;
  const m = metrics(size, weight, wide);
  const p = new Path2D();
  let cx = m.stroke / 2;
  const top = -size / 2;
  for (const ch of String(text)) {
    const [w, ...strokes] = glyph(ch);
    for (const s of strokes) {
      p.moveTo(cx + s[0][0] * m.ux, top + s[0][1] * m.u);
      for (let i = 1; i < s.length; i++) p.lineTo(cx + s[i][0] * m.ux, top + s[i][1] * m.u);
    }
    cx += w * m.ux + m.stroke + m.gap;
  }
  hit = { p, m };
  if (paths.size > 600) paths.clear();
  paths.set(k, hit);
  return hit;
}

/**
 * Heavy lettering at (x, y), its cap height centred on y. `fill` is a colour or colours from top to bottom; `ink`
 * the dark outline (null for none, `ow` px); `depth` [dx, dy, colour] an extrusion behind; `glow` a colour of light
 * around it; `shine` a highlight along the tops; `slant` leans it. Returns the width drawn.
 */
export function letter(g, text, x, y, size, o = {}) {
  const weight = o.weight ?? 0.2, wide = o.wide ?? 1.2;
  const w = textWidth(text, size, weight, wide);
  const left = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x;
  const { p, m } = textPath(text, size, weight, wide);
  g.save();
  if (o.alpha !== undefined) g.globalAlpha *= o.alpha;
  g.translate(left, y);
  if (o.slant) g.transform(1, 0, -o.slant, 1, 0, 0);
  g.lineCap = 'square';
  g.lineJoin = 'miter';
  g.miterLimit = 3;
  const ow = o.ow ?? Math.max(1.5, size * 0.07);
  const ink = o.ink === undefined ? '#07010f' : o.ink;
  if (o.depth) {
    const [dx, dy, col] = o.depth;
    const n = Math.max(2, Math.ceil(Math.hypot(dx, dy) / 1.5));
    for (const [style, width] of [[ink ?? col, m.stroke + ow * 2], [col, m.stroke]]) {
      g.strokeStyle = style;
      g.lineWidth = width;
      for (let i = n; i >= 1; i--) { g.save(); g.translate((dx * i) / n, (dy * i) / n); g.stroke(p); g.restore(); }
    }
  }
  if (ink) {
    g.strokeStyle = ink;
    g.lineWidth = m.stroke + ow * 2;
    g.stroke(p);
  }
  let fill = o.fill ?? '#ffffff';
  if (Array.isArray(fill)) {
    const gr = g.createLinearGradient(0, -size / 2 - m.stroke / 2, 0, size / 2 + m.stroke / 2);
    fill.forEach((c, i) => gr.addColorStop(i / (fill.length - 1), c));
    fill = gr;
  }
  if (o.glow) { g.shadowColor = o.glow; g.shadowBlur = o.glowBlur ?? size * 0.5; }
  g.strokeStyle = fill;
  g.lineWidth = m.stroke;
  g.stroke(p);
  g.shadowBlur = 0;
  if (o.shine) {
    g.beginPath();
    g.rect(-size, -size / 2 - m.stroke, w + size * 2, m.stroke * 0.9);
    g.clip();
    g.strokeStyle = o.shine;
    g.lineWidth = m.stroke * 0.5;
    g.globalAlpha *= 0.8;
    g.translate(0, -m.stroke * 0.12);
    g.stroke(p);
  }
  g.restore();
  return w;
}

/** A line of type in runs of colour, [[text, colour], ...], one space apart. Returns the width drawn. */
export function letterRuns(g, runs, x, y, size, o = {}) {
  // Words in runs are spaced exactly as a space inside one run is, so a line reads evenly.
  const sp = textWidth('I I', size, o.weight, o.wide) - 2 * textWidth('I', size, o.weight, o.wide);
  const total = runs.reduce((s, [t]) => s + textWidth(t, size, o.weight, o.wide), 0) + (runs.length - 1) * sp;
  let cx = o.align === 'center' ? x - total / 2 : o.align === 'right' ? x - total : x;
  for (const [t, col] of runs) cx += letter(g, t, cx, y, size, { ...o, align: 'left', fill: col }) + sp;
  return total;
}

export { textWidth, fitSize };
