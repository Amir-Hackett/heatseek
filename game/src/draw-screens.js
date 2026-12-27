// The title screen (over a live demo dive) and the game-over screen (over the frozen last moment).
import { W, H, HOOK, ZONES, HUNTERS, MAX_GLOW, RUN_SECONDS, glowMultiplier } from './rules.js';
import { drawPip, glow, PINK, GOLD, LIME } from './draw-cast.js';
import { label, keycap, FONT } from './draw-hud.js';
import { rankFor } from './shine-score.js';

/** Heavy glowing title letters: a fat dark outline, a pink-to-gold fill and a bloom. */
function titleText(ctx, text, x, y, size, align = 'left') {
  ctx.font = `900 ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  ctx.save();
  ctx.shadowColor = PINK;
  ctx.shadowBlur = 40;
  ctx.lineWidth = size * 0.2;
  ctx.strokeStyle = '#1a0538';
  ctx.strokeText(text, x, y);
  ctx.restore();
  const g = ctx.createLinearGradient(0, y - size * 0.8, 0, y);
  g.addColorStop(0, '#fff1a8');
  g.addColorStop(0.45, GOLD);
  g.addColorStop(1, '#ff3fa4');
  ctx.fillStyle = g;
  ctx.fillText(text, x, y);
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.strokeText(text, x, y);
}

/** Title: a giant Pip in its pod glowing up at the live horde, the name, the trade in one line, one key prompt. */
export function drawTitle(ctx, demo, clock) {
  // Darken the lower half so the type reads; the demo dive above stays bright and alive.
  const shade = ctx.createLinearGradient(0, 230, 0, H);
  shade.addColorStop(0, 'rgba(18,4,50,0)');
  shade.addColorStop(0.35, 'rgba(18,4,50,0.55)');
  shade.addColorStop(1, 'rgba(18,4,50,0.8)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 230, W, H - 230);

  // Giant Pip, a third of the frame, eyes on the horde.
  const bob = Math.sin(clock * 1.6) * 6;
  glow(ctx, 205, 420 + bob, 300, PINK, 0.55);
  glow(ctx, 205, 400 + bob, 170, GOLD, 0.35);
  drawPip(ctx, 205, 452 + bob, { scale: 3.6, t: clock * 0.6, glow: 6, mood: 'happy', lookX: 0.6, lookY: -1 });

  titleText(ctx, 'BRIGHT', 405, 392, 100);
  titleText(ctx, 'BAIT', 405, 480, 100);

  const [a, b] = HOOK.split('. ');
  label(ctx, `${a}.`, 412, 514, 25, '#ffffff', 'left', 800);
  label(ctx, b, 412, 545, 25, GOLD, 'left', 800);

  const pulse = 0.88 + 0.12 * Math.sin(clock * 5);
  ctx.globalAlpha = pulse;
  keycap(ctx, 676, 446, 46, 'left', true);
  keycap(ctx, 730, 446, 46, 'right', true);
  ctx.globalAlpha = 1;
  label(ctx, 'TO LAUNCH', 762, 446, 30, '#ffffff', 'left');

  // One thin strip of true totals.
  ctx.fillStyle = 'rgba(10,2,30,0.85)';
  ctx.fillRect(0, H - 30, W, 30);
  const kinds = Object.keys(HUNTERS).length;
  const strip = `${ZONES.length} SECTORS  ·  ${kinds} KINDS OF ALIEN  ·  SHINE UP TO x${glowMultiplier(MAX_GLOW)}  ·  ${RUN_SECONDS} SECONDS  ·  ↓ CLOAK BANKS SHINE  ·  M MUTES`;
  label(ctx, strip, W / 2, H - 15, 17, '#c9b8ff', 'center', 800);
}

function star(ctx, x, y, r, on) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = on ? GOLD : 'rgba(255,255,255,0.14)';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = on ? '#fff3c4' : 'rgba(255,255,255,0.3)';
  ctx.stroke();
}

function tile(ctx, x, y, w, h, name, value, color) {
  ctx.fillStyle = 'rgba(20,6,56,0.88)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 16);
  ctx.fill();
  ctx.stroke();
  label(ctx, name, x + w / 2, y + 26, 22, '#c9b8ff', 'center', 800);
  label(ctx, value, x + w / 2, y + h - 36, value.length > 9 ? 26 : value.length > 7 ? 31 : 38, color, 'center');
}

/** Game over: this run's story in big tiles over the frozen final moment, a rank, the best, and how to go again. */
export function drawGameOver(ctx, run, clock) {
  const k = Math.min(1, run.overT / 0.4);
  ctx.fillStyle = `rgba(14,3,40,${0.62 * k})`;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = k;
  const eaten = run.reason === 'eaten';
  label(ctx, eaten ? 'SHOT DOWN!' : 'YOU MADE IT!', W / 2 + 40, 92, 72, eaten ? '#ff5a7a' : '#7ff4ff', 'center');
  label(ctx, run.cause, W / 2 + 40, 146, 26, '#ffffff', 'center', 800);
  drawPip(ctx, W / 2 - (eaten ? 250 : 260), 104, { scale: 1.5, t: clock, glow: eaten ? 0 : 4, mood: eaten ? 'hurt' : 'happy', lookX: 0.5 });

  const tw = 206, th = 118, gap = 18;
  const x0 = (W - (tw * 4 + gap * 3)) / 2;
  tile(ctx, x0, 186, tw, th, 'SCORE', run.score.toLocaleString('en-US'), '#ffffff');
  tile(ctx, x0 + (tw + gap), 186, tw, th, run.newBest ? 'NEW BEST!' : 'BEST', run.best.toLocaleString('en-US'), GOLD);
  tile(ctx, x0 + (tw + gap) * 2, 186, tw, th, 'BRIGHTEST', `SHINE x${glowMultiplier(run.stats.maxGlow)}`, '#ff8fd0');
  tile(ctx, x0 + (tw + gap) * 3, 186, tw, th, 'DEEPEST', ZONES[run.stats.zoneReached].short, '#a98bff');

  const rank = rankFor(run.score);
  for (let i = 0; i < 5; i++) star(ctx, W / 2 - 220 + i * 52, 362, 22, i < rank.stars);
  label(ctx, rank.title, W / 2 + 70, 362, 40, GOLD, 'left');
  label(ctx, `${run.stats.kills} hunters popped  ·  ${run.stats.closeCalls} close calls  ·  ${run.stats.banks} shine banked`, W / 2, 418, 24, '#ffffff', 'center', 800);

  if (run.overT > 0.9) {
    const pulse = 0.7 + 0.3 * Math.sin(clock * 5);
    ctx.globalAlpha = pulse;
    keycap(ctx, W / 2 - 200, 486, 46, 'left', true);
    keycap(ctx, W / 2 - 146, 486, 46, 'right', true);
    label(ctx, 'FLY AGAIN', W / 2 - 112, 486, 34, '#ffffff', 'left');
  }
  ctx.globalAlpha = 1;
}

export { LIME };
