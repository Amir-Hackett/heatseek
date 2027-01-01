// Voxels: every ship a model of cubes, seen by one camera. Pure (no DOM): the models, the projection, and the hit
// cells of exactly what the renderer draws, so a gap in the drawn hull is a gap in the hit test.
const A = Math.abs;
const key = (x, y, z) => ((x + 64) * 128 + (y + 64)) * 128 + (z + 64);

/** A model from a function of the cell (x right, y up the screen, z toward the camera) giving a material or ''. */
export function voxelModel(ext, fn) {
  const [X, Y, Z] = ext;
  const cells = [];
  for (let z = -Z; z <= Z; z++) for (let y = -Y; y <= Y; y++) for (let x = -X; x <= X; x++) {
    const m = fn(x, y, z);
    if (m) cells.push([x, y, z, m]);
  }
  return modelOf(cells);
}

export function modelOf(cells) {
  return { cells, solid: new Set(cells.map(([x, y, z]) => key(x, y, z))) };
}

export const has = (model, x, y, z) => model.solid.has(key(x, y, z));

/** The camera looks up the playfield from behind and above, tilted by this angle: tops and fronts both show. */
export const TILT = 0.6;
const CT = Math.cos(TILT), ST = Math.sin(TILT);

/** The rotation of a pose: roll about the nose axis, then pitch, then yaw about the vertical. */
export function poseMatrix(p = {}) {
  const [cy, sy] = [Math.cos(p.yaw ?? 0), Math.sin(p.yaw ?? 0)];
  const [cp, sp] = [Math.cos(p.pitch ?? 0), Math.sin(p.pitch ?? 0)];
  const [cr, sr] = [Math.cos(p.roll ?? 0), Math.sin(p.roll ?? 0)];
  return mul([cy, -sy, 0, sy, cy, 0, 0, 0, 1], mul([1, 0, 0, 0, cp, -sp, 0, sp, cp], [cr, 0, sr, 0, 1, 0, -sr, 0, cr]));
}
function mul(a, b) {
  const o = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j];
  return o;
}
export const turn = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];

/** Screen px (from the model's origin) and depth of a point, at s px per cube, the camera D cubes away. */
export function project(p, s, D) {
  const y = p[1] + ST * D, z = p[2] - CT * D;
  const zc = y * ST - z * CT, k = (s * D) / zc;
  return [p[0] * k, -(y * CT + z * ST) * k, zc];
}

// The six faces of a cube: normal, in-face axes and corners.
const FACES = [];
for (const [ax, sg] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) {
  const n = [0, 0, 0];
  n[ax] = sg;
  const u = (ax + 1) % 3, v = (ax + 2) % 3;
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
    const c = [0, 0, 0];
    c[ax] = sg * 0.5; c[u] = a * 0.5; c[v] = b * 0.5;
    return c;
  });
  FACES.push({ n, u, v, corners });
}
// Each edge of a face (corner i to i+1) as a step in the face's plane, for the shade where cubes meet.
const EDGES = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/**
 * Every face the camera sees, far to near: screen corners, depth, world normal, the cell and material, and which of
 * its edges meet a cube standing beside it (a dark corner).
 */
export function visibleFaces(model, pose, s, D) {
  const R = poseMatrix(pose);
  const out = [];
  const wn = FACES.map((f) => turn(R, f.n));
  const cam = [0, -ST * D, CT * D];
  for (const [x, y, z, m] of model.cells) {
    for (let k = 0; k < 6; k++) {
      const f = FACES[k], n = wn[k];
      const nx = x + f.n[0], ny = y + f.n[1], nz = z + f.n[2];
      if (has(model, nx, ny, nz)) continue;
      const w = turn(R, [x + f.n[0] * 0.5, y + f.n[1] * 0.5, z + f.n[2] * 0.5]);
      if (n[0] * (w[0] - cam[0]) + n[1] * (w[1] - cam[1]) + n[2] * (w[2] - cam[2]) > -0.01) continue;
      const occ = EDGES.map(([a, b]) => {
        const c = [nx, ny, nz];
        c[f.u] += a; c[f.v] += b;
        return has(model, c[0], c[1], c[2]);
      });
      const pts = f.corners.map((c) => project(turn(R, [x + c[0], y + c[1], z + c[2]]), s, D));
      out.push({ pts, depth: project(w, s, D)[2], n, w, cell: [x, y, z], m, occ });
    }
  }
  out.sort((a, b) => b.depth - a.depth);
  return out;
}

/** The hit cells of faces as drawn, on a grid of `grid` px, merged into rectangles around the model's origin. */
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
  return merge(on, cols, rows, c0, r0, grid);
}

/** Runs of lit cells along each row, a run repeated on the rows below grown into one taller rectangle. */
export function merge(on, cols, rows, c0, r0, grid) {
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
  for (const q of rects) { w = Math.max(w, A(q[0]), A(q[2])); h = Math.max(h, A(q[1]), A(q[3])); }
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

/** A model in pieces: each cube flung out from the middle by `k` (0..1), a seeded few lost. */
export function blownApart(model, k, seed = 7, keep = () => false) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const out = new Map();
  for (const [x, y, z, m] of model.cells) {
    const a = rnd(), b = rnd(), c = rnd();
    // What `keep` names stays whole where it was; the rest flies apart.
    if (keep(x, y, z)) { out.set([x, y, z].join(), [x, y, z, m]); continue; }
    if (c < 0.3 * k) continue;
    const d = Math.hypot(x, y) || 1, push = k * (2 + 6 * a);
    const p = [Math.round(x + (x / d) * push + (a - 0.5) * 4 * k), Math.round(y + (y / d) * push + (b - 0.5) * 4 * k), Math.round(z + (c - 0.5) * 6 * k)];
    out.set(p.join(), [...p, m]);
  }
  return modelOf([...out.values()]);
}

// ---- The cast. The fighter's nose points up the screen (+y); every alien faces down at it (-y). ----

/** The fighter: a gold dart with swept wings, twin engines, a cyan canopy, guns and heat cells on its edges. */
export const FIGHTER = voxelModel([9, 11, 2], (x, y, z) => {
  const ax = A(x);
  if (y === 11) return ax === 0 && z === 0 ? 'h' : '';
  if (y >= -9 && y <= 10 && z >= 0 && z <= 1 && ax <= (y > 6 ? 0 : y > 2 ? 1 : 2)) return z === 1 && ax === 0 && y < 6 ? 'd' : 'g';
  if (y >= 1 && y <= 5 && z === 2 && ax <= (y === 5 || y === 1 ? 0 : 1)) return 'c';
  if (y >= -9 && y <= 0 && z === -1 && ax <= 2) return 'k';
  if (y >= -10 && y <= -9 && ax === 2 && z === 0) return y === -10 ? 'e' : 'g';
  const lead = 3 + (2 - y) * 0.95;
  if (z === 0 && y >= -8 && y <= 2 && ax <= Math.min(9, lead)) return ax >= lead - 1 ? 'h' : (ax + y) % 4 === 0 ? 'd' : 'g';
  if (ax >= 8 && ax <= 9 && y >= -8 && y <= -5 && z === 1) return 'h';
  if (ax === 5 && y >= 3 && y <= 4 && z === 0) return y === 4 ? 'y' : 'k';
  return '';
});
/** The fighter's hit core: its fuselage behind the nose (a graze of a wing or the nose tip is forgiven). */
export const FIGHTER_CORE = modelOf(FIGHTER.cells.filter((c) => A(c[0]) <= 2 && c[1] >= -4 && c[1] <= 4 && c[2] >= 0));

/** Stalker: a pink manta, one burning eye, wings swept down at the tips, a forked tail. */
export const STALKER = voxelModel([8, 7, 2], (x, y, z) => {
  const ax = A(x);
  if (ax <= 1 && y >= -5 && y <= 4 && z >= -1 && z <= (y > 2 ? 0 : 1)) {
    if (y === -5) return ax === 0 && z === 0 ? 'E' : z === 1 ? '' : 'p';
    return z === 1 && ax === 0 ? 'q' : 'p';
  }
  const span = 2 + (y + 3) * 1.1;
  if (y >= -3 && y <= 3 && ax <= Math.min(8, span) && z === (ax >= 7 ? -1 : 0)) return ax >= span - 1 ? 'q' : ax % 3 === 2 ? 'r' : 'p';
  if (y >= 5 && y <= 6 && ax === y - 4 && z === 0) return 'q';
  return '';
});

/** Husk: an armoured green pod with ridged plates and a magenta slit across its face round a white eye. */
export const HUSK = voxelModel([6, 6, 3], (x, y, z) => {
  const ax = A(x), ay = A(y);
  const oct = Math.max(ax, ay) + 0.45 * Math.min(ax, ay);
  if (oct > 6.2 || z < -1 || z > 2 - Math.floor(oct / 2.6)) return '';
  if (y <= -4 && z >= 0 && z <= 1 && ax <= 3) return ax === 0 && z === 1 ? 'E' : 'p';
  if (z === 2 - Math.floor(oct / 2.6) && (ax === 0 || ay === 0)) return 'l';
  return 'G';
});

/** Lancer: a white spearhead pointed at the fighter, violet fins, a red visor, a cyan thruster. */
export const LANCER = voxelModel([6, 7, 2], (x, y, z) => {
  const ax = A(x);
  const half = y < -2 ? (y + 7) * 0.5 : 2;
  if (y >= -7 && y <= 5 && ax <= half && z >= -1 && z <= (ax < 1 ? 1 : 0)) return y === -2 && z >= 0 ? 'E' : 'w';
  if (y >= 0 && y <= 6 && ax >= 3 && ax <= 3 + y * 0.5 && z === 0) return ax >= 2 + y * 0.5 ? 'U' : 'u';
  if (y >= 6 && y <= 7 && ax === 0 && z >= -1 && z <= 0) return 'c';
  return '';
});

/**
 * The Wraith, a dragon's head in cubes, its jaws hung open by `open` (0..1): dark armour with neon edges and veins, a
 * long snout, a heavy brow over each slanted burning eye, horns sweeping back, a furnace throat behind white-gold
 * teeth, and a neck of segments.
 */
export function wraithModel(open) {
  open = Math.round(open * 7) / 7;   // in sevenths, as the play art bakes it, so the drawn jaw is the hit jaw
  // Built from its side profile: the snout points down the screen (-y) at the fighter and the crown faces the camera
  // (+z). As it opens its jaws it lunges: the head runs forward on its stretching neck, the lower jaw swings down on
  // its hinge under the eye, the upper lifts a little.
  const th = 0.95 * open, c = Math.cos(th), s = Math.sin(th);
  const lift = 0.1 * open, cl = Math.cos(lift), sl = Math.sin(lift);
  const off = LUNGE[0] - LUNGE[1] * open;   // where the head sits along y
  return voxelModel([16, 21, 18], (x, y0, z) => {
    const ax = A(x), y = y0 - off;
    // The lower jaw, in its own frame: u along it from the hinge (y -1, z -1), v up from its floor; separate teeth.
    { const dy = y + 1, dz = z + 1, u = -c * dy - s * dz, v = -s * dy + c * dz;
      const lw = 4 - u * 0.13, lu = Math.round(u), lv = Math.round(v);
      if (u >= 0.5 && u <= 12.5 && ax <= lw) {
        if (v >= -3 + u * 0.1 && v <= 0.5) return lv === 0 && ax < lw - 1 ? 'R' : v < -2 + u * 0.1 && ax > lw - 1.2 ? 'n' : 'k';
        if ((lv === 1 || (lv === 2 && open > 0.2)) && lu >= 2 && lu <= 12 && lu % 3 === 0 && ax > lw - 1.6) return 'T';
        if (lv === 3 && lu === 3 && ax > lw - 1.6 && open > 0.4) return 'T';
      } }
    // The upper jaw, lifted a little about the same hinge: the long snout with its nostrils, teeth on its lip.
    { const dy = y + 1, dz = z + 1, u = -cl * dy + sl * dz, w = sl * dy + cl * dz;   // u along, w up
      const lu = Math.round(u), lw2 = Math.round(w);
      if (u >= 0.5 && u <= 14.5) {
        const top = u > 11 ? 3.2 : 3.2 + (11 - u) * 0.3, hw = 2.6 + (14.5 - u) * 0.14;
        if (ax <= hw && w >= 0.5 && w <= top) {
          if (lw2 === Math.round(top)) return lu >= 13 && ax === 1 ? 'c' : ax > hw - 1 ? 'n' : 'k';   // nostrils, neon edges
          return lw2 === 1 && ax < hw - 1 ? 'R' : 'k';   // the roof of the mouth, lit by the furnace
        }
        if ((lw2 === 0 || (lw2 === -1 && open > 0.2)) && lu >= 2 && lu <= 14 && (lu + 1) % 3 === 0 && ax > hw - 1.6 && ax <= hw) return 'T';
        if (lw2 === -2 && (lu === 5 || lu === 11) && ax > hw - 1.6 && ax <= hw && open > 0.4) return 'T';   // fangs
      } }
    // The throat: the furnace burning between the jaws at their hinge.
    if (y >= -3 && y <= -1 && ax <= 2 && z >= -1 - Math.round((-1 - y) * s * 2) && z <= 0) return ax === 0 && y === -2 ? 'W' : 'J';
    // The skull: deep, broad behind the eyes, veins along the crown.
    if (y >= -2 && y <= 5 && z >= -2) {
      const hw = y > 3 ? 4.5 : 5.5, top = y <= 1 ? 7 : 7 - (y - 1) * 0.6, ztop = top - (ax > 3 ? ax - 3 : 0) * 0.7;
      if (ax <= hw && z <= ztop) {
        // The eyes: big and slanted, set in the skull's front corners so they glare forward and to the side,
        // white-hot at the centre.
        if (ax >= hw - 1 && y <= 1 && z >= 2 + (y + 2) * 0.7 - 0.5 && z <= 4.5 + (y + 2) * 0.4) return ax === 5 && y === -1 && z === 3 ? 'P' : 'E';
        if (y === -2 && ax >= 3 && z >= 2 && z <= 4 - (ax === 3 ? 1 : 0)) return ax === 4 && z === 3 ? 'P' : 'E';
        if (z >= ztop - 1 && (ax === 0 || (ax === 2 && (y + 20) % 2 === 0))) return 'v';
        return 'k';
      }
    }
    // A heavy brow over each eye, jutting forward in a scowl, dipping to the middle, a neon edge along it.
    if (y >= -3 && y <= 1 && ax >= 2 && ax <= 7 && z === 6 + (ax >= 4 ? 1 : 0) - (y === -3 ? 1 : 0)) return ax >= 6 ? 'n' : 'k';
    // Horns: from above the brows, sweeping back, out and up, neon toward the tips.
    if (y >= 1 && y <= 9) {
      const t = (y - 1) / 8, cx = 4 + t * 9, cz = 7 + t * t * 2.5;
      if (A(ax - cx) <= 1.7 - t * 1.1 && A(z - cz) <= 1.7 - t * 1.1) return t > 0.6 ? 'n' : 'k';
    }
    // Spikes behind the jaws' hinge, swept back.
    if (y >= 0 && y <= 7 && z >= -2 && z <= -1 && ax >= 5 && ax <= 5 + y * 0.6 && ax >= 5 + (y - 2) * 0.6) return y >= 5 ? 'n' : 'k';
    // The neck: from its root (fixed, behind the skull) to the head, segments of armour curving down and away,
    // a magenta spine with spikes along its top.
    if (y0 >= off + 5 && y0 <= NECK) {
      const t = (y0 - off - 5) / Math.max(1, NECK - off - 5), seg = Math.floor(t * 4 + 0.001), ring = (t * 4) % 1 > 0.8;
      const hw = 3 - (ring ? 0.8 : 0), zc = 1 - t * 7, r = ring ? 1.8 : 2.4;
      if (ax <= hw && A(z - zc) <= r) return Math.round(z - zc) === Math.round(r) && ax === 0 ? 'v' : 'k';
      if (ax === 0 && !ring && seg < 4 && Math.round(z - zc) === Math.round(r) + 1 && (y0 - off) % 2 === 0) return 'v';
    }
    return '';
  });
}
/** The head's place along y, shut and how far it lunges wide open (cubes); the neck's root. Tuned so the hit
 *  frame's reach per mood stays the old Wraith's (hunt 144, lock 192, strike 220 px below its centre). */
const LUNGE = [0.8, 11.5], NECK = 12;
/** Points on the Wraith with its jaws open by `open`, in its cube units: the middle of an eye on a side (-1 or 1),
 *  the furnace in its throat, and the bite (between the jaws, halfway along them). */
export function wraithSpots(open) {
  const off = LUNGE[0] - LUNGE[1] * open, h = 0.95 * open / 2;
  return {
    eye: (side) => [side * 5.2, off - 1, 3.5],
    throat: [0, off - 2.5, -0.5],
    bite: [0, off - 1 - 7 * Math.cos(h), -1 - 7 * Math.sin(h)],
  };
}

/** The Wraith's jaw by mood. */
export const WRAITH_OPEN = { hunt: 0.35, lock: 0.7, strike: 1, hurt: 0.15, feed: 1 };
const wraiths = new Map();
/** A model by kind (the Wraith's by mood, or by a jaw opening given as a number). */
export function modelFor(kind, mood = 'hunt') {
  if (kind !== 'wraith') return kind === 'core' ? FIGHTER_CORE : MODELS[kind];
  const open = typeof mood === 'number' ? mood : WRAITH_OPEN[mood] ?? 0.35;
  if (!wraiths.has(open)) wraiths.set(open, wraithModel(open));
  return wraiths.get(open);
}
export const MODELS = { fighter: FIGHTER, stalker: STALKER, husk: HUSK, lancer: LANCER };

/** Px per cube in play, and the camera's distance in cubes. */
export const SCALE = { fighter: 7, wraith: 9, stalker: 7.3, husk: 9.9, lancer: 9 };
export const DIST = { fighter: 40, wraith: 60, stalker: 34, husk: 30, lancer: 32 };

/** A tilt step (-3..3) as a pose: divers turn toward where they fly and bank into it, showing a side; the fighter
 *  banks only; the Wraith, heavy, leans a little and holds its face up to the camera. */
export function poseFor(kind, step) {
  if (kind === 'fighter' || kind === 'core') return { roll: step * 0.24 };
  if (kind === 'wraith') { const q = Math.sign(step); return { pitch: -0.45, yaw: q * 0.12, roll: q * 0.2 }; }
  return { yaw: step * 0.2, roll: step * 0.3 };
}
