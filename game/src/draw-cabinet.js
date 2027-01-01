// The cabinet screens: the title (one frightening moment of the rule) and the game over (the story of the run).
import { W, H, heatMultiplier } from './rules.js';
import { rankFor } from './heat-score.js';
import { letter, textWidth, fitSize, bloom } from './draw-neon.js';
import { closeUp, drawVox, drawFlames, blownApart } from './draw-ships.js';
import { num } from './draw-panel.js';
import { drawSpace, SKY } from './draw-scene.js';
import { FIGHTER, project, poseMatrix, turn, wraithSpots } from './voxels.js';

// ---- The cube scenes: each ship's size (px per cube), place, pose and camera distance ----
export const SCENES = {
  // The instant before the bite: jaws wide over the gold fighter tearing away, stalkers closing from the side.
  title: {
    wraith: { s: 16, at: [890, 180], pose: { roll: -1.57, yaw: -1.45 }, D: 84, jaw: 0.6 },
    fighter: { s: 11.5, at: [515, 408], pose: { yaw: 2.3, roll: -0.7, pitch: 0.35 }, D: 50, heat: 6 },
    stalkers: [{ s: 7, at: [95, 435], pose: { yaw: -0.9, roll: 0.4 } }, { s: 6, at: [225, 520], pose: { yaw: -0.7, roll: 0.3 } }],
  },
  // Lost: the jaws on the fighter, breaking it into its cubes.
  fed: { wraith: { s: 12.5, at: [110, 265], pose: { roll: 1.57, yaw: 1.45 }, D: 84, jaw: 0.8 }, fighter: { s: 7, in: [0, -6.5, -1], pose: { yaw: -2.3, roll: 0.7, pitch: 0.35 }, D: 50, heat: 6 } },
  // Survived: hurt and furious, it watches the fighter escape up and away.
  sore: { wraith: { s: 12, at: [236, 220], pose: { pitch: -0.6, yaw: -0.35 }, D: 60, jaw: 0.2 }, fighter: { s: 9, at: [330, 480], pose: { yaw: -0.5, roll: 0.6, pitch: -0.3 }, D: 50, heat: 2 } },
};
/** A ship of a scene: its art and where it is drawn. */
function part(name, kind, p, extra = {}) {
  return closeUp(`${name}${kind}${extra.k ?? ''}`, kind, p.s, { pose: p.pose, D: p.D, jaw: p.jaw, heat: p.heat, ...extra });
}
/** The middle of a scene's Wraith's eye on a side (-1 or 1), its throat and its bite, in its cube units. */
const EYE = (w, side) => wraithSpots(w.jaw).eye(side);
const THROAT = (w) => wraithSpots(w.jaw).throat;
/** The screen px of a point of a scene's Wraith (in its cube units), and its depth. */
function onWraith(p, v) {
  const q = project(turn(poseMatrix(p.pose), v), p.s, p.D);
  return [p.at[0] + q[0], p.at[1] + q[1], q[2]];
}
/** Its eyes burning: the near one, or both when it faces us. */
function eyeGlow(ctx, w, r, a) {
  const [l, rt] = [-1, 1].map((side) => onWraith(w, EYE(w, side)));
  for (const e of [l, rt]) if (e[2] <= Math.min(l[2], rt[2]) + 3) bloom(ctx, e[0], e[1], r, '#ffb020', a);
}

/** Sparks and embers spraying from a point, moving with the clock. */
function sparkSpray(ctx, x, y, clock, n = 24, reach = 70, seed = 0) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const k = (((i * 37 + seed * 11) % 100) / 100 + clock * 1.3) % 1, a = i * 2.39 + seed;
    ctx.globalAlpha = 1 - k;
    ctx.fillStyle = i % 3 ? '#ffc040' : '#ffffff';
    const sz = 2 + (i % 3);
    ctx.fillRect(x + Math.cos(a) * reach * k, y + Math.sin(a) * reach * 0.8 * k + 40 * k * k, sz, sz);
  }
  ctx.restore();
}

/** The game over's picture on the left: the Wraith with the fighter breaking apart in its jaws, or escaping. */
function overPicture(ctx, name, clock) {
  const S = SCENES[name], w = S.wraith, f = S.fighter;
  const bob = Math.sin(clock * 2) * 3;
  bloom(ctx, w.at[0], w.at[1], 320, name === 'sore' ? '#2a6aff' : '#ff2a5a', 0.18);
  drawVox(ctx, part(name, 'wraith', w), w.at[0], w.at[1], { rim: '#ff5ae0', glow: 0.9 + 0.2 * Math.sin(clock * 7) });
  eyeGlow(ctx, w, 30, 0.5);
  if (name === 'fed') {
    // Caught between the jaws: the fighter's nose and one wing still whole, the rest breaking away in its cubes,
    // sparks and fire pouring from the break.
    const b = wraithSpots(w.jaw).bite, [x, y] = onWraith(w, b.map((v, i) => v + f.in[i]));
    bloom(ctx, x, y, 120, '#ff7a10', 0.5);
    drawVox(ctx, part(name, 'fighter', f, { model: blownApart(FIGHTER, 0.8, 7, (cx, cy) => cx <= 1 || cy >= -3), k: 'b' }), x, y, { rim: '#ffe0a0', shadow: 0.7, glow: 1.1 });
    sparkSpray(ctx, x + 30, y + 10, clock, 34, 100, 3);
  } else {
    // The white-hot fighter escapes up and away.
    bloom(ctx, f.at[0], f.at[1] + bob, 110, '#ff9a30', 0.6);
    drawFlames(ctx, f.at[0] + 14, f.at[1] + bob + 18, 7, 8, clock);
    drawVox(ctx, part(name, 'fighter', f), f.at[0], f.at[1] + bob, { rim: '#ffe0a0' });
  }
}

/** A flame of square sparks from a tail point back along a line, white at the root. */
function flameTrail(ctx, tx, ty, ex, ey, clock, q = 12) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 14; i++) {
    const k = i / 14, j = Math.sin(clock * 40 + i * 2.1) * q * 0.3, s = q * (1 - k * 0.7);
    ctx.globalAlpha = 1 - k;
    ctx.fillStyle = k < 0.15 ? '#ffffff' : k < 0.5 ? '#ffd040' : '#ff5a20';
    ctx.fillRect(tx + (ex - tx) * k - s / 2 + j, ty + (ey - ty) * k - s / 2, s, s);
  }
  ctx.restore();
}

/** The rule in two short heavy lines, one colour each, and the length of a run. */
function ruleLines(ctx, x, y, size, align = 'left') {
  // Pale, with a thick dark edge and a dark halo: they read on any part of the burst.
  const o = { weight: 0.26, align, ow: 5, glow: '#0a0018', glowBlur: 18 };
  letter(ctx, 'FLY HOT, SCORE MORE', x, y, size, { ...o, fill: ['#ffffff', '#ffe890'] });
  letter(ctx, '↓ CASH IN BEFORE IT BITES', x, y + size * 1.8, size, { ...o, fill: ['#ffffff', '#b0f6ff'] });
}

/** The title's picture: a burst behind the Wraith, its jaws wide over the fighter, the stalkers closing in. */
function titlePicture(ctx, clock) {
  const S = SCENES.title, w = S.wraith, f = S.fighter;
  drawSpace(ctx, clock, true, 1);
  // Deep space, and one light in it: the furnace's heat pouring out of the throat, past the fighter.
  const [bx, by] = onWraith(w, THROAT(w)), aim = Math.atan2(f.at[1] - by, f.at[0] - bx);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(bx, by, 0, bx, by, 560);
  for (const [k, c] of [[0, 'rgba(255,236,160,1)'], [0.25, 'rgba(255,150,40,0.7)'], [0.6, 'rgba(255,70,20,0.22)'], [1, 'rgba(120,10,0,0)']]) g.addColorStop(k, c);
  ctx.fillStyle = g;
  for (let i = -4; i <= 4; i++) {
    const a = aim + i * 0.11 + 0.02 * Math.sin(clock * 3 + i), half = 0.035 + 0.015 * ((i + 4) % 3);
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.arc(bx, by, 700, a - half, a + half); ctx.fill();
  }
  bloom(ctx, bx, by, 190, '#ff8a20', 0.8);
  ctx.restore();
  for (const st of S.stalkers) drawVox(ctx, closeUp(`ts${st.s}`, 'stalker', st.s, { pose: st.pose, D: 34, locked: true }), st.at[0], st.at[1], { rim: '#ff5ae0', shadow: 0.5 });
  // A violet light behind the head, so its dark shape stands against the black.
  const [hx, hy] = onWraith(w, EYE(w, 0));
  bloom(ctx, hx + 40, hy - 10, 330, '#8a2aff', 0.55);
  drawVox(ctx, part('title', 'wraith', w), w.at[0], w.at[1], { rim: '#ff5ae0', glow: 1 + 0.25 * Math.sin(clock * 7) });
  // Its eyes, burning: seen in one beat.
  eyeGlow(ctx, w, 70, 0.9);
  // The fighter tears away under the teeth, its exhaust pouring back into the furnace.
  const [tx, ty] = onWraith(w, THROAT(w));
  flameTrail(ctx, f.at[0] + 40, f.at[1] - 30, tx, ty, clock, 20);
  bloom(ctx, f.at[0], f.at[1], 230, '#ffb030', 0.75);
  drawVox(ctx, part('title', 'fighter', f), f.at[0], f.at[1], { rim: '#fff0c0', shadow: 0.6, glow: 1.2 });
  // The lock: red corners round the fighter.
  ctx.save();
  ctx.strokeStyle = ctx.shadowColor = '#ff2a3a'; ctx.lineWidth = 5; ctx.shadowBlur = 12;
  const r = 100 + 6 * Math.sin(clock * 8), [cx, cy] = f.at;
  ctx.beginPath();
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ctx.moveTo(cx + sx * r, cy + sy * (r - 28)); ctx.lineTo(cx + sx * r, cy + sy * r); ctx.lineTo(cx + sx * (r - 28), cy + sy * r); }
  ctx.stroke();
  ctx.restore();
}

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
  letter(ctx, text, x0 + w / 2, cy, size, { fill: '#ffffff', ink: '#2a0024', align: 'center', weight: 0.22, ow: 5 });
  return { x0, y0: cy - h / 2, x1: x0 + w, y1: cy + h / 2 };
}

/** The logo's hot metal: white at the top, burning down to red. */
export const HOT = ['#ffffff', '#fff2a0', '#ffc040', '#ff7a1a', '#ff3a1a'];
const COLD_RED = ['#ffffff', '#ffd0e0', '#ff7a9a', '#ff3a5a', '#c0102a'];

/** HEATSEEK, huge, in neon pixel letters: white and cyan above, magenta below, a stepped block shadow, a glow. */
export function logo(ctx, x, y, size, lines = ['HEATSEEK']) {
  lines.forEach((t, i) => letter(ctx, t, x, y + i * size * 1.3, size, { fill: ['#ffffff', '#b0fcff', '#30e8ff', '#30e8ff', '#ff8aec', '#ff5ae0', '#ff3ad8'], depth: [size * 0.08, size * 0.1, '#5a0a6a'], glow: '#1a0024', glowBlur: size * 0.3, ow: 4, wide: 1.2 }));
}

/** Title: the bite, the logo (two big lines), the run's length, one button, the rule. */
export function drawTitle(ctx, demo, clock) {
  titlePicture(ctx, clock);
  logo(ctx, 30, 70, 76, ['HEAT', 'SEEK']);
  letter(ctx, '60 SECONDS', 34, 250, 22, { fill: '#ffe41a', wide: 1.3, ow: 4, glow: '#0a0018', glowBlur: 12 });
  button(ctx, 'PRESS ← → TO FLY', 30, 318, clock, 'left', 22);
  ruleLines(ctx, 932, 530, 24, 'right');
}


/** Game over: the Wraith's picture on the left; cause, score, class, three figures, the button. */
export function drawGameOver(ctx, run, clock) {
  ctx.save();
  drawSpace(ctx, clock, true, run.zone);
  // One continuous scene: the sky shades softly darker under the words, with no edge anywhere.
  const shade = ctx.createLinearGradient(360, 0, 660, 0);
  shade.addColorStop(0, 'rgba(5,1,12,0)'); shade.addColorStop(1, 'rgba(5,1,12,0.45)');
  ctx.fillStyle = shade;
  ctx.fillRect(360, 0, W - 360, H);
  ctx.restore();

  const won = run.reason === 'survived';
  overPicture(ctx, won ? 'sore' : 'fed', clock);

  const x = 700;
  const head = won ? 'YOU SURVIVED' : 'SIGNAL LOST';
  letter(ctx, head, x, 62, fitSize(head, 40, 440, 0.24), { fill: won ? HOT : COLD_RED, depth: [3, 5, won ? '#7a0828' : '#4a0010'], glow: won ? 'rgba(255,90,30,0.8)' : 'rgba(255,40,80,0.7)', glowBlur: 16, slant: 0.1, weight: 0.24, align: 'center' });
  // Every line here at least 21 px: 8 px on a picture shrunk to 382 wide.
  letter(ctx, run.cause, x, 112, fitSize(run.cause, 22, 440, 0.2, 1.05), { fill: '#ffffff', align: 'center', wide: 1.05 });

  letter(ctx, 'FINAL SCORE', x, 156, 21, { fill: '#7af6ff', ink: '#05010c', align: 'center' });
  const score = num(run.score);
  const big = fitSize(score, 64, 430, 0.22, 1.05);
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
  letter(ctx, rank.next ? `NEXT: ${rank.next.title} AT ${num(rank.next.at)}` : 'THE TOP CLASS', x, 336, 21, { fill: '#ffffff', align: 'center', wide: 1.05 });

  // Three true figures of the run.
  const figures = [[`x${heatMultiplier(run.stats.maxHeat)}`, 'PEAK HEAT'], [String(run.stats.kills), 'DOWNED'], [num(run.best), run.newBest ? 'NEW BEST' : 'BEST']];
  figures.forEach(([v, l], i) => {
    const cx = x - 150 + i * 150;
    ctx.save();
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = '#05010c';
    ctx.beginPath(); ctx.roundRect(cx - 72, 360, 144, 88, 10); ctx.fill();
    ctx.restore();
    const vs = fitSize(v, 30, 128);
    letter(ctx, v, cx, 388, vs, { fill: i === 2 && run.newBest ? ['#ffffff', '#3dffb4'] : '#ffffff', align: 'center' });
    letter(ctx, l, cx, 426, 21, { fill: '#7af6ff', ink: '#05010c', align: 'center', wide: 0.9 });
  });

  if (run.overT > 0.9) button(ctx, 'PRESS ← → TO FLY AGAIN', x, 506, clock, 'center', 22);
}

