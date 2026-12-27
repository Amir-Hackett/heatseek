// The cast, drawn in code: Pip the octopus, the gulper anglerfish, the lantern jelly and the lunge eel.
// Colour code everywhere: pink and gold are Pip and the good things; acid lime is everything that hurts.
import { PIP, HUNTERS, SHOT, DROP, INK } from './rules.js';

export const PINK = '#ff3fa4';
export const GOLD = '#ffd23f';
export const LIME = '#c6ff2e';
export const TEAL = '#0d4f5c';

const sprites = new Map();
/** A soft round glow, rendered once and reused: drawn with 'lighter' so the sea lights up around it. */
export function glow(ctx, x, y, radius, color, alpha = 1) {
  const key = color;
  let s = sprites.get(key);
  if (!s) {
    s = document.createElement('canvas');
    s.width = s.height = 128;
    const g = s.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, color);
    grad.addColorStop(0.25, color + 'aa');
    grad.addColorStop(0.6, color + '33');
    grad.addColorStop(1, color + '00');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    sprites.set(key, s);
  }
  const prev = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha;
  ctx.drawImage(s, x - radius, y - radius, radius * 2, radius * 2);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = prev;
}

/** Pip: a pink octopus with big eyes that follow danger, a halo that grows with its glow, and arms that never stop. */
export function drawPip(ctx, x, y, o = {}) {
  const s = o.scale ?? 1;
  const t = o.t ?? 0;
  const g = o.glow ?? 0;
  const mood = o.mood ?? 'focus';
  if (o.blink && Math.floor(t * 14) % 2 === 0) ctx.globalAlpha = 0.35;
  const alpha = ctx.globalAlpha;
  const hx = x;
  const hy = y + PIP.headDy * s;
  const R = PIP.headR * s;

  glow(ctx, hx, hy + 6 * s, (58 + g * 15) * s, PINK, 0.45 + g * 0.06);
  if (g > 0) glow(ctx, hx, hy, (34 + g * 9) * s, GOLD, 0.12 + g * 0.05);
  ctx.globalAlpha = alpha;

  // Webbing between the arms fills the skirt circle the hit test uses.
  ctx.fillStyle = '#c4176f';
  ctx.beginPath();
  ctx.ellipse(x, y + (PIP.skirtDy - 4) * s, PIP.skirtR * 0.88 * s, PIP.skirtR * 0.8 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // Arms: six tapered, curling arms with suckers, inside the skirt circle. Outer arms first, darker.
  for (const i of [0, 5, 1, 4, 2, 3]) {
    const side = i - 2.5;
    const bx = x + side * 3.4 * s;
    const by = y + 8 * s;
    const dir = side / 2.5;
    const pts = [];
    for (let k = 0; k <= 12; k++) {
      const u = k / 12;
      const wave = Math.sin(t * 7 + i * 1.3 + u * 4) * 2 * s * u;
      pts.push([bx + dir * u * 7 * s + wave + dir * u * u * u * 2 * s, by + u * 27 * s - u * u * u * 7 * s, (8.6 - 6.8 * u) * s]);
    }
    const left = [];
    const right = [];
    for (let k = 0; k < pts.length; k++) {
      const a = pts[Math.max(0, k - 1)];
      const b = pts[Math.min(pts.length - 1, k + 1)];
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const n = Math.hypot(dx, dy) || 1;
      const w = pts[k][2] / 2;
      left.push([pts[k][0] - (dy / n) * w, pts[k][1] + (dx / n) * w]);
      right.push([pts[k][0] + (dy / n) * w, pts[k][1] - (dx / n) * w]);
    }
    ctx.fillStyle = Math.abs(side) > 2 ? '#b8126a' : Math.abs(side) > 1 ? '#d61b7e' : '#ee2f92';
    ctx.beginPath();
    ctx.moveTo(left[0][0], left[0][1]);
    for (const p of left) ctx.lineTo(p[0], p[1]);
    const tip = pts[pts.length - 1];
    ctx.arc(tip[0], tip[1], tip[2] / 2, 0, Math.PI * 2);
    for (let k = right.length - 1; k >= 0; k--) ctx.lineTo(right[k][0], right[k][1]);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffc0e2';
    for (const k of [4, 7, 10]) {
      ctx.beginPath();
      ctx.arc(pts[k][0], pts[k][1] + pts[k][2] * 0.18, pts[k][2] * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Head: one round bulb, drawn to PIP.headR.
  const grad = ctx.createRadialGradient(hx - R * 0.35, hy - R * 0.45, R * 0.1, hx, hy, R * 1.05);
  grad.addColorStop(0, '#ffc2e4');
  grad.addColorStop(0.45, '#ff4fae');
  grad.addColorStop(1, '#c0136f');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(hx, hy, R, R * 1.04, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2.5 * s;
  ctx.strokeStyle = '#ffe0f1';
  ctx.globalAlpha = alpha * 0.7;
  ctx.beginPath();
  ctx.ellipse(hx, hy, R - 1.5 * s, R * 1.04 - 1.5 * s, 0, Math.PI * 1.05, Math.PI * 1.6);
  ctx.stroke();
  ctx.globalAlpha = alpha;

  // Cheeks.
  ctx.fillStyle = 'rgba(255,120,190,0.75)';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(hx + side * R * 0.58, hy + R * 0.32, R * 0.17, R * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eyes: they look at what Pip is watching.
  const lx = Math.max(-1, Math.min(1, o.lookX ?? 0));
  const ly = Math.max(-1, Math.min(1, o.lookY ?? -1));
  for (const side of [-1, 1]) {
    const ex = hx + side * R * 0.38;
    const ey = hy - R * 0.12;
    if (mood === 'hurt') {
      ctx.strokeStyle = '#3a0626';
      ctx.lineWidth = 3.2 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ex - R * 0.18, ey - R * 0.14 * side * -1);
      ctx.lineTo(ex + R * 0.12 * side, ey);
      ctx.lineTo(ex - R * 0.18, ey + R * 0.14 * side * -1);
      ctx.stroke();
      continue;
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(ex, ey, R * 0.27, R * 0.31, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1b0a3a';
    ctx.beginPath();
    ctx.arc(ex + lx * R * 0.1, ey + ly * R * 0.12, R * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex + lx * R * 0.1 - R * 0.06, ey + ly * R * 0.12 - R * 0.07, R * 0.055, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mouth: a grin when glowing, a determined little line otherwise, an O when hurt.
  ctx.strokeStyle = '#4a0832';
  ctx.fillStyle = '#4a0832';
  ctx.lineWidth = 2.6 * s;
  ctx.lineCap = 'round';
  const my = hy + R * 0.42;
  ctx.beginPath();
  if (mood === 'hurt') {
    ctx.ellipse(hx, my + R * 0.04, R * 0.11, R * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (mood === 'happy') {
    ctx.arc(hx, my - R * 0.08, R * 0.2, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else {
    ctx.arc(hx, my - R * 0.2, R * 0.16, 0.3 * Math.PI, 0.7 * Math.PI);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** The ink cloud: a dark swirl with a pink rim that swallows sparks. */
export function drawInkCloud(ctx, x, y, k, t) {
  const R = INK.cloudR * (0.7 + 0.3 * Math.min(1, (1 - k) * 4 + 0.2));
  ctx.globalAlpha = Math.min(1, k * 1.6) * 0.85;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + t * 1.5;
    const px = x + Math.cos(a) * R * 0.55;
    const py = y + Math.sin(a) * R * 0.45;
    ctx.fillStyle = i % 2 ? '#2a0f55' : '#3a1470';
    ctx.beginPath();
    ctx.arc(px, py, R * 0.48, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  glow(ctx, x, y, R * 1.25, '#b44cff', 0.3 * k);
}

/** Gulper anglerfish, head on: a round dark body, glaring yellow eyes, a grin of needle teeth, a lime lure on a stalk. */
export function drawGulper(ctx, x, y, o = {}) {
  const r = (o.scale ?? 1) * HUNTERS.gulper.r;
  const t = o.t ?? 0;
  const dim = o.dim ?? 1;
  const bob = Math.sin(t * 3 + (o.seed ?? 0) * 9);
  // Lure: stalk from the crown arcing forward to a glowing bulb.
  const lx = x + r * 0.55 + bob * 3;
  const ly = y - r * 1.55;
  ctx.strokeStyle = '#1f7b83';
  ctx.lineWidth = r * 0.12;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.1, y - r * 0.85);
  ctx.quadraticCurveTo(x + r * 0.1, y - r * 1.9, lx, ly);
  ctx.stroke();
  glow(ctx, lx, ly, r * 1.3, LIME, 0.85);
  ctx.fillStyle = '#f4ffc0';
  ctx.beginPath();
  ctx.arc(lx, ly, r * 0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalAlpha = dim;
  // Fins.
  ctx.fillStyle = '#167080';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + side * r * 0.9, y - r * 0.2);
    ctx.lineTo(x + side * r * (1.55 + bob * 0.08), y - r * 0.55);
    ctx.lineTo(x + side * r * (1.45 - bob * 0.08), y + r * 0.35);
    ctx.closePath();
    ctx.fill();
  }
  // Body.
  const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r * 1.1);
  grad.addColorStop(0, '#2fa3a0');
  grad.addColorStop(0.6, '#13606c');
  grad.addColorStop(1, '#0a3343');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(x, y, r * 1.08, r, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = LIME;
  ctx.lineWidth = 2.2;
  ctx.globalAlpha = dim * 0.75;
  ctx.stroke();
  ctx.globalAlpha = dim;
  // Mouth with needle teeth.
  ctx.fillStyle = '#26000f';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.8, y + r * 0.08);
  ctx.quadraticCurveTo(x, y + r * 0.32, x + r * 0.8, y + r * 0.08);
  ctx.quadraticCurveTo(x, y + r * 1.05, x - r * 0.8, y + r * 0.08);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 6; i++) {
    const tx = x - r * 0.62 + (i / 5) * r * 1.24;
    const top = y + r * 0.13 + Math.abs(i - 2.5) * -0.04 * r + r * 0.08;
    ctx.beginPath();
    ctx.moveTo(tx - r * 0.08, top);
    ctx.lineTo(tx + r * 0.08, top);
    ctx.lineTo(tx, top + r * 0.26);
    ctx.fill();
  }
  for (let i = 0; i < 4; i++) {
    const tx = x - r * 0.4 + (i / 3) * r * 0.8;
    const bot = y + r * 0.72;
    ctx.beginPath();
    ctx.moveTo(tx - r * 0.07, bot);
    ctx.lineTo(tx + r * 0.07, bot);
    ctx.lineTo(tx, bot - r * 0.22);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Eyes stay bright even in the dark.
  for (const side of [-1, 1]) {
    const ex = x + side * r * 0.42;
    const ey = y - r * 0.38;
    glow(ctx, ex, ey, r * 0.55, '#fff04a', 0.35);
    ctx.fillStyle = '#fff04a';
    ctx.beginPath();
    ctx.arc(ex, ey, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#120012';
    ctx.beginPath();
    ctx.ellipse(ex + (o.lookX ?? 0) * r * 0.06, ey + r * 0.03, r * 0.07, r * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#05222a';
    ctx.lineWidth = r * 0.12;
    ctx.beginPath();
    ctx.moveTo(ex - side * r * 0.32, ey - r * 0.36);
    ctx.lineTo(ex + side * r * 0.22, ey - r * 0.16);
    ctx.stroke();
  }
  if (o.flash) flashOver(ctx, x, y, r);
}

/** Lantern jelly: a lime glass bell with sleepy, mean eyes and stinging threads. Two hits to pop. */
export function drawJelly(ctx, x, y, o = {}) {
  const r = (o.scale ?? 1) * HUNTERS.jelly.r;
  const t = o.t ?? 0;
  const pulse = 1 + Math.sin(t * 4 + (o.seed ?? 0) * 7) * 0.06;
  glow(ctx, x, y, r * 2.1, '#3dffb0', 0.35);
  ctx.strokeStyle = 'rgba(198,255,46,0.75)';
  ctx.lineWidth = 2.6;
  for (let i = 0; i < 5; i++) {
    const bx = x - r * 0.6 + i * r * 0.3;
    ctx.beginPath();
    ctx.moveTo(bx, y + r * 0.62);
    for (let k = 1; k <= 6; k++) ctx.lineTo(bx + Math.sin(t * 5 + i + k) * 5, y + r * 0.62 + k * r * 0.2);
    ctx.stroke();
  }
  const cracked = o.hp === 1;
  const grad = ctx.createRadialGradient(x, y - r * 0.4, r * 0.1, x, y, r * 1.1);
  grad.addColorStop(0, cracked ? '#fff9a0' : '#d8ffe9');
  grad.addColorStop(0.55, cracked ? '#d6e830' : '#3de8a8');
  grad.addColorStop(1, '#0d7a6a');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x - r * 1.05 * pulse, y + r * 0.62);
  ctx.bezierCurveTo(x - r * 1.15 * pulse, y - r * 1.38, x + r * 1.15 * pulse, y - r * 1.38, x + r * 1.05 * pulse, y + r * 0.62);
  for (let i = 4; i >= 0; i--) {
    const sx = x - r * 1.05 * pulse + (i / 4) * r * 2.1 * pulse;
    ctx.quadraticCurveTo(sx + r * 0.26, y + r * 0.95, sx, y + r * 0.62);
  }
  ctx.fill();
  // Eyes: half-lidded and cross.
  for (const side of [-1, 1]) {
    const ex = x + side * r * 0.38;
    const ey = y - r * 0.12;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(ex, ey, r * 0.22, r * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#103a2c';
    ctx.beginPath();
    ctx.arc(ex, ey + r * 0.05, r * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = cracked ? '#d6e830' : '#3de8a8';
    ctx.beginPath();
    ctx.ellipse(ex, ey - r * 0.12, r * 0.25, r * 0.13, side * -0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#0b4a3a';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(x, y + r * 0.32, r * 0.18, 1.15 * Math.PI, 1.85 * Math.PI);
  ctx.stroke();
  if (o.flash) flashOver(ctx, x, y - r * 0.2, r);
}

/** Lunge eel: a long striped body trailing up behind a toothy head that points down at Pip. */
export function drawEel(ctx, x, y, o = {}) {
  const r = (o.scale ?? 1) * HUNTERS.eel.r;
  const t = o.t ?? 0;
  const stretch = o.lunging ? 2.2 : 1;
  for (let k = 7; k >= 1; k--) {
    const u = k / 7;
    const px = x + Math.sin(t * 8 - k * 0.9) * r * 0.35 * u;
    const py = y - k * r * 0.42 * stretch;
    ctx.fillStyle = k % 2 ? '#0f5a52' : LIME;
    ctx.beginPath();
    ctx.arc(px, py, r * (0.72 - 0.4 * u), 0, Math.PI * 2);
    ctx.fill();
  }
  glow(ctx, x, y, r * 1.6, LIME, 0.4);
  ctx.fillStyle = '#137267';
  ctx.beginPath();
  ctx.ellipse(x, y, r * 0.8, r, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = LIME;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.fillStyle = '#26000f';
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.45, r * 0.42, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + side * r * 0.3, y + r * 0.15);
    ctx.lineTo(x + side * r * 0.12, y + r * 0.2);
    ctx.lineTo(x + side * r * 0.2, y + r * 0.55);
    ctx.fill();
  }
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#ff5a2e';
    ctx.beginPath();
    ctx.arc(x + side * r * 0.42, y - r * 0.3, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#140008';
    ctx.beginPath();
    ctx.arc(x + side * r * 0.42, y - r * 0.24, r * 0.09, 0, Math.PI * 2);
    ctx.fill();
  }
  if (o.flash) flashOver(ctx, x, y, r);
}

function flashOver(ctx, x, y, r) {
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.arc(x, y, r * 1.05, 0, Math.PI * 2);
  ctx.fill();
}

/** A hunter's spark: a lime core drawn to its exact hit radius, with a soft halo. */
export function drawSpark(ctx, h) {
  glow(ctx, h.x, h.y, h.r * 3.6, LIME, 0.9);
  ctx.fillStyle = LIME;
  ctx.beginPath();
  ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fbffe0';
  ctx.beginPath();
  ctx.arc(h.x, h.y, h.r * 0.5, 0, Math.PI * 2);
  ctx.fill();
}

/** A jelly's stinging drip: a wobbling lime blob drawn exactly to its hit radius. */
export function drawDrip(ctx, h) {
  glow(ctx, h.x, h.y, h.r * 3, '#3dffb0', 0.7);
  ctx.fillStyle = '#9dff5a';
  ctx.beginPath();
  ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#efffc8';
  ctx.beginPath();
  ctx.arc(h.x - h.r * 0.3, h.y - h.r * 0.3, h.r * 0.35, 0, Math.PI * 2);
  ctx.fill();
}

/** A glow drop from a popped hunter: catch it to shine brighter. */
export function drawDrop(ctx, d) {
  const tw = 1 + Math.sin(d.t * 9) * 0.2;
  glow(ctx, d.x, d.y, 30 * tw, GOLD, 0.8);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(d.x, d.y, DROP.r * 0.75, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffe680';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(d.x - 15 * tw, d.y); ctx.lineTo(d.x + 15 * tw, d.y);
  ctx.moveTo(d.x, d.y - 15 * tw); ctx.lineTo(d.x, d.y + 15 * tw);
  ctx.stroke();
}

/** Pip's ink shot. */
export function drawShot(ctx, s) {
  glow(ctx, s.x, s.y, 16, PINK, 0.7);
  ctx.fillStyle = '#ffe3f3';
  ctx.beginPath();
  ctx.ellipse(s.x, s.y + 4, SHOT.r * 0.8, SHOT.r * 1.6, 0, 0, Math.PI * 2);
  ctx.fill();
}
