// The instrument panel: one row across the top (small labels over large values, one baseline), shields and
// sector badges along the bottom. Four colours, used the same way everywhere:
// cyan labels and frames, white values, yellow for heat and score gain, magenta for warnings and prompts.
import { W, H, ZONES, MAX_HEAT, VENT, HEARTS, heatMultiplier } from './rules.js';
import { INK } from './pixels.js';
import { secondsLeft } from './run.js';
import { drawText, textWidth } from './draw-pixels.js';
import { drawArt, playArt } from './draw-voxels.js';

const LABEL_Y = 18;
const VALUE_Y = 46;
export const ZONE_NEWS = ['STALKERS SPIT PLASMA', 'HUSKS DRIP ACID', 'LANCERS LUNGE DOWN RED LANES', 'EVERY POINT COUNTS DOUBLE'];

/** Scores as arcade cabinets print them: plain digits (a pixel comma reads as a decimal point). */
export const num = (n) => String(Math.round(n));

/** A small capital label over a large value. */
export function readout(ctx, label, value, x, cell, colour, align = 'left', o = {}) {
  drawText(ctx, label, x, LABEL_Y, 2, INK.C, align, { glow: 0.3, alpha: 0.85 });
  drawText(ctx, value, x, VALUE_Y, cell, colour, align, { glow: o.glow ?? 0.45, alpha: o.alpha ?? 1 });
}

/** Everything a glance needs during play. */
export function drawPanel(ctx, run, clock) {
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, W, 66);
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = INK.C;
  ctx.fillRect(24, 66, W - 48, 2);
  ctx.globalAlpha = 1;

  const heat = run.ship.heat;
  const hot = heat >= 5;
  const scoreW = textWidth(num(run.score), 4);
  readout(ctx, 'SCORE', num(run.score), 28, 4, INK.W);
  // Heat sits right beside the score: the multiplier it is earning, and the meter behind it.
  const hx = Math.max(220, 28 + scoreW + 26);
  readout(ctx, 'HEAT', `x${heatMultiplier(heat)}`, hx, 4, hot ? INK.Y : heat ? INK.M : INK.W, 'left', { glow: hot ? 0.9 : 0.45 });
  for (let i = 0; i < MAX_HEAT; i++) {
    ctx.fillStyle = i < heat ? (i >= 4 ? INK.Y : INK.M) : '#1c1c3a';
    ctx.fillRect(hx + 70 + i * 9, VALUE_Y - 10, 6, 20);
  }

  const left = secondsLeft(run);
  const last = left <= 10;
  const blink = last && Math.floor(clock * 4) % 2 === 0;
  readout(ctx, 'TIME', String(Math.ceil(left)).padStart(2, '0'), W / 2, 5, last ? INK.M : INK.W, 'center', { alpha: blink ? 0.45 : 1, glow: last ? 0.9 : 0.45 });

  readout(ctx, 'HI-SCORE', num(Math.max(run.best, run.score)), 630, 3, INK.W, 'center');
  readout(ctx, 'SECTOR', ZONES[run.zone].name, W - 28, 3, run.zone === 3 ? INK.M : INK.W, 'right');

  // Bottom left: shields as small copies of the fighter. Bottom right: sector badges. Each on a dark plate, so
  // fire and heat cells falling past never blur them.
  ctx.globalAlpha = 0.6;
  ctx.fillStyle = '#000000';
  ctx.fillRect(16, H - 56, 44 + HEARTS * 32 + 8 + 196 - 16, 50);
  ctx.fillRect(W - 28 - 4 * 30 - 8 - 112, H - 36, 4 * 30 + 8 + 112 + 16, 30);
  ctx.globalAlpha = 1;
  drawText(ctx, 'SHIELDS', 28, H - 44, 2, INK.C, 'left', { glow: 0.3, alpha: 0.85 });
  for (let i = 0; i < HEARTS; i++) {
    drawArt(ctx, playArt('fighter', 0, 0), 44 + i * 32, H - 20, { scale: 0.32, alpha: i < run.hearts ? 1 : 0.2, glow: i < run.hearts ? 0.6 : 0, shadow: false });
  }
  const ready = run.ship.ventCd <= 0;
  const bank = VENT.bankPerHeat * (heat * (heat + 1)) / 2 * ZONES[run.zone].scoreX;
  const vent = run.ship.ventT > 0 ? 'VENTING' : !ready ? 'COOLING' : heat ? `↓ VENT +${num(bank)}` : '↓ VENT READY';
  drawText(ctx, vent, 44 + HEARTS * 32 + 8, H - 20, 2, ready && heat ? INK.Y : INK.C, 'left', { glow: 0.4, alpha: ready ? 1 : 0.5 });

  drawText(ctx, 'SECTOR', W - 28 - 4 * 30 - 8, H - 20, 2, INK.C, 'right', { glow: 0.3, alpha: 0.85 });
  for (let i = 0; i < ZONES.length; i++) {
    const x = W - 28 - (ZONES.length - i) * 30 + 4;
    const now = i === run.zone;
    const done = i < run.zone;
    ctx.fillStyle = now ? (i === 3 ? INK.M : INK.C) : done ? INK.C : '#1c1c3a';
    ctx.globalAlpha = done ? 0.45 : 1;
    ctx.fillRect(x, H - 34, 24, 28);
    ctx.globalAlpha = 1;
    drawText(ctx, String(i + 1), x + 12, H - 20, 2, now || done ? '#000000' : INK.C, 'center', { glow: 0 });
  }

  // The Wraith announces itself while there is still time to act: what is coming, and the way out.
  const w = run.wraith;
  if (w && (w.state === 'warn' || w.state === 'lock') && !run.over) {
    const on = Math.floor(clock * 6) % 2 === 0;
    drawText(ctx, w.state === 'lock' ? 'WRAITH LOCKED ON' : 'WRAITH INCOMING', W / 2, 90, 4, on ? INK.W : INK.R, 'center', { glow: 0.5, bold: true, outline: '#2a0008' });
    drawText(ctx, '↓ VENT TO BREAK THE LOCK', W / 2, 136, 3, INK.Y, 'center', { glow: 0.2, bold: true, outline: '#05010a' });
  } else if (w && w.state === 'retreat' && w.t < 1.2 && !run.over) {
    drawText(ctx, 'LOCK BROKEN', W / 2, 94, 4, INK.C, 'center', { glow: 0.7, bold: true });
  }

  // A new sector announces itself once, mid-screen.
  if (run.zoneT < 2.2 && run.t > 1) {
    const a = run.zoneT < 1.8 ? 1 : (2.2 - run.zoneT) / 0.4;
    drawText(ctx, `SECTOR ${run.zone + 1}`, W / 2, 228, 3, INK.C, 'center', { alpha: a });
    drawText(ctx, ZONES[run.zone].name, W / 2, 274, 7, INK.W, 'center', { alpha: a, slant: 0.3, bold: true, rows: METAL, shadow: EXTRUDE, glow: 0.6 });
    drawText(ctx, ZONE_NEWS[run.zone], W / 2, 324, 3, INK.Y, 'center', { alpha: a });
  }
}

/** The two-tone metal of the logo: a chrome-to-cyan face over a solid magenta extrusion (EXTRUDE). */
export const METAL = ['#ffffff', '#ffffff', '#dcfcff', '#a4f8ff', '#62f2ff', '#22e6ff', '#14c4f0'];
export const EXTRUDE = '#ff2bd6';
