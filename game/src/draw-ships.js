// The cast in cubes: each ship baked once per look (tilt, heat, jaw, lock) and reused; fire, cores and sparks live.
import { WRAITH_MOODS, wraithMood, FIRE, FIRE_CELLS, FIRE_Q } from './hulls.js';
import { modelFor, modelOf, poseFor, project, blownApart, poseMatrix, turn, wraithSpots, SCALE, DIST } from './voxels.js';
import { arrival } from './wraith.js';
import { bake, drawVox } from './draw-voxels.js';
import { bloom } from './draw-neon.js';

/** Weak machines: no soft glow on the fire. */
export const QUALITY = { low: false };
/** The sky's colour for the lit rims, set by the scene each frame. */
export const LOOK = { rim: '#40f0ff' };

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const M = (c, e = 0, o = {}) => ({ c: hex(c), e, ...o });

// ---- Palettes: saturated cyan, magenta, yellow and green on near-black. ----
/** The fighter at a heat level 0..8: bright white-gold cubes going white-hot, its heat cells from orange to white,
 *  a dark edge round it so it stands clear of anything behind it. */
function fighterPal(heat) {
  const k = Math.min(1, heat / 8);
  return {
    edge: '#1a0c00',
    g: { c: mix(hex('#ffd45a'), hex('#ffffff'), k), e: 0.12, s: 0.7 }, d: { c: mix(hex('#f0a838'), hex('#ffe8b0'), k), e: 0.08 },
    c: M('#30f0ff', 0.55, { spill: 0.1 }), e: M('#fff0a0', 1), k: M('#2a2440'), y: M('#ffff60', 1, { spill: 0.2 }),
    h: { c: mix(hex('#ff7a10'), hex('#ffffff'), k), e: 0.5 + 0.5 * k, spill: 0.25 },
  };
}
const ALIEN_PAL = {
  stalker: { p: M('#ff4ade'), q: M('#ffaaee'), r: M('#d02aa8'), E: M('#ffe41a', 1, { spill: 0.4 }) },
  husk: { G: M('#24d44a'), l: M('#b0ff90'), p: M('#ff2bd6', 1, { spill: 0.6 }), E: M('#ffffff', 1, { spill: 0.2 }) },
  lancer: { w: M('#e8ecff', 0, { s: 0.8 }), u: M('#9a3bff'), U: M('#d0a0ff'), E: M('#ff2a3a', 1, { spill: 0.5 }), c: M('#22f2ff', 1) },
};
const alienPal = (kind, locked) => (locked ? { ...ALIEN_PAL[kind], E: M('#ffffff', 1, { spill: 0.5 }) } : ALIEN_PAL[kind]);
/** The Wraith: a dark body with cyan neon edges and magenta veins, white-gold teeth, a furnace that lights its face. */
const WRAITH_PAL = {
  k: M('#221a48', 0, { s: 0.25 }), x: M('#0c0818'), n: M('#22f2ff', 0.9, { spill: 0.08 }), v: M('#ff2bd6', 0.8, { spill: 0.1 }),
  T: M('#fff3d0', 0.55, { spill: 0.04 }), J: M('#ff9a18', 1, { spill: 0.6 }), W: M('#fff6c8', 1, { spill: 0.9 }), R: M('#ff3a12', 0.85, { spill: 0.3 }), E: M('#ffe040', 0.8, { spill: 0.12 }), P: M('#ffffff', 0.9, { spill: 0.15 }), c: M('#ff3ad0', 0.9, { spill: 0.1 }),
  edge: '#8a4aff',
};
/** The heat cores' own colour: neither the hot fighter's gold nor the score's white. */
export const CORE_INK = '#3dffb4';
/** Heat looks are baked at 5 levels. */
export const heatLook = (h) => (h <= 0 ? 0 : h <= 2 ? 2 : h <= 4 ? 4 : h <= 6 ? 6 : 8);

const arts = new Map();
function artOf(key, make) {
  let a = arts.get(key);
  if (!a) { a = make(); arts.set(key, a); }
  return a;
}

/** A ship in play by kind, tilt step and look: heat for the fighter, jaw rows (0..7) for the Wraith, 'L' for an
 *  alien locked on. */
export function playArt(kind, step = 0, look = 0) {
  if (kind === 'wraith') step = Math.sign(step);
  return artOf(`${kind}|${step}|${look}`, () => {
    const pose = poseFor(kind, step);
    if (kind === 'fighter') return bake(modelFor('fighter'), fighterPal(look), pose, SCALE.fighter, DIST.fighter);
    if (kind === 'wraith') return bake(modelFor('wraith', look / 7), WRAITH_PAL, pose, SCALE.wraith, DIST.wraith);
    return bake(modelFor(kind), alienPal(kind, look === 'L'), pose, SCALE[kind], DIST[kind]);
  });
}

/** A close-up for the cabinet screens: a ship (or a model given) in any pose and size. */
export function closeUp(key, kind, s, o = {}) {
  return artOf(`c${key}`, () => {
    const model = o.model ?? modelFor(kind, o.jaw ?? 'strike');
    const pal = kind === 'fighter' ? fighterPal(o.heat ?? 8) : kind === 'wraith' ? WRAITH_PAL : alienPal(kind, o.locked);
    return bake(model, pal, o.pose ?? {}, s, o.D ?? DIST[kind] * 1.4);
  });
}
export { drawVox, blownApart };

// ---- Drawing the live scene ----

/** The fighter: its heat glow, its engines' fire, the cubes, blinking while it recovers from a hit. */
export function drawShip(ctx, x, y, o = {}) {
  const heat = o.heat ?? 0, t = o.t ?? 0;
  if (heat > 0) bloom(ctx, x, y + 10, 60 + heat * 8, heat >= 5 ? '#ffb030' : '#ff4ad8', 0.15 + heat * 0.045);
  drawFlames(ctx, x, y, SCALE.fighter, heat, t, o.bank ?? 0);
  const blink = o.blink && Math.floor(t * 12) % 2 === 0;
  drawVox(ctx, playArt('fighter', o.bank ?? 0, heatLook(heat)), x, y, { alpha: blink ? 0.4 : 1, rim: LOOK.rim, shadow: 0.6, glow: 0.8 + heat * 0.05 });
}

/** Engine fire: a column of square sparks from each nozzle, longer and whiter the hotter it runs. */
export function drawFlames(ctx, x, y, s, heat, t, bank = 0) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const side of [-1, 1]) {
    const [ex, ey] = project([side * 2 * Math.cos(bank * 0.24), -10.6, 0], s, DIST.fighter);
    const n = 4 + Math.round(heat * 0.6);
    for (let i = 0; i < n; i++) {
      const k = 1 - i / n, q = s * (0.9 * k + 0.3) * (0.85 + 0.15 * Math.sin(t * 40 + i + side));
      ctx.globalAlpha = 0.9 * k;
      ctx.fillStyle = i < 1 ? '#ffffff' : heat >= 4 ? (i < n / 2 ? '#ffe070' : '#ff7a20') : i < n / 2 ? '#80f0ff' : '#ff4ad8';
      ctx.fillRect(x + ex - q / 2, y + ey + i * s * 0.9, q, q);
    }
  }
  ctx.restore();
}

/** One alien where it flies: banked in depth by its tilt, flashing when hit, its eye white once locked on. */
export function drawAlien(ctx, e, x, y, o = {}) {
  drawVox(ctx, playArt(e.kind, e.turn ?? 0, o.locked ? 'L' : 'U'), x, y, { rim: LOOK.rim, shadow: 0.55, flash: e.flash > 0 ? 0.8 : 0 });
}

/** The Wraith: it builds itself out of cubes as it arrives; its jaw opens and shuts a row at a time; veins pulse. */
export function drawWraith(ctx, w, o = {}) {
  const t = o.t ?? 0, a = arrival(w);
  const want = Math.round(WRAITH_MOODS[wraithMood(w)] * 7);
  w.jawT = (w.jawT ?? 0) + 1 / 60;
  if (w.jaw === undefined) w.jaw = want;
  if (w.jaw !== want && w.jawT > 0.05) { w.jaw += Math.sign(want - w.jaw); w.jawT = 0; }
  const lit = wraithMood(w) === 'lock' || wraithMood(w) === 'strike';
  bloom(ctx, w.x, w.y, 260, lit ? '#ff2a6a' : '#7a20ff', 0.4 * a);
  const art = a < 1 ? buildArt(Math.floor(a * 8)) : playArt('wraith', w.turn ?? 0, w.jaw);
  drawVox(ctx, art, w.x, w.y, { rim: LOOK.rim, shadow: 0.5 * a, glow: 0.75 + 0.35 * Math.sin(t * 7), flash: w.flash > 0 ? 0.5 : 0 });
  // Its eyes burn under the brow, seen from above too.
  if (a >= 1) {
    const step = Math.sign(w.turn ?? 0), m = poseMatrix(poseFor('wraith', step)), eye = wraithSpots(w.jaw / 7).eye;
    for (const side of [-1, 1]) {
      const [ex, ey] = project(turn(m, eye(side)), SCALE.wraith, DIST.wraith);
      bloom(ctx, w.x + ex, w.y + ey, 30, '#ffd040', 0.8);
    }
  }
}

/** The Wraith part built (stage 0..7 of 8): its cubes land from the back forward, a band of them still flying in. */
function buildArt(stage) {
  return artOf(`build${stage}`, () => {
    const p = stage / 8, cells = [];
    for (const [x, y, z, m] of modelFor('wraith', 0.4).cells) {
      const r = ((x * 7 + z * 13) & 7) / 40 + (14 - y) / 34;
      if (r < p) cells.push([x, y, z, m]);
      else if (r < p + 0.2) { const d = Math.round((r - p) * 30); cells.push([x + Math.sign(x) * d, y + d, z + d, m]); }
    }
    return bake(modelOf(cells), WRAITH_PAL, poseFor('wraith', 0), SCALE.wraith, DIST.wraith);
  });
}

/** The fighter's bolts: stacked bright cells (hot: gold). */
export function drawBolt(ctx, s) {
  const p = (s.heavy ? FIRE.heavy : FIRE.bolt)[0];
  const w = p[1][0] - p[0][0], h = p[2][1] - p[1][1];
  if (!QUALITY.low) bloom(ctx, s.x, s.y, h * 1.4, s.hot ? '#ffa020' : '#30e8ff', 0.6);
  ctx.fillStyle = s.hot ? '#ffb020' : '#1ab8ff';
  ctx.fillRect(s.x - w / 2 - 1, s.y - h / 2 - 1, w + 2, h + 2);
  ctx.fillStyle = s.hot ? (s.heavy ? '#ffe070' : '#fffae0') : '#e8feff';
  for (let i = 0; i < 3; i++) ctx.fillRect(s.x - w / 2, s.y - h / 2 + (i * h) / 3, w, h / 3 - 1);
}

// Alien fire as little grids of cubes: a plasma spike and an acid drop, both danger red with white-hot hearts.
const fireArt = new Map();
function fireSprite(kind) {
  let a = fireArt.get(kind);
  if (a) return a;
  // At 5x a cell is 23 whole pixels, so neighbouring cells meet without a seam of half-covered pixels.
  const rows = FIRE_CELLS[kind], k = 5, q = FIRE_Q * k, m = 8 * k;
  const w = rows[0].length * FIRE_Q, h = rows.length * FIRE_Q;
  const c = document.createElement('canvas');
  c.width = (w + 16) * k; c.height = (h + 16) * k;
  const g = c.getContext('2d');
  const each = (f) => rows.forEach((row, r) => [...row].forEach((ch, i) => ch !== '.' && f(m + i * q, m + r * q, ch)));
  g.shadowColor = '#ff2030'; g.shadowBlur = 40; g.fillStyle = '#ff3a4a';
  each((x, y) => g.fillRect(x, y, q, q));
  g.shadowBlur = 0;
  each((x, y, ch) => {
    g.fillStyle = ch === 'W' ? '#fff4f0' : '#ff3a4a'; g.fillRect(x, y, q, q);
    g.fillStyle = ch === 'W' ? '#ffffff' : '#ff9aa0'; g.fillRect(x, y, q, 6);
    g.fillStyle = '#5a0410'; g.fillRect(x + q - 4, y, 4, q); g.fillRect(x, y + q - 4, q, 4);
  });
  a = { c, w: w + 16, h: h + 16 };
  fireArt.set(kind, a);
  return a;
}

/** Alien fire, with a streak of light behind it. */
export function drawHazard(ctx, h) {
  const a = fireSprite(h.kind === 'drip' ? 'acid' : 'plasma');
  if (!QUALITY.low) {
    ctx.save();
    ctx.globalAlpha = 0.4;
    ctx.strokeStyle = '#ff3a4a';
    ctx.lineWidth = 4;
    const d = Math.hypot(h.vx, h.vy) || 1;
    ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.lineTo(h.x - (h.vx / d) * 30, h.y - (h.vy / d) * 30); ctx.stroke();
    ctx.restore();
  }
  ctx.drawImage(a.c, h.x - a.w / 2, h.y - a.h / 2, a.w, a.h);
}

/** A cube, drawn live as its three visible faces (top, front, side), turning: sparks, pieces and heat cores. */
function cube(ctx, x, y, r, c, turn, alpha = 1) {
  const ca = Math.cos(turn), sa = Math.sin(turn);
  const u = [r * ca, r * sa * 0.5], v = [-r * sa, r * ca * 0.5], up = [0, -r * 1.1];
  const P = (a, b, c2) => [x + u[0] * a + v[0] * b + up[0] * c2, y + u[1] * a + v[1] * b + up[1] * c2];
  ctx.globalAlpha = alpha;
  const faces = [[[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1], 1.15], [[-1, 1, 1], [1, 1, 1], [1, 1, 0], [-1, 1, 0], 0.8], [[1, -1, 1], [1, 1, 1], [1, 1, 0], [1, -1, 0], 0.45]];
  for (const f of faces) {
    ctx.beginPath();
    for (let i = 0; i < 4; i++) { const p = P(...f[i]); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }
    ctx.closePath();
    ctx.fillStyle = `rgb(${c.map((q) => Math.min(255, Math.round(q * f[4]))).join()})`;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

/** A heat core: a spinning mint cube. */
export function drawHeatCore(ctx, d, near, t) {
  const r = 7 + (d.v ?? 1) * 2, close = near < 230;
  const pulse = 0.5 + 0.5 * Math.sin(t * 8 + (d.t ?? 0));
  ctx.save();
  if (close) bloom(ctx, d.x, d.y, r * 3.4, CORE_INK, 0.35 + 0.25 * pulse);
  cube(ctx, d.x, d.y + r * 0.3, r, [61, 255, 180], (d.t ?? 0) * 1.8, close ? 1 : 0.6);
  ctx.restore();
}

/** The vent field: a ring of cold light that eats alien fire. */
export function drawVent(ctx, x, y, r, left, t) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  bloom(ctx, x, y, r, '#30e8ff', 0.35 * left);
  ctx.strokeStyle = '#a0f8ff';
  ctx.globalAlpha = 0.8 * left;
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(x, y, r * (0.9 + 0.1 * Math.sin(t * 20)), 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

const SPARK = { hunter: ['#ffffff', '#ffd040', '#ff6a1a', '#ff2a3a'], heat: ['#ffffff', CORE_INK], vent: ['#ffffff', '#40f0ff'], ship: ['#ffffff', '#40f0ff', '#ff4ad8'] };
const PIECE = { stalker: [255, 43, 214], husk: [36, 212, 74], lancer: [232, 236, 255], wraith: [60, 46, 110] };
/** Sparks as square points of light; a kill's pieces as its own cubes, tumbling and fading. */
export function drawParticles(ctx, parts) {
  ctx.save();
  for (const p of parts) {
    const k = 1 - p.t / p.life;
    if (p.piece) {
      ctx.globalCompositeOperation = 'source-over';
      cube(ctx, p.x, p.y, p.size * 0.8, PIECE[p.tone] ?? PIECE.stalker, p.t * p.spin, Math.min(1, k * 2));
      continue;
    }
    const inks = SPARK[p.tone] ?? SPARK.hunter;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.max(0, k);
    ctx.fillStyle = inks[Math.floor((1 - k) * inks.length) % inks.length];
    const q = 2 + 4 * k;
    ctx.fillRect(p.x - q / 2, p.y - q / 2, q, q);
  }
  ctx.restore();
}

// A kill bursts into its own cubes: up to 48 of the hull's cells, in their colours, flying out from where they sat.
const shards = new Map();
function shardsOf(kind) {
  let s = shards.get(kind);
  if (!s) {
    const cells = modelFor(kind).cells, step = Math.max(1, Math.ceil(cells.length / 48)), pal = ALIEN_PAL[kind];
    s = cells.filter((_, i) => i % step === 0).map(([x, y, z, m], i) => {
      const [px, py] = project([x, y, z], SCALE[kind], DIST[kind]), d = Math.hypot(px, py) || 1, h = Math.sin(i * 12.9898 + x * 78.233) * 43758.5;
      const j = h - Math.floor(h);
      return { x: px, y: py, dx: px / d + (j - 0.5) * 0.8, dy: py / d + (j * 7 % 1 - 0.5) * 0.8, v: 150 + 170 * j, spin: (j - 0.5) * 16, c: (pal[m] ?? pal.E).c };
    });
    shards.set(kind, s);
  }
  return s;
}

/** A kill's blast: the hull's own cubes tumbling out and fading, a hard, short flash with a few rays. */
export function drawBlasts(ctx, blasts) {
  ctx.save();
  for (const b of blasts) {
    if (!ALIEN_PAL[b.kind]) continue;
    const t = b.t, k = 1 - t / b.life;
    for (const s of shardsOf(b.kind)) cube(ctx, b.x + s.x + s.dx * s.v * t, b.y + s.y + s.dy * s.v * t + 160 * t * t, SCALE[b.kind] * 0.5 * (0.6 + 0.4 * k), s.c, s.spin * t, Math.min(1, k * 1.6));
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'lighter';
  for (const b of blasts) {
    const p = b.t / b.life, k = Math.max(0, 1 - 1.8 * p);
    const flash = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r * 0.55);
    flash.addColorStop(0, `rgba(255,255,255,${k})`); flash.addColorStop(0.3, `rgba(255,210,110,${0.9 * k})`); flash.addColorStop(1, 'rgba(255,80,30,0)');
    ctx.fillStyle = flash;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.55, 0, 7); ctx.fill();
    ctx.fillStyle = `rgba(255,240,200,${k})`;
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047 + b.x, r = b.r * (0.25 + 0.5 * p);
      ctx.fillRect(b.x + Math.cos(a) * r - 3, b.y + Math.sin(a) * r - 3, 6, 6);
    }
  }
  ctx.restore();
}

// ---- Baking ahead ----
const queue = [];
for (const h of [0, 2, 4, 6, 8]) queue.push(['fighter', 0, h]);
for (const k of ['stalker', 'husk', 'lancer']) for (const l of ['U', 'L']) queue.push([k, 0, l]);
for (const s of [0, -1, 1]) for (let j = 1; j <= 7; j++) queue.push(['wraith', s, j]);
for (const s of [-1, 1, -2, 2, -3, 3]) {
  for (const h of [0, 4, 8]) queue.push(['fighter', s, h]);
  for (const k of ['stalker', 'husk', 'lancer']) queue.push([k, s, 'U'], [k, s, 'L']);
}
/** Bake the play art ahead, a few at a time; true when done. */
export function prewarm(budget) {
  let n = 0;
  while (queue.length && n++ < budget) playArt(...queue.shift());
  fireSprite('plasma'); fireSprite('acid');
  return queue.length === 0;
}
