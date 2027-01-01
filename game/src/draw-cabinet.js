// The cabinet screens: the title (one frightening moment of the rule) and the game over (the story of the run).
import { W, H, heatMultiplier } from './rules.js';
import { rankFor } from './heat-score.js';
import { letter, textWidth, fitSize, bloom } from './draw-neon.js';
import { closeUp, drawArt, drawFlames } from './draw-cast.js';
import { num } from './draw-panel.js';
import { skyFor } from './draw-scene.js';
import { bakeSolid, drawSolid, project, solidsOn, worldOf } from './draw-solid.js';

// ---- The solid scenes: one camera; the head and the fighter placed for each picture ----
const CAM = { pos: [0, 0, 7], tgt: [0, 0, 0], fov: 0.62 };
export const SCENES = {
  // The instant before the bite: jaws wide on a furnace, the glowing fighter tearing out toward the viewer.
  title: { cam: CAM, head: { pos: [1.35, 0.7, -0.3], yaw: -0.95, pitch: 0.1, roll: 0.2, scale: 1.55, jaw: 1.55, squint: 1.4, fire: 2.2, look: [-0.66, -0.37, 0.68] },
    ship: { pos: [-1.2, -0.74, 2.346], yaw: -1.017, pitch: 0.372, roll: -0.637, scale: 1, heat: 1 } },
  // Lost: jaws shut on the fighter snapped in two, burning, eyes gleeful.
  fed: { cam: CAM, head: { pos: [-1.85, 0.55, 0], yaw: 0.75, pitch: 0.15, roll: -0.05, scale: 1.3, jaw: 0.2, squint: -0.3, glee: 1, fire: 1.2, look: [0, 0, 1] },
    ship: { yaw: 1.292, pitch: 1.222, roll: 0.974, scale: 0.95, heat: 0.6, crumple: 1, burn: 0.6 }, held: [0.1, -0.36, 0.82], tip: [0, 0, -0.45] },
  // Survived: hurt and furious, it watches the fighter escape up and away.
  sore: { cam: CAM, head: { pos: [-1.85, -0.75, 0], yaw: 0.5, pitch: -0.35, roll: 0.12, scale: 1.2, jaw: 0.65, squint: 1, hurt: 1, fire: 1.1 },
    ship: { pos: [-1.2, 1.2, 0.2], yaw: -2.6, pitch: -0.9, roll: 0.3, scale: 0.75, heat: 1 } },
};
// A fighter held in the jaws: its point `tip` (own units) placed at the head's point `held`.
export function place(s) {
  const a = worldOf(s.head, s.held), b = worldOf({ ...s.ship, pos: [0, 0, 0] }, s.tip ?? [0, 0, 0]);
  s.ship.pos = a.map((v, i) => v - b[i]);
}
for (const s of Object.values(SCENES)) if (s.held) place(s);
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
  if (s.held) {
    const a = boxOf(sc, 'head'), b = boxOf(sc, 'ship'), x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]);
    const box = [x, y, Math.max(a[0] + a[2], b[0] + b[2]) - x, Math.max(a[1] + a[3], b[1] + b[3]) - y];
    return { head: bakeSolid(name, sc, 'both', box), ship: null, P, mouth, at: ship };
  }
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
  bloom(ctx, hx + 60, hy + 40, 560, '#c01ab8', 0.35);
  bloom(ctx, hx, hy, 340, name === 'sore' ? '#2a6aff' : '#ff2a5a', 0.5);
  bloom(ctx, hx, hy, 150, name === 'sore' ? '#9ae8ff' : '#ffb0a0', 0.35);
  const fed = name === 'fed', dy = fed ? 0 : bob * 0.5;
  drawSolid(ctx, S.head, 0, dy);
  for (const sx of [-1, 1]) { const e = S.P('head', [sx * 0.26, 0.15, 0.56]); bloom(ctx, e[0], e[1] + dy, 36, '#ff9a20', 0.55); }
  if (fed) {
    // The fighter hangs from its teeth, snapped in two, burning at the break.
    const [x, y] = S.P('ship', [0, 0, 0.12]);
    bloom(ctx, x, y, 90, '#ff7a10', 0.9);
    flameTrail(ctx, x, y, x + 10, y - 90, clock, 0.6);
    sparkSpray(ctx, x, y, clock, 30, 80, 3);
  } else {
    // The white-hot fighter escapes up and away, its flame pointing back at the Wraith.
    const tail = S.P('ship', [0, 0, -0.62]);
    flameTrail(ctx, tail[0], tail[1] + bob, tail[0] + (tail[0] - S.at[0]) * 2.6, tail[1] + bob + (tail[1] - S.at[1]) * 2.6, clock);
    bloom(ctx, S.at[0], S.at[1] + bob, 110, '#ff9a30', 0.6);
    drawSolid(ctx, S.ship, 0, bob);
  }
  return true;
}

/** A flame from a tail point back along a line, white at the root. */
function flameTrail(ctx, tx, ty, ex, ey, clock, thick = 1) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  const fl = ctx.createLinearGradient(tx, ty, ex, ey);
  fl.addColorStop(0, 'rgba(255,255,240,1)'); fl.addColorStop(0.3, 'rgba(255,200,80,0.9)'); fl.addColorStop(1, 'rgba(255,60,20,0)');
  ctx.strokeStyle = fl;
  const f = 1 + 0.08 * Math.sin(clock * 37);
  for (const [wd, al] of [[46, 0.35], [26, 0.7], [11, 1]]) { ctx.globalAlpha = al; ctx.lineWidth = wd * f * thick; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(ex, ey); ctx.stroke(); }
  ctx.restore();
}

/** The rule in two short heavy lines, one colour each, and the length of a run. */
function ruleLines(ctx, x, y, size, align = 'left') {
  // Pale, with a thick dark edge and a dark halo: they read on any part of the burst.
  const o = { weight: 0.26, align, ow: 5, glow: '#0a0018', glowBlur: 18 };
  letter(ctx, 'FLY HOT, SCORE MORE', x, y, size, { ...o, fill: ['#ffffff', '#ffe890'] });
  letter(ctx, '↓ CASH IN BEFORE IT BITES', x, y + size * 1.8, size, { ...o, fill: ['#ffffff', '#b0f6ff'] });
}

/** The solid title, or false without WebGL. */
function solidTitle(ctx, clock) {
  const S = solidScene('title');
  if (!S || !S.head) return false;
  // A burst of hot magenta into orange behind the head, electric blue only in the far corners, its rays turning.
  const [bx, by] = S.P('head', [0, 0.3, -0.6]);
  const g = ctx.createRadialGradient(bx, by, 0, bx, by, 1000);
  for (const [k, c] of [[0, '#ffe080'], [0.16, '#ffa020'], [0.36, '#ff3a5a'], [0.56, '#e01ab8'], [0.78, '#6a1ad0'], [1, '#0a2ab0']]) g.addColorStop(k, c);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const rays = ctx.createRadialGradient(bx, by, 60, bx, by, 900);
  rays.addColorStop(0, 'rgba(255,230,160,0.22)'); rays.addColorStop(1, 'rgba(255,120,200,0)');
  ctx.fillStyle = rays;
  for (let i = 0; i < 28; i++) {
    const a = i * 0.2244 + clock * 0.05;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.arc(bx, by, 1000, a, a + 0.05 + 0.03 * (i * 7 % 3)); ctx.fill();
  }
  ctx.restore();
  drawSolid(ctx, S.head);
  // Molten light running off the near teeth.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const f = 0.2 + i * 0.33, len = i === 1 ? 0.32 : 0.17 - 0.015 * i;
    const [x, y] = S.P('head', [0.015 - 0.225 * Math.sin(f), -0.2 - len, 0.48 + 0.53 * Math.cos(f) - 0.04 * len]);
    const k = (clock * 0.7 + i * 0.37) % 1, dl = 10 + 18 * k;
    const gr = ctx.createLinearGradient(x, y, x, y + dl);
    gr.addColorStop(0, '#fffadc'); gr.addColorStop(0.5, '#ffaa28'); gr.addColorStop(1, 'rgba(255,60,10,0)');
    ctx.strokeStyle = gr;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + dl); ctx.stroke();
  }
  ctx.restore();
  // The exhaust still between the teeth, the fighter's glow, the fighter, and the lock on it.
  const th = S.P('head', [0, -0.3, 0.2]);
  for (const sx of [-0.15, 0.15]) { const e = S.P('ship', [sx, 0, -0.75]); flameTrail(ctx, e[0], e[1], th[0], th[1], clock, 0.55); }
  const [cx, cy] = S.at;
  bloom(ctx, cx, cy, 260, '#ff8a20', 0.7);
  bloom(ctx, cx, cy, 117, '#fff0c0', 0.5);
  ctx.save();
  ctx.shadowColor = '#fff0b0'; ctx.shadowBlur = 36;
  drawSolid(ctx, S.ship);
  ctx.restore();
  const pts = [[0, 0, 1.1], [0, 0, -0.75], [-0.82, 0, -0.45], [0.82, 0, -0.45]].map((l) => S.P('ship', l));
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs) + 20, y0 = Math.min(...ys) + 20, x1 = Math.max(...xs) - 20, y1 = Math.max(...ys) - 20;
  ctx.save();
  ctx.strokeStyle = ctx.shadowColor = '#ff2a3a'; ctx.lineWidth = 4; ctx.shadowBlur = 12;
  ctx.beginPath();
  for (const [x, y, sx, sy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) { ctx.moveTo(x + sx * 30, y); ctx.lineTo(x, y); ctx.lineTo(x, y + sy * 30); }
  ctx.stroke();
  ctx.restore();
  const eye = S.P('head', [-0.26, 0.15, 0.56]);
  bloom(ctx, eye[0], eye[1], 50, '#ff9a20', 0.6);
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
  letter(ctx, text, x0 + w / 2, cy, size, { fill: '#ffffff', ink: '#2a0024', align: 'center', weight: 0.22, ow: 5 });
  return { x0, y0: cy - h / 2, x1: x0 + w, y1: cy + h / 2 };
}

/** The logo's hot metal: white at the top, burning down to red. */
export const HOT = ['#ffffff', '#fff2a0', '#ffc040', '#ff7a1a', '#ff3a1a'];
const COLD_RED = ['#ffffff', '#ffd0e0', '#ff7a9a', '#ff3a5a', '#c0102a'];

/** HEATSEEK, huge, in two stacked lines of heavy hot metal with depth and glow. */
export function logo(ctx, x, y, size) {
  const o = { fill: ['#ffffff', '#fff2a0', '#ffc040', '#ffa830'], depth: [size * 0.06, size * 0.1, '#7a0828'], glow: '#1a0010', glowBlur: size * 0.3, shine: '#ffffff', slant: 0.12, weight: 0.24, wide: 1.25 };
  letter(ctx, 'HEAT', x, y, size, o);
  letter(ctx, 'SEEK', x, y + size * 1.32, size, o);
}

/** Title: the bite (solid, else the painted face and fighter), the logo, the run's length, one button, the rule. */
export function drawTitle(ctx, demo, clock) {
  if (!solidTitle(ctx, clock)) {
    drawArt(ctx, closeUp('title', 'wraith', 1.3, { mood: 'strike', look: [-0.6, 1] }), 700, 220);
    drawFlames(ctx, 330, 420, 1.6, 8, clock, -0.3);
    drawArt(ctx, closeUp('hero', 'fighter', 1.6, { heat: 8 }), 330, 420, { angle: -0.3 });
  }
  logo(ctx, 34, 62, 66);
  letter(ctx, '60 SECONDS', 38, 222, 15, { fill: '#ffe070', weight: 0.24, wide: 1.3, ow: 4.5, glow: '#0a0018', glowBlur: 12 });
  button(ctx, 'PRESS ← → TO FLY', 34, 282, clock, 'left', 17);
  ruleLines(ctx, 930, 536, 22, 'right');
}


/** Game over: the Wraith's picture on the left; cause, score, class, three figures, the button. */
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
  // The solid picture, or (without WebGL) the painted face over the fighter, escaping or wrecked.
  if (!solidOver(ctx, won ? 'sore' : 'fed', clock)) {
    bloom(ctx, 230, 220, 300, won ? '#7a20ff' : '#ff2a6a', 0.45);
    drawArt(ctx, closeUp(won ? 'sore' : 'feed', 'wraith', 1.05, { mood: won ? 'hurt' : 'feed', look: [0.4, 1] }), 230, 220);
    if (won) drawFlames(ctx, 330, 470, 1.2, 8, clock, 0.25);
    drawArt(ctx, closeUp('hero', 'fighter', 1.6), 330, 470, { angle: won ? 0.25 : 2.6, alpha: won ? 1 : 0.5, k: 0.75 });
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

