// Boot: title (over a live demo sortie) → 60-second run → game over → restart. Fixed 60 Hz steps, drawn every frame.
import { W, H } from './rules.js';
import { newRun, stepRun, restartRun, secondsLeft, STEP } from './run.js';
import { autopilot } from './autopilot.js';
import { drawRunScene, drawSpace } from './draw-scene.js';
import { drawPanel } from './draw-panel.js';
import { drawTitle, drawGameOver } from './draw-cabinet.js';
import { prepareShot } from './shots.js';
import { prewarm, QUALITY } from './draw-voxels.js';
import { unlockSound, playSfx, toggleMute } from './sfx.js';
import { startMusic, musicFollows } from './music.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const fixedSeed = params.has('seed') ? Number(params.get('seed')) || 1 : 0;
let seedCounter = fixedSeed || (Math.floor(Math.random() * 1e9) + 1);

const app = { mode: 'title', demo: newRun(seedCounter + 7777, 0, true), run: null, best: loadBest(), clock: 0, keys: { left: false, right: false, down: false } };
app.demo.best = 0;
window.__heatseek = app;

function loadBest() {
  try { return Number(localStorage.getItem('heatseek.best')) || 0; } catch { return 0; }
}
function saveBest(v) {
  try { localStorage.setItem('heatseek.best', String(v)); } catch { /* storage may be blocked */ }
}

function fit() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const scale = Math.min(innerWidth / W, innerHeight / H);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.width = `${Math.round(W * scale)}px`;
  canvas.style.height = `${Math.round(H * scale)}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener('resize', fit);
fit();

function startRun() {
  seedCounter = fixedSeed ? seedCounter + 1 : seedCounter + 101;
  app.run = app.run ? restartRun({ best: app.best }, seedCounter) : newRun(seedCounter, app.best);
  app.mode = 'play';
  playSfx('start');
}

const ARROWS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'down', ArrowUp: 'up' };
addEventListener('keydown', (ev) => {
  if (ev.key === 'm' || ev.key === 'M') { unlockSound(); toggleMute(); return; }
  const k = ARROWS[ev.key];
  if (!k) return;
  ev.preventDefault();
  unlockSound();
  startMusic();
  if (k !== 'up') app.keys[k] = true;
  if (app.mode === 'title' && k !== 'down') startRun();
  else if (app.mode === 'over' && app.run.overT > 0.9 && k !== 'down') startRun();
});
addEventListener('keyup', (ev) => {
  const k = ARROWS[ev.key];
  if (k && k !== 'up') app.keys[k] = false;
});
addEventListener('blur', () => { app.keys.left = app.keys.right = app.keys.down = false; });

let lastTick = 0;
/** One fixed step of whatever screen is up. */
function tick() {
  app.clock += STEP;
  if (app.mode === 'title') {
    stepRun(app.demo, autopilot(app.demo));
    if (app.demo.over || app.demo.t > 19) { app.demo = newRun(app.demo.seed + 1, 0, true); }
    return;
  }
  const run = app.run;
  const before = Math.ceil(secondsLeft(run));
  stepRun(run, app.mode === 'play' ? { left: app.keys.left, right: app.keys.right, vent: app.keys.down } : {});
  for (const ev of run.events) playSfx(ev, run.ship.heat);
  if (app.mode === 'play') {
    const now = Math.ceil(secondsLeft(run));
    if (now !== before && now <= 10 && now > 0) playSfx('tick');
    if (run.over) { app.mode = 'over'; app.best = run.best; saveBest(app.best); }
  }
  musicFollows(app);
}

function render() {
  ctx.clearRect(0, 0, W, H);
  if (app.mode === 'title') {
    // The title stands in the first sector's nebula, under its burning star.
    drawSpace(ctx, app.clock);
    drawTitle(ctx, app.demo, app.clock);
  } else {
    // At game over the story picture shows the fighter, so the frozen scene behind it leaves it out, and the panel.
    const over = app.mode === 'over';
    drawRunScene(ctx, app.run, { clock: app.clock, hideShip: over });
    if (!over) drawPanel(ctx, app.run, app.clock);
    if (app.mode === 'over') drawGameOver(ctx, app.run, app.clock);
  }
}

// Frame timing: the script time to step and draw each frame (avg), and the time between frames as the player gets
// them (gap). If frames come slower than 50 a second over two seconds of play, the lighter setting (no soft shadows)
// switches on by itself.
const perf = { avg: 0, gap: 16.7, frames: 0, low: QUALITY };
window.__perf = perf;
let warm = false;
let acc = 0;
function frame(ts) {
  const dt = lastTick ? Math.min(0.1, (ts - lastTick) / 1000) : 0;
  lastTick = ts;
  const t0 = performance.now();
  acc += dt;
  while (acc >= STEP) { tick(); acc -= STEP; }
  render();
  const took = performance.now() - t0;
  // Play frames are rendered ahead, a few milliseconds a frame, while the title is up.
  if (!warm) warm = prewarm(app.mode === 'title' ? 8 : 3);
  else if (app.mode === 'play') {
    perf.frames++;
    perf.avg += (took - perf.avg) * 0.02;
    perf.gap += (dt * 1000 - perf.gap) * 0.02;
    if (perf.frames > 120 && (perf.gap > 20 || perf.avg > 12)) QUALITY.low = true;
  }
  requestAnimationFrame(frame);
}

if (prepareShot(app, params)) {
  prewarm(Infinity);
  render();
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
}
