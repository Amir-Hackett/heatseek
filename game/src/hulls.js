// Hulls: what is hit. Every ship is hit on the silhouette of its cubes as drawn (the fighter on its core); fire on
// small solid shapes.
import { modelFor, poseFor, visibleFaces, silhouette, merge, SCALE, DIST, WRAITH_OPEN } from './voxels.js';
export { SCALE };

/** The Wraith's moods (each hangs its jaw open a different number of rows). */
export const WRAITH_MOODS = WRAITH_OPEN;

/** The mood a Wraith wears now. */
export function wraithMood(w) {
  if (!w) return 'hunt';
  if (w.fed > 0) return 'feed';
  // Locked on or striking, it holds its jaws open under fire; otherwise a hit makes it flinch them shut.
  if (w.state === 'lock') return 'lock';
  if (w.state === 'strike') return 'strike';
  if (w.flash > 0) return 'hurt';
  return 'hunt';
}

/** The grid, in px, that hits are tested on. */
export const GRID = 2;

/** The hit cells of outlines on a `grid` px grid, merged into rectangles. */
export function rasterize(polys, grid = 2) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of polys) for (const [x, y] of p) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const c0 = Math.floor(x0 / grid), r0 = Math.floor(y0 / grid);
  const cols = Math.ceil(x1 / grid) - c0 + 1, rows = Math.ceil(y1 / grid) - r0 + 1;
  const on = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    const y = (r + r0 + 0.5) * grid;
    for (const p of polys) {
      const xs = [];
      for (let i = 0; i < p.length; i++) {
        const a = p[i], b = p[(i + 1) % p.length];
        if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) xs.push(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
      }
      xs.sort((m, n) => m - n);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const ca = Math.max(0, Math.ceil(xs[k] / grid - 0.5) - c0), cb = Math.min(cols - 1, Math.floor(xs[k + 1] / grid - 0.5) - c0);
        for (let c = ca; c <= cb; c++) on[r * cols + c] = 1;
      }
    }
  }
  return merge(on, cols, rows, c0, r0, grid);
}

const frames = new Map();

/** The faces of a ship as drawn in play, at a tilt step (and the Wraith's mood); the fighter's 'core' is its hit. */
export function facesOf(kind, step = 0, mood = 'hunt') {
  const k = kind === 'core' ? 'fighter' : kind;
  return visibleFaces(modelFor(kind, mood), poseFor(kind, step), SCALE[k], DIST[k]);
}

/** The hit frame of a ship at a tilt step (and mood): the fighter is hit on its core, the rest on all they draw. */
export function hitFrame(kind, step = 0, mood = 'hunt') {
  const k = `${kind}${step}${kind === 'wraith' ? mood : ''}`;
  let f = frames.get(k);
  if (!f) {
    f = silhouette(facesOf(kind === 'fighter' ? 'core' : kind, step, mood), GRID);
    f.kind = kind;
    f.step = step;
    frames.set(k, f);
  }
  return f;
}

/** The frame an alien shows now: its kind, turned by its tilt. */
export function alienFrame(e) {
  return hitFrame(e.kind, e.turn ?? 0);
}

// ---- Fire: small solid shapes, in px. ----
const capsule = (w, h) => smooth([[-w / 2, -h / 2, 1], [w / 2, -h / 2, 1], [w / 2, h / 2, 1], [-w / 2, h / 2, 1]], 0);
/** Alien fire as little grids of cubes (R red, W white-hot), FIRE_Q px each, centred: hit exactly as drawn. */
export const FIRE_CELLS = { plasma: ['.R.', 'RWR', 'RWR', 'RWR', 'RWR', '.R.', '.R.'], acid: ['.RR.', 'RWWR', 'RWWR', 'RRRR', '.RR.', '..R.'] };
export const FIRE_Q = 4.6;
const cells = (rows) => rows.flatMap((row, r) => [...row].flatMap((ch, i) => {
  if (ch === '.') return [];
  const x = (i - row.length / 2) * FIRE_Q, y = (r - rows.length / 2) * FIRE_Q;
  return [[[x, y], [x + FIRE_Q, y], [x + FIRE_Q, y + FIRE_Q], [x, y + FIRE_Q]]];
}));
/** The fighter's bolts, a point, and the alien fire's cells. */
export const FIRE = { bolt: [capsule(6, 22)], heavy: [capsule(10, 28)], dot: [capsule(1, 1)], plasma: cells(FIRE_CELLS.plasma), acid: cells(FIRE_CELLS.acid) };
export const SPRITES = Object.fromEntries(Object.entries(FIRE).map(([k, p]) => [k, rasterize(p, 1)]));

/** The shape of a piece of alien fire. */
export function hazardSprite(h) {
  return h.kind === 'drip' ? SPRITES.acid : SPRITES.plasma;
}

/**
 * The gap between two placed frames' nearest cells: a hit is 0 or less.
 */
export function maskGap(a, ax, ay, b, bx, by, limit = Infinity) {
  const box = Math.max(Math.abs(ax - bx) - (a.w + b.w) / 2, Math.abs(ay - by) - (a.h + b.h) / 2);
  if (box > limit) return box;
  let best = Infinity;
  for (const p of a.rects) {
    for (const q of b.rects) {
      const gx = Math.max(bx + q[0] - (ax + p[2]), ax + p[0] - (bx + q[2]));
      const gy = Math.max(by + q[1] - (ay + p[3]), ay + p[1] - (by + q[3]));
      const g = gx <= 0 && gy <= 0 ? Math.max(gx, gy) : Math.hypot(Math.max(gx, 0), Math.max(gy, 0));
      if (g < best) best = g;
    }
  }
  return best;
}

/** Corner cutting (Chaikin), keeping sharp points. */
export function smooth(pts, rounds = 3) {
  let p = pts;
  for (let k = 0; k < rounds; k++) {
    const out = [];
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      if (a[2]) out.push(a);
      out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
      out.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    p = out;
  }
  return p;
}
