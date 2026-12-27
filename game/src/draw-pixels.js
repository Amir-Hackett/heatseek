// The pixel renderer: hard square cells, no smoothing, and a neon bloom behind them.
// Each sprite and each string is drawn once to an offscreen canvas (crisp cells plus a blurred bloom copy) and reused.
import { INK, SPRITES, textRows, alienFrame } from './pixels.js';

const RES = 2;              // offscreen canvases hold two device pixels per logical pixel
const cache = new Map();
const frameIds = new WeakMap();
let nextFrameId = 1;

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w * RES));
  c.height = Math.max(1, Math.ceil(h * RES));
  return c;
}

/** Make the bloom copy: the crisp cells, blurred, drawn twice so neon reads as light and not as haze. */
function blurred(src, px) {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const g = c.getContext('2d');
  g.filter = `blur(${px * RES}px)`;
  g.drawImage(src, 0, 0);
  g.drawImage(src, 0, 0);
  return c;
}

function remember(key, make) {
  let v = cache.get(key);
  if (!v) {
    if (cache.size > 600) cache.clear();
    v = make();
    cache.set(key, v);
  }
  return v;
}

function put(ctx, art, x, y, alpha, glow) {
  const { crisp, bloom, pad, w, h } = art;
  const prevA = ctx.globalAlpha;
  if (glow > 0) {
    const prevOp = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = prevA * alpha * glow;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(bloom, x - pad, y - pad, w + 2 * pad, h + 2 * pad);
    ctx.globalCompositeOperation = prevOp;
  }
  ctx.globalAlpha = prevA * alpha;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(crisp, x - pad, y - pad, w + 2 * pad, h + 2 * pad);
  ctx.globalAlpha = prevA;
}

/** Draw one sprite frame centred at (x, y). `tint` repaints every cell one colour (the white hit flash). */
export function drawSprite(ctx, frame, x, y, o = {}) {
  const scale = o.scale ?? 1;
  const tint = o.tint ?? '';
  if (!frameIds.has(frame)) frameIds.set(frame, nextFrameId++);
  const art = remember(`s${frameIds.get(frame)}|${scale}|${tint}`, () => {
    const cell = frame.cell * scale;
    const w = frame.w * scale;
    const h = frame.h * scale;
    const pad = Math.ceil(Math.max(10, cell * 2.2));
    const crisp = canvas(w + 2 * pad, h + 2 * pad);
    const g = crisp.getContext('2d');
    g.scale(RES, RES);
    frame.rows.forEach((row, r) => {
      for (let c = 0; c < row.length; c++) {
        const k = row[c];
        if (k === '.') continue;
        g.fillStyle = tint || INK[k];
        g.fillRect(pad + c * cell, pad + r * cell, cell, cell);
      }
    });
    return { crisp, bloom: blurred(crisp, pad * 0.45), pad, w, h };
  });
  put(ctx, art, x - art.w / 2, y - art.h / 2, o.alpha ?? 1, o.glow ?? 0.6);
}

/**
 * Pixel type. `cell` is the size of one font cell; (x, y) is the anchor at the text's vertical middle.
 * Options: glow (bloom strength), slant (cells of lean per row: italics by shifting rows), rows (one colour per
 * cell row, top to bottom, for two-tone and metallic logos), shadow (a hard offset copy behind, one cell down-right).
 */
export function drawText(ctx, text, x, y, cell, colour, align = 'left', o = {}) {
  const slant = o.slant ?? 0;
  const bold = o.bold ? 1 : 0;
  const key = `t${text}|${cell}|${colour}|${slant}|${bold}|${o.rows ? o.rows.join() : ''}|${o.shadow ?? ''}`;
  const art = remember(key, () => {
    const rows = textRows(text, 1 + bold);
    const lean = 6 * slant;
    const cols = Math.ceil(rows[0].length + bold + lean + (o.shadow ? 1 : 0));
    const w = cols * cell;
    const h = (7 + (o.shadow ? 1 : 0)) * cell;
    const pad = Math.ceil(Math.max(8, cell * 2.5));
    const crisp = canvas(w + 2 * pad, h + 2 * pad);
    const g = crisp.getContext('2d');
    g.scale(RES, RES);
    // Slant shifts each row right in half-cell steps; bold strokes are two cells wide.
    const paint = (dx, dy, fill) => {
      rows.forEach((row, r) => {
        const shift = Math.round((6 - r) * slant * 2) / 2;
        g.fillStyle = fill ?? (o.rows ? o.rows[r] : colour);
        for (let c = 0; c < row.length; c++) {
          if (row[c] === '1') g.fillRect(pad + (c + shift + dx) * cell, pad + (r + dy) * cell, cell * (1 + bold), cell);
        }
      });
    };
    if (o.shadow) paint(1, 1, o.shadow);
    paint(0, 0);
    return { crisp, bloom: blurred(crisp, Math.max(3, cell * 1.2)), pad, w, h, bodyW: (rows[0].length + bold + lean) * cell };
  });
  const left = align === 'center' ? x - art.bodyW / 2 : align === 'right' ? x - art.bodyW : x;
  put(ctx, art, left, y - (7 * cell) / 2, o.alpha ?? 1, o.glow ?? 0.5);
  return art.bodyW;
}

/** Width in logical pixels of a string at a cell size, before slant. */
export function textWidth(text, cell) {
  return textRows(text)[0].length * cell;
}

/** A soft round light (bloom only): engines, explosions, the heat aura. */
export function bloom(ctx, x, y, r, colour, alpha) {
  const art = remember(`b${colour}`, () => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, colour);
    grad.addColorStop(0.35, colour + '88');
    grad.addColorStop(1, colour + '00');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return c;
  });
  const prevA = ctx.globalAlpha;
  const prevOp = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = prevA * Math.min(1, alpha);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(art, x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = prevA;
  ctx.globalCompositeOperation = prevOp;
}

/** The fighter, with its engines lit and, when it runs hot, a pulsing heat aura (magenta, then yellow). */
export function drawShip(ctx, x, y, o = {}) {
  const s = o.scale ?? 1;
  const t = o.t ?? 0;
  const heat = o.heat ?? 0;
  const ship = SPRITES.ship;
  if (o.blink && Math.floor(t * 14) % 2 === 0) return;
  const alpha = o.alpha ?? 1;
  if (heat > 0) {
    const pulse = 0.75 + 0.25 * Math.sin(t * (6 + heat));
    const ink = heat >= 4 ? INK.Y : INK.M;
    bloom(ctx, x, y, (64 + heat * 10) * s * pulse, ink, (0.26 + heat * 0.07) * alpha);
    // The heat ring: square sparks circling the fighter, more and further out the hotter it runs, so the heat reads
    // even at thumbnail size. Light, not hull: drawn just short of opaque and outside the hit cells.
    const n = 6 + heat * 2;
    const rad = (58 + heat * 4) * s * (0.94 + 0.06 * pulse);
    const q = Math.max(2, Math.min(8, Math.round(6 * s)));
    ctx.save();
    ctx.fillStyle = ink;
    for (let i = 0; i < n; i++) {
      const a = t * 1.8 + (i / n) * Math.PI * 2;
      ctx.globalAlpha = alpha * (i % 2 ? 0.55 : 0.9);
      ctx.fillRect(Math.round(x + Math.cos(a) * rad - q / 2), Math.round(y + 4 * s + Math.sin(a) * rad * 0.8 - q / 2), q, q);
    }
    ctx.restore();
  }
  // Exhaust: two flickering flames under the engines. Light, not hull: drawn translucent, outside the hit cells.
  const c = ship.cell * s;
  const fy = y + (ship.h / 2) * s;
  const flick = 1 + (Math.floor(t * 30) % 2);
  bloom(ctx, x, fy + c, 26 * s, INK.O, 0.4 * alpha);
  ctx.globalAlpha = 0.66 * alpha;
  for (const side of [-1, 1]) {
    const fx = x + side * c - c / 2;
    ctx.fillStyle = INK.Y;
    ctx.fillRect(fx, fy, c, c * flick);
    ctx.fillStyle = INK.O;
    ctx.fillRect(fx, fy + c * flick, c, c);
  }
  ctx.globalAlpha = 1;
  drawSprite(ctx, ship, x, y, { scale: s, alpha, glow: 0.55 });
}

/** An alien in its current tilt; flashes white when hit. */
export function drawAlien(ctx, e, x, y, o = {}) {
  drawSprite(ctx, alienFrame(e), x, y, { alpha: o.alpha ?? 1, glow: o.glow ?? 0.5, tint: e.flash > 0 ? INK.W : '', scale: o.scale ?? 1 });
}

/** The fighter's bolt: a thin white bar with a cyan bloom. */
export function drawBolt(ctx, s) {
  bloom(ctx, s.x, s.y, 14, INK.C, 0.5);
  drawSprite(ctx, SPRITES.bolt, s.x, s.y, { glow: 0.8 });
}

/** Alien fire: red plasma from stalkers, green acid from husks. */
export function drawHazard(ctx, h) {
  const red = h.kind !== 'drip';
  bloom(ctx, h.x, h.y, 20, red ? INK.R : INK.G, 0.55);
  drawSprite(ctx, red ? SPRITES.plasma : SPRITES.acid, h.x, h.y, { glow: 0.7 });
}

/** A heat cell, dropped by a downed alien: catch it to run hotter. */
export function drawHeatCell(ctx, d) {
  bloom(ctx, d.x, d.y, 22 + Math.sin(d.t * 8) * 4, INK.Y, 0.5);
  drawSprite(ctx, SPRITES.cell, d.x, d.y, { glow: 0.8 });
}

/** The vent field: a ring of cyan cells around the fighter that swallows alien fire while it lasts. */
export function drawVent(ctx, x, y, r, left, t) {
  const a = Math.min(1, left * 3);
  const n = 36;
  ctx.fillStyle = INK.C;
  for (let i = 0; i < n; i++) {
    if ((i + Math.floor(t * 20)) % 3 === 0) continue;
    const ang = (i / n) * Math.PI * 2;
    ctx.globalAlpha = 0.85 * a;
    ctx.fillRect(Math.round(x + Math.cos(ang) * r) - 3, Math.round(y + Math.sin(ang) * r) - 3, 6, 6);
  }
  ctx.globalAlpha = 1;
  bloom(ctx, x, y, r * 1.1, INK.C, 0.25 * a);
}

/** Explosions and sparks: scattered hard squares, fading. */
const BURST = { hunter: [INK.Y, INK.O, INK.R, INK.W], heat: [INK.Y, INK.W], vent: [INK.C, INK.W], ship: [INK.C, INK.M, INK.W] };
export function drawParticles(ctx, parts) {
  const prevOp = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'lighter';
  for (const p of parts) {
    const k = 1 - p.t / p.life;
    const cols = BURST[p.tone] || BURST.hunter;
    const size = 3 + Math.round(k * 5);
    ctx.globalAlpha = Math.min(1, k * 1.4);
    ctx.fillStyle = cols[(Math.floor(Math.abs(p.vx * 7 + p.vy * 3)) >>> 0) % cols.length];
    ctx.fillRect(Math.round(p.x - size / 2), Math.round(p.y - size / 2), size, size);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = prevOp;
}
