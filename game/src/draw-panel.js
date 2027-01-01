// The instrument panel: one dark band of large drawn values across the top (score, heat and its meter, time, the
// sector as "n OF 4"), the shields and the vent at the bottom left, what a new sector brings at the bottom right.
// Small cyan labels, white values, yellow and orange for heat and score gain, the sector's own colour for its name.
import { W, H, ZONES, MAX_HEAT, VENT, HEARTS, heatMultiplier } from './rules.js';
import { secondsLeft } from './run.js';
import { PANEL_H, newsShows } from './heat-score.js';
import { letter, textWidth } from './draw-neon.js';
import { drawArt, playArt } from './draw-cast.js';
import { SKY } from './draw-scene.js';

export const ZONE_NEWS = ['STALKERS SPIT PLASMA', 'HUSKS DRIP ACID', 'LANCERS LUNGE DOWN RED LANES', 'EVERY POINT COUNTS DOUBLE'];

/** Scores as arcade cabinets print them: plain digits (a pixel comma reads as a decimal point). */
export const num = (n) => String(Math.round(n));

/** Everything a glance needs during play. */
export function drawPanel(ctx, run, clock) {
  // Large values, each with a short label over it: the score, the heat it earns at (with its meter), the seconds
  // left, and the sector as "2 OF 4".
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
  const ly = 15, vy = 44;
  const label = (text, x, align = 'left') => letter(ctx, text, x, ly, 11, { fill: '#7af6ff', ink: null, align, wide: 1.1 });
  label('SCORE', 20);
  letter(ctx, num(run.score), 20, vy, 28, { fill: ['#ffffff', '#ffe070'], wide: 1.05 });
  label('HEAT', 330);
  const hw = letter(ctx, `x${heatMultiplier(heat)}`, 330, vy, 28, { fill: hot ? ['#ffffff', '#ff8a1a'] : heat ? ['#ffffff', '#ff6ad8'] : '#ffffff', glow: hot ? 'rgba(255,120,30,0.8)' : null, glowBlur: 12 });
  for (let i = 0; i < MAX_HEAT; i++) {
    ctx.fillStyle = i < heat ? (i >= 4 ? '#ff8a1a' : '#ff4ad8') : '#241a40';
    ctx.beginPath(); ctx.roundRect(330 + hw + 14 + i * 13, vy - 13, 9, 26, 3); ctx.fill();
  }

  const left = secondsLeft(run);
  const last = left <= 10;
  const blink = last && Math.floor(clock * 4) % 2 === 0;
  label('TIME', 640);
  letter(ctx, String(Math.ceil(left)).padStart(2, '0'), 640, vy, 30, { fill: last ? ['#ffffff', '#ff4a5a'] : '#ffffff', alpha: blink ? 0.5 : 1 });
  // The sector: "2 OF 4" over its name; a new sector lights up here (and only here) for a moment.
  const fresh = run.zoneT < 2.5 && newsShows(run);
  label(`SECTOR ${run.zone + 1} OF ${ZONES.length}`, W - 20, 'right');
  letter(ctx, ZONES[run.zone].name, W - 20, vy, fresh ? 24 : 22, { fill: fresh && Math.floor(clock * 6) % 2 ? '#ffffff' : accent, align: 'right', wide: 1.05, glow: fresh ? accent : null, glowBlur: 14 });

  // Bottom left, on a dark plate so fire falling past never blurs it: shields as copies of the fighter, and the vent.
  const ready = run.ship.ventCd <= 0;
  const bank = VENT.bankPerHeat * (heat * (heat + 1)) / 2 * ZONES[run.zone].scoreX;
  const vent = run.ship.ventT > 0 ? 'VENTING' : !ready ? 'COOLING' : heat ? `↓ VENT +${num(bank)}` : '↓ VENT READY';
  const vx = 30 + HEARTS * 44;
  const vw = textWidth(vent, 16, 0.2, 1);
  ctx.save();
  ctx.globalAlpha = 0.7;
  ctx.fillStyle = '#04010c';
  ctx.beginPath(); ctx.roundRect(10, H - 46, vx + vw + 6, 38, 8); ctx.fill();
  ctx.restore();
  for (let i = 0; i < HEARTS; i++) {
    drawArt(ctx, playArt('fighter', 0), 34 + i * 44, H - 27, { k: 0.3, alpha: i < run.hearts ? 1 : 0.22 });
  }
  letter(ctx, vent, vx, H - 27, 16, { fill: ready && heat ? ['#ffffff', '#ffe070'] : '#7af6ff', wide: 1, alpha: ready ? 1 : 0.55 });

  // What the new sector brings: one line at the bottom edge, never while the Wraith is warning, locking or striking.
  if (newsShows(run)) {
    const a = run.zoneT < 2.5 ? 1 : (3 - run.zoneT) / 0.5;
    letter(ctx, `NEW: ${ZONE_NEWS[run.zone]}`, W - 18, H - 27, 15, { fill: accent, align: 'right', wide: 1, alpha: a });
  }
}
