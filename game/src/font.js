// The lettering: a neon pixel face of our own, 5 x 7 cells a letter. Pure (no DOM).

// Each glyph: its seven rows of cells, '1' lit. Upper case, except the small multiplier x.
const G = {
  A: '01110 10001 10001 11111 10001 10001 10001', B: '11110 10001 10001 11110 10001 10001 11110',
  C: '01111 10000 10000 10000 10000 10000 01111', D: '11110 10001 10001 10001 10001 10001 11110',
  E: '11111 10000 10000 11110 10000 10000 11111', F: '11111 10000 10000 11110 10000 10000 10000',
  G: '01111 10000 10000 10011 10001 10001 01111', H: '10001 10001 10001 11111 10001 10001 10001',
  I: '111 010 010 010 010 010 111', J: '00111 00010 00010 00010 00010 10010 01100',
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
  x: '0000 0000 1001 1001 0110 1001 1001', '+': '00000 00100 00100 11111 00100 00100 00000',
  '-': '000 000 000 111 000 000 000', '!': '1 1 1 1 1 0 1', '.': '0 0 0 0 0 0 1', ',': '00 00 00 00 00 01 10',
  ':': '0 0 1 0 0 1 0', '/': '00001 00010 00010 00100 01000 01000 10000', "'": '1 1 0 0 0 0 0',
  '?': '01110 10001 00001 00110 00100 00000 00100', '%': '11001 11010 00010 00100 01000 01011 10011',
  '·': '0 0 0 1 0 0 0', '←': '00000 00100 01000 11111 01000 00100 00000', '→': '00000 00100 00010 11111 00010 00100 00000',
  '↓': '00100 00100 00100 10101 01110 00100 00000', ' ': '00 00 00 00 00 00 00',
};
const ROWS = Object.fromEntries(Object.entries(G).map(([k, v]) => [k, v.split(' ')]));
/** The rows of a character's cells. */
export function glyph(ch) {
  const c = ch === 'x' ? 'x' : ch.toUpperCase();
  return ROWS[c] ?? ROWS['?'];
}

/** The type's measures for a size (cap height in px) and width (stretch): a cell's height and width. */
export function metrics(size, weight = 0.2, wide = 1.2) {
  const u = size / 7;
  return { u, ux: u * wide * 0.95, stroke: u };
}

/** The width in px of a line of text, from the first cell's outer edge to the last's. */
export function textWidth(text, size, weight = 0.2, wide = 1.2) {
  const m = metrics(size, weight, wide);
  let n = -1;
  for (const ch of String(text)) n += glyph(ch)[0].length + 1;
  return Math.max(0, n) * m.ux;
}

/** The largest size, up to `size`, at which a line of text fits in `room` px. */
export function fitSize(text, size, room, weight = 0.2, wide = 1.2) {
  return Math.min(size, (size * room) / textWidth(text, size, weight, wide));
}

/** The box a line of text fills when drawn at (x, y) with an alignment: {x0, y0, x1, y1}, its outline included. */
export function textBox(text, x, y, size, align = 'left', weight = 0.2, wide = 1.2) {
  const w = textWidth(text, size, weight, wide);
  const left = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  const pad = Math.max(1.5, size * 0.07) + size * weight * 0.5;
  return { x0: left - pad, y0: y - size / 2 - pad, x1: left + w + pad, y1: y + size / 2 + pad };
}
