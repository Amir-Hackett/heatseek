// The voxel renderer: each model, pose and palette is lit and drawn once to offscreen canvases (a key light, a
// coloured rim light, occlusion where cubes meet, glowing cells that light their neighbours, point lights such as a
// hot fighter, a gloss on each cube, a bloom of the glowing cells and a soft shadow), then reused every frame.
import { visibleFaces, silhouette, MODELS, SCALE, GRID, poseFor, poseMatrix, turn, project } from './voxels.js';

const RES = 2;
const norm = (v) => { const l = Math.hypot(...v); return v.map((a) => a / l); };
const KEY = norm([-0.7, -0.4, 0.6]);
const FILL = norm([0.6, -0.3, 0.2]);
const EYE = norm([0, -Math.sin(0.66), Math.cos(0.66)]);
const HALF = norm([KEY[0] + EYE[0], KEY[1] + EYE[1], KEY[2] + EYE[2]]);
const RIM = norm([0.85, 0.5, 0.05]);
const UNDER = norm([0, -1, -0.15]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
const rgb = (c, k = 1) => `rgb(${clamp(c[0] * k)},${clamp(c[1] * k)},${clamp(c[2] * k)})`;

/** Settings for weak machines: switched on by main.js when frames take too long. */
export const QUALITY = { low: false };

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

/** Light from glowing cells on the cells near them (within 3 cubes), per cell. */
function glowField(model, pal) {
  const lit = new Map();
  const glowing = model.cells.filter((c) => (pal[c[3]]?.e ?? 0) > 0);
  if (!glowing.length) return lit;
  for (const [x, y, z, m] of model.cells) {
    if ((pal[m]?.e ?? 0) > 0) continue;
    let r = 0, g = 0, b = 0;
    for (const [gx, gy, gz, gm] of glowing) {
      const d2 = (gx - x) ** 2 + (gy - y) ** 2 + (gz - z) ** 2;
      if (d2 > 10) continue;
      // `spill` (default: the glow) is how much a glowing cell lights its neighbours: eyes keep it small, so they
      // stay a hard shape in a dark face.
      const k = (pal[gm].spill ?? pal[gm].e) / (1 + d2 * 0.8);
      r += pal[gm].c[0] * k; g += pal[gm].c[1] * k; b += pal[gm].c[2] * k;
    }
    if (r + g + b > 0) lit.set(`${x},${y},${z}`, [r, g, b]);
  }
  return lit;
}

function path(g, p) {
  g.beginPath();
  g.moveTo(p[0][0], p[0][1]);
  for (let i = 1; i < 4; i++) g.lineTo(p[i][0], p[i][1]);
  g.closePath();
}

/**
 * Draw a model to offscreen canvases. pal maps each material letter to {c: [r,g,b], e: glow 0..1, s: gloss}, plus
 * rim: [r,g,b] (the second light, from behind), warm: [r,g,b] (light from below) and lights: point lights
 * [{p, c, k, r}]. Returns the art (crisp, bloom and shadow canvases and the model origin in them) and its hit cells.
 */
export function renderModel(model, pal, pose, s) {
  const faces = visibleFaces(model, pose, s);
  const hit = silhouette(faces, GRID);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const f of faces) for (const p of f.pts) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
  const pad = Math.ceil(10 + s * 3);
  const ox = pad - x0, oy = pad - y0;
  const W = x1 - x0 + 2 * pad, H = y1 - y0 + 2 * pad;
  const crisp = canvas(W * RES, H * RES);
  const glow = canvas(W * RES, H * RES);
  const g = crisp.getContext('2d');
  const gg = glow.getContext('2d');
  for (const c of [g, gg]) c.setTransform(RES, 0, 0, RES, ox * RES, oy * RES);
  const field = glowField(model, pal);
  const big = s * RES >= 7;
  // An opaque dark underlay: where two faces meet, the seam is dark hull, never a hairline hole to the sky.
  g.fillStyle = g.strokeStyle = '#0c0a14';
  g.lineWidth = 0.6;
  for (const f of faces) { path(g, f.pts); g.fill(); g.stroke(); }
  for (const f of faces) {
    const mat = pal[f.m] ?? { c: [255, 0, 255] };
    const n = f.n;
    let col;
    if (mat.e) {
      const lift = 0.85 + 0.25 * Math.max(0, dot(n, KEY));
      col = mat.c.map((v) => v * lift + (255 - v) * 0.18 * mat.e);
    } else {
      const diff = Math.max(0, dot(n, KEY));
      const fill = Math.max(0, dot(n, FILL)) * 0.2;
      const amb = 0.2 + 0.1 * n[2];
      const ao = 1 - 0.14 * f.ao;
      const spec = Math.pow(Math.max(0, dot(n, HALF)), 40) * (mat.s ?? 0.35) * 50;
      const rim = Math.pow(Math.max(0, dot(n, RIM)), 1.6) * 0.6;
      const warm = pal.warm ? Math.pow(Math.max(0, dot(n, UNDER)), 1.2) : 0;
      const lit = field.get(`${f.cell[0]},${f.cell[1]},${f.cell[2]}`) ?? [0, 0, 0];
      col = mat.c.map((v, i) => v * (amb + 0.8 * diff + fill) * ao + spec + pal.rim[i] * rim + lit[i] * 0.22 + (pal.warm ? pal.warm[i] * warm * 0.6 : 0));
      // Point lights (the hot fighter, the star): their fall-off shades across flat armour.
      for (const L of pal.lights ?? []) {
        const d = [L.p[0] - f.w[0], L.p[1] - f.w[1], L.p[2] - f.w[2]];
        const dist = Math.hypot(...d);
        const lam = Math.max(0, dot(n, d) / dist);
        const att = L.k / (1 + (dist * dist) / (L.r * L.r));
        const hl = Math.pow(Math.max(0, dot(n, norm([d[0] / dist + EYE[0], d[1] / dist + EYE[1], d[2] / dist + EYE[2]]))), 30) * (mat.s ?? 0.35);
        for (let i = 0; i < 3; i++) col[i] += (mat.c[i] * 0.9 + 30) * (L.c[i] / 255) * lam * att + L.c[i] * hl * att * 0.6;
      }
    }
    path(g, f.pts);
    if (big && !mat.e) {
      // Gloss: each cube face shades from its lit corner to its far corner.
      const p = f.pts;
      const gr = g.createLinearGradient(p[0][0], p[0][1], p[2][0], p[2][1]);
      const up = dot(n, KEY) > 0 ? 1 : 0;
      gr.addColorStop(0, rgb(col, 1.1 + 0.08 * up));
      gr.addColorStop(1, rgb(col, 0.86));
      g.fillStyle = gr;
    } else g.fillStyle = rgb(col);
    g.fill();
    // The seam between cubes: a fine dark edge, so the model still reads as built from cells.
    g.lineWidth = big ? Math.min(1.2, 0.08 * s) : 0.35;
    g.strokeStyle = `rgba(0,0,0,${big ? 0.32 : 0.2})`;
    g.stroke();
    if (mat.e) {
      path(gg, f.pts);
      gg.fillStyle = rgb(mat.c);
      gg.globalAlpha = mat.e;
      gg.fill();
    }
  }
  rimPass(crisp, pal.rim, RES * Math.min(2.5, Math.max(1, s * 0.4)), pal.outline ?? 0, RES * (pal.outlineW ?? 1));
  const bloom = canvas(W * RES, H * RES);
  const bg = bloom.getContext('2d');
  bg.filter = `blur(${Math.min(7, Math.max(3, s * 1.6)) * RES}px)`;
  bg.drawImage(glow, 0, 0);
  bg.drawImage(glow, 0, 0);
  bg.filter = `blur(${Math.min(2.5, Math.max(1.5, s * 0.5)) * RES}px)`;
  bg.drawImage(glow, 0, 0);
  const shadow = canvas(W * RES, H * RES);
  const sg = shadow.getContext('2d');
  sg.filter = `blur(${Math.max(2, s * 0.9) * RES}px) brightness(0)`;
  sg.drawImage(crisp, 0, 0);
  return { crisp, bloom, shadow, ox, oy, W, H, s, hit };
}

/** Rim light in screen space: pixels whose up-right neighbour is empty take the rim colour, the edge brightest.
 *  With `outline` (0..1), every edge pixel also takes it, so the shape reads as one clean outline on a dark sky. */
function rimPass(cv, rim, reach, outline = 0, width = RES) {
  const g = cv.getContext('2d');
  const img = g.getImageData(0, 0, cv.width, cv.height);
  const d = img.data;
  const w = cv.width, h = cv.height;
  const R = Math.max(1, Math.round(reach));
  // For the outline: each solid pixel's distance (in steps, up to width + 1) to the nearest empty one, in two passes.
  let D = null;
  if (outline) {
    const cap = width + 1;
    D = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) D[i] = d[i * 4 + 3] < 100 ? 0 : cap;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (D[i]) D[i] = Math.min(D[i], (x ? D[i - 1] : 0) + 1, (y ? D[i - w] : 0) + 1);
    }
    for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      if (D[i]) D[i] = Math.min(D[i], (x < w - 1 ? D[i + 1] : 0) + 1, (y < h - 1 ? D[i + w] : 0) + 1);
    }
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (d[i * 4 + 3] < 200) continue;
    let k = 0;
    for (let t = 1; t <= R; t++) {
      const xx = x + t, yy = y - t;
      if (xx >= w || yy < 0 || d[(yy * w + xx) * 4 + 3] < 100) { k = 1 - (t - 1) / R; break; }
    }
    if (D && D[i] <= width) k = Math.max(k, outline * (1 - (D[i] - 1) / width / 2));
    if (!k) continue;
    k *= 0.8;
    d[i * 4] = d[i * 4] * (1 - k) + rim[0] * k;
    d[i * 4 + 1] = d[i * 4 + 1] * (1 - k) + rim[1] * k;
    d[i * 4 + 2] = d[i * 4 + 2] * (1 - k) + rim[2] * k;
  }
  g.putImageData(img, 0, 0);
}

/** Draw rendered art with its origin at (x, y): shadow below, the cubes, then the bloom of the glowing cells. */
export function drawArt(ctx, art, x, y, o = {}) {
  const alpha = o.alpha ?? 1;
  const k = o.scale ?? 1;
  const l = x - art.ox * k, t = y - art.oy * k;
  const prev = ctx.globalAlpha;
  if (o.shadow !== false && !QUALITY.low) {
    ctx.globalAlpha = prev * alpha * (o.shadow ?? 0.55);
    ctx.drawImage(art.shadow, l + art.s * 1.5 * k, t + art.s * 3.5 * k, art.W * k, art.H * k);
  }
  ctx.globalAlpha = prev * alpha;
  ctx.drawImage(art.crisp, l, t, art.W * k, art.H * k);
  if ((o.glow ?? 1) > 0) {
    const op = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = prev * alpha * (o.glow ?? 1);
    ctx.drawImage(art.bloom, l, t, art.W * k, art.H * k);
    ctx.globalCompositeOperation = op;
  }
  ctx.globalAlpha = prev;
}

// ---- Palettes ----
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

/** The fighter at a heat level 0..8: dark steel and blue when cold; heat cells orange, then yellow, then white. */
export function fighterPalette(heat) {
  const k = heat / 8;
  const hot = heat <= 0 ? null : heat < 3 ? mix([255, 70, 10], [255, 140, 20], heat / 3) : heat < 6 ? mix([255, 140, 20], [255, 220, 60], (heat - 3) / 3) : mix([255, 200, 50], [255, 160, 40], (heat - 6) / 2);
  return {
    // Cold, it is light steel and bright blue, so it stands out from the dark sky; heat turns it to burnt orange.
    m: { c: mix([150, 166, 205], [120, 70, 60], k), s: 0.6 },
    b: { c: mix([60, 140, 255], [200, 80, 30], k), s: 0.5 },
    h: hot ? { c: hot, e: 0.65 + 0.35 * k } : { c: [120, 210, 255], s: 0.7, e: 0.25 },
    g: heat >= 5 ? { c: [255, 235, 190], e: 0.9 } : { c: [90, 220, 255], e: 0.55 },
    e: { c: heat ? mix([255, 120, 40], [255, 240, 200], k) : [70, 150, 255], e: 1 },
    rim: heat >= 3 ? [255, 130, 50] : [70, 210, 255],
    warm: heat >= 3 ? mix([0, 0, 0], [255, 140, 40], k) : null,
  };
}

/** The burnt fighter of a lost run: charred steel, embers still glowing in its seams. */
export function burntPalette() {
  return {
    m: { c: [96, 78, 72], s: 0.4 }, b: { c: [140, 66, 40], s: 0.4 }, h: { c: [255, 110, 30], e: 0.9 },
    g: { c: [120, 100, 96], s: 0.6 }, e: { c: [255, 80, 30], e: 0.8 }, rim: [255, 150, 70], outline: 0.6, warm: [220, 80, 20],
  };
}

/** The Wraith: gunmetal and violet, its eyes red while it hunts and white-hot when the lock is made. */
export function wraithPalette(locked, warm = null) {
  return {
    k: { c: [70, 72, 104], s: 0.9 },
    x: { c: [14, 10, 20], s: 0.3 },
    v: { c: [110, 36, 190], s: 0.5 },
    w: { c: [86, 88, 112], s: 1 },
    c: { c: [255, 40, 70], e: 0.9 },
    n: { c: [190, 70, 255], e: 1 },
    // The eyes: a hot slit (orange when locked on, red before) with a white-hot pupil aimed at the fighter.
    E: locked ? { c: [255, 140, 20], e: 0.95, spill: 0.12 } : { c: [235, 30, 24], e: 0.9, spill: 0.12 },
    P: { c: [255, 255, 235], e: 1, spill: 0.1 },
    // The teeth catch the throat's fire.
    t: { c: [255, 232, 200], s: 0.9 },
    T: { c: [255, 120, 30], e: 1 },
    // A cold cyan rim: a colour none of the skies use, so its outline holds against any sector.
    rim: [60, 255, 230],
    outline: 0.9,
    outlineW: 2,
    warm,
  };
}

/** The ranks: each kind its own colours; eyes go white when they lock on. */
export function alienPalette(kind, locked, warm = null) {
  const eye = locked ? { c: [255, 250, 240], e: 1 } : null;
  // Bright bodies and a clean bright outline all round, so each alien reads as one shape on the dark play sky.
  if (kind === 'stalker') return { r: { c: [255, 64, 72], s: 0.95 }, q: { c: [255, 70, 170], e: 0.65 }, E: eye ?? { c: [255, 220, 40], e: 1 }, rim: [255, 200, 120], outline: 0.85, warm };
  if (kind === 'husk') return { G: { c: [70, 200, 100], s: 0.7 }, l: { c: [150, 255, 130], e: 0.5 }, p: { c: [255, 40, 200], e: 0.9 }, E: eye ?? { c: [255, 180, 240], e: 1 }, rim: [190, 255, 220], outline: 0.85, warm };
  return { w: { c: [235, 235, 250], s: 0.9 }, u: { c: [170, 100, 255], s: 0.5 }, E: eye ?? { c: [255, 30, 50], e: 1 }, c: { c: [40, 230, 255], e: 1 }, rim: [220, 180, 255], outline: 0.85, warm };
}

// ---- Play frames: every model at play scale, in every tilt step and look, rendered ahead of play ----
const arts = new Map();
/** The fighter's heat, rounded to the looks rendered for play. */
export const heatLook = (h) => (h <= 0 ? 0 : h <= 2 ? 2 : h <= 4 ? 4 : h <= 6 ? 6 : 8);

/** The play frame of a model at a tilt step in a look (fighter: heat; others: 'L' locked or 'U' hunting). */
export function playArt(kind, step, look) {
  const k = `${kind}|${step}|${look}`;
  let a = arts.get(k);
  if (!a) {
    const pal = kind === 'fighter' ? fighterPalette(look) : kind === 'wraith' ? wraithPalette(look === 'L') : alienPalette(kind, look === 'L');
    a = renderModel(MODELS[kind], pal, poseFor(kind, step), SCALE[kind]);
    arts.set(k, a);
  }
  return a;
}

const queue = [];
for (const step of [0, -1, 1, -2, 2]) for (const h of [0, 2, 4, 6, 8]) queue.push(['fighter', step, h]);
for (const kind of ['stalker', 'husk', 'lancer', 'wraith']) for (const step of [0, -1, 1, -2, 2, -3, 3]) for (const look of ['U', 'L']) queue.push([kind, step, look]);

/** Render play frames ahead of need, within a time budget (ms); true when all are ready. */
export function prewarm(budget) {
  const end = performance.now() + budget;
  while (queue.length && performance.now() < end) playArt(...queue.shift());
  return queue.length === 0;
}

/** Where a model's point (in cubes) lands on screen at a tilt step, relative to its origin. */
export function pointOf(kind, step, p, s = SCALE[kind]) {
  return project(turn(poseMatrix(poseFor(kind, step)), p), s);
}

// ---- The place: a deep nebula with its own burning star, painted once per sector ----
const rand = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

/** Paint a sector's sky: a deep base, nebula clouds in two colours, a burning star with flares, dust and stars. */
export function paintSky(w, h, look, seed = 7) {
  const c = canvas(w, h);
  const g = c.getContext('2d');
  const r = rand(seed);
  const base = g.createLinearGradient(0, 0, 0, h);
  base.addColorStop(0, look.top);
  base.addColorStop(1, look.bottom);
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 46; i++) {
    const x = r() * w, y = r() * h, rad = 60 + r() * 260;
    const col = i % 3 === 0 ? look.cloudB : look.cloudA;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, col + '30');
    gr.addColorStop(1, col + '00');
    g.fillStyle = gr;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  const [sx, sy] = look.star;
  // The sector's star: a soft halo and a small core, kept below the brightness of fire so bullets stand out on it.
  for (const [rad, col] of [[420, look.cloudA + '34'], [200, look.halo + '48'], [60, '#ffffff55'], [16, '#ffffffbb']]) {
    const gr = g.createRadialGradient(sx, sy, 0, sx, sy, rad);
    gr.addColorStop(0, col);
    gr.addColorStop(1, col.slice(0, 7) + '00');
    g.fillStyle = gr;
    g.fillRect(sx - rad, sy - rad, rad * 2, rad * 2);
  }
  g.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 26; i++) {
    const x = r() * w, y = r() * h, rad = 40 + r() * 160;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, 'rgba(0,0,8,0.35)');
    gr.addColorStop(1, 'rgba(0,0,8,0)');
    g.fillStyle = gr;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  for (let i = 0; i < 220; i++) {
    const x = Math.floor(r() * w), y = Math.floor(r() * h), b = r();
    g.fillStyle = b > 0.9 ? '#ffffff' : b > 0.6 ? '#cfe8ff' : 'rgba(255,255,255,0.45)';
    const sz = b > 0.97 ? 3 : b > 0.7 ? 2 : 1;
    g.fillRect(x, y, sz, sz);
  }
  return c;
}

/** Each sector's sky: its own colours and its own burning star. */
export const SKIES = [
  { top: '#0a0630', bottom: '#2a0a3e', cloudA: '#ff3a8a', cloudB: '#3a5aff', halo: '#ff8a3a', star: [780, 120] },
  { top: '#04203a', bottom: '#0a0a30', cloudA: '#18c8c8', cloudB: '#8a3aff', halo: '#6affe0', star: [150, 140] },
  { top: '#061024', bottom: '#14062a', cloudA: '#3a6aff', cloudB: '#18ffa0', halo: '#9ac8ff', star: [820, 470] },
  { top: '#22020a', bottom: '#0a0206', cloudA: '#ff2a1a', cloudB: '#ff8a1a', halo: '#ffb040', star: [480, 70] },
];
const skies = [];
/** A sector's painted sky, painted on first use. */
export function skyFor(zone) {
  if (!skies[zone]) skies[zone] = paintSky(960, 600, SKIES[zone], 11 + zone * 7);
  return skies[zone];
}
