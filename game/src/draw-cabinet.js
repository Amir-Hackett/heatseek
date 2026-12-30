// The cabinet screens: the title (one frightening moment of the rule) and the game over (the story of the run).
import { W, H, HOOK, ZONES, MAX_HEAT, RUN_SECONDS, heatMultiplier } from './rules.js';
import { INK } from './pixels.js';
import { MODELS, blownApart, modelOf, poseMatrix, turn, project } from './voxels.js';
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
  // The Wraith, face on and close, its near claw in front of the fighter and its far claw behind: two renders of
  // one model in one pose, so they meet exactly. The fighter's white-hot light falls on its face and inner claws.
  const [back, near] = closeUp('wraith', () => {
    const pal = wraithPalette(true);
    pal.lights = [{ p: [-4, -42, -8], c: [255, 235, 190], k: 2.2, r: 20 }];
    const cells = MODELS.wraith.cells;
    return [renderModel(modelOf(cells.filter((c) => !nearClaw(c))), pal, TITLE_POSE, TITLE_S), renderModel(modelOf(cells.filter(nearClaw)), pal, TITLE_POSE, TITLE_S)];
  });
  const R = poseMatrix(TITLE_POSE);
  const at = (p) => project(turn(R, p), TITLE_S);
  const creep = Math.sin(clock * 1.3) * 5;
  const head = at([0, -17, 1]);
  const ox = 540 - head[0], oy = 262 - head[1] + creep;
  const bob = Math.sin(clock * 2) * 4;
  const fx = 470, fy = 440 + bob;

  drawArt(ctx, back, ox, oy);
  for (const side of [-1, 1]) {
    const [ex, ey] = at([side * 4, -16.5, 2]);
    bloom(ctx, ox + ex, oy + ey, 34 + 6 * Math.sin(clock * 9), '#ffffff', 0.7);
  }
  // Its heat lights the space around it, and its trail burns behind.
  bloom(ctx, fx, fy, 240, '#ff6a1a', 0.32);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 10; i++) {
    const k = 1 - i / 10;
    const q = Math.round(6 + 10 * k);
    ctx.globalAlpha = 0.6 * k;
    ctx.fillStyle = i < 3 ? '#fff4d0' : i < 6 ? '#ffb040' : '#ff5a1a';
    for (const side of [-1, 1]) ctx.fillRect(Math.round(fx - 20 + side * 28 - i * 9 - q / 2), Math.round(fy + 84 + i * 9), q, q);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  const fighter = closeUp('fighter', () => renderModel(MODELS.fighter, fighterPalette(7), { yaw: 0.25, roll: -0.4 }, 8));
  drawArt(ctx, fighter, fx, fy, { glow: 0.5 + 0.1 * Math.sin(clock * 12) });
  drawArt(ctx, near, ox, oy);

  drawText(ctx, 'HEATSEEK', W / 2 - 6, 58, 10, INK.W, 'center', { slant: 0.3, bold: true, rows: HOT_METAL, shadow: '#8a0a3a', glow: 0.6 });
  // The rule, heavy, on two lines, on a plain dark band: nothing glows behind it.
  const [a, b] = HOOK.toUpperCase().split('. ');
  ctx.globalAlpha = 0.72;
  ctx.fillStyle = '#05010a';
  ctx.fillRect(0, 108, W, 72);
  ctx.globalAlpha = 1;
  drawText(ctx, `${a}.`, W / 2, 126, 3, INK.W, 'center', { bold: true, glow: 0, shadow: '#000000' });
  drawText(ctx, b, W / 2, 160, 3, INK.Y, 'center', { bold: true, glow: 0, shadow: '#000000' });

  promptBar(ctx, 'PRESS ← → TO START', 762, 530, 340, clock, 3.5);
  drawText(ctx, `${RUN_SECONDS} SECONDS · ↓ VENTS HEAT`, 24, H - 24, 2.5, INK.W, 'left', { bold: true, glow: 0, shadow: '#000000' });
}

// The title's pose for the Wraith: tilted toward the viewer so its face is seen, not its back.
const TITLE_POSE = { pitch: -0.32, yaw: -0.16, roll: 0.06 };
const TITLE_S = 13;
const nearClaw = (c) => c[0] < -9 && c[1] < -4;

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
        pal.lights = [{ p: [0, -34, -8], c: [255, 150, 60], k: 1.8, r: 20 }];
        return renderModel(MODELS.wraith, pal, { pitch: -0.45 }, 7.5);
      });
      // The wreck held between the claw tips, still glowing, lighting the jaw above it.
      drawArt(ctx, wraith, 250, 196 + bob * 0.5);
      bloom(ctx, 250, 318 + bob, 170, '#ff7a20', 0.85);
      drawArt(ctx, burnt, 250, 322 + bob, { glow: 1 });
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
