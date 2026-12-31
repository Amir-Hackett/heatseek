// The cabinet screens: the title (one frightening moment of the rule) and the game over (the story of the run).
import { W, H, ZONES, HUNTERS, RUN_SECONDS, heatMultiplier } from './rules.js';
import { rankFor } from './heat-score.js';
import { letter, letterRuns, textWidth, bloom } from './draw-neon.js';
import { closeUp, drawArt, drawFlames } from './draw-cast.js';
import { num } from './draw-panel.js';
import { skyFor } from './draw-scene.js';

/** The one button: white heavy letters on hot magenta, pulsing, its box fitted to the text. Returns its box. */
export function button(ctx, text, x, cy, clock, align = 'center', size = 22) {
  const w = textWidth(text, size, 0.22) + 56, h = size * 2.8;
  const x0 = align === 'left' ? x : x - w / 2;
  const pulse = 0.5 + 0.5 * Math.sin(clock * 6);
  ctx.save();
  ctx.fillStyle = '#07010f';
  ctx.beginPath(); ctx.roundRect(x0 - 4, cy - h / 2 - 4, w + 8, h + 8, 14); ctx.fill();
  const gr = ctx.createLinearGradient(0, cy - h / 2, 0, cy + h / 2);
  gr.addColorStop(0, '#ff9af2'); gr.addColorStop(0.5, '#ff2bd6'); gr.addColorStop(1, '#b0108a');
  ctx.fillStyle = gr;
  ctx.shadowColor = '#ff2bd6'; ctx.shadowBlur = 16 + 14 * pulse;
  ctx.beginPath(); ctx.roundRect(x0, cy - h / 2, w, h, 11); ctx.fill();
  ctx.restore();
  letter(ctx, text, x0 + w / 2, cy, size, { fill: '#ffffff', ink: '#3a0030', align: 'center', weight: 0.22 });
  return { x0, y0: cy - h / 2, x1: x0 + w, y1: cy + h / 2 };
}

/** The logo's hot metal: white at the top, burning down to red. */
export const HOT = ['#ffffff', '#fff2a0', '#ffc040', '#ff7a1a', '#ff3a1a'];
const COLD_RED = ['#ffffff', '#ffd0e0', '#ff7a9a', '#ff3a5a', '#c0102a'];

/** HEATSEEK, huge, in two stacked lines of heavy hot metal with depth and glow. */
export function logo(ctx, x, y, size) {
  const o = { fill: HOT, depth: [size * 0.06, size * 0.1, '#7a0828'], glow: 'rgba(255,90,30,0.9)', glowBlur: size * 0.35, shine: '#ffffff', slant: 0.12, weight: 0.24, wide: 1.25 };
  letter(ctx, 'HEAT', x, y, size, o);
  letter(ctx, 'SEEK', x, y + size * 1.32, size, o);
}

// The title's moment: the Wraith's face, jaws open, over the white-hot fighter it is about to take.
const TITLE = { wx: 712, wy: 236, ws: 1.5, fx: 596, fy: 486, fs: 1.75, bank: -0.12 };

/**
 * Title: one moment of the game's own rule. The Wraith's face fills the right half, jaws open, eyes on the white-hot
 * fighter under it, lit from below by its heat. HEATSEEK huge on two lines, the rule in two short lines with its key
 * words in colour, one button, and a strip of true totals.
 */
export function drawTitle(ctx, demo, clock) {
  const T = TITLE;
  const bob = Math.sin(clock * 2) * 4;
  const creep = Math.sin(clock * 1.3) * 4;
  bloom(ctx, T.wx, T.wy, 330, '#7a20ff', 0.45);
  const face = closeUp('title', 'wraith', T.ws, { mood: 'strike', look: [-0.6, 1], under: [(T.fx - T.wx) / T.ws, (T.fy - T.wy) / T.ws] });
  drawArt(ctx, face, T.wx, T.wy + creep);
  bloom(ctx, T.fx, T.fy + bob, 200, '#ff7a20', 0.6);
  drawFlames(ctx, T.fx, T.fy + bob, T.fs, 8, clock, T.bank);
  drawArt(ctx, closeUp('hero', 'fighter', T.fs, { heat: 8 }), T.fx, T.fy + bob, { angle: T.bank });

  logo(ctx, 36, 70, 84);
  letterRuns(ctx, [['RUN', '#ffffff'], ['HOT', '#ff8a1a'], ['TO', '#ffffff'], ['SCORE MORE.', '#ffffff']], 40, 312, 22);
  letterRuns(ctx, [['HEAT', '#ff8a1a'], ['CALLS', '#ffffff'], ['THE', '#ffffff'], ['WRAITH.', '#4ae8f0']], 40, 350, 22);
  button(ctx, 'PRESS ← → TO FLY', 40, 452, clock, 'left');
  letter(ctx, totals(), W / 2, H - 26, 17, { fill: '#ffffff', align: 'center' });
}

/** The true totals of the game, for the title's bottom strip. */
export function totals() {
  return `${RUN_SECONDS} SECONDS · ${ZONES.length} SECTORS · ${Object.keys(HUNTERS).length} HUNTERS · 1 WRAITH`;
}


/**
 * Game over: what happened to the fighter, told by the Wraith's face on the left (grinning over the burning wreck,
 * or snarling as the white-hot fighter flies clear), and on the right what ended it, the score very large, the class
 * and what the next class needs, three true figures of the run, and the one button.
 */
export function drawGameOver(ctx, run, clock) {
  ctx.save();
  ctx.drawImage(skyFor(run.zone), 0, 0, W, H);
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = '#05010c';
  ctx.fillRect(W / 2 - 40, 0, W / 2 + 40, H);
  ctx.restore();

  const won = run.reason === 'survived';
  const bob = Math.sin(clock * 2) * 4;
  const FX = 250, FY = 250, FS = 1.2;
  if (won) {
    // It lost its prey: furious, it watches the fighter go.
    bloom(ctx, FX, FY - 20, 300, '#7a20ff', 0.45);
    drawArt(ctx, closeUp('sore', 'wraith', FS * 0.85, { mood: 'hurt', look: [0.7, 0.7] }), FX - 40, FY - 40);
    bloom(ctx, FX + 90, 430 + bob, 160, '#ff7a20', 0.6);
    drawFlames(ctx, FX + 90, 450 + bob, 1.3, 8, clock, 0.25);
    drawArt(ctx, closeUp('clear', 'fighter', 1.3, { heat: 8 }), FX + 90, 450 + bob, { angle: 0.25 });
  } else {
    // Seized: the wreck falls burning from its jaws. Shot down: it grins down at the wreck tumbling away below.
    const seized = run.cause === 'SEIZED BY THE WRAITH';
    bloom(ctx, FX, FY - 20, 300, '#ff2a6a', 0.4);
    const wreck = seized ? [FX + 6, FY + 150 + bob] : [FX + 70, FY + 250 + bob];
    drawArt(ctx, closeUp(seized ? 'fed' : 'gloat', 'wraith', seized ? FS : FS * 0.92, { mood: seized ? 'feed' : 'lock', look: seized ? [0.05, 1] : [0.35, 1], under: [(wreck[0] - FX) / FS, (wreck[1] - FY) / FS] }), FX, seized ? FY : FY - 30);
    bloom(ctx, wreck[0], wreck[1], 120, '#ff6a10', 0.8);
    drawArt(ctx, closeUp('wreck', 'fighter', 1.05, { burnt: true }), wreck[0], wreck[1], { angle: 2.6 });
  }

  const x = 700;
  const head = won ? 'YOU SURVIVED' : 'SIGNAL LOST';
  letter(ctx, head, x, 62, Math.min(40, 40 * 440 / textWidth(head, 40, 0.24)), { fill: won ? HOT : COLD_RED, depth: [3, 5, won ? '#7a0828' : '#4a0010'], glow: won ? 'rgba(255,90,30,0.8)' : 'rgba(255,40,80,0.7)', glowBlur: 16, slant: 0.1, weight: 0.24, align: 'center' });
  letter(ctx, run.cause, x, 112, 17, { fill: '#ffffff', align: 'center', wide: 1.05 });

  letter(ctx, 'FINAL SCORE', x, 158, 14, { fill: '#7af6ff', ink: null, align: 'center' });
  const score = num(run.score);
  const big = Math.min(64, 64 * 430 / textWidth(score, 64, 0.22, 1.05));
  letter(ctx, score, x, 212, big, { fill: ['#ffffff', '#ffe070'], glow: 'rgba(255,220,120,0.6)', glowBlur: 18, weight: 0.22, wide: 1.05, align: 'center' });

  const rank = rankFor(run.score);
  const tw = textWidth(rank.title, 30, 0.22);
  const rw = tw + 18 + 5 * 22;
  const rx = x - rw / 2;
  letter(ctx, rank.title, rx, 290, 30, { fill: ['#ffffff', '#ff8a1a'], weight: 0.22 });
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i < rank.stars ? '#ff8a1a' : '#2c2440';
    ctx.beginPath(); ctx.roundRect(rx + tw + 18 + i * 22, 274, 14, 32, 3); ctx.fill();
  }
  letter(ctx, rank.next ? `NEXT: ${rank.next.title} AT ${num(rank.next.at)}` : 'THE TOP CLASS', x, 334, 16, { fill: '#ffffff', align: 'center', wide: 1.05 });

  // Three true figures of the run.
  const figures = [[`x${heatMultiplier(run.stats.maxHeat)}`, 'PEAK HEAT'], [String(run.stats.kills), 'DOWNED'], [num(run.best), run.newBest ? 'NEW BEST' : 'BEST']];
  figures.forEach(([v, l], i) => {
    const cx = x - 150 + i * 150;
    ctx.save();
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = '#05010c';
    ctx.beginPath(); ctx.roundRect(cx - 68, 362, 136, 72, 10); ctx.fill();
    ctx.restore();
    const vs = Math.min(28, 28 * 120 / textWidth(v, 28));
    letter(ctx, v, cx, 390, vs, { fill: i === 2 && run.newBest ? ['#ffffff', '#3dffb4'] : '#ffffff', align: 'center' });
    letter(ctx, l, cx, 420, 12, { fill: '#7af6ff', ink: null, align: 'center' });
  });

  if (run.overT > 0.9) button(ctx, 'PRESS ← → TO FLY AGAIN', x, 500, clock, 'center', 16);
}

