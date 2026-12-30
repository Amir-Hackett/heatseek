// Voxels: every ship is a model of small cubes. Pure (no DOM): the models, the camera, and the hit cells of exactly
// what the renderer draws, so a gap in the drawn hull is a gap in the hit test.

/** The hit frame of a model at a tilt step, in play scale: exactly the silhouette the renderer draws (for the
 *  fighter, the silhouette of its drawn core). */
export function hitFrame(kind, step = 0) {
  const k = `${kind}${step}`;
  let f = frames.get(k);
  if (!f) {
    f = silhouette(visibleFaces(kind === 'fighter' ? FIGHTER_CORE : MODELS[kind], poseFor(kind, step), SCALE[kind]), GRID);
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

/** A tilt step (-3..3) as a pose: divers turn toward where they fly and bank into it; the fighter banks only; the
 *  Wraith, heavy, leans and holds its face toward the camera. */
export function poseFor(kind, step) {
  if (kind === 'fighter') return { roll: step * 0.22 };
  if (kind === 'wraith') return { yaw: step * 0.1, roll: step * 0.12, pitch: -0.4 };
  return { yaw: step * 0.2, roll: step * 0.3 };
}

/** Pixels per cube in play, per model: large, as on the title: the fighter about 120 px wide (its hit core about 54),
 *  each alien about 120, the Wraith about 400. */
export const SCALE = { fighter: 5.2, wraith: 8.4, stalker: 5.4, husk: 7, lancer: 7.4 };

/** The hit grid, in px: hits are tested on the drawn silhouette at this resolution. */
export const GRID = 2;
const frames = new Map();

/** The camera looks down at the playfield, tilted forward by this angle, so cube tops and fronts both show. */
export const TILT = 0.66;
const CT = Math.cos(TILT);
const ST = Math.sin(TILT);
const VIEW = [0, ST, -CT];

const key = (x, y, z) => ((x + 128) * 256 + (y + 128)) * 256 + (z + 128);

/** A model from a function of the cell (x right, y forward, z up) that returns a material letter or ''. */
export function voxelModel(ext, fn) {
  const [X, Y, Z] = ext;
  const cells = [];
  for (let z = -Z; z <= Z; z++) for (let y = -Y; y <= Y; y++) for (let x = -X; x <= X; x++) {
    const m = fn(x, y, z);
    if (m) cells.push([x, y, z, m]);
  }
  return modelOf(cells);
}

/** A model from a list of cells [x, y, z, material]. */
export function modelOf(cells) {
  return { cells, solid: new Set(cells.map(([x, y, z]) => key(x, y, z))) };
}

/** A model blown apart: chunks of 3 cubes flung out from its middle, spun a little, a seeded few lost. */
export function blownApart(model, spread, seed = 3) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const chunks = new Map();
  for (const c of model.cells) {
    const k = `${Math.floor(c[0] / 3)},${Math.floor(c[1] / 3)}`;
    if (!chunks.has(k)) chunks.set(k, [rnd(), rnd(), rnd()]);
  }
  const out = new Map();
  for (const [x, y, z, m] of model.cells) {
    const [a, b, c] = chunks.get(`${Math.floor(x / 3)},${Math.floor(y / 3)}`);
    if (c < 0.12) continue;
    const d = Math.hypot(x, y) || 1;
    const push = spread * (0.5 + a) * (d / 8);
    const nx = Math.round(x + (x / d) * push + (a - 0.5) * spread);
    const ny = Math.round(y + (y / d) * push + (b - 0.5) * spread);
    const nz = Math.round(z + (c - 0.5) * spread * 0.6);
    out.set(`${nx},${ny},${nz}`, [nx, ny, nz, m]);
  }
  return modelOf([...out.values()]);
}

export const has = (model, x, y, z) => model.solid.has(key(x, y, z));

/** The rotation of a pose: roll (bank) about the nose axis, then pitch, then yaw (turn) about the vertical. */
export function poseMatrix(p = {}) {
  const [cy, sy] = [Math.cos(p.yaw ?? 0), Math.sin(p.yaw ?? 0)];
  const [cp, sp] = [Math.cos(p.pitch ?? 0), Math.sin(p.pitch ?? 0)];
  const [cr, sr] = [Math.cos(p.roll ?? 0), Math.sin(p.roll ?? 0)];
  const Rz = [cy, -sy, 0, sy, cy, 0, 0, 0, 1];
  const Rx = [1, 0, 0, 0, cp, -sp, 0, sp, cp];
  const Ry = [cr, 0, sr, 0, 1, 0, -sr, 0, cr];
  return mul(Rz, mul(Rx, Ry));
}
function mul(a, b) {
  const o = new Array(9);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j];
  return o;
}
export const turn = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];

/** Screen position (px, relative to the model's origin) and depth (larger is farther) of a world point. */
export function project(p, s) {
  return [p[0] * s, -(p[1] * CT + p[2] * ST) * s, p[1] * ST - p[2] * CT];
}

// The six faces of a unit cube: normal and four corners.
const FACES = [];
for (const [ax, sg] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) {
  const n = [0, 0, 0];
  n[ax] = sg;
  const u = (ax + 1) % 3;
  const v = (ax + 2) % 3;
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
    const c = [0, 0, 0];
    c[ax] = sg * 0.5;
    c[u] = a * 0.5;
    c[v] = b * 0.5;
    return c;
  });
  FACES.push({ n, corners, u, v });
}

/**
 * Every cube face the camera sees, for a model in a pose at s px per cube, far to near: its screen corners, depth,
 * world normal and centre, the cell and its material, and how many solid cells crowd it (for occlusion).
 */
export function visibleFaces(model, pose, s) {
  const R = poseMatrix(pose);
  const out = [];
  const wn = FACES.map((f) => turn(R, f.n));
  for (const [x, y, z, m] of model.cells) {
    for (let k = 0; k < 6; k++) {
      const f = FACES[k];
      const n = wn[k];
      if (n[0] * VIEW[0] + n[1] * VIEW[1] + n[2] * VIEW[2] > -0.02) continue;
      const nx = x + f.n[0], ny = y + f.n[1], nz = z + f.n[2];
      if (has(model, nx, ny, nz)) continue;
      let ao = 0;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const c = [nx, ny, nz];
        c[f.u] += a;
        c[f.v] += b;
        if (has(model, c[0], c[1], c[2])) ao++;
      }
      const pts = f.corners.map((c) => project(turn(R, [x + c[0], y + c[1], z + c[2]]), s));
      const w = turn(R, [x + f.n[0] * 0.5, y + f.n[1] * 0.5, z + f.n[2] * 0.5]);
      out.push({ pts, depth: project(w, s)[2], n, w, cell: [x, y, z], m, ao });
    }
  }
  out.sort((a, b) => b.depth - a.depth);
  return out;
}

/**
 * The hit cells of a model as drawn: the silhouette of its visible faces on a grid of `grid` px, merged into
 * rectangles relative to the model's origin. Same shape as a pixel sprite's frame, so maskGap tests both.
 */
export function silhouette(faces, grid) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const f of faces) for (const p of f.pts) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
  const c0 = Math.floor(x0 / grid), r0 = Math.floor(y0 / grid);
  const cols = Math.ceil(x1 / grid) - c0, rows = Math.ceil(y1 / grid) - r0;
  const on = new Uint8Array(Math.max(1, cols * rows));
  for (const f of faces) {
    const p = f.pts;
    let fx0 = Infinity, fy0 = Infinity, fx1 = -Infinity, fy1 = -Infinity;
    for (const q of p) { fx0 = Math.min(fx0, q[0]); fy0 = Math.min(fy0, q[1]); fx1 = Math.max(fx1, q[0]); fy1 = Math.max(fy1, q[1]); }
    for (let r = Math.floor(fy0 / grid); r < Math.ceil(fy1 / grid); r++) {
      for (let c = Math.floor(fx0 / grid); c < Math.ceil(fx1 / grid); c++) {
        if (inQuad(p, (c + 0.5) * grid, (r + 0.5) * grid)) on[(r - r0) * cols + (c - c0)] = 1;
      }
    }
  }
  // Runs along each row; runs repeated over following rows become one taller rectangle.
  const rects = [];
  let open = new Map();
  for (let r = 0; r <= rows; r++) {
    const next = new Map();
    if (r < rows) {
      for (let c = 0; c < cols; c++) {
        if (!on[r * cols + c]) continue;
        let e = c;
        while (e + 1 < cols && on[r * cols + e + 1]) e++;
        const k = c * 4096 + e;
        next.set(k, open.get(k) ?? { c, e, r });
        c = e;
      }
    }
    for (const [k, o] of open) if (!next.has(k)) rects.push([(o.c + c0) * grid, (o.r + r0) * grid, (o.e + 1 + c0) * grid, (r + r0) * grid]);
    open = next;
  }
  let w = 0, h = 0;
  for (const q of rects) { w = Math.max(w, Math.abs(q[0]), Math.abs(q[2])); h = Math.max(h, Math.abs(q[1]), Math.abs(q[3])); }
  return { rects, w: 2 * w, h: 2 * h, grid };
}

function inQuad(p, x, y) {
  let pos = false, neg = false;
  for (let i = 0; i < 4; i++) {
    const a = p[i], b = p[(i + 1) % 4];
    const cr = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
    if (cr > 1e-9) pos = true; else if (cr < -1e-9) neg = true;
    if (pos && neg) return false;
  }
  return true;
}

// ---- The cast. The fighter's nose points up the screen (+y); every alien faces down at it (-y). ----
const A = Math.abs;

/** The fighter: a dark steel dart with swept wings, twin engines, a canopy and heat cells along every edge. */
export const FIGHTER = voxelModel([12, 14, 4], (x, y, z) => {
  const ax = A(x);
  const hw = y > 3 ? 2.6 - (y - 3) * 0.24 : 2.6;
  if (y >= -11 && y <= 13 && ax <= hw && z >= -1 && z <= (y > 6 ? 1 : 2)) {
    if (y >= 2 && y <= 7 && ax <= 1 && z >= 1) return 'g';
    if (ax <= 0 && z === 2 && y < 2) return 'h';
    if (y >= 12) return 'h';
    return ax >= 2 ? 'b' : 'm';
  }
  if (y >= 3 && y <= 7 && ax <= 1 && z === 3) return 'g';
  const lead = 3 + (3 - y) * 1.0;
  if (y >= -9 && y <= 3 && ax <= lead && ax <= 11 && z === 0) {
    if (ax >= lead - 1.1) return 'h';
    return (ax + y) % 3 === 0 ? 'b' : 'm';
  }
  if (ax >= 10 && ax <= 11 && y >= -10 && y <= -4 && z >= 0 && z <= 2) return z === 2 || y === -4 ? 'h' : 'm';
  if (ax >= 3 && ax <= 4 && y >= -12 && y <= -5 && z >= -1 && z <= 1) return y === -12 ? 'e' : 'm';
  return '';
});

/** The fighter's hit core: its fuselage and engines (the middle 7 of its 25 columns, about 36 px at play size). The
 *  fighter alone is hit on this core, not on its whole drawing, so a graze of a wing is forgiven; the aliens and the
 *  Wraith are hit on everything they draw. The renderer marks the core with a bright light. */
export const CORE_HALF = 3;
export const FIGHTER_CORE = modelOf(FIGHTER.cells.filter((c) => A(c[0]) <= CORE_HALF));

// The Wraith's eyes: long narrow slits, outer ends high, inner ends low (angled in at the fighter), thicker outside.
function wraithEye(ax, z) {
  if (ax < 2 || ax > 6) return false;
  const zl = 1 + Math.floor((ax - 2) / 2);
  return z === zl || (z === zl - 1 && ax >= 4);
}

/** The Wraith's head: a brow over two burning eyes, upper fangs, a glowing throat, and a lower jaw dropped open. */
function wraithHead(x, y, z) {
  const ax = A(x);
  if (y >= -16 && y <= -8 && ax <= 7 && z >= -1 && z <= 4 - (ax > 5 ? 1 : 0)) {
    // The pupil: one white-hot cube at the inner, lower end of each slit, where the eyes converge on the fighter.
    if (y === -16 && wraithEye(ax, z)) return ax === 2 ? 'P' : 'E';
    if (y === -16 && z === 4) return 'v';
    if (y === -16 && z >= -1 && z <= 0 && ax <= 5) return 'x';
    return 'k';
  }
  if (y === -17 && z === 4 && ax <= 6) return 'k';
  // A dark brow ridge standing out over each slit, angled down to the middle: the scowl.
  if (y === -17 && ax >= 1 && ax <= 7 && z === 2 + Math.floor((Math.max(2, ax) - 2) / 2)) return 'x';
  if (y === -17 && z === -1 && ax <= 5 && ax % 2 === 1) return 't';
  if (y >= -15 && y <= -12 && z >= -3 && z <= -2 && ax <= 4) return y === -15 ? 'T' : 'x';
  if (y >= -20 && y <= -11 && z === -4 && ax <= 5 - (y < -18 ? 1 : 0)) return 'k';
  if (y === -20 && z === -3 && ax <= 4 && ax % 2 === 0) return 't';
  if (y >= -19 && y <= -16 && z === -3 && ax === 5) return 't';
  return '';
}

/** The Wraith: an armoured arrowhead with a fanged head and two hooked scythe claws reaching for the fighter. */
export const WRAITH = voxelModel([24, 30, 7], (x, y, z) => {
  const head = wraithHead(x, y, z);
  if (head) return head;
  const ax = A(x);
  if (y >= -8 && y <= 10) {
    const half = 6 + (y + 8) * 0.72;
    if (ax <= half && z >= -1) {
      // Stepped armour: higher toward the back and the spine, so each step's face looks at the fighter.
      const plate = 1 + Math.floor((y + 8) / 4.5) - Math.floor(ax / 4.5);
      if (z <= plate) {
        if (y === 10 && ax >= 3 && ax <= 10 && z <= 1 && ax % 3 !== 2) return 'n';
        if (z === plate && (y + 8) % 9 === 4 && ax % 4 !== 0) return 'v';
        if (ax <= 0 && z === plate) return 'v';
        return 'k';
      }
    }
    if (ax <= 0 && y >= 0 && y <= 9 && z > 5 && z <= 6 && y % 3 !== 2) return 'c';
  }
  if (y >= 8 && y <= 16) {
    const cx = 17 + (y - 8) * 0.55;
    if (A(ax - cx) <= 1.2 - (y - 8) * 0.09 && z >= 0 && z <= 1) return y >= 14 ? 'c' : 'k';
  }
  if (y >= -30 && y <= -4) {
    const t = (-4 - y) / 26;
    const cx = 14 + Math.sin(t * Math.PI) * 4 - (t > 0.7 ? (t - 0.7) * 22 : 0);
    const thick = t > 0.85 ? 1 : t < 0.3 ? 2.2 : 1.5;
    if (A(ax - cx) <= thick && z >= 0 && z <= (t < 0.3 ? 2 : 1)) return t > 0.86 ? 'c' : t < 0.3 ? 'k' : 'w';
  }
  return '';
});

/** Stalker: a red manta with one eye, swept wings curling down at the tips, a forked tail. */
export const STALKER = voxelModel([11, 7, 2], (x, y, z) => {
  const ax = A(x);
  if (ax <= 2 && y >= -6 && y <= 4 && z >= -1 && z <= 1 - (y > 2 ? 1 : 0)) {
    if (y === -6 && z === 0 && ax === 0) return 'E';
    return ax === 0 && z === 1 ? 'q' : 'r';
  }
  const span = 2 + (y + 4) * 1.35;
  if (y >= -4 && y <= 3 && ax <= span && ax <= 11 && z === (ax > 8 ? -1 : 0)) return ax >= span - 1.2 ? 'q' : 'r';
  if (y >= 5 && y <= 7 && ax >= 1 && ax <= 2 + (y - 5) && z === 0) return 'q';
  return '';
});

/** Husk: an armoured octagonal pod with ridged plates and a glowing magenta slit across its face. */
export const HUSK = voxelModel([8, 8, 3], (x, y, z) => {
  const ax = A(x), ay = A(y);
  const oct = Math.max(ax, ay) + 0.45 * Math.min(ax, ay);
  if (oct <= 5.6 && z >= -1 && z <= 2 - Math.floor(oct / 3)) {
    if (y <= -4 && z >= 0 && z <= 1 && ax <= 3) return ax <= 0 && z === 1 ? 'E' : 'p';
    if (z === 2 - Math.floor(oct / 3) && (ax === 0 || ay === 0)) return 'l';
    return 'G';
  }
  return '';
});

/** Lancer: a white spearhead pointed at the fighter, swept violet fins, a red visor, a cyan thruster. */
export const LANCER = voxelModel([7, 8, 2], (x, y, z) => {
  const ax = A(x);
  const half = y < -3 ? (y + 8) * 0.5 : 2.5;
  if (y >= -8 && y <= 6 && ax <= half && z >= -1 && z <= (ax < 1 ? 1 : 0)) {
    if (y === -3 && z >= 0 && ax <= 2) return 'E';
    return 'w';
  }
  if (y >= 0 && y <= 7 && ax >= 3 && ax <= 3 + y * 0.6 && z === 0) return 'u';
  if (y >= 6 && y <= 8 && ax === 0 && z >= -1 && z <= 0) return 'c';
  return '';
});

export const MODELS = { fighter: FIGHTER, wraith: WRAITH, stalker: STALKER, husk: HUSK, lancer: LANCER };

