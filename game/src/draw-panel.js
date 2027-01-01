// The instrument panel: score, heat, time, sector across the top; shields bottom left; sector news bottom right.
import { W, H, ZONES, MAX_HEAT, HEARTS, heatMultiplier } from './rules.js';
import { secondsLeft } from './run.js';
import { PANEL_H, newsShows, clockLook, clockX } from './heat-score.js';
import { letter, textWidth, bloom } from './draw-neon.js';
import { drawVox, playArt } from './draw-ships.js';
import { SKY } from './draw-scene.js';

export const ZONE_NEWS = ['STALKERS SPIT PLASMA', 'HUSKS DRIP ACID', 'LANCERS LUNGE DOWN RED LANES', 'EVERY POINT COUNTS DOUBLE'];

/** Scores as arcade cabinets print them: plain digits (a pixel comma reads as a decimal point). */
export const num = (n) => String(Math.round(n));

/** Everything a glance needs during play. */
export function drawPanel(ctx, run, clock) {
  ctx.save();
  ctx.globalAlpha = 0.78;
  ctx.fillStyle = '#04010c';
  ctx.fillRect(0, 0, W, PANEL_H);
  ctx.globalAlpha = 1;
  const accent = SKY[run.zone].glows[1][3];
  ctx.fillStyle = accent;
  ctx.fillRect(0, PANEL_H - 3, W, 3);
  ctx.restore();

  const heat = run.ship.heat;
  const hot = heat >= 5;
  // Large enough to read at a glance (and on a phone-sized picture): every value at 1.4 times its old size.
  const ly = 9, vy = 41;
  const label = (text, x, align = 'left') => letter(ctx, text, x, ly, 11, { fill: '#7af6ff', ink: null, align, wide: 1.1 });
  label('SCORE', 20);
  letter(ctx, num(run.score), 20, vy, 36, { fill: ['#ffffff', '#ffe070'], wide: 1.05 });
  // Heat is the star of the panel: the largest value, and its meter, blazing when hot.
  const hx = 250;
  if (hot) bloom(ctx, hx + 130, vy, 170, '#ff7a20', 0.25 + 0.05 * (heat - 5));
  const hw = letter(ctx, `x${heatMultiplier(heat)}`, hx, vy - 2, 51, { fill: hot ? ['#ffffff', '#ffb040', '#ff6a10'] : heat ? ['#ffffff', '#ff6ad8'] : '#ffffff', glow: hot ? 'rgba(255,120,30,0.95)' : heat ? 'rgba(255,74,216,0.6)' : null, glowBlur: hot ? 20 : 10 });
  label('HEAT', hx + hw + 14);
  ctx.save();
  for (let i = 0; i < MAX_HEAT; i++) {
    const on = i < heat;
    ctx.fillStyle = on ? (i >= 4 ? '#ffb040' : '#ff4ad8') : '#241a40';
    ctx.shadowColor = on ? (i >= 4 ? '#ff7a20' : '#ff4ad8') : 'transparent';
    ctx.shadowBlur = on ? 10 : 0;
    ctx.beginPath(); ctx.roundRect(hx + hw + 14 + i * 20, vy - 18, 15, 40, 3); ctx.fill();
  }
  ctx.restore();

  // The countdown: in the last 10 s the brightest value here, swelling at every second.
  const left = secondsLeft(run);
  const look = clockLook(left);
  // The sector: "2 OF 4" over its name; a new sector lights up here (and only here) for a moment.
  const fresh = run.zoneT < 2.5 && newsShows(run);
  const secs = String(Math.ceil(left)).padStart(2, '0');
  const tx = clockX(run.zone);
  label('TIME', tx);
  letter(ctx, secs, tx, vy + 3, look.size, look);
  label(`SECTOR ${run.zone + 1} OF ${ZONES.length}`, W - 20, 'right');
  letter(ctx, ZONES[run.zone].name, W - 20, vy, fresh ? 34 : 31, { fill: fresh && Math.floor(clock * 6) % 2 ? '#ffffff' : accent, align: 'right', wide: 1.05, glow: fresh ? accent : null, glowBlur: 14 });

  // Bottom left, on a dark plate: the shields, and the vent's state while it cannot be used.
  const ready = run.ship.ventCd <= 0;
  const vent = run.ship.ventT > 0 ? 'VENTING' : !ready ? 'COOLING' : '';
  const vx = 30 + HEARTS * 44;
  const vw = vent ? textWidth(vent, 16, 0.2, 1) : -12;
  ctx.save();
  ctx.globalAlpha = 0.7;
  ctx.fillStyle = '#04010c';
  ctx.beginPath(); ctx.roundRect(10, H - 46, vx + vw + 6, 38, 8); ctx.fill();
  ctx.restore();
  for (let i = 0; i < HEARTS; i++) {
    drawVox(ctx, playArt('fighter', 0, 0), 34 + i * 44, H - 27, { k: 0.3, alpha: i < run.hearts ? 1 : 0.22, glow: 0.5 });
  }
  if (vent) letter(ctx, vent, vx, H - 27, 16, { fill: '#7af6ff', wide: 1, alpha: 0.7 });

  // What the new sector brings: one line at the bottom edge, never while the Wraith is warning, locking or striking.
  // Large and bright on its own plate, and out of the way while the vent's ring is up.
  if (newsShows(run) && run.ship.ventT <= 0) {
    const a = run.zoneT < 2.5 ? 1 : (3 - run.zoneT) / 0.5, text = `NEW: ${ZONE_NEWS[run.zone]}`;
    const nw = textWidth(text, 19, 0.2, 1);
    ctx.save();
    ctx.globalAlpha = 0.75 * a;
    ctx.fillStyle = '#04010c';
    ctx.beginPath(); ctx.roundRect(W - 30 - nw, H - 48, nw + 22, 40, 8); ctx.fill();
    ctx.restore();
    letter(ctx, text, W - 19, H - 28, 19, { fill: ['#ffffff', accent], align: 'right', wide: 1, alpha: a, glow: accent, glowBlur: 10 });
  }
}
