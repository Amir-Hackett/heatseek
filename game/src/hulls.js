// Hulls: every ship as smooth outlines: the same outlines the art fills and the hit test reads, so a hit is exactly
// what is drawn. Pure (no DOM). Outlines are written as control points (half of a symmetric shape, mirrored) and
// smoothed by corner cutting; a point with a third value 1 stays a sharp corner (a fang, a horn, a wingtip). The shape
// helpers (smooth, mirror, sym, flip, fang) are at the end of the file.

// ---- The Wraith: a face. Units: about 300 wide and 280 tall, centred on the bridge of its nose. ----

/** Its moods: how wide the jaw hangs (0 shut .. 1 wide) and how low the brow sits over the eyes. */
export const WRAITH_MOODS = {
  hunt: { open: 0.35, squint: 0 },
  lock: { open: 0.7, squint: 5 },
  strike: { open: 1, squint: -3 },
  hurt: { open: 0.15, squint: 10 },
  feed: { open: 0.9, squint: 8 },
};

/** The mood a Wraith wears now: hunting as it comes, locked on, striking, hurt when hit, feeding when it has struck. */
export function wraithMood(w) {
  if (!w) return 'hunt';
  if (w.fed > 0) return 'feed';
  if (w.flash > 0) return 'hurt';
  if (w.state === 'lock') return 'lock';
  if (w.state === 'strike') return 'strike';
  return 'hunt';
}

/** The Wraith's parts for a mood: head, the open mouth (maw), lower jaw, and the fangs top and bottom. */
export function wraithParts(mood = 'hunt') {
  const open = (WRAITH_MOODS[mood] ?? WRAITH_MOODS.hunt).open;
  const drop = 34 * open;
  const head = sym([
    [0, -100, 1], [14, -80], [44, -90], [92, -112], [150, -104, 1], [106, -86], [100, -64], [140, -22, 1], [104, -8],
    [88, 18], [64, 42], [34, 54], [0, 58],
  ]);
  const maw = sym([[0, 36], [50, 36], [70, 52 + drop * 0.4], [58, 70 + drop], [0, 78 + drop]], 2);
  const jaw = sym([
    [0, 80 + drop], [46, 72 + drop], [72, 50 + drop * 0.6], [84, 26], [98, 34], [94, 72 + drop * 0.8],
    [62, 108 + drop], [26, 124 + drop], [0, 130 + drop, 1],
  ]);
  const upper = [];
  for (const [x, len, w] of [[42, 44, 15], [24, 22, 10], [8, 16, 8]]) {
    for (const s of [-1, 1]) upper.push(fang(s * x - w / 2, s * x + w / 2, 50, s * (x - 2), 50 + len * (0.7 + 0.3 * open)));
  }
  const lower = [];
  for (const [x, len, w] of [[56, 34, 14], [32, 20, 10], [14, 14, 8]]) {
    const y = 76 + drop - (x > 50 ? 8 : 2);
    for (const s of [-1, 1]) lower.push(fang(s * x - w / 2, s * x + w / 2, y, s * (x - 1), y - len * (0.7 + 0.3 * open)));
  }
  return { head, maw, jaw, upper, lower, drop };
}

/** The right eye (the left mirrors it): a long slanted blade, inner corner low, aimed down at its prey. */
export const WRAITH_EYE = smooth([[10, -14, 1], [40, -38], [96, -60, 1], [74, -24], [38, -6]], 3);
/** The brow over each eye: a heavy ridge angled down to the middle, the scowl. */
export const WRAITH_BROW = smooth([[2, -28, 1], [52, -60], [104, -80, 1], [108, -62], [56, -46], [12, -18, 1]], 2);
/** Where each pupil rests (right eye), and how far it may travel toward its prey. */
export const WRAITH_PUPIL = { x: 50, y: -32, reach: 14 };
/** The raised plate on each cheek. */
export const WRAITH_CHEEK = smooth([[64, -12, 1], [118, -18, 1], [100, 10], [72, 24, 1]], 2);

// ---- The fighter: a sharp dart with swept wings and twin engines, its nose up the screen. ----
export const FIGHTER_HULL = sym([[0, -70, 1], [9, -50], [13, -24], [18, -10], [68, 22, 1], [66, 34, 1], [34, 28], [26, 46, 1], [12, 48], [0, 42]], 3);
/** The core of the fuselage, where the spine light burns: fire must touch it to cost a shield (a graze of a wing or
 *  the nose is forgiven). */
export const FIGHTER_CORE = sym([[0, -44, 1], [11, -30], [16, -10], [20, 10], [20, 40, 1], [0, 40]], 3);
export const FIGHTER_CANOPY = sym([[0, -46], [6, -36], [6, -18], [0, -12]], 3);

// ---- The horde. Each faces down the screen, at the fighter. ----

/** Stalker: a red manta, wings swept back, a forked tail, one great eye over a thin grin of teeth. */
export const STALKER = {
  hull: sym([[0, -30], [10, -44], [18, -64, 1], [20, -38], [26, -22], [48, -30], [80, -46, 1], [66, -14], [42, 12], [24, 30], [10, 42], [0, 46, 1]], 3),
  eyes: [{ x: 0, y: 14, poly: smooth([[-20, 14, 1], [-8, 2], [8, 2], [20, 14, 1], [8, 24], [-8, 24]], 2), reach: 6 }],
  seams: [[[22, -14], [62, -22]], [[-22, -14], [-62, -22]], [[18, 4], [46, -2]], [[-18, 4], [-46, -2]]],
};

/** Husk: a squat armoured pod, plated shell, a magenta slit eye with a white pupil, a jagged mouth that drips. */
export const HUSK = {
  hull: sym([[0, -54], [32, -50], [56, -30], [62, 0], [54, 28], [32, 48], [12, 56], [0, 58]], 3),
  eyes: [{ x: 0, y: 4, poly: smooth([[-42, 6, 1], [-20, -6], [20, -6], [42, 6, 1], [20, 14], [-20, 14]], 2), reach: 18 }],
  mouth: smooth([[-30, 30, 1], [-18, 36], [-8, 30], [0, 38], [8, 30], [18, 36], [30, 30, 1], [18, 46], [-18, 46]], 1),
  plates: [[[-50, -22], [50, -22]], [[-30, -48], [-40, -24]], [[30, -48], [40, -24]], [[0, -54], [0, -22]]],
};

/** Lancer: a white spearhead pointed at the fighter, swept violet fins, a red visor with a burning pupil. */
export const LANCER = {
  hull: sym([[0, -46], [12, -42], [18, -16], [20, 8], [14, 36], [0, 66, 1]], 3),
  fins: smooth(mirror([[0, -30], [20, -30], [56, -58, 1], [46, -20], [20, 10], [0, 10]]), 2),
  eyes: [{ x: 0, y: 2, poly: smooth([[-17, -4, 1], [17, -4, 1], [13, 8, 1], [-13, 8, 1]], 1), reach: 10 }],
};

export const ALIENS = { stalker: STALKER, husk: HUSK, lancer: LANCER };

/** Px per unit in play: the fighter about 120 px wide (its hit core about 36), each alien about 130, the Wraith 340. */
export const SCALE = { fighter: 0.88, wraith: 1.13, stalker: 0.76, husk: 0.98, lancer: 1.06 };
/** A tilt step's turn in radians: divers bank into their swoop up to 3 steps; the Wraith leans a little. */
export const TILT = { alien: 0.2, wraith: 0.05, fighter: 0.06 };

/** The outlines that make up a ship's silhouette, in units (the fighter's hit silhouette is its core only). */
export function outlinesOf(kind, mood = 'hunt') {
  if (kind === 'fighter') return [FIGHTER_CORE];
  if (kind === 'fighter-whole') return [FIGHTER_HULL];
  if (kind === 'wraith') {
    const P = wraithParts(mood);
    return [P.jaw, P.maw, ...P.lower, ...P.upper, P.head, WRAITH_CHEEK, flip(WRAITH_CHEEK)];
  }
  const a = ALIENS[kind];
  return kind === 'lancer' ? [a.fins, a.hull] : [a.hull];
}

/** An outline placed: turned by `angle` and scaled by `s` (px per unit). */
export function placed(poly, angle, s) {
  const c = Math.cos(angle), n = Math.sin(angle);
  return poly.map(([x, y]) => [(x * c - y * n) * s, (x * n + y * c) * s]);
}

/** The hit cells of a set of outlines (px, about the origin) on a grid of `grid` px: a cell is solid when its centre
 *  is inside any outline. Merged into rectangles, the shape maskGap tests. */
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

const frames = new Map();

/** The turn of a ship at a tilt step, in radians. */
export function turnOf(kind, step) {
  return step * (kind === 'wraith' ? TILT.wraith : kind.startsWith('fighter') ? TILT.fighter : TILT.alien);
}

/** The hit frame of a ship at a tilt step (and, for the Wraith, a mood): exactly the outlines the art fills. */
export function hitFrame(kind, step = 0, mood = 'hunt') {
  const k = `${kind}${step}${kind === 'wraith' ? mood : ''}`;
  let f = frames.get(k);
  if (!f) {
    const s = SCALE[kind.startsWith('fighter') ? 'fighter' : kind];
    f = rasterize(outlinesOf(kind, mood).map((p) => placed(p, turnOf(kind, step), s)));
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
/** Enemy plasma: a red spike pointing down. Acid: a fat drop. The fighter's bolts: slim capsules. */
export const FIRE = {
  bolt: capsule(6, 22),
  heavy: capsule(10, 28),
  plasma: smooth([[0, -16, 1], [7, -2], [5, 8], [0, 14, 1], [-5, 8], [-7, -2]], 2),
  acid: smooth([[0, -14, 1], [8, 0], [9, 7], [0, 13], [-9, 7], [-8, 0]], 3),
  dot: capsule(1, 1),
};
export const SPRITES = Object.fromEntries(Object.entries(FIRE).map(([k, p]) => [k, rasterize([p], 1)]));

/** The shape of a piece of alien fire. */
export function hazardSprite(h) {
  return h.kind === 'drip' ? SPRITES.acid : SPRITES.plasma;
}

/**
 * The gap between two framed shapes placed at (ax, ay) and (bx, by): the distance between their nearest cells, or,
 * when cells overlap or touch, zero or less. A hit is a gap of 0 or less.
 */
export function maskGap(a, ax, ay, b, bx, by, limit = Infinity) {
  // Far apart: the gap between the frames' boxes is a lower bound and is enough to answer.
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

// ---- Shape helpers (function declarations, so the outlines above can use them as the module loads). ----

/** Corner cutting (Chaikin), keeping sharp points: a few rounds turn a control polygon into a smooth outline. */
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

/** A symmetric outline from its right half (listed from the top of the centre line round to its bottom). */
export function mirror(half) {
  return [...half, ...half.slice(1, -1).reverse().map(([x, y, s]) => [-x, y, s])];
}

/** A smooth symmetric outline from its right half. */
function sym(half, rounds = 3) {
  return smooth(mirror(half), rounds);
}

/** The left-hand twin of a right-hand part. */
export function flip(poly) {
  return poly.map(([x, y]) => [-x, y]);
}

/** A fang from a base (x0..x1 at y) to its tip: a sharp, slightly curved triangle. */
function fang(x0, x1, y, tx, ty) {
  return smooth([[x0, y], [(x0 + tx) / 2 + (x1 - x0) * 0.15, (y + ty) / 2], [tx, ty, 1], [x1, y]], 2);
}
