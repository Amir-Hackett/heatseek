// The cast, drawn in code: Pip in its dome pod, the gobbler, the nebula jelly and the lunge comet.
// Colour code everywhere: pink and gold are Pip and the good things; acid lime is everything that hurts.
import { PIP, HUNTERS, SHOT, DROP, CLOAK } from './rules.js';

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

/** Pip: a pink alien pilot in a glass-dome pod. Eyes follow danger, the halo grows with its shine, the thruster never stops. */
export function drawPip(ctx, x, y, o = {}) {
  const k = o.scale ?? 1;
  const s = k * PIP.size;
  const t = o.t ?? 0;
  const g = o.glow ?? 0;
  const mood = o.mood ?? 'focus';
  if (o.blink && Math.floor(t * 14) % 2 === 0) ctx.globalAlpha = 0.35;
  const alpha = ctx.globalAlpha;
  const hx = x;
  let hy = y + PIP.headDy * k;
  let R = PIP.headR * k;

  glow(ctx, hx, hy + 14 * s, (70 + g * 16) * s, PINK, 0.45 + g * 0.06);
  if (g > 0) glow(ctx, hx, hy, (40 + g * 10) * s, GOLD, 0.12 + g * 0.05);
  ctx.globalAlpha = alpha;

  // Engine housing and thruster flame, inside the hull's hit circle.
  const fy = y + 31 * s;
  const fl = 1 + Math.sin(t * 40) * 0.1;
  glow(ctx, x, fy + 14 * s, 34 * s, GOLD, 0.85);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#ffb02e';
  ctx.beginPath();
  ctx.moveTo(x - 12 * s, fy);
  ctx.quadraticCurveTo(x, fy + 18 * s * fl, x + 12 * s, fy);
  ctx.fill();
  ctx.fillStyle = '#fff4c8';
  ctx.beginPath();
  ctx.moveTo(x - 7 * s, fy);
  ctx.quadraticCurveTo(x, fy + 12 * s * fl, x + 7 * s, fy);
  ctx.fill();
  ctx.fillStyle = '#5a0a3a';
  ctx.beginPath();
  ctx.ellipse(x, y + 26 * s, 19 * s, 9 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 2 * s;
  ctx.stroke();

  // Hull: a pink saucer ring with running lights and a wing gun at each side.
  ctx.fillStyle = '#7e0b4a';
  ctx.beginPath();
  ctx.ellipse(x, y + 18 * s, 26 * s, 9 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  const hull = ctx.createLinearGradient(0, y + 2 * s, 0, y + 26 * s);
  hull.addColorStop(0, '#ffd6ee');
  hull.addColorStop(0.45, '#ff3fa4');
  hull.addColorStop(1, '#a3105c');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.ellipse(x, y + 13 * s, 30 * s, 12 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9f6';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.roundRect(x + side * 22 * s - 3.5 * s, y - 2 * s, 7 * s, 12 * s, 3 * s);
    ctx.fill();
  }
  for (let i = 0; i < 5; i++) {
    const on = Math.floor(t * 6 + i) % 2 === 0;
    ctx.fillStyle = on ? '#fff27a' : '#ffb3dc';
    ctx.beginPath();
    ctx.arc(x + (i - 2) * 10 * s, y + 16 * s, 2.6 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dome: deep blue glass drawn to PIP.headR, with the pilot inside.
  const glass = ctx.createRadialGradient(hx - R * 0.4, hy - R * 0.5, R * 0.1, hx, hy, R);
  glass.addColorStop(0, '#9ff3ff');
  glass.addColorStop(0.5, '#3f63e0');
  glass.addColorStop(1, '#1c1f78');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.arc(hx, hy, R, 0, Math.PI * 2);
  ctx.fill();
  const F = R * 0.68;
  const faceY = hy + R * 0.16;
  ctx.strokeStyle = '#ff7cc4';
  ctx.lineWidth = 2.5 * s;
  ctx.beginPath();
  ctx.moveTo(hx + F * 0.2, faceY - F * 0.9);
  ctx.quadraticCurveTo(hx + F * 0.5, faceY - F * 1.25, hx + F * 0.38, faceY - F * 1.35);
  ctx.stroke();
  ctx.fillStyle = '#fff27a';
  ctx.beginPath();
  ctx.arc(hx + F * 0.38, faceY - F * 1.35, 3.2 * s, 0, Math.PI * 2);
  ctx.fill();
  const face = ctx.createRadialGradient(hx - F * 0.35, faceY - F * 0.45, F * 0.1, hx, faceY, F * 1.05);
  face.addColorStop(0, '#ffc2e4');
  face.addColorStop(0.45, '#ff4fae');
  face.addColorStop(1, '#c0136f');
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.arc(hx, faceY, F, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3 * s;
  ctx.strokeStyle = '#e8fcff';
  ctx.globalAlpha = alpha * 0.8;
  ctx.beginPath();
  ctx.arc(hx, hy, R - 4 * s, Math.PI * 1.08, Math.PI * 1.45);
  ctx.stroke();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = '#bff6ff';
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.arc(hx, hy, R - 1 * s, 0, Math.PI * 2);
  ctx.stroke();
  // The face features below are drawn on the pilot.
  R = F;
  hy = faceY;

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

/** The cloak: a dark violet field with a shimmering pink rim that swallows plasma. */
export function drawCloak(ctx, x, y, k, t) {
  const R = CLOAK.cloudR * (0.75 + 0.25 * Math.min(1, (1 - k) * 4 + 0.2));
  ctx.globalAlpha = Math.min(1, k * 1.6) * 0.6;
  ctx.fillStyle = '#1a0840';
  ctx.beginPath();
  ctx.arc(x, y, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = Math.min(1, k * 1.6);
  ctx.strokeStyle = '#ff7cc4';
  ctx.lineWidth = 4;
  ctx.setLineDash([18, 12]);
  ctx.lineDashOffset = -t * 120;
  ctx.beginPath();
  ctx.arc(x, y, R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  glow(ctx, x, y, R * 1.3, '#b44cff', 0.35 * k);
}

/** Gobbler, head on: a round alien all mouth, glaring yellow eyes, needle teeth, horns and a lime antenna light. */
export function drawGobbler(ctx, x, y, o = {}) {
  const r = (o.scale ?? 1) * HUNTERS.gobbler.r;
  const t = o.t ?? 0;
  const dim = o.dim ?? 1;
  const bob = Math.sin(t * 3 + (o.seed ?? 0) * 9);
  // Antenna: a stalk from the crown arcing forward to a glowing bulb.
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
  // Horns.
  ctx.fillStyle = '#0f5a48';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + side * r * 0.45, y - r * 0.8);
    ctx.quadraticCurveTo(x + side * r * (1.25 + bob * 0.05), y - r * 1.05, x + side * r * 1.3, y - r * 1.5);
    ctx.quadraticCurveTo(x + side * r * 1.0, y - r * 0.95, x + side * r * 0.85, y - r * 0.45);
    ctx.closePath();
    ctx.fill();
  }
  // Body.
  const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r * 1.1);
  grad.addColorStop(0, '#5fe08a');
  grad.addColorStop(0.6, '#178a5e');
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

/** Lunge comet: a craggy rock face with a fang grin, trailing a lime fire tail, that dives head first at Pip. */
export function drawComet(ctx, x, y, o = {}) {
  const r = (o.scale ?? 1) * HUNTERS.comet.r;
  const t = o.t ?? 0;
  const len = o.lunging ? 4.2 : 2.4;
  // Fire tail streaming upward: soft, so the rock is the only solid part.
  for (let k = 6; k >= 1; k--) {
    const u = k / 6;
    const px = x + Math.sin(t * 10 - k) * r * 0.18 * u;
    glow(ctx, px, y - u * r * len, r * (1.25 - 0.75 * u), k % 2 ? LIME : '#3dffd0', 0.75 - 0.4 * u);
  }
  glow(ctx, x, y, r * 1.8, LIME, 0.5);
  const rock = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r * 1.05);
  rock.addColorStop(0, '#d9a066');
  rock.addColorStop(0.55, '#8a4a2a');
  rock.addColorStop(1, '#3d1a14');
  ctx.fillStyle = rock;
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const rr = r * (i % 2 ? 0.95 : 1.0);
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = LIME;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.fillStyle = '#26000f';
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.42, r * 0.5, r * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + side * r * 0.34, y + r * 0.2);
    ctx.lineTo(x + side * r * 0.14, y + r * 0.22);
    ctx.lineTo(x + side * r * 0.24, y + r * 0.6);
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

/** A star shard from a popped hunter: catch it to shine brighter. */
export function drawDrop(ctx, d) {
  const tw = 1 + Math.sin(d.t * 9) * 0.15;
  glow(ctx, d.x, d.y, 36 * tw, GOLD, 0.85);
  const R = DROP.r * 1.3 * tw;
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = d.t * 2 + (i * Math.PI) / 4;
    const rr = i % 2 ? R * 0.38 : R;
    ctx.lineTo(d.x + Math.cos(a) * rr, d.y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

/** Pip's blaster bolt. */
export function drawShot(ctx, s) {
  glow(ctx, s.x, s.y, 20, PINK, 0.8);
  ctx.fillStyle = '#ffe3f3';
  ctx.beginPath();
  ctx.ellipse(s.x, s.y + 4, SHOT.r * 0.7, SHOT.r * 2, 0, 0, Math.PI * 2);
  ctx.fill();
}
