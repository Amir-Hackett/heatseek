// Pixels: every sprite and letter as a small grid of cells, plus the hit geometry of those same cells.
// Pure (no DOM): the run tests hits against exactly the cells the renderer draws.

/** The whole palette: flat, fully saturated arcade colours. */
export const INK = {
  W: '#ffffff', C: '#22f2ff', B: '#2a5bff', M: '#ff2bd6', Y: '#ffe41a',
  R: '#ff2a3a', G: '#36ff5a', O: '#ff8a1a', K: '#0b0b1e', P: '#9a3bff',
};

// The fighter, nose up. Cyan hull, white spine, yellow canopy, blue swept wings, magenta wingtips and engines.
const SHIP = [
  '......W......',
  '.....CWC.....',
  '.....CWC.....',
  '....CCYCC....',
  '....CYYYC....',
  '...BCCYCCB...',
  '..BBCCCCCBB..',
  '.BBBCCWCCBBB.',
  'BBB.CCWCC.BBB',
  'BM..CCCCC..MB',
  'M...CMMMC...M',
  '.....M.M.....',
];
// Stalker: a red manta-winged hunter with one yellow eye and a forked tail. Weaves down, spitting plasma.
const STALKER = [
  'R...........R',
  'RR....O....RR',
  'RRR..OOO..RRR',
  '.RRRROYORRRR.',
  '..RRRYWYRRR..',
  '...RRYKYRR...',
  '....RRYRR....',
  '.....R.R.....',
  '....R...R....',
];
// Husk: a green armoured shell around a magenta core and a white eye, acid tendrils hanging below.
const HUSK = [
  '....GGGGG....',
  '..GGMMMMMGG..',
  '.GMMMWWWMMMG.',
  'GGMMWWKWWMMGG',
  'GMMMMWWWMMMMG',
  '.GGMMMMMMMGG.',
  '..GG.GMG.GG..',
  '..G..G.G..G..',
  '..G..G.G..G..',
  '.....G.G.....',
];
// Lancer: a white spearhead with swept violet fins and a red visor slit, pointed down at the fighter. Lunges.
const LANCER = [
  'P....W....P',
  'PP..WWW..PP',
  '.PPWWWWWPP.',
  '..PWWWWWP..',
  '.PWRRRRRWP.',
  'P..WWRWW..P',
  '...WWWWW...',
  '....WWW....',
  '....WCW....',
  '....WCW....',
  '.....C.....',
];
const BOLT = ['W', 'W', 'W', 'W'];
const PLASMA = ['.R.', 'RWR', 'RWR', '.R.'];
const ACID = ['.G.', 'GGG', 'GWG', '.G.'];
const CELL = ['..Y..', '.YWY.', 'YWWWY', '.YWY.', '..Y..'];
const DOT = ['W'];

/** Tilt frames for divers, in degrees: index 3 is level. */
export const TURNS = [-36, -24, -12, 0, 12, 24, 36];

/** Build a sprite from rows of colour letters ('.' is empty) at a cell size, with its hit rectangles. */
export function makeSprite(rows, cell, turns = [0]) {
  const frames = turns.map((deg) => frameOf(deg ? turnRows(rows, deg) : rows, cell));
  return { rows, cell, frames, ...frames[turns.indexOf(0)] };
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

/** Scale2x: double a grid, rounding off stair-steps on diagonals instead of copying blocks. */
function scale2x(rows) {
  const h = rows.length, w = rows[0].length;
  const at = (r, c) => (r < 0 || r >= h || c < 0 || c >= w ? rows[Math.max(0, Math.min(h - 1, r))][Math.max(0, Math.min(w - 1, c))] : rows[r][c]);
  const out = [];
  for (let r = 0; r < h; r++) {
    let top = '', bot = '';
    for (let c = 0; c < w; c++) {
      const p = rows[r][c], A = at(r - 1, c), B = at(r, c + 1), C = at(r, c - 1), D = at(r + 1, c);
      const flat = A === D || C === B;
      top += !flat && C === A ? C : p;
      top += !flat && A === B ? B : p;
      bot += !flat && D === C ? C : p;
      bot += !flat && B === D ? D : p;
    }
    out.push(top, bot);
  }
  return out;
}

/**
 * Turn a grid by an angle, the way old cabinets stored pre-rotated sprites: the grid is first enlarged 8x with
 * Scale2x (so thin wings and diagonals stay joined), then each turned cell takes the colour under its centre.
 */
function turnRows(rows, deg) {
  const a = (deg * Math.PI) / 180;
  const sw = rows[0].length;
  const sh = rows.length;
  const big = scale2x(scale2x(scale2x(rows)));
  const n = Math.ceil(Math.hypot(sw, sh));
  const out = [];
  for (let j = 0; j < n; j++) {
    let line = '';
    for (let i = 0; i < n; i++) {
      const u = i + 0.5 - n / 2;
      const v = j + 0.5 - n / 2;
      const su = Math.floor((u * Math.cos(a) + v * Math.sin(a) + sw / 2) * 8);
      const sv = Math.floor((-u * Math.sin(a) + v * Math.cos(a) + sh / 2) * 8);
      line += su >= 0 && su < sw * 8 && sv >= 0 && sv < sh * 8 ? big[sv][su] : '.';
    }
    out.push(line);
  }
  // Trim empty border rows and columns so the frame stays tight.
  let top = 0, bot = n - 1, left = n, right = 0;
  while (top < n && !/[^.]/.test(out[top])) top++;
  while (bot > top && !/[^.]/.test(out[bot])) bot--;
  for (let j = top; j <= bot; j++) {
    const m = out[j].search(/[^.]/);
    if (m >= 0) { left = Math.min(left, m); right = Math.max(right, out[j].length - 1 - out[j].split('').reverse().join('').search(/[^.]/)); }
  }
  const half = Math.max(n / 2 - left, right + 1 - n / 2);
  const halfV = Math.max(n / 2 - top, bot + 1 - n / 2);
  const l = Math.floor(n / 2 - half), r = Math.ceil(n / 2 + half);
  const t = Math.floor(n / 2 - halfV), b = Math.ceil(n / 2 + halfV);
  return out.slice(t, b).map((s) => s.slice(l, r));
}

export const SPRITES = {
  ship: makeSprite(SHIP, 7),
  stalker: makeSprite(STALKER, 7, TURNS),
  husk: makeSprite(HUSK, 7, TURNS),
  lancer: makeSprite(LANCER, 7, TURNS),
  bolt: makeSprite(BOLT, 5),
  plasma: makeSprite(PLASMA, 6),
  acid: makeSprite(ACID, 6),
  cell: makeSprite(CELL, 5),
  dot: makeSprite(DOT, 1),
};

/** The frame an alien shows now: its kind, turned by its tilt. */
export function alienFrame(e) {
  return SPRITES[e.kind].frames[(e.turn ?? 0) + 3];
}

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
