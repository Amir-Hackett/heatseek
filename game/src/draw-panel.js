// The instrument panel: one row of large values across the top (score, heat and its meter, time, sector), the
// shields and the vent along the bottom. Four colours, used the same way everywhere:
// cyan frames, white values, yellow for heat and score gain, magenta for warnings and prompts.
import { W, H, ZONES, MAX_HEAT, VENT, HEARTS, heatMultiplier } from './rules.js';
import { INK } from './pixels.js';
import { secondsLeft } from './run.js';
import { drawText, textWidth } from './draw-pixels.js';
import { drawArt, playArt } from './draw-voxels.js';

export const ZONE_NEWS = ['STALKERS SPIT PLASMA', 'HUSKS DRIP ACID', 'LANCERS LUNGE DOWN RED LANES', 'EVERY POINT COUNTS DOUBLE'];

/** Scores as arcade cabinets print them: plain digits (a pixel comma reads as a decimal point). */
export const num = (n) => String(Math.round(n));

/** Everything a glance needs during play. */
export function drawPanel(ctx, run, clock) {
  // Large values only, no small labels: they must read at a third of the size. The score, the heat it earns at
  // (with its meter), the seconds left, and the sector.
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, W, 62);
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = INK.C;
  ctx.fillRect(24, 62, W - 48, 2);
  ctx.globalAlpha = 1;

  const heat = run.ship.heat;
  const hot = heat >= 5;
  // Each value has its short label in front of it, in cyan, large enough to read at a third of the size.
  const y = 32;
  const label = (text, x) => { drawText(ctx, text, x, y, 3, INK.C, 'left', { glow: 0.3 }); return x + textWidth(text, 3) + 12; };
  const sx = label('SCORE', 24);
  drawText(ctx, num(run.score), sx, y, 4.5, INK.W, 'left', { glow: 0.45 });
  const hx = label('HEAT', Math.max(320, sx + textWidth(num(run.score), 4.5) + 30));
  drawText(ctx, `x${heatMultiplier(heat)}`, hx, y, 4.5, hot ? INK.Y : heat ? INK.M : INK.W, 'left', { glow: hot ? 0.9 : 0.45 });
  for (let i = 0; i < MAX_HEAT; i++) {
    ctx.fillStyle = i < heat ? (i >= 4 ? INK.Y : INK.M) : '#1c1c3a';
    ctx.fillRect(hx + 70 + i * 10, y - 12, 7, 24);
  }

  const left = secondsLeft(run);
  const last = left <= 10;
  const blink = last && Math.floor(clock * 4) % 2 === 0;
  const tx = label('TIME', 610);
  drawText(ctx, String(Math.ceil(left)).padStart(2, '0'), tx, y, 5, last ? INK.M : INK.W, 'left', { alpha: blink ? 0.45 : 1, glow: last ? 0.9 : 0.45 });
  drawText(ctx, ZONES[run.zone].short, W - 24, y, 3, run.zone === 3 ? INK.M : INK.C, 'right', { glow: 0.4 });

  // Bottom left, on a dark plate so fire falling past never blurs it: shields as copies of the fighter, and the vent.
  const ready = run.ship.ventCd <= 0;
  const bank = VENT.bankPerHeat * (heat * (heat + 1)) / 2 * ZONES[run.zone].scoreX;
  const vent = run.ship.ventT > 0 ? 'VENTING' : !ready ? 'COOLING' : heat ? `↓ VENT +${num(bank)}` : '↓ VENT READY';
  const vx = 36 + HEARTS * 40 + 10;
  ctx.globalAlpha = 0.6;
  ctx.fillStyle = '#000000';
  ctx.fillRect(14, H - 48, vx - 14 + textWidth(vent, 3) + 16, 42);
  ctx.globalAlpha = 1;
  for (let i = 0; i < HEARTS; i++) {
    drawArt(ctx, playArt('fighter', 0, 0), 40 + i * 40, H - 26, { scale: 0.42, alpha: i < run.hearts ? 1 : 0.2, glow: i < run.hearts ? 0.6 : 0, shadow: false });
  }
  drawText(ctx, vent, vx, H - 27, 3, ready && heat ? INK.Y : INK.C, 'left', { glow: 0.4, alpha: ready ? 1 : 0.5 });

  // The Wraith announces itself while there is still time to act: what is coming, and the way out.
  const w = run.wraith;
  if (w && (w.state === 'warn' || w.state === 'lock') && !run.over) {
    const on = Math.floor(clock * 6) % 2 === 0;
    // One short line just under the panel, above the Wraith's horns: what hunts you and the way out.
    drawText(ctx, w.state === 'lock' ? 'LOCKED ON - ↓ VENT' : 'WRAITH - ↓ VENT', W / 2, 88, 3.5, on ? INK.Y : INK.R, 'center', { glow: 0.4, bold: true, outline: '#05010a' });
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
