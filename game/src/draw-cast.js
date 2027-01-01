// The cast, painted once per look at twice size; the eyes are drawn live, on the fighter.
import { SCALE, WRAITH_MOODS, wraithParts, wraithMood, WRAITH_EYE, WRAITH_BROW, WRAITH_PUPIL, WRAITH_CHEEK,
  FIGHTER_HULL, FIGHTER_CANOPY, ALIENS, FIRE, flip, turnOf, hitFrame } from './hulls.js';
import { canvas, trace, paintBody, glowing, bloom } from './draw-neon.js';
import { renderSolid, solidsOn } from './draw-solid.js';

const RES = 2;
/** Weak machines: no soft glow on the fire. */
export const QUALITY = { low: false };

const mixc = (a, b, k) => {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('');
};

// ---- Palettes ----
const COLD = { light: '#e8f4ff', base: '#5a8ae0', dark: '#0e1e4a', rim: '#40f0ff', ink: '#020818' };
const HOT = { light: '#ffffff', base: '#ffc870', dark: '#e0400a', rim: '#fff6c0', ink: '#1a0400' };
/** The fighter's paint at a heat level 0..8: cold blue steel, warming through orange to white-hot. */
export function fighterPaint(heat) {
  const k = Math.min(1, heat / 8);
  const p = {};
  for (const key of Object.keys(COLD)) p[key] = mixc(COLD[key], HOT[key], key === 'ink' ? k : Math.min(1, k * 1.15));
  return p;
}
/** The Wraith: a cold hunter, deep teal armour with a magenta rim, burning eyes, a throat of fire. */
export const WRAITH_PAINT = { light: '#4ae8f0', base: '#0b6a86', dark: '#021428', rim: '#ff3ad8', ink: '#010610', jaw: '#1a9ab0', brow: ['#1a8aa0', '#053a52', '#010c1a', '#9afcff'] };
const ALIEN_PAINT = {
  stalker: { light: '#ff8a7a', base: '#d0142a', dark: '#2a0008', rim: '#ffd040', ink: '#0a0002' },
  husk: { light: '#9aff7a', base: '#1aa83a', dark: '#02260a', rim: '#ff4ad8', ink: '#010a02' },
  lancer: { light: '#ffffff', base: '#c8c8ee', dark: '#3a3a72', rim: '#b06aff', ink: '#04021a' },
};
/** The heat cores' own colour: neither the hot fighter's orange nor the score's white and gold. */
export const CORE_INK = '#3dffb4';

// ---- Painters, in units (the canvas is already scaled) ----

/** The fighter (`burnt`: the wreck, black and cracked with fire). */
function paintFighter(g, heat, burnt = false) {
  const P = burnt ? { light: '#6a5a6a', base: '#2a1e2a', dark: '#0a0408', rim: '#ff7a20', ink: '#050002', ow: 3, gloss: 0.2 } : { ...fighterPaint(heat), ow: 3, gloss: 0.7 };
  paintBody(g, FIGHTER_HULL, P);
  if (burnt) {
    glowing(g, '#ff6a10', 10, () => {
      g.strokeStyle = '#ffb040'; g.lineWidth = 2.5; g.lineCap = 'round'; g.lineJoin = 'round';
      for (const crack of [[[-50, 20], [-34, 12], [-28, 22], [-12, 8]], [[44, 18], [30, 6], [18, 14]], [[-4, -40], [4, -20], [-2, 0], [6, 20]]]) {
        g.beginPath(); g.moveTo(...crack[0]); for (const p of crack.slice(1)) g.lineTo(...p); g.stroke();
      }
    });
    paintBody(g, FIGHTER_CANOPY, { light: '#4a3a3a', base: '#1a0a0a', dark: '#000000', ink: '#000000', ow: 2, shade: 0.15 });
    return;
  }
  g.lineCap = 'round';
  // The core light along the spine: the part of the fighter that fire must touch.
  glowing(g, heat >= 5 ? '#ffffff' : '#7af6ff', 8, () => {
    g.strokeStyle = heat >= 5 ? '#ffffff' : '#c8fcff'; g.lineWidth = 3.5;
    g.beginPath(); g.moveTo(0, -38); g.lineTo(0, 36); g.stroke();
  });
  for (const sx of [-1, 1]) {
    g.strokeStyle = heat >= 4 ? '#fff6c0' : '#9af8ff'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(sx * 20, -4); g.lineTo(sx * 60, 22); g.stroke();
    glowing(g, heat >= 4 ? '#ffb040' : '#40c0ff', 10, () => { g.fillStyle = heat >= 4 ? '#fff4d0' : '#a0e8ff'; g.beginPath(); g.ellipse(sx * 19, 44, 5, 3, 0, 0, 7); g.fill(); });
  }
  paintBody(g, FIGHTER_CANOPY, { light: '#9ae8ff', base: '#0a3a6a', dark: '#020818', rim: '#ffffff', ink: '#020818', ow: 2, shade: 0.15, gloss: 0.8 });
}

/** The Wraith's face in a mood (`o.under`: lit from; `o.look`: pupils baked in). */
export function paintWraith(g, mood = 'hunt', o = {}) {
  const P = wraithParts(mood);
  const W = WRAITH_PAINT;
  const squint = (WRAITH_MOODS[mood] ?? WRAITH_MOODS.hunt).squint;
  paintBody(g, P.jaw, { ...W, light: W.jaw, ow: 3, gloss: 0.3, rimDir: [0, 1] });
  // The maw: a throat of fire, white at the core, dark at the edges.
  const cy = 58 + P.drop * 0.5;
  const throat = g.createRadialGradient(0, cy, 2, 0, cy, 70);
  const fire = mood === 'feed' ? ['#ffffff', '#ffe070', '#ff7a20', '#5a1000', '#0c0004'] : ['#ffffff', '#ffe070', '#ff2a6a', '#4a0022', '#0c0008'];
  [0, 0.12, 0.32, 0.62, 1].forEach((s, i) => throat.addColorStop(s, fire[i]));
  g.fillStyle = throat;
  glowing(g, '#ff3a6a', 20, () => { trace(g, P.maw); g.fill(); });
  g.save(); trace(g, P.maw); g.clip(); g.lineWidth = 6; g.strokeStyle = W.ink; g.stroke(); g.restore();
  for (const f of [...P.lower, ...P.upper]) paintBody(g, f, { light: '#ffffff', base: '#ffe6d0', dark: '#a0607a', ow: 1.6, shade: 0.12, rim: '#ffb0e0', rw: 1 });
  paintBody(g, P.head, { ...W, ow: 3.5, gloss: 0.5, rw: 2.5 });
  const plate = { light: W.brow[0], base: W.base, dark: W.dark, rim: W.brow[3], ink: W.ink, ow: 2, rw: 1.5, gloss: 0.4 };
  paintBody(g, WRAITH_CHEEK, plate);
  paintBody(g, flip(WRAITH_CHEEK), plate);
  g.lineCap = 'round';
  g.strokeStyle = W.ink; g.lineWidth = 4.5;
  for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(sx * 8, 22); g.lineTo(sx * 18, 34); g.stroke(); }
  g.beginPath(); g.moveTo(0, -96); g.lineTo(0, -30); g.stroke();
  g.strokeStyle = W.brow[3]; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(-3, -90); g.lineTo(-3, -32); g.stroke();
  g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(-62, 42); g.quadraticCurveTo(0, 62, 62, 42); g.stroke();
  // The eyes: white-hot blades burning from inside (hurt: they flare white).
  for (const sx of [-1, 1]) {
    const eye = sx > 0 ? WRAITH_EYE : flip(WRAITH_EYE);
    const gr = g.createLinearGradient(0, -60, 0, -6);
    gr.addColorStop(0, '#fff8d0'); gr.addColorStop(0.6, mood === 'hurt' ? '#ffffff' : '#ffd040'); gr.addColorStop(1, mood === 'lock' || mood === 'strike' ? '#ff3a10' : '#ff7a10');
    g.fillStyle = gr;
    glowing(g, mood === 'lock' || mood === 'strike' ? '#ff4a20' : '#ffb020', 24, () => { trace(g, eye); g.fill(); });
    g.save(); trace(g, eye); g.clip(); g.lineWidth = 5; g.strokeStyle = W.ink; g.stroke(); g.restore();
    if (o.look) pupil(g, 'wraith', sx, o.look, mood);
    const brow = sx > 0 ? WRAITH_BROW : flip(WRAITH_BROW);
    g.save(); g.translate(0, squint);
    paintBody(g, brow, { light: W.brow[0], base: W.brow[1], dark: W.brow[2], rim: W.brow[3], ink: W.ink, rimDir: [0, -1], ow: 2.5, rw: 2 });
    g.restore();
  }
  if (o.under) {
    g.globalCompositeOperation = 'source-atop';
    const ul = g.createRadialGradient(o.under[0], o.under[1], 10, o.under[0], o.under[1], 150);
    ul.addColorStop(0, 'rgba(255,210,140,0.75)'); ul.addColorStop(0.45, 'rgba(255,120,40,0.35)'); ul.addColorStop(1, 'rgba(255,60,20,0)');
    g.fillStyle = ul;
    g.fillRect(-160, -130, 320, 320);
    g.globalCompositeOperation = 'source-over';
  }
}

/** One alien. `locked`: it has the fighter in its sights, and its eye burns white. */
function paintAlien(g, kind, locked) {
  const A = ALIENS[kind];
  const P = ALIEN_PAINT[kind];
  if (kind === 'lancer') paintBody(g, A.fins, { light: '#d0a0ff', base: '#7a2ae0', dark: '#1a0640', rim: '#ff6ad8', ink: P.ink, ow: 2.5, gloss: 0.4 });
  paintBody(g, A.hull, { ...P, ow: 3, gloss: 0.6 });
  g.lineCap = 'round';
  if (kind === 'stalker') {
    // Glowing seams along the wings, and a thin grin of teeth under the eye.
    glowing(g, '#ff4ad8', 8, () => {
      g.strokeStyle = '#ff9af0'; g.lineWidth = 2.5;
      for (const [a, b] of A.seams) { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
    });
    g.fillStyle = '#0a0002';
    g.beginPath(); g.moveTo(-14, 30); g.quadraticCurveTo(0, 40, 14, 30); g.quadraticCurveTo(0, 34, -14, 30); g.fill();
    g.fillStyle = '#fff0e0';
    for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 5 - 2, 32 + Math.abs(i) * -0.6); g.lineTo(i * 5, 37 - Math.abs(i)); g.lineTo(i * 5 + 2, 32); g.fill(); }
  } else if (kind === 'husk') {
    g.strokeStyle = 'rgba(0,30,8,0.8)'; g.lineWidth = 3;
    for (const [a, b] of A.plates) { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
    g.strokeStyle = 'rgba(200,255,170,0.6)'; g.lineWidth = 1.5;
    for (const [a, b] of A.plates) { g.beginPath(); g.moveTo(a[0] - 2, a[1] - 2); g.lineTo(b[0] - 2, b[1] - 2); g.stroke(); }
    // A jagged mouth, dripping acid.
    g.fillStyle = '#0a0002';
    trace(g, A.mouth); g.fill();
    glowing(g, '#c8ff2a', 10, () => { g.fillStyle = '#c8ff2a'; g.beginPath(); g.ellipse(-8, 46, 3, 5, 0, 0, 7); g.ellipse(10, 46, 2.5, 4, 0, 0, 7); g.fill(); });
  } else {
    g.strokeStyle = 'rgba(40,40,90,0.7)'; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(0, 14); g.lineTo(0, 56); g.stroke();
    glowing(g, '#40f0ff', 10, () => { g.fillStyle = '#c8fcff'; g.beginPath(); g.ellipse(0, -40, 6, 4, 0, 0, 7); g.fill(); });
  }
  for (const e of A.eyes) {
    const col = kind === 'stalker' ? (locked ? ['#ffffff', '#fff070'] : ['#fff6a0', '#ffb020'])
      : kind === 'husk' ? (locked ? ['#ffd0f4', '#ff2bd6'] : ['#ff7ae8', '#b0108a'])
        : (locked ? ['#ffb0a0', '#ff2a3a'] : ['#ff5a5a', '#a00018']);
    const gr = g.createLinearGradient(0, e.y - 12, 0, e.y + 12);
    gr.addColorStop(0, col[0]); gr.addColorStop(1, col[1]);
    g.fillStyle = gr;
    glowing(g, col[1], locked ? 18 : 10, () => { trace(g, e.poly); g.fill(); });
    g.save(); trace(g, e.poly); g.clip(); g.lineWidth = 4; g.strokeStyle = P.ink; g.stroke(); g.restore();
    if (kind === 'stalker') {
      // A heavy lid over the eye: it squints.
      g.strokeStyle = P.ink; g.lineWidth = 4;
      g.beginPath(); g.moveTo(-22, 8); g.lineTo(0, 0); g.lineTo(22, 8); g.stroke();
    }
  }
}

/** A pupil, in units: offset toward `look` (a unit vector in the ship's frame, scaled 0..1). */
function pupil(g, kind, sx, look, mood) {
  if (kind === 'wraith') {
    const eye = sx > 0 ? WRAITH_EYE : flip(WRAITH_EYE);
    const brow = sx > 0 ? WRAITH_BROW : flip(WRAITH_BROW);
    const squint = (WRAITH_MOODS[mood] ?? WRAITH_MOODS.hunt).squint;
    g.save();
    trace(g, eye); g.clip();
    // Never over the brow: clip out the brow as it sits in this mood.
    g.beginPath(); g.rect(-200, -200, 400, 400);
    g.moveTo(brow[0][0], brow[0][1] + squint);
    for (let i = 1; i < brow.length; i++) g.lineTo(brow[i][0], brow[i][1] + squint);
    g.closePath(); g.clip('evenodd');
    const px = sx * WRAITH_PUPIL.x + look[0] * WRAITH_PUPIL.reach, py = WRAITH_PUPIL.y + look[1] * 7;
    const wide = mood === 'strike' ? 1.5 : mood === 'lock' ? 0.7 : 1;
    g.fillStyle = '#b00018';
    g.beginPath(); g.ellipse(px, py, 6 * wide, 15, sx * 0.35, 0, 7); g.fill();
    g.fillStyle = '#1a0004';
    g.beginPath(); g.ellipse(px, py, 2.6 * wide, 12, sx * 0.35, 0, 7); g.fill();
    g.restore();
    return;
  }
  const A = ALIENS[kind];
  for (const e of A.eyes) {
    g.save();
    trace(g, e.poly); g.clip();
    const px = e.x + look[0] * e.reach, py = e.y + look[1] * e.reach * 0.5;
    if (kind === 'stalker') {
      g.fillStyle = '#1a0004'; g.beginPath(); g.ellipse(px, py + 2, 2.6, 8, 0, 0, 7); g.fill();
    } else if (kind === 'husk') {
      glowing(g, '#ffffff', 6, () => { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(px, py, 4.5, 0, 7); g.fill(); });
    } else {
      glowing(g, '#ffffff', 8, () => { g.fillStyle = '#fff8e0'; g.beginPath(); g.arc(px, py, 3.5, 0, 7); g.fill(); });
    }
    g.restore();
  }
}

// ---- The art cache ----
const arts = new Map();
/** Paint something once at `s` px per unit (times RES), in a box of units [x0, y0, x1, y1]. */
function artOf(key, s, ubox, paint) {
  let a = arts.get(key);
  if (a) return a;
  const k = s * RES;
  const c = canvas((ubox[2] - ubox[0]) * k, (ubox[3] - ubox[1]) * k);
  const g = c.getContext('2d');
  g.setTransform(k, 0, 0, k, -ubox[0] * k, -ubox[1] * k);
  paint(g);
  a = { c, ox: -ubox[0] * s, oy: -ubox[1] * s, w: c.width / RES, h: c.height / RES };
  arts.set(key, a);
  return a;
}

const BOX = { fighter: [-80, -82, 80, 60], wraith: [-160, -124, 160, 190], stalker: [-90, -74, 90, 56], husk: [-70, -64, 70, 66], lancer: [-66, -66, 66, 74] };
/** Heat looks are painted at 5 levels. */
export const heatLook = (h) => (h <= 0 ? 0 : h <= 2 ? 2 : h <= 4 ? 4 : h <= 6 ? 6 : 8);

/** Model units per painted unit, and the model's placement, for the solids in play. */
export const SOLID_FIT = { fighter: { S: 76, y: 0 }, wraith: { S: 118, y: -0.12, pitch: 0.45, jaw: 0.8, rim: 1 } };
/** The solid fighter (seen from a little behind) or the Wraith's head (from a little above, neck hidden, eyes down
 *  on the fighter) in a look, over the painted art's box at its scale, near-orthographic; null without WebGL. */
function solidArt(kind, look) {
  const s = SCALE[kind], B = BOX[kind], F = SOLID_FIT[kind];
  const cx = (B[0] + B[2]) / 2 / F.S, cy = -(B[1] + B[3]) / 2 / F.S;
  const cam = { pos: [cx, cy, 25], tgt: [cx, cy, 0], fov: 2 * Math.atan((B[3] - B[1]) / F.S / 50) };
  const m = WRAITH_MOODS[look];
  const sc = kind === 'fighter' ? { cam, rimK: 1, ship: { pos: [0, F.y, 0], pitch: 0.2 - Math.PI / 2, roll: Math.PI, scale: 1, heat: look / 8, burn: 0 } }
    : { cam, rimK: F.rim, head: { pos: [0, F.y, 0], pitch: F.pitch, scale: 1, jaw: m.open * F.jaw, squint: m.squint / 8, glee: look === 'feed' ? 1 : 0, hurt: look === 'hurt' ? 1 : 0, look: [0, -0.6, 1], neck: 0 } };
  const c = renderSolid(sc, (B[2] - B[0]) * s * RES, (B[3] - B[1]) * s * RES);
  return c && { c, ox: -B[0] * s, oy: -B[1] * s, w: c.width / RES, h: c.height / RES, solid: true };
}

/** A ship's art in play, by kind and look: solid where WebGL allows, else painted. */
export function playArt(kind, look) {
  const s = SCALE[kind];
  if ((kind === 'fighter' || kind === 'wraith') && solidsOn()) {
    const k = `s${kind}${look}`;
    if (!arts.has(k)) arts.set(k, solidArt(kind, look));
    if (arts.get(k)) return arts.get(k);
  }
  if (kind === 'fighter') return artOf(`f${look}`, s, BOX.fighter, (g) => paintFighter(g, look));
  // The painted face, filled to and clipped by the hit cells of the solid's silhouette: hit as drawn here too.
  if (kind === 'wraith') {
    return artOf(`w${look}`, s, BOX.wraith, (g) => {
      g.beginPath();
      for (const r of hitFrame('wraith', 0, look).rects) g.rect(r[0] / s, r[1] / s, (r[2] - r[0]) / s, (r[3] - r[1]) / s);
      g.clip(); g.fillStyle = WRAITH_PAINT.dark; g.fill(); paintWraith(g, look);
    });
  }
  return artOf(`${kind}${look}`, s, BOX[kind], (g) => paintAlien(g, kind, look === 'L'));
}

/** A close-up: a ship painted at its own scale, with options (the title's and the game over's). */
export function closeUp(key, kind, s, o = {}) {
  if (kind === 'wraith') return artOf(`cw${key}`, s, BOX.wraith, (g) => paintWraith(g, o.mood ?? 'strike', o));
  if (kind === 'fighter') return artOf(`cf${key}`, s, BOX.fighter, (g) => paintFighter(g, o.heat ?? 8, o.burnt));
  return artOf(`c${kind}${key}`, s, BOX[kind], (g) => paintAlien(g, kind, !!o.locked));
}

/** Draw an art at (x, y), turned by `angle`, at `k` times its size. */
export function drawArt(ctx, art, x, y, o = {}) {
  ctx.save();
  if (o.alpha !== undefined) ctx.globalAlpha *= o.alpha;
  ctx.translate(x, y);
  if (o.angle) ctx.rotate(o.angle);
  const k = o.k ?? 1;
  ctx.drawImage(art.c, -art.ox * k, -art.oy * k, art.w * k, art.h * k);
  ctx.restore();
}

/** The unit direction to a target in a ship's own frame. */
function lookAt(x, y, angle, tx, ty) {
  const dx = tx - x, dy = ty - y;
  const c = Math.cos(-angle), s = Math.sin(-angle);
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  const d = Math.hypot(lx, ly) || 1;
  return [lx / d, ly / d];
}

/** The eyes, live, turned `keen` of the way toward a target. */
function drawEyes(ctx, kind, x, y, angle, s, look, mood) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(s, s);
  if (kind === 'wraith') { pupil(ctx, 'wraith', 1, look, mood); pupil(ctx, 'wraith', -1, look, mood); } else pupil(ctx, kind, 1, look);
  ctx.restore();
}

// ---- Drawing the live scene ----

/** The fighter is drawn this much bigger than its hit core's scale: only the core is hit (a wing's graze is forgiven). */
export const SHIP_K = 1.35;
/** The fighter: its heat glow, its engines' fire, the hull, blinking while it recovers from a hit. */
export function drawShip(ctx, x, y, o = {}) {
  const heat = o.heat ?? 0;
  const t = o.t ?? 0;
  const k = SHIP_K, s = SCALE.fighter * k;
  if (heat > 0) bloom(ctx, x, y, 70 + heat * 9, heat >= 5 ? '#ff7a20' : '#ff4ad8', 0.2 + heat * 0.05);
  const angle = turnOf('fighter', o.bank ?? 0);
  drawFlames(ctx, x, y, s, heat, t, angle);
  const blink = o.blink && Math.floor(t * 12) % 2 === 0;
  drawArt(ctx, playArt('fighter', heatLook(heat)), x, y, { angle, alpha: blink ? 0.45 : 1, k });
}

/** Engine fire, longer and whiter the hotter it runs. */
export function drawFlames(ctx, x, y, s, heat, t, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(s, s);
  ctx.globalCompositeOperation = 'lighter';
  for (const sx of [-1, 1]) {
    const len = (38 + heat * 5) * (0.85 + 0.15 * Math.sin(t * 40 + sx));
    const fl = ctx.createLinearGradient(0, 44, 0, 44 + len);
    fl.addColorStop(0, '#ffffff'); fl.addColorStop(0.3, heat >= 4 ? '#ffd040' : '#60d8ff'); fl.addColorStop(1, 'rgba(255,60,20,0)');
    ctx.fillStyle = fl;
    ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.moveTo(sx * 19 - 6, 44); ctx.lineTo(sx * 19, 44 + len); ctx.lineTo(sx * 19 + 6, 44); ctx.fill();
  }
  ctx.restore();
}

/** One alien where it flies: turned by its tilt, flashing white when hit, its eye on the fighter. */
export function drawAlien(ctx, e, x, y, o = {}) {
  const angle = turnOf(e.kind, e.turn ?? 0);
  const art = playArt(e.kind, o.locked ? 'L' : 'U');
  drawArt(ctx, art, x, y, { angle });
  if (e.flash > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawArt(ctx, art, x, y, { angle, alpha: 0.7 });
    ctx.restore();
  }
  const keen = Math.min(1, (o.heat ?? 0) / 5);
  const toward = o.target ? lookAt(x, y, angle, o.target[0], o.target[1]) : [0, 1];
  const wander = [Math.sin((o.t ?? 0) * 1.3 + (e.seed ?? 0) * 9), 0.6];
  const look = [wander[0] + (toward[0] - wander[0]) * keen, wander[1] + (toward[1] - wander[1]) * keen];
  drawEyes(ctx, e.kind, x, y, angle, SCALE[e.kind], look);
}

/** The Wraith's face in its mood, eyes on the fighter. */
export function drawWraith(ctx, w, o = {}) {
  const mood = wraithMood(w);
  const angle = turnOf('wraith', w.turn ?? 0);
  const alpha = o.alpha ?? 1;
  bloom(ctx, w.x, w.y - 20, 230, mood === 'lock' || mood === 'strike' ? '#ff2a6a' : '#7a20ff', 0.35 * alpha);
  const art = playArt('wraith', mood);
  drawArt(ctx, art, w.x, w.y, { angle, alpha });
  if (art.solid) return;
  const look = o.target ? lookAt(w.x, w.y, angle, o.target[0], o.target[1]) : [0, 1];
  ctx.save();
  ctx.globalAlpha *= alpha;
  drawEyes(ctx, 'wraith', w.x, w.y, angle, SCALE.wraith, look, mood);
  ctx.restore();
}

/** The fighter's bolts (hot: gold). */
export function drawBolt(ctx, s) {
  const p = s.heavy ? FIRE.heavy : FIRE.bolt;
  const w = p[1][0] - p[0][0], h = p[2][1] - p[1][1];
  if (!QUALITY.low) {
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = s.hot ? '#ff9a20' : '#30e8ff';
    ctx.fillRect(s.x - w / 2 - 3, s.y - h / 2 - 2, w + 6, h + 14);
    ctx.restore();
  }
  ctx.fillStyle = s.hot ? (s.heavy ? '#ffe070' : '#fff0b0') : '#e8feff';
  ctx.fillRect(s.x - w / 2, s.y - h / 2, w, h);
}

const fireArt = new Map();
function fireSprite(kind) {
  let a = fireArt.get(kind);
  if (a) return a;
  const poly = kind === 'drip' ? FIRE.acid : FIRE.plasma;
  const k = 4;
  const c = canvas(40 * k, 48 * k);
  const g = c.getContext('2d');
  g.setTransform(k, 0, 0, k, 20 * k, 24 * k);
  g.save(); g.filter = 'blur(3px)'; g.globalAlpha = 0.55; trace(g, poly); g.lineWidth = 6; g.strokeStyle = '#000000'; g.stroke(); g.restore();
  if (kind === 'drip') paintBody(g, poly, { light: '#ffd0c8', base: '#ff3a3a', dark: '#8a0014', ink: '#1a0004', ow: 1.2, shade: 0, gloss: 0.6, rim: '#ffffff', rw: 0.8 });
  else paintBody(g, poly, { light: '#ffffff', base: '#ff3a4a', dark: '#8a0010', ink: '#2a0004', ow: 1.2, shade: 0, rim: '#ffd0d0', rw: 0.8 });
  if (kind !== 'drip') { g.fillStyle = '#ffffff'; trace(g, poly.map(([x, y]) => [x * 0.35, y * 0.55])); g.fill(); }
  a = { c, k };
  fireArt.set(kind, a);
  return a;
}

/** Alien fire: a red plasma spike or a red acid drop, with a streak of light behind it. */
export function drawHazard(ctx, h) {
  const a = fireSprite(h.kind);
  if (!QUALITY.low) {
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = '#ff3a4a';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    const d = Math.hypot(h.vx, h.vy) || 1;
    ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.lineTo(h.x - (h.vx / d) * 30, h.y - (h.vy / d) * 30); ctx.stroke();
    ctx.restore();
  }
  ctx.drawImage(a.c, h.x - 20, h.y - 24, 40, 48);
}

/** A heat core: a mint crystal. */
export function drawHeatCore(ctx, d, near, t) {
  const v = d.v ?? 1;
  const r = 9 + v * 3;
  const close = near < 230;
  const pulse = 0.5 + 0.5 * Math.sin(t * 8 + (d.t ?? 0));
  ctx.save();
  ctx.globalAlpha = close ? 1 : 0.55;
  if (close) bloom(ctx, d.x, d.y, r * 3, CORE_INK, 0.35 + 0.25 * pulse);
  ctx.translate(d.x, d.y);
  ctx.rotate((d.t ?? 0) * 1.5);
  ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 0.8, 0); ctx.lineTo(0, r); ctx.lineTo(-r * 0.8, 0); ctx.closePath();
  ctx.fillStyle = '#04201a'; ctx.lineWidth = 4; ctx.strokeStyle = '#04201a'; ctx.stroke();
  const gr = ctx.createLinearGradient(-r, -r, r, r);
  gr.addColorStop(0, '#e8fff6'); gr.addColorStop(0.5, CORE_INK); gr.addColorStop(1, '#0a8a5a');
  ctx.fillStyle = gr; ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.28, 0, 7); ctx.fill();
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
/** Sparks: soft round points of light that fade. */
export function drawParticles(ctx, parts) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of parts) {
    const k = 1 - p.t / p.life;
    if (p.piece) {
      // A spinning shard of the alien's hull, in its own colours, hot at the edge.
      const P = ALIEN_PAINT[p.tone] ?? ALIEN_PAINT.stalker;
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = Math.min(1, k * 2);
      ctx.translate(p.x, p.y); ctx.rotate(p.t * p.spin);
      ctx.fillStyle = P.base; ctx.strokeStyle = k > 0.5 ? '#ffe070' : P.rim; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-p.size, -p.size * 0.5); ctx.lineTo(p.size, -p.size * 0.2); ctx.lineTo(-p.size * 0.2, p.size * 0.7); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.restore();
      continue;
    }
    const inks = SPARK[p.tone] ?? SPARK.hunter;
    ctx.globalAlpha = Math.max(0, k);
    ctx.fillStyle = inks[Math.floor((1 - k) * inks.length) % inks.length];
    ctx.beginPath(); ctx.arc(p.x, p.y, 2 + 4 * k, 0, 7); ctx.fill();
  }
  ctx.restore();
}

/** A kill's blast: a hard, short flash with a few rays (no ring: the alien's hull pieces fly on as sparks). */
export function drawBlasts(ctx, blasts) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const b of blasts) {
    const p = b.t / b.life, k = Math.max(0, 1 - 1.8 * p);
    const flash = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r * 0.55);
    flash.addColorStop(0, `rgba(255,255,255,${k})`); flash.addColorStop(0.3, `rgba(255,210,110,${0.9 * k})`); flash.addColorStop(1, 'rgba(255,80,30,0)');
    ctx.fillStyle = flash;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.55, 0, 7); ctx.fill();
    ctx.strokeStyle = `rgba(255,240,200,${k})`;
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047 + b.x, r0 = b.r * 0.15, r1 = b.r * (0.35 + 0.5 * p);
      ctx.beginPath(); ctx.moveTo(b.x + Math.cos(a) * r0, b.y + Math.sin(a) * r0); ctx.lineTo(b.x + Math.cos(a) * r1, b.y + Math.sin(a) * r1); ctx.stroke();
    }
  }
  ctx.restore();
}

// ---- Painting ahead ----
const queue = [];
for (const h of [0, 2, 4, 6, 8]) queue.push(['fighter', h]);
for (const m of Object.keys(WRAITH_MOODS)) queue.push(['wraith', m]);
for (const k of ['stalker', 'husk', 'lancer']) for (const l of ['U', 'L']) queue.push([k, l]);
/** Paint the play art ahead, a few at a time; true when done. */
export function prewarm(budget) {
  let n = 0;
  while (queue.length && n++ < budget) playArt(...queue.shift());
  fireSprite('spark'); fireSprite('drip');
  return queue.length === 0;
}
