// The cabinet screens: the title (the front of the machine, with the game running behind) and the game over.
import { W, H, HOOK, ZONES, HUNTERS, MAX_HEAT, RUN_SECONDS, heatMultiplier } from './rules.js';
import { INK, SPRITES } from './pixels.js';
import { rankFor } from './heat-score.js';
import { drawText, drawShip, drawSprite, bloom } from './draw-pixels.js';
import { METAL, EXTRUDE, num } from './draw-panel.js';

/** One solid bar-shaped prompt: dark pixel type on magenta, pulsing. */
export function promptBar(ctx, text, cx, cy, w, clock) {
  const pulse = 0.82 + 0.18 * Math.sin(clock * 6);
  bloom(ctx, cx, cy, w * 0.6, INK.M, 0.25 * pulse);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = INK.M;
  ctx.fillRect(Math.round(cx - w / 2), cy - 24, w, 48);
  ctx.globalAlpha = 1;
  drawText(ctx, text, cx, cy, 4, '#0b0b1e', 'center', { glow: 0 });
}

/** Title: the logo huge and slanted, the fighter big, the three aliens in a rank, the hook, one prompt. */
export function drawTitle(ctx, demo, clock) {
  // The demo keeps playing behind, held back so the cabinet art leads.
  ctx.globalAlpha = 0.84;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;

  drawText(ctx, 'A 60-SECOND NEON SPACE SHOOTER', W / 2, 34, 2, INK.C, 'center', { glow: 0.4 });
  bloom(ctx, W / 2, 140, 380, INK.M, 0.16);
  drawText(ctx, 'HEATSEEK', W / 2 - 6, 134, 13, INK.W, 'center', { slant: 0.3, bold: true, rows: METAL, shadow: EXTRUDE, glow: 0.6 });
  const [a, b] = HOOK.split('. ');
  drawText(ctx, `${a}.`, W / 2, 238, 3, INK.W, 'center', { glow: 0.35 });
  drawText(ctx, b, W / 2, 268, 3, INK.Y, 'center', { glow: 0.5 });

  // The hero: the fighter, big and lit.
  const bob = Math.round(Math.sin(clock * 2) * 4);
  drawShip(ctx, 200, 430 + bob, { scale: 2.4, t: clock, heat: 6 });

  // The rank of aliens, each with its name and worth.
  const kinds = ['stalker', 'husk', 'lancer'];
  kinds.forEach((k, i) => {
    const x = 480 + i * 165;
    const sway = Math.round(Math.sin(clock * 1.6 + i) * 4);
    drawSprite(ctx, SPRITES[k], x, 372 + sway, { scale: 1.45, glow: 0.6 });
    drawText(ctx, HUNTERS[k].name, x, 436, 2, INK.W, 'center', { glow: 0.3 });
    drawText(ctx, `${HUNTERS[k].points} PTS`, x, 456, 2, INK.Y, 'center', { glow: 0.3 });
  });

  promptBar(ctx, 'PRESS ← → TO START', 645, 518, 480, clock);
  const strip = `${ZONES.length} SECTORS · ${Object.keys(HUNTERS).length} ALIEN KINDS · HEAT UP TO x${heatMultiplier(MAX_HEAT)} · ${RUN_SECONDS} SECONDS · ↓ VENTS HEAT · M MUTES`;
  drawText(ctx, strip, W / 2, H - 16, 2, INK.C, 'center', { glow: 0.25, alpha: 0.8 });
}

/** A labelled stat in a square frame. */
function tile(ctx, x, y, w, h, label, value, colour) {
  ctx.fillStyle = '#000000';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = INK.C;
  ctx.globalAlpha = 0.7;
  ctx.fillRect(x, y, w, 3);
  ctx.fillRect(x, y + h - 3, w, 3);
  ctx.fillRect(x, y, 3, h);
  ctx.fillRect(x + w - 3, y, 3, h);
  ctx.globalAlpha = 1;
  drawText(ctx, label, x + w / 2, y + 20, 2, INK.C, 'center', { glow: 0.3 });
  drawText(ctx, value, x + w / 2, y + h - 24, value.length > 7 ? 3 : 4, colour, 'center', { glow: 0.5 });
}

/** Game over: a big slanted headline, the final score very large, a row of stats, the class, one retry prompt. */
export function drawGameOver(ctx, run, clock) {
  ctx.globalAlpha = 0.84;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;

  const won = run.reason === 'survived';
  const rows = won ? METAL : ['#ffffff', '#ffffff', '#ffe0f0', '#ffa8c8', '#ff6a8a', '#ff3a50', '#ff2a3a'];
  drawText(ctx, won ? 'SECTOR CLEAR' : 'SIGNAL LOST', W / 2 + 50, 100, 8, INK.W, 'center', { slant: 0.3, bold: true, rows, shadow: won ? EXTRUDE : '#8a0a5a', glow: 0.6 });
  drawShip(ctx, 92, 106, { scale: 1.1, t: clock, heat: won ? 4 : 0 });
  drawText(ctx, run.cause, W / 2 + 40, 160, 2, INK.W, 'center', { glow: 0.3 });

  drawText(ctx, 'FINAL SCORE', W / 2, 206, 2, INK.C, 'center', { glow: 0.3 });
  drawText(ctx, num(run.score), W / 2, 256, 9, INK.W, 'center', { glow: 0.8 });

  const tw = 164, gap = 14, th = 78;
  const x0 = (W - (tw * 5 + gap * 4)) / 2;
  const stats = [
    [run.newBest ? 'NEW BEST!' : 'BEST', num(run.best), run.newBest ? INK.Y : INK.W],
    ['PEAK HEAT', `x${heatMultiplier(run.stats.maxHeat)}`, INK.Y],
    ['DOWNED', String(run.stats.kills), INK.W],
    ['CLOSE CALLS', String(run.stats.closeCalls), INK.W],
    ['SECTOR', ZONES[run.stats.zoneReached].name, run.stats.zoneReached === 3 ? INK.M : INK.W],
  ];
  stats.forEach(([l, v, c], i) => tile(ctx, x0 + i * (tw + gap), 312, tw, th, l, v, c));

  const rank = rankFor(run.score);
  const rw = drawText(ctx, rank.title, W / 2 - 60, 440, 5, INK.Y, 'center', { glow: 0.7 });
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i < rank.stars ? INK.Y : '#1c1c3a';
    ctx.fillRect(W / 2 - 60 + rw / 2 + 24 + i * 22, 424, 14, 32);
  }

  if (run.overT > 0.9) promptBar(ctx, '← → FLY AGAIN', W / 2, 522, 420, clock);
}
