// The cabinet screens: the title (one frightening moment of the rule) and the game over (the story of the run).
import { W, H, heatMultiplier } from './rules.js';
import { rankFor } from './heat-score.js';
import { letter, letterRuns, textWidth, fitSize, bloom } from './draw-neon.js';
import { closeUp, drawArt, drawFlames } from './draw-cast.js';
import { num } from './draw-panel.js';
import { skyFor } from './draw-scene.js';
import { bakeSolid, drawSolid, project, solidsOn, worldOf } from './draw-solid.js';

// ---- The solid scenes: one camera, the Wraith's head and the fighter placed in the world for each picture ----
const CAM = { pos: [0, 0, 7], tgt: [0, 0, 0], fov: 0.62 };
export const SCENES = {
  // The instant before the bite: the Wraith lunges down-left, jaws closing on the white-hot fighter's tail.
  title: { cam: CAM, head: { pos: [1.75, 0.6, -0.6], yaw: -0.95, pitch: 0.3, roll: 0.12, scale: 1.85, jaw: 0.72, squint: 0.7, fire: 1.3 },
    ship: { pos: [-0.55, -0.62, 2.1], yaw: -0.72, pitch: 0.4, roll: 0.55, scale: 1.05, heat: 1 } },
  // Seized: jaws shut on the crumpled fighter, still bright and sparking, the eyes gleeful.
  // (The fighter lies across the jaws facing the camera, nose to the right: yaw and roll a quarter turn each.)
  fed: { cam: CAM, head: { pos: [-1.85, 0.3, 0], yaw: 0.6, pitch: 0.15, roll: -0.05, scale: 1.5, jaw: 0.14, squint: -0.3, glee: 1, fire: 1.2, look: [0, 0, 1] },
    ship: { yaw: Math.PI / 2 + 0.2, pitch: 0.15, roll: Math.PI / 2 - 0.45, scale: 1.0, heat: 0.5, crumple: 0.6 }, held: [0.05, -0.3, 0.92] },
  // Shot down: it grins down at the wreck tumbling away below.
  gloat: { cam: CAM, head: { pos: [-1.9, 0.65, 0], yaw: 0.6, pitch: 0.5, roll: 0.05, scale: 1.4, jaw: 0.45, squint: 0.2, glee: 1, fire: 1 },
    ship: { pos: [-0.75, -1.05, 1.3], yaw: 1.1, pitch: 0.9, roll: 2.3, scale: 0.75, heat: 0.6, crumple: 1 } },
  // Survived: hurt and furious, it watches the white-hot fighter escape.
  sore: { cam: CAM, head: { pos: [-1.65, -0.45, 0], yaw: 0.55, pitch: -0.3, roll: 0.12, scale: 1.5, jaw: 0.65, squint: 1, hurt: 1, fire: 1.1 },
    ship: { pos: [-0.35, 1.45, -0.6], yaw: 0.35, pitch: -1.15, roll: 0.3, scale: 0.55, heat: 1 } },
};
// A fighter held in the jaws: placed at a point of the head (its own units).
for (const s of Object.values(SCENES)) if (s.held) s.ship.pos = worldOf(s.head, s.held);
const HEAD_BOX = [[-1.2, 1.2], [-1.9, 1.1], [-2.1, 1.25]];
const SHIP_BOX = [[-0.85, 0.85], [-0.3, 0.35], [-0.7, 0.85]];
/** The frame px box a part of a scene can cover, from its corners, padded and kept on screen. */
function boxOf(s, part) {
  const B = part === 'head' ? HEAD_BOX : SHIP_BOX;
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (const x of B[0]) for (const y of B[1]) for (const z of B[2]) {
    const [px, py] = project(s, part, [x, y, z], W, H);
    x0 = Math.min(x0, px); y0 = Math.min(y0, py); x1 = Math.max(x1, px); y1 = Math.max(y1, py);
  }
  x0 = Math.max(0, Math.floor(x0 - 10)); y0 = Math.max(0, Math.floor(y0 - 10));
  return [x0, y0, Math.min(W, Math.ceil(x1 + 10)) - x0, Math.min(H, Math.ceil(y1 + 10)) - y0];
}
/** Bake a scene's head and fighter (the head's eyes aimed at the fighter); null without WebGL. */
function solidScene(name) {
  if (!solidsOn()) return null;
  const s = SCENES[name];
  const P = (part, l) => project(s, part, l, W, H);
  const mouth = P('head', [0, -0.3, 0.7]);
  const ship = s.ship ? P('ship', [0, 0, 0]) : null;
  const look = ship ? [(ship[0] - mouth[0]) / 300, -(ship[1] - mouth[1]) / 300, 1] : [0, 0, 1];
  const sc = { ...s, head: { look, ...s.head } };
  // A fighter held in the teeth is rendered with the head, so the teeth close round it.
  if (s.held) return { head: bakeSolid(name, sc, 'both', boxOf(sc, 'head')), ship: null, P, mouth, at: ship };
  return {
    head: bakeSolid(name, sc, 'head', boxOf(sc, 'head')),
    ship: s.ship ? bakeSolid(name, sc, 'ship', boxOf(sc, 'ship')) : null,
    P, mouth, at: ship,
  };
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

/** The game over's picture, solid, on the left: false without WebGL. */
function solidOver(ctx, name, clock) {
  const S = solidScene(name);
  if (!S || !S.head) return false;
  const bob = Math.sin(clock * 2) * 3;
  const [hx, hy] = S.P('head', [0, 0.4, -0.6]);
  bloom(ctx, hx, hy, 340, name === 'sore' ? '#2a6aff' : '#ff2a5a', 0.5);
  bloom(ctx, hx, hy, 150, name === 'sore' ? '#9ae8ff' : '#ffb0a0', 0.35);
  if (name === 'fed') {
    drawSolid(ctx, S.head);
    // The fighter in its teeth, still burning bright, sparking at both ends.
    const a = S.P('ship', [0, 0, 0.7]), b = S.P('ship', [0, 0, -0.6]);
    bloom(ctx, S.at[0], S.at[1], 120, '#ff8a20', 0.7);
    sparkSpray(ctx, a[0], a[1], clock, 26, 80, 1);
    sparkSpray(ctx, b[0], b[1], clock, 26, 80, 2);
    return true;
  }
  drawSolid(ctx, S.head, 0, bob * 0.5);
  if (name === 'gloat') {
    // The wreck tumbles away below, trailing fire.
    bloom(ctx, S.at[0], S.at[1] + bob, 110, '#ff6a10', 0.8);
    drawSolid(ctx, S.ship, 0, bob);
    sparkSpray(ctx, S.at[0], S.at[1] + bob, clock, 30, 70, 3);
  } else {
    // The white-hot fighter escapes up and away, its flame pointing back at the Wraith.
    const tail = S.P('ship', [0, 0, -0.62]);
    flameTrail(ctx, tail[0], tail[1] + bob, tail[0] + (tail[0] - S.at[0]) * 2.6, tail[1] + bob + (tail[1] - S.at[1]) * 2.6, clock, 0);
    bloom(ctx, S.at[0], S.at[1] + bob, 110, '#ff9a30', 0.6);
    drawSolid(ctx, S.ship, 0, bob);
  }
  return true;
}

/** Speed: streaks across the whole frame along a direction, moving with the clock. */
function streaks(ctx, ang, clock, n = 46, col = '140,220,255') {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const dx = Math.cos(ang), dy = Math.sin(ang);
  for (let i = 0; i < n; i++) {
    const len = 60 + 160 * (((i * 31) % 10) / 10);
    const run = ((clock * (700 + (i % 5) * 120) + i * 211) % (W + 400)) - 200;
    const px = ((i * 97) % 100) / 100 * W + dx * run, py = ((i * 57) % 100) / 100 * H + dy * run;
    const x = ((px % W) + W) % W, y = ((py % H) + H) % H;
    ctx.strokeStyle = `rgba(${col},${0.06 + 0.1 * (((i * 13) % 7) / 7)})`;
    ctx.lineWidth = 1 + (i % 3);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - dx * len, y - dy * len); ctx.stroke();
  }
  ctx.restore();
}

/** A flame from a tail point back along a line, white at the root, and sparks flying where it meets teeth. */
function flameTrail(ctx, tx, ty, ex, ey, clock, sparks = 40) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  const fl = ctx.createLinearGradient(tx, ty, ex, ey);
  fl.addColorStop(0, 'rgba(255,255,240,1)'); fl.addColorStop(0.3, 'rgba(255,200,80,0.9)'); fl.addColorStop(1, 'rgba(255,60,20,0)');
  ctx.strokeStyle = fl;
  const f = 1 + 0.08 * Math.sin(clock * 37);
  for (const [wd, al] of [[46, 0.35], [26, 0.7], [11, 1]]) { ctx.globalAlpha = al; ctx.lineWidth = wd * f; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(ex, ey); ctx.stroke(); }
  ctx.globalAlpha = 1;
  for (let i = 0; i < sparks; i++) {
    const k = (((i * 37) % 100) / 100 + clock * 1.7) % 1, a = i * 2.4;
    const bx = ex + (tx - ex) * 0.15 + Math.cos(a) * 60 * k, by = ey + (ty - ey) * 0.15 + Math.sin(a) * 44 * k - 20 * k * k;
    ctx.globalAlpha = 1 - k;
    ctx.fillStyle = i % 3 ? '#ffd060' : '#ffffff';
    const sz = 2 + (i % 3);
    ctx.fillRect(bx, by, sz, sz);
  }
  ctx.restore();
}

/** Red lock-on brackets round a point, pulsing. */
function lockBrackets(ctx, x, y, r, clock) {
  const s = r * (1 + 0.05 * Math.sin(clock * 10));
  ctx.save();
  ctx.strokeStyle = '#ff2a3a'; ctx.lineWidth = 4; ctx.shadowColor = '#ff2a3a'; ctx.shadowBlur = 10;
  for (const [ax, ay] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const cx = x + ax * s, cy = y + ay * s;
    ctx.beginPath(); ctx.moveTo(cx, cy - ay * 22); ctx.lineTo(cx, cy); ctx.lineTo(cx - ax * 22, cy); ctx.stroke();
  }
  ctx.restore();
}

/** The title's two lines of rule, in heavy type with the key words in colour. */
function ruleLines(ctx, x, y, size, align = 'left') {
  const o = { weight: 0.25, align };
  letterRuns(ctx, [['HOT', '#ff8a1a'], ['SCORES', '#ffe070'], ['MORE', '#ffe070'], ['-', '#ffffff'], ['AND', '#ffffff'], ['BRINGS', '#ffffff'], ['THE', '#ffffff'], ['WRAITH', '#4ae8f0']], x, y, size, o);
  letterRuns(ctx, [['↓', '#ffe070'], ['VENTS', '#ffe070'], ['THE', '#ffffff'], ['HEAT', '#ff8a1a'], ['AND', '#ffffff'], ['CASHES', '#ffe070'], ['IT', '#ffffff'], ['IN', '#ffffff']], x, y + size * 1.9, size, o);
}

/** The solid title, or false without WebGL. */
function solidTitle(ctx, clock) {
  const S = solidScene('title');
  if (!S || !S.head) return false;
  const bob = Math.sin(clock * 2) * 4, creep = Math.sin(clock * 1.3) * 3;
  // A dark, cool sky, and a hard light behind the head.
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#050918'); sky.addColorStop(0.6, '#0a1030'); sky.addColorStop(1, '#140a2c');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  const [hx, hy] = S.P('head', [0.15, 0.6, -0.8]);
  bloom(ctx, hx, hy, 440, '#1a8aff', 0.6);
  bloom(ctx, hx, hy, 190, '#bff4ff', 0.6);
  const tail = S.P('ship', [0, 0, -0.62]), nose = S.P('ship', [0, 0, 0.8]);
  streaks(ctx, Math.atan2(nose[1] - S.mouth[1], nose[0] - S.mouth[0]), clock);
  drawSolid(ctx, S.head, 0, creep);
  flameTrail(ctx, tail[0], tail[1] + bob, S.mouth[0] + (tail[0] - S.mouth[0]) * 0.05, S.mouth[1] + creep, clock);
  bloom(ctx, S.at[0], S.at[1] + bob, 170, '#ff9a30', 0.55);
  bloom(ctx, tail[0], tail[1] + bob, 90, '#fff0c0', 0.8);
  drawSolid(ctx, S.ship, 0, bob);
  // White-hot: the fighter's own light, added over it once more.
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.2;
  drawSolid(ctx, S.ship, 0, bob);
  ctx.restore();
  lockBrackets(ctx, S.at[0], S.at[1] + bob, Math.hypot(nose[0] - tail[0], nose[1] - tail[1]) * 0.4, clock);

  logo(ctx, 34, 72, 78);
  button(ctx, 'PRESS ← → TO FLY', 34, 262, clock, 'left', 18);
  ruleLines(ctx, 34, 536, 19);
  return true;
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
 * Title: the instant before the bite, in solid models (above); without WebGL, the painted face over the white-hot
 * fighter. HEATSEEK huge on two lines, one button, and the rule in two lines with its key words in colour.
 */
export function drawTitle(ctx, demo, clock) {
  if (solidTitle(ctx, clock)) return;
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
  button(ctx, 'PRESS ← → TO FLY', 40, 330, clock, 'left');
  // The rule across the bottom, on a dark band so it reads over the fighter's flames.
  ctx.save();
  ctx.globalAlpha = 0.7;
  ctx.fillStyle = '#05010c';
  ctx.fillRect(0, 516, W, 84);
  ctx.restore();
  ruleLines(ctx, 34, 536, 19);
}


/**
 * Game over: what happened to the fighter, told by the Wraith's face on the left (grinning over the burning wreck,
 * or snarling as the white-hot fighter flies clear), and on the right what ended it, the score very large, the class
 * and what the next class needs, three true figures of the run, and the one button.
 */
export function drawGameOver(ctx, run, clock) {
  ctx.save();
  ctx.drawImage(skyFor(run.zone), 0, 0, W, H);
  // One continuous scene: the sky shades softly darker under the words, with no edge anywhere.
  const shade = ctx.createLinearGradient(360, 0, 660, 0);
  shade.addColorStop(0, 'rgba(5,1,12,0)'); shade.addColorStop(1, 'rgba(5,1,12,0.45)');
  ctx.fillStyle = shade;
  ctx.fillRect(360, 0, W - 360, H);
  ctx.restore();

  const won = run.reason === 'survived';
  const bob = Math.sin(clock * 2) * 4;
  const FX = 250, FY = 250, FS = 1.2;
  // The solid picture, or (without WebGL) the painted one.
  const solid = solidOver(ctx, won ? 'sore' : run.cause === 'SEIZED BY THE WRAITH' ? 'fed' : 'gloat', clock);
  if (!solid && won) {
    // It lost its prey: furious, it watches the fighter go.
    bloom(ctx, FX, FY - 20, 300, '#7a20ff', 0.45);
    drawArt(ctx, closeUp('sore', 'wraith', FS * 0.85, { mood: 'hurt', look: [0.7, 0.7] }), FX - 40, FY - 40);
    bloom(ctx, FX + 90, 430 + bob, 160, '#ff7a20', 0.6);
    drawFlames(ctx, FX + 90, 450 + bob, 1.3, 8, clock, 0.25);
    drawArt(ctx, closeUp('clear', 'fighter', 1.3, { heat: 8 }), FX + 90, 450 + bob, { angle: 0.25 });
  } else if (!solid) {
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
  letter(ctx, head, x, 62, fitSize(head, 40, 440, 0.24), { fill: won ? HOT : COLD_RED, depth: [3, 5, won ? '#7a0828' : '#4a0010'], glow: won ? 'rgba(255,90,30,0.8)' : 'rgba(255,40,80,0.7)', glowBlur: 16, slant: 0.1, weight: 0.24, align: 'center' });
  letter(ctx, run.cause, x, 112, fitSize(run.cause, 17, 440, 0.2, 1.05), { fill: '#ffffff', align: 'center', wide: 1.05 });

  letter(ctx, 'FINAL SCORE', x, 158, 14, { fill: '#7af6ff', ink: null, align: 'center' });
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
    const vs = fitSize(v, 28, 120);
    letter(ctx, v, cx, 390, vs, { fill: i === 2 && run.newBest ? ['#ffffff', '#3dffb4'] : '#ffffff', align: 'center' });
    letter(ctx, l, cx, 420, 12, { fill: '#7af6ff', ink: null, align: 'center' });
  });

  if (run.overT > 0.9) button(ctx, 'PRESS ← → TO FLY AGAIN', x, 500, clock, 'center', 16);
}

