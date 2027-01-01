// The cube renderer: a model in a pose is lit and drawn once to offscreen canvases (three tones from one key light,
// a fine dark seam round every cube, a bright top edge, shade where cubes meet, glowing cubes that light their
// neighbours and bloom, a rim mask tinted with the sky's colour when drawn, a soft shadow), then reused.
import { visibleFaces } from './voxels.js';

const RES = 2;
const norm = (v) => { const l = Math.hypot(...v); return v.map((a) => a / l); };
const KEY = norm([-0.55, -0.4, 0.75]);
const HALF = norm([KEY[0], KEY[1] - 0.56, KEY[2] + 0.83]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
const rgb = (c, a = 1) => `rgba(${clamp(c[0])},${clamp(c[1])},${clamp(c[2])},${a})`;

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

/** Light from glowing cubes on the cubes near them (within 3), per cell. */
function glowField(model, pal) {
  const lit = new Map();
  const hot = model.cells.filter((c) => pal[c[3]]?.e);
  if (!hot.length) return lit;
  for (const [x, y, z, m] of model.cells) {
    if (pal[m]?.e) continue;
    const sum = [0, 0, 0];
    for (const [gx, gy, gz, gm] of hot) {
      const d2 = (gx - x) ** 2 + (gy - y) ** 2 + (gz - z) ** 2;
      if (d2 > 10) continue;
      const k = (pal[gm].spill ?? pal[gm].e) / (1 + d2 * 0.7);
      for (let i = 0; i < 3; i++) sum[i] += pal[gm].c[i] * k;
    }
    if (sum[0] + sum[1] + sum[2] > 0) lit.set(`${x},${y},${z}`, sum);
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
 * Bake a model. pal maps each material to {c: [r,g,b], e: glow 0..1, spill, s: gloss}; pal.edge is the colour of a
 * neon outline (optional). Returns {crisp, bloom, rim, shade, ox, oy, w, h}: canvases at RES and the origin in px.
 */
export function bake(model, pal, pose, s, D) {
  const faces = visibleFaces(model, pose, s, D);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const f of faces) for (const p of f.pts) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
  const pad = Math.ceil(12 + s * 2.5);
  const ox = pad - x0, oy = pad - y0, w = x1 - x0 + 2 * pad, h = y1 - y0 + 2 * pad;
  const [crisp, glow, edge] = [0, 0, 0].map(() => canvas(w * RES, h * RES));
  // The bloom and the shadow are blurred anyway: kept at half a pixel per px, a sixteenth of the memory.
  const [shade, bloom] = [0, 0].map(() => canvas(w / 2, h / 2));
  const g = crisp.getContext('2d'), gg = glow.getContext('2d');
  for (const c of [g, gg]) c.setTransform(RES, 0, 0, RES, ox * RES, oy * RES);
  const field = glowField(model, pal);
  // A dark underlay: where faces meet, the seam is dark hull, never a hairline hole to the sky.
  g.fillStyle = g.strokeStyle = '#05030c';
  g.lineWidth = 1;
  for (const f of faces) { path(g, f.pts); g.fill(); g.stroke(); }
  const seam = Math.max(0.6, Math.min(1.4, s * 0.1));
  for (const f of faces) {
    const mat = pal[f.m] ?? { c: [255, 0, 255] };
    const n = f.n, p = f.pts;
    const lit = field.get(f.cell.join()) ?? [0, 0, 0];
    let col;
    if (mat.e) {
      col = mat.c.map((v) => v * (0.82 + 0.3 * Math.max(0, dot(n, KEY))) + (255 - v) * 0.25 * mat.e);
    } else {
      // Three clear tones: the top lit, the fronts half lit, the far sides in shadow.
      const diff = Math.max(0, dot(n, KEY));
      const spec = Math.pow(Math.max(0, dot(n, HALF)), 24) * (mat.s ?? 0.4) * 90;
      col = mat.c.map((v, i) => v * (0.2 + 0.95 * diff) + spec + lit[i] * 0.3);
    }
    path(g, p);
    g.fillStyle = rgb(col);
    g.fill();
    if (!mat.e) {
      // Shade where a cube stands beside this face: a dark band along that edge.
      for (let i = 0; i < 4; i++) {
        if (!f.occ[i]) continue;
        const a = p[i], b = p[(i + 1) % 4], c = p[(i + 2) % 4];
        const gr = g.createLinearGradient(a[0], a[1], a[0] + (c[0] - b[0]) * 0.45, a[1] + (c[1] - b[1]) * 0.45);
        gr.addColorStop(0, 'rgba(0,0,0,0.5)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        path(g, p);
        g.fillStyle = gr;
        g.fill();
      }
    }
    // The seam: a fine dark line round every cube face, so the blocks can be counted.
    path(g, p);
    g.lineWidth = seam;
    g.strokeStyle = mat.e ? 'rgba(40,10,0,0.35)' : 'rgba(0,0,0,0.6)';
    g.stroke();
    // The bright top edge: the near edge of every upward face catches the light.
    if (n[2] > 0.5 && !mat.e) {
      let k = 0;
      for (let i = 1; i < 4; i++) if (p[i][1] + p[(i + 1) % 4][1] > p[k][1] + p[(k + 1) % 4][1]) k = i;
      g.beginPath();
      g.moveTo(p[k][0], p[k][1]);
      g.lineTo(p[(k + 1) % 4][0], p[(k + 1) % 4][1]);
      g.lineWidth = seam * 1.2;
      g.strokeStyle = rgb(col.map((v) => v + (255 - v) * 0.55), 0.9);
      g.stroke();
    }
    if (mat.e) {
      path(gg, p);
      gg.fillStyle = rgb(mat.c);
      gg.globalAlpha = mat.e;
      gg.fill();
    }
  }
  edges(crisp, edge, pal.edge);
  // The rim mask is drawn at 1 px per px anyway: kept at that size.
  const rim = canvas(w, h);
  rim.getContext('2d').drawImage(edge, 0, 0, rim.width, rim.height);
  const bg = bloom.getContext('2d');
  const bw = bloom.width, bh = bloom.height;
  bg.filter = `blur(${Math.max(4, s * 1.3) / 2}px)`;
  bg.drawImage(glow, 0, 0, bw, bh);
  bg.drawImage(glow, 0, 0, bw, bh);
  bg.filter = `blur(${Math.max(1.5, s * 0.35) / 2}px)`;
  bg.drawImage(glow, 0, 0, bw, bh);
  const sg = shade.getContext('2d');
  sg.filter = `blur(${Math.max(3, s * 0.8) / 2}px) brightness(0)`;
  sg.drawImage(crisp, 0, 0, bw, bh);
  return { crisp, bloom, rim, shade, ox, oy, w, h, tints: new Map() };
}

/** The silhouette's edge: a mask of its outer pixels, brightest up and left (tinted with the sky when drawn), and,
 *  with `edge`, a neon outline drawn right into the art. */
function edges(cv, rim, edge) {
  const g = cv.getContext('2d');
  const img = g.getImageData(0, 0, cv.width, cv.height);
  const d = img.data, W = cv.width, H = cv.height;
  const r = rim.getContext('2d'), out = r.createImageData(W, H), o = out.data;
  const e = edge && [1, 3, 5].map((i) => parseInt(edge.slice(i, i + 2), 16));
  const reach = RES * 2;
  const solid = (x, y) => x >= 0 && y >= 0 && x < W && y < H && d[(y * W + x) * 4 + 3] > 128;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!solid(x, y)) continue;
      let k = 0;
      for (let t = 1; t <= reach && !k; t++) if (!solid(x - t, y - t) || !solid(x, y - t) || !solid(x - t, y)) k = 1 - (t - 1) / reach;
      let any = 0;
      for (let t = 1; t <= RES && !any; t++) if (!solid(x + t, y) || !solid(x - t, y) || !solid(x, y + t) || !solid(x, y - t)) any = 1;
      const i = (y * W + x) * 4;
      if (k) { o[i] = o[i + 1] = o[i + 2] = 255; o[i + 3] = 255 * k; }
      if (e && any) { d[i] = e[0]; d[i + 1] = e[1]; d[i + 2] = e[2]; }
    }
  }
  if (e) g.putImageData(img, 0, 0);
  r.putImageData(out, 0, 0);
}

/** The rim mask in a colour, made once per colour. */
function tint(art, colour) {
  let c = art.tints.get(colour);
  if (!c) {
    // One tint at a time (the sky's colour changes only between sectors).
    art.tints.clear();
    c = canvas(art.rim.width, art.rim.height);
    const g = c.getContext('2d');
    g.drawImage(art.rim, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = colour;
    g.fillRect(0, 0, c.width, c.height);
    art.tints.set(colour, c);
  }
  return c;
}

/**
 * Draw a baked art with its origin at (x, y). Options: k (scale), alpha, glow (bloom strength, default 1), rim (the
 * sky's colour on the lit edge), shadow (0..1), flash (a white hit flash 0..1), angle.
 */
export function drawVox(ctx, art, x, y, o = {}) {
  const k = o.k ?? 1, a = o.alpha ?? 1;
  const dx = -art.ox * k, dy = -art.oy * k, w = art.w * k, h = art.h * k;
  ctx.save();
  ctx.translate(x, y);
  if (o.angle) ctx.rotate(o.angle);
  ctx.globalAlpha *= a;
  if (o.shadow) {
    ctx.globalAlpha = a * o.shadow;
    ctx.drawImage(art.shade, dx + 3 * k, dy + 8 * k, w, h);
    ctx.globalAlpha = a;
  }
  ctx.drawImage(art.crisp, dx, dy, w, h);
  ctx.globalCompositeOperation = 'lighter';
  if (o.rim) { ctx.globalAlpha = a * 0.8; ctx.drawImage(tint(art, o.rim), dx, dy, w, h); }
  if (o.flash) { ctx.globalAlpha = a * o.flash; ctx.drawImage(art.crisp, dx, dy, w, h); ctx.drawImage(art.crisp, dx, dy, w, h); }
  const glow = o.glow ?? 1;
  if (glow > 0) { ctx.globalAlpha = a * glow; ctx.drawImage(art.bloom, dx, dy, w, h); }
  ctx.restore();
}
