// The pixel renderer: hard square cells, no smoothing, and a neon bloom behind them.
// Each sprite and each string is drawn once to an offscreen canvas (crisp cells plus a blurred bloom copy) and reused.
import { INK, SPRITES, textRows, hazardSprite } from './pixels.js';
import { drawArt, playArt, heatLook, pointOf } from './draw-voxels.js';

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
  const key = `t${text}|${cell}|${colour}|${slant}|${bold}|${o.rows ? o.rows.join() : ''}|${o.shadow ?? ''}|${o.outline ?? ''}`;
  const art = remember(key, () => {
    const rows = textRows(text, 1 + bold);
    const lean = 6 * slant;
    const cols = Math.ceil(rows[0].length + bold + lean + (o.shadow || o.outline ? 1 : 0));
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
    // A dark outline one cell thick all round: the letters read on any sky without a band behind them.
    if (o.outline) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1], [2, 2]]) paint(dx, dy, o.outline);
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

// The colours heat burns through, cold to white-hot: the fighter's trail and its light.
const HEAT_INKS = ['#3a7aff', '#ff4a10', '#ff6a10', '#ff8a18', '#ffa020', '#ffc040', '#ffd860', '#fff0a0', '#ffffff'];

/**
 * The fighter as a lit voxel model, banked into its turn: dark steel and blue when cold. Hot, its cells glow orange
 * to white, it lights the space around it, and it leaves a trail of burning cells where it has flown. The light and
 * the trail are not hull: they are drawn translucent, outside the hit cells.
 */
export function drawShip(ctx, x, y, o = {}) {
  const t = o.t ?? 0;
  const heat = o.heat ?? 0;
  // After a hit it blinks between full and half strength: never gone.
  const alpha = (o.alpha ?? 1) * (o.blink && Math.floor(t * 12) % 2 === 0 ? 0.45 : 1);
  const trail = o.trail ?? [];
  const prevOp = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < trail.length; i++) {
    const k = 1 - i / trail.length;
    const q = Math.round(3 + (2 + heat * 0.9) * k);
    ctx.globalAlpha = alpha * k * (heat ? 0.75 : 0.35);
    ctx.fillStyle = HEAT_INKS[Math.max(0, Math.min(8, Math.round(heat * k)))];
    for (const side of [-1, 1]) ctx.fillRect(Math.round(trail[i] + side * 13 - q / 2), Math.round(y + 40 + i * 9 - q / 2), q, q);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = prevOp;
  const flick = 0.85 + 0.15 * Math.sin(t * 50);
  bloom(ctx, x, y + 40, 22 * flick, heat ? '#ff8a20' : '#3a8aff', 0.6 * alpha);
  if (heat > 0) {
    const pulse = 0.85 + 0.15 * Math.sin(t * (6 + heat));
    // An orange halo round the hull, kept wide and thin so the cubes show through it.
    bloom(ctx, x, y, (80 + heat * 18) * pulse, '#ff6a10', (0.12 + heat * 0.03) * alpha);
  }
  drawArt(ctx, playArt('fighter', o.bank ?? 0, heatLook(heat)), x, y, { alpha, glow: 0.55 });
  // The core light: where the fighter can be hit (its fuselage and wing roots).
  bloom(ctx, x, y + 4, 20, heat >= 5 ? '#fff2c0' : '#bff6ff', 0.55 * alpha);
}

/** An alien as a lit voxel model in its current tilt, eyes white when locked on; flashes white when hit. */
export function drawAlien(ctx, e, x, y, o = {}) {
  const art = playArt(e.kind, e.turn ?? 0, o.locked ? 'L' : 'U');
  drawArt(ctx, art, x, y, { alpha: o.alpha ?? 1, glow: o.glow ?? 0.9 });
  if (e.flash > 0) flashArt(ctx, art, x, y);
}

/** The Wraith: huge, banked toward where it flies, its eyes red while it hunts and white when the lock is made. */
export function drawWraith(ctx, w, o = {}) {
  const art = playArt('wraith', w.turn, w.lock >= 0.99 ? 'L' : 'U');
  drawArt(ctx, art, w.x, w.y, { alpha: o.alpha ?? 1, glow: 1, shadow: 0.7 });
  if (w.flash > 0) flashArt(ctx, art, w.x, w.y);
  // The eyes burn brighter as the lock closes.
  for (const side of [-1, 1]) {
    const [ex, ey] = pointOf('wraith', w.turn, [side * 4, -16.5, 2]);
    bloom(ctx, w.x + ex, w.y + ey, 18 + 22 * w.lock, w.lock >= 0.99 ? '#ffffff' : '#ff3a2a', 0.45 + 0.5 * w.lock);
  }
}

function flashArt(ctx, art, x, y) {
  const op = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.7;
  drawArt(ctx, art, x, y, { shadow: false, glow: 0 });
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = op;
}

/** The fighter's bolt: a thin white bar with a cyan bloom. */
export function drawBolt(ctx, s) {
  // Cyan when cold, gold when hot; the heavy middle bolt of hot fire is twice as wide (and hit as drawn).
  bloom(ctx, s.x, s.y, s.heavy ? 22 : 14, s.hot ? INK.O : INK.C, s.hot ? 0.6 : 0.5);
  drawSprite(ctx, s.heavy ? SPRITES.heavy : SPRITES.bolt, s.x, s.y, { glow: 0.8, tint: s.hot && !s.heavy ? '#ffd27a' : '' });
}

/** Alien fire: a red spike (plasma) or a green drop (acid) with a short streak behind it, on a dark halo. */
export function drawHazard(ctx, h) {
  const red = h.kind !== 'drip';
  const sp = Math.hypot(h.vx, h.vy) || 1;
  ctx.globalAlpha = 0.4;
  ctx.fillStyle = red ? INK.R : INK.G;
  for (let i = 1; i <= 3; i++) ctx.fillRect(Math.round(h.x - (h.vx / sp) * (6 + i * 8) - 2), Math.round(h.y - (h.vy / sp) * (6 + i * 8) - 2), 4, 4);
  ctx.globalAlpha = 1;
  bloom(ctx, h.x, h.y, 24, '#000000', 0.45);
  drawSprite(ctx, hazardSprite(h), h.x, h.y, { glow: 0.5 });
}

/** A heat cell, dropped by a downed alien: a gold ring with a white heart, pulsing; catch it to run hotter. */
export function drawHeatCell(ctx, d) {
  bloom(ctx, d.x, d.y, 24 + Math.sin(d.t * 6) * 4, INK.Y, 0.35);
  drawSprite(ctx, SPRITES.cell, d.x, d.y, { glow: 0.5 });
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
