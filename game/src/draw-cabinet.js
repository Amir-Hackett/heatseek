// The cabinet screens: the title (one frightening moment of the rule) and the game over (the story of the run).
import { W, H, HOOK, ZONES, MAX_HEAT, RUN_SECONDS, heatMultiplier } from './rules.js';
import { INK } from './pixels.js';
import { MODELS, blownApart } from './voxels.js';
import { rankFor } from './heat-score.js';
import { drawText, textWidth, bloom } from './draw-pixels.js';
import { renderModel, drawArt, playArt, fighterPalette, wraithPalette, burntPalette } from './draw-voxels.js';
import { num } from './draw-panel.js';

/** One solid bar-shaped prompt: dark pixel type on magenta, pulsing. */
export function promptBar(ctx, text, cx, cy, w, clock, cell = 4) {
  const pulse = 0.82 + 0.18 * Math.sin(clock * 6);
  bloom(ctx, cx, cy, w * 0.6, INK.M, 0.25 * pulse);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = INK.M;
  ctx.fillRect(Math.round(cx - w / 2), cy - 24, w, 48);
  ctx.globalAlpha = 1;
  drawText(ctx, text, cx, cy, cell, '#0b0b1e', 'center', { glow: 0 });
}

// Close-ups for the title and the game over: rendered once, large, with their own lights.
const close = new Map();
function closeUp(key, make) {
  if (!close.has(key)) close.set(key, make());
  return close.get(key);
}

/** The logo's hot metal: white at the top, burning down to red; a dark red extrusion. */
const HOT_METAL = ['#ffffff', '#ffffff', '#ffe8c0', '#ffc070', '#ff9a3a', '#ff6a1a', '#ff3a1a'];

/**
 * Title: one moment of the game's own rule. The fighter, white-hot and close, banks away; the Wraith is right on
 * it, eyes locked, claws open, lit orange by its heat; the ranks behind turn toward the heat. The logo, the rule in
 * one line, one prompt, and a strip of true totals.
 */
export function drawTitle(ctx, demo, clock) {
  // The ranks behind, turned toward the heat, eyes white.
  const ranks = [[118, 214, 'stalker', -2], [232, 186, 'husk', -2], [96, 340, 'stalker', -3], [842, 300, 'stalker', 3], [872, 418, 'lancer', 3], [770, 196, 'husk', 2]];
  ranks.forEach(([x, y, kind, step], i) => {
    const sway = Math.sin(clock * 1.4 + i) * 4;
    drawArt(ctx, playArt(kind, step, 'L'), x, y + sway, { alpha: 0.95 });
  });
  const bob = Math.sin(clock * 2) * 5;
  const fx = 392, fy = 452 + bob;
  // Its heat lights the space around it, and its trail burns behind.
  bloom(ctx, fx, fy, 330, '#ff6a1a', 0.42);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 12; i++) {
    const k = 1 - i / 12;
    const q = Math.round(6 + 12 * k);
    ctx.globalAlpha = 0.65 * k;
    ctx.fillStyle = i < 3 ? '#fff4d0' : i < 7 ? '#ffb040' : '#ff5a1a';
    for (const side of [-1, 1]) ctx.fillRect(Math.round(fx - 22 + side * 30 - i * 10 - q / 2), Math.round(fy + 88 + i * 9), q, q);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  const wraith = closeUp('wraith', () => {
    const pal = wraithPalette(true);
    pal.lights = [{ p: [-20, -28, 4], c: [255, 130, 40], k: 1.7, r: 22 }, { p: [34, 30, 16], c: [255, 80, 200], k: 1.4, r: 40 }];
    return renderModel(MODELS.wraith, pal, { yaw: -0.22, roll: 0.18, pitch: 0.1 }, 9.5);
  });
  const creep = Math.sin(clock * 1.3) * 6;
  drawArt(ctx, wraith, 600 + creep * 0.5, 282 + creep);
  bloom(ctx, 560 + creep * 0.5, 360 + creep, 60 + 10 * Math.sin(clock * 9), '#ff2a3a', 0.55);
  const fighter = closeUp('fighter', () => renderModel(MODELS.fighter, fighterPalette(8), { yaw: 0.25, roll: -0.4 }, 8));
  drawArt(ctx, fighter, fx, fy, { glow: 0.85 + 0.15 * Math.sin(clock * 12) });

  drawText(ctx, 'HEATSEEK', W / 2 - 6, 70, 11, INK.W, 'center', { slant: 0.3, bold: true, rows: HOT_METAL, shadow: '#8a0a3a', glow: 0.6 });
  const [a, b] = HOOK.toUpperCase().split('. ');
  const wa = textWidth(`${a}.`, 2.3), wb = textWidth(b, 2.3);
  const left = (W - wa - 14 - wb) / 2;
  drawText(ctx, `${a}.`, left, 138, 2.3, INK.W, 'left', { glow: 0.4, shadow: '#000000' });
  drawText(ctx, b, left + wa + 14, 138, 2.3, INK.Y, 'left', { glow: 0.5, shadow: '#000000' });

  promptBar(ctx, 'PRESS ← → TO START', 738, 512, 360, clock, 3.5);
  const strip = `${RUN_SECONDS} SECONDS · ${ZONES.length} SECTORS · HEAT UP TO x${heatMultiplier(MAX_HEAT)} · ↓ VENTS HEAT · M MUTES`;
  drawText(ctx, strip, W / 2, H - 16, 2, INK.W, 'center', { glow: 0.25, alpha: 0.85, shadow: '#000000' });
}

/**
 * Game over: the story of the run on the left (the Wraith with the burnt fighter in its claws, the fighter blown
 * apart, or the fighter flying clear, white-hot), and on the right what ended it, the score very large, the class
 * and what the next class needs, the best, and one retry prompt.
 */
export function drawGameOver(ctx, run, clock) {
  ctx.globalAlpha = 0.8;
  ctx.fillStyle = '#05010a';
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;

  const won = run.reason === 'survived';
  const seized = run.cause === 'SEIZED BY THE WRAITH';
  const bob = Math.sin(clock * 2) * 4;
  if (won) {
    bloom(ctx, 250, 330, 280, '#ff8a20', 0.5);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 14; i++) {
      const k = 1 - i / 14;
      ctx.globalAlpha = 0.7 * k;
      ctx.fillStyle = i < 4 ? '#fff4d0' : i < 9 ? '#ffb040' : '#ff5a1a';
      const q = Math.round(6 + 10 * k);
      for (const side of [-1, 1]) ctx.fillRect(Math.round(250 + side * 30 - q / 2), Math.round(420 + i * 12 + bob), q, q);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    drawArt(ctx, closeUp('clear', () => renderModel(MODELS.fighter, fighterPalette(7), { pitch: 0.25 }, 7)), 250, 320 + bob);
  } else {
    const burnt = closeUp('burnt', () => renderModel(blownApart(MODELS.fighter, seized ? 1.2 : 4), burntPalette(), { yaw: 0.5, roll: 0.7 }, 6.5));
    if (seized) {
      const wraith = closeUp('seizer', () => {
        const pal = wraithPalette(true);
        pal.lights = [{ p: [0, -30, 4], c: [255, 110, 30], k: 1.4, r: 20 }];
        return renderModel(MODELS.wraith, pal, { pitch: 0.15 }, 7.5);
      });
      drawArt(ctx, wraith, 250, 210 + bob * 0.5);
      bloom(ctx, 250, 390 + bob, 130, '#ff5a10', 0.5);
      drawArt(ctx, burnt, 250, 392 + bob);
    } else {
      bloom(ctx, 250, 330, 170, '#ff5a10', 0.55);
      drawArt(ctx, burnt, 250, 320 + bob);
    }
  }

  const x = 690;
  const rows = won ? HOT_METAL : ['#ffffff', '#ffffff', '#ffe0f0', '#ffa8c8', '#ff6a8a', '#ff3a50', '#ff2a3a'];
  drawText(ctx, won ? 'SECTOR CLEAR' : 'SIGNAL LOST', x, 64, 6, INK.W, 'center', { slant: 0.3, bold: true, rows, shadow: won ? '#8a0a3a' : '#5a0010', glow: 0.6 });
  drawText(ctx, run.cause, x, 122, run.cause.length > 22 ? 2 : 3, INK.W, 'center', { glow: 0.3 });

  drawText(ctx, 'FINAL SCORE', x, 176, 2, INK.C, 'center', { glow: 0.3 });
  const score = num(run.score);
  drawText(ctx, score, x, 240, score.length > 5 ? 10 : 12, INK.W, 'center', { glow: 0.8 });

  const rank = rankFor(run.score);
  const rw = textWidth(rank.title, 5) + 16 + 5 * 22;
  const rx = x - rw / 2;
  drawText(ctx, rank.title, rx, 334, 5, INK.Y, 'left', { glow: 0.7 });
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i < rank.stars ? INK.Y : '#2c2440';
    ctx.fillRect(Math.round(rx + textWidth(rank.title, 5) + 16 + i * 22), 318, 14, 32);
  }
  const next = rank.next ? `NEXT: ${rank.next.title} AT ${num(rank.next.at)}` : 'TOP CLASS';
  drawText(ctx, next, x, 378, 3, INK.W, 'center', { glow: 0.3 });
  drawText(ctx, `${run.newBest ? 'NEW BEST' : 'BEST'} ${num(run.best)}`, x, 418, 3, run.newBest ? INK.Y : INK.C, 'center', { glow: 0.4 });

  if (run.overT > 0.9) promptBar(ctx, '← → FLY AGAIN', x, 500, 380, clock);
}
