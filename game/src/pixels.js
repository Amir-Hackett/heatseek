// Pixels: the fire, the pickups and every letter as small grids of cells, plus the hit test between any two framed
// shapes (these cells, or a voxel model's drawn silhouette). Pure (no DOM).

/** The whole palette: flat, fully saturated arcade colours. */
export const INK = {
  W: '#ffffff', C: '#22f2ff', B: '#2a5bff', M: '#ff2bd6', Y: '#ffe41a',
  R: '#ff2a3a', G: '#36ff5a', O: '#ff8a1a', K: '#0b0b1e', P: '#9a3bff',
};

// The ships are voxel models (voxels.js). Here: the fire and the pickups, still drawn as flat cells.
const BOLT = ['W', 'W', 'W', 'W'];
// Friend and foe never share a shape: enemy plasma is a red spike pointing down, acid a fat green drop; a heat cell
// is a hollow gold ring, larger than both, that drifts toward the fighter.
const PLASMA = ['.R.', 'RWR', 'RWR', 'RWR', '.W.'];
const ACID = ['..G..', '.GGG.', 'GGWGG', 'GGGGG', '.GGG.'];
const CELL = ['.YYYY.', 'YY..YY', 'Y.WW.Y', 'Y.WW.Y', 'YY..YY', '.YYYY.'];
const HEAVY = ['OO', 'WW', 'WW', 'WW', 'OO'];
const DOT = ['W'];

/** Build a sprite from rows of colour letters ('.' is empty) at a cell size, with its hit rectangles. */
export function makeSprite(rows, cell) {
  return frameOf(rows, cell);
}

function frameOf(rows, cell) {
  const w = rows[0].length * cell;
  const h = rows.length * cell;
  const rects = [];
  rows.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      if (row[c] === '.') continue;
      let e = c;
      while (e + 1 < row.length && row[e + 1] !== '.') e++;
      rects.push([c * cell - w / 2, r * cell - h / 2, (e + 1) * cell - w / 2, (r + 1) * cell - h / 2]);
      c = e;
    }
  });
  return { rows, cell, w, h, rects };
}

export const SPRITES = {
  bolt: makeSprite(BOLT, 5),
  heavy: makeSprite(HEAVY, 5),
  plasma: makeSprite(PLASMA, 5),
  acid: makeSprite(ACID, 4),
  cell: makeSprite(CELL, 5),
  dot: makeSprite(DOT, 1),
};

/** The sprite of a piece of alien fire. */
export function hazardSprite(h) {
  return h.kind === 'drip' ? SPRITES.acid : SPRITES.plasma;
}

/**
 * The gap between two sprites placed at (ax, ay) and (bx, by): the distance between their nearest cells, or,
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

// The pixel font: 5 x 7 cells per letter, our own lettering. Lower-case x is the small multiplier x.
const GLYPHS = {
  A: '01110 10001 10001 11111 10001 10001 10001', B: '11110 10001 10001 11110 10001 10001 11110',
  C: '01111 10000 10000 10000 10000 10000 01111', D: '11110 10001 10001 10001 10001 10001 11110',
  E: '11111 10000 10000 11110 10000 10000 11111', F: '11111 10000 10000 11110 10000 10000 10000',
  G: '01111 10000 10000 10011 10001 10001 01111', H: '10001 10001 10001 11111 10001 10001 10001',
  I: '11111 00100 00100 00100 00100 00100 11111', J: '00111 00010 00010 00010 00010 10010 01100',
  K: '10001 10010 10100 11000 10100 10010 10001', L: '10000 10000 10000 10000 10000 10000 11111',
  M: '10001 11011 10101 10101 10001 10001 10001', N: '10001 11001 10101 10011 10001 10001 10001',
  O: '01110 10001 10001 10001 10001 10001 01110', P: '11110 10001 10001 11110 10000 10000 10000',
  Q: '01110 10001 10001 10001 10101 10010 01101', R: '11110 10001 10001 11110 10100 10010 10001',
  S: '01111 10000 10000 01110 00001 00001 11110', T: '11111 00100 00100 00100 00100 00100 00100',
  U: '10001 10001 10001 10001 10001 10001 01110', V: '10001 10001 10001 10001 10001 01010 00100',
  W: '10001 10001 10001 10101 10101 10101 01010', X: '10001 10001 01010 00100 01010 10001 10001',
  Y: '10001 10001 01010 00100 00100 00100 00100', Z: '11111 00001 00010 00100 01000 10000 11111',
  0: '01110 10011 10101 10101 11001 10001 01110', 1: '00100 01100 00100 00100 00100 00100 01110',
  2: '01110 10001 00001 00110 01000 10000 11111', 3: '11110 00001 00001 01110 00001 00001 11110',
  4: '00010 00110 01010 10010 11111 00010 00010', 5: '11111 10000 11110 00001 00001 10001 01110',
  6: '00110 01000 10000 11110 10001 10001 01110', 7: '11111 00001 00010 00100 01000 01000 01000',
  8: '01110 10001 10001 01110 10001 10001 01110', 9: '01110 10001 10001 01111 00001 00010 01100',
  x: '00000 00000 10001 01010 00100 01010 10001', '+': '00000 00100 00100 11111 00100 00100 00000',
  '-': '00000 00000 00000 11111 00000 00000 00000', '!': '00100 00100 00100 00100 00100 00000 00100',
  '.': '00000 00000 00000 00000 00000 00000 00100', ',': '00000 00000 00000 00000 00000 00100 01000',
  ':': '00000 00100 00000 00000 00000 00100 00000', '/': '00001 00010 00010 00100 01000 01000 10000',
  "'": '00100 00100 01000 00000 00000 00000 00000', '?': '01110 10001 00001 00110 00100 00000 00100',
  '%': '11001 11010 00010 00100 01000 01011 10011', '·': '00000 00000 00000 00100 00000 00000 00000',
  '←': '00000 00100 01000 11111 01000 00100 00000', '→': '00000 00100 00010 11111 00010 00100 00000',
  '↓': '00100 00100 00100 10101 01110 00100 00000', '*': '00000 10101 01110 11111 01110 10101 00000',
};
export const FONT = Object.fromEntries(Object.entries(GLYPHS).map(([k, v]) => [k, v.split(' ')]));

/** Text as cell rows (7 high): each '1' is a lit cell. Upper-case except the multiplier x. `spacing` empty columns
 *  go between letters (bold type takes 2: its strokes grow one cell right into the first). */
export function textRows(text, spacing = 1) {
  const s = String(text).replace(/[a-wyz]/g, (c) => c.toUpperCase());
  const rows = ['', '', '', '', '', '', ''];
  const gap = '0'.repeat(spacing);
  for (const ch of s) {
    const g = ch === ' ' ? ['000', '000', '000', '000', '000', '000', '000'] : FONT[ch] || FONT['?'];
    for (let r = 0; r < 7; r++) rows[r] += g[r] + gap;
  }
  return rows.map((r) => r.slice(0, -spacing));
}
