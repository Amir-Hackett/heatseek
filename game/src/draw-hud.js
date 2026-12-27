// The HUD: score, hearts, the 60-second countdown ring, the depth zone by name, Pip's glow multiplier and ink.
import { W, H, ZONES, MAX_GLOW, INK, glowMultiplier } from './rules.js';
import { secondsLeft } from './run.js';
import { PINK, GOLD } from './draw-cast.js';

export const FONT = '"Arial Rounded MT Bold", "Arial Black", system-ui, sans-serif';
const ZONE_COLOUR = ['#7ff4ff', '#a98bff', '#ff7ad9', '#ff4a6a'];
const ZONE_NEWS = ['anglerfish spit sparks', 'lantern jellies drift in', 'eels lunge down red lanes', 'every point counts double'];

/** Text with a dark outline so it reads over any water. */
export function label(ctx, text, x, y, size, color, align = 'left', weight = 900) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(4, size * 0.16);
  ctx.strokeStyle = '#12042a';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

/** A heart, drawn. */
export function heart(ctx, x, y, s, full) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x - s * 0.9, y - s * 0.25, x - s * 0.35, y - s * 0.85, x, y - s * 0.35);
  ctx.bezierCurveTo(x + s * 0.35, y - s * 0.85, x + s * 0.9, y - s * 0.25, x, y + s * 0.35);
  ctx.closePath();
  ctx.fillStyle = full ? PINK : 'rgba(255,255,255,0.12)';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = full ? '#ffd0ea' : 'rgba(255,255,255,0.35)';
  ctx.stroke();
}

/** An arrow keycap, drawn: dir is 'left', 'right' or 'down'. */
export function keycap(ctx, x, y, s, dir, lit = false) {
  ctx.fillStyle = lit ? '#ffe3f3' : '#2a1060';
  ctx.strokeStyle = lit ? PINK : '#bda8ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x - s / 2, y - s / 2, s, s, s * 0.2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = lit ? '#c0136f' : '#ffffff';
  const a = s * 0.24;
  ctx.beginPath();
  if (dir === 'left') { ctx.moveTo(x - a, y); ctx.lineTo(x + a * 0.8, y - a); ctx.lineTo(x + a * 0.8, y + a); }
  else if (dir === 'right') { ctx.moveTo(x + a, y); ctx.lineTo(x - a * 0.8, y - a); ctx.lineTo(x - a * 0.8, y + a); }
  else { ctx.moveTo(x, y + a); ctx.lineTo(x - a, y - a * 0.8); ctx.lineTo(x + a, y - a * 0.8); }
  ctx.fill();
}

/** Everything a glance needs during play. */
export function drawHud(ctx, run, clock) {
  const top = ctx.createLinearGradient(0, 0, 0, 84);
  top.addColorStop(0, 'rgba(12,2,36,0.75)');
  top.addColorStop(1, 'rgba(12,2,36,0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, W, 84);

  label(ctx, 'SCORE', 24, 20, 22, '#ffb3dc', 'left');
  label(ctx, run.score.toLocaleString('en-US'), 24, 52, 40, '#ffffff', 'left');
  for (let i = 0; i < 3; i++) heart(ctx, 262 + i * 36, 40, 26, i < run.hearts);

  // Countdown ring.
  const left = secondsLeft(run);
  const last = left <= 10;
  const cx = W / 2, cy = 42, r = 33;
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = last ? '#ff4a6a' : '#7ff4ff';
  ctx.beginPath();
  ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + (left / 60) * Math.PI * 2);
  ctx.stroke();
  const beat = last ? 1 + 0.12 * Math.max(0, Math.sin(clock * Math.PI * 2)) : 1;
  label(ctx, String(Math.ceil(left)), cx, cy + 2, Math.round(34 * beat), last ? '#ff6a80' : '#ffffff', 'center');

  // Zone by name, and how deep.
  const z = run.zone;
  label(ctx, ZONES[z].name, W - 24, 24, 28, ZONE_COLOUR[z], 'right');
  label(ctx, z === 3 ? 'POINTS x2' : 'DEPTH', W - 24 - 4 * 30 - 8, 56, 22, '#ffffff', 'right');
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i <= z ? ZONE_COLOUR[z] : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.roundRect(W - 24 - (4 - i) * 30 + 4, 46, 24, 20, 5);
    ctx.fill();
  }

  // Glow multiplier, bottom left: the risk you are carrying.
  const g = run.pip.glow;
  label(ctx, `GLOW x${glowMultiplier(g)}`, 20, H - 26, 28, g ? '#ff8fd0' : '#c9b8ff', 'left');
  for (let i = 0; i < MAX_GLOW; i++) {
    ctx.fillStyle = i < g ? (i >= 5 ? GOLD : PINK) : 'rgba(255,255,255,0.15)';
    ctx.beginPath();
    ctx.roundRect(190 + i * 19, H - 38, 14, 24, 4);
    ctx.fill();
  }
  if (g >= 5) label(ctx, 'THEY SEE YOU!', 350, H - 26, 22, GOLD, 'left');

  // Ink, bottom right.
  const ready = run.pip.inkCd <= 0;
  keycap(ctx, W - 194, H - 27, 34, 'down', ready && g > 0);
  label(ctx, ready ? (g ? `BANK +${INK.bankPerGlow * g * (g + 1) / 2 * ZONES[z].scoreX}` : 'INK READY') : 'INKING…', W - 170, H - 26, 22, ready ? '#7ff4ff' : '#9a8cc8', 'left');

  // A new zone announces itself and what it brings.
  if (run.zoneT < 2.2 && !run.over) {
    const k = run.zoneT < 0.2 ? run.zoneT / 0.2 : run.zoneT > 1.8 ? (2.2 - run.zoneT) / 0.4 : 1;
    ctx.globalAlpha = Math.max(0, k);
    label(ctx, ZONES[z].name, W / 2, 330, 64, ZONE_COLOUR[z], 'center');
    label(ctx, ZONE_NEWS[z], W / 2, 382, 26, '#ffffff', 'center');
    ctx.globalAlpha = 1;
  }
}
