// One 60-second dive: rising zones, hits, glow, game over and a clean restart. Pure and seeded: no DOM, no clock.
import { RUN_SECONDS, ZONES, HUNTERS, HEARTS, PIP, CLOAK, SHOT, DROP, CLOSE_CALL_PX, MAX_GLOW, W, H, zoneAt, glowMultiplier } from './rules.js';
import { newPip, flyPip, autoFireBlaster, cloakAndBank, brighten, gapToPip } from './pip.js';
import { spawnHorde, moveHorde, huntPip } from './horde.js';
import { scoreHunter, scoreCloseCall, scoreCloakBank, scoreSurvivor, popup } from './shine-score.js';

export const STEP = 1 / 60;

/** A new run from a seed. Only the best score carries over from the last one. `attract` is the title's demo horde. */
export function newRun(seed, best = 0, attract = false) {
  const run = {
    seed, rng: makeRng(seed), t: 0, attract, zone: 0, zoneT: 0, wave: 0, nextId: 1,
    pip: newPip(), hearts: HEARTS, score: 0, best, newBest: false,
    shots: [], enemies: [], hazards: [], drops: [], popups: [], particles: [],
    sparkClock: 1.6, diveClock: 2.4, waveClock: 0, shake: 0, flash: 0,
    over: false, overT: 0, reason: '', cause: '', events: [], cloakWas: false,
    stats: { kills: 0, maxGlow: 0, banks: 0, bestBank: 0, closeCalls: 0, hits: 0, zoneReached: 0 },
  };
  spawnHorde(run);
  return run;
}

/** Advance the run by one fixed step with this step's input {left, right, cloak}. */
export function stepRun(run, input, dt = STEP) {
  run.events.length = 0;
  ageEffects(run, dt);
  if (run.over) { run.overT += dt; return run; }
  run.t += dt;
  run.zoneT += dt;

  const z = zoneAt(run.t);
  if (z !== run.zone) {
    run.zone = z;
    run.zoneT = 0;
    run.stats.zoneReached = z;
    run.events.push('zone');
    spawnHorde(run);
  }
  if (run.enemies.length === 0) {
    run.waveClock += dt;
    if (run.waveClock > 0.7) { run.waveClock = 0; spawnHorde(run); }
  }

  const pip = run.pip;
  flyPip(pip, input, dt);
  if (input.cloak && !run.cloakWas && pip.cloakCd <= 0) {
    const g = pip.glow;
    scoreCloakBank(run, cloakAndBank(run), g);
    if (g > 0) run.events.push('bank');
    burst(run, pip.x, PIP.y - 10, 26, 'cloak', 240);
  }
  run.cloakWas = !!input.cloak;
  if (!run.attract) autoFireBlaster(run, dt);
  moveHorde(run, dt);
  huntPip(run, dt);
  moveBolts(run, dt);
  moveHazards(run, dt);
  moveDrops(run, dt);
  diversBite(run);

  if (!run.over && run.t >= RUN_SECONDS) {
    run.t = RUN_SECONDS;
    const pts = scoreSurvivor(run);
    endRun(run, 'surfaced', `SURVIVED +${pts}`);
  }
  return run;
}

function moveBolts(run, dt) {
  const keep = [];
  for (const s of run.shots) {
    s.y += s.vy * dt;
    let hit = null;
    for (const e of run.enemies) {
      if (e.y < 20) continue;
      if (Math.hypot(e.x - s.x, e.y - s.y) < HUNTERS[e.kind].r + SHOT.r) { hit = e; break; }
    }
    if (hit) {
      hit.hp--;
      hit.flash = 0.12;
      if (hit.hp <= 0) popHunter(run, hit);
      else run.events.push('thud');
    } else if (s.y > -20) keep.push(s);
  }
  run.shots = keep;
}

function popHunter(run, e) {
  scoreHunter(run, e);
  run.enemies = run.enemies.filter((o) => o !== e);
  for (let i = 0; i < HUNTERS[e.kind].drops; i++) {
    run.drops.push({ x: e.x + (i ? 18 : 0), y: e.y, t: run.rng.next() * 6 });
  }
  burst(run, e.x, e.y, 16, 'hunter', 220);
  run.events.push('pop');
}

function moveHazards(run, dt) {
  const pip = run.pip;
  const keep = [];
  for (const h of run.hazards) {
    h.t += dt;
    h.x += h.vx * dt;
    if (h.kind === 'drip') h.x += Math.cos(h.t * 3 + h.phase) * 40 * dt;
    h.y += h.vy * dt;
    if (pip.cloakT > 0 && Math.hypot(h.x - pip.x, h.y - (PIP.y - 10)) < CLOAK.cloudR) {
      burst(run, h.x, h.y, 4, 'cloak', 80);
      run.events.push('swallow');
      continue;
    }
    const gap = gapToPip(pip, h.x, h.y, h.r);
    if (gap < 0) {
      if (pip.inv <= 0 && !run.attract) { hurtPip(run, h.kind === 'drip' ? 'MELTED BY ACID' : 'ZAPPED BY PLASMA'); continue; }
    } else if (gap < CLOSE_CALL_PX && pip.inv <= 0) h.near = true;
    if (h.near && !h.paid && h.y > PIP.y + 34) { h.paid = true; scoreCloseCall(run, h); }
    if (h.y < H + 20 && h.x > -20 && h.x < W + 20) keep.push(h);
  }
  run.hazards = keep;
}

function moveDrops(run, dt) {
  const pip = run.pip;
  const keep = [];
  for (const d of run.drops) {
    d.t += dt;
    d.y += DROP.fall * dt;
    d.x += Math.sin(d.t * 2.5) * 30 * dt;
    if (Math.hypot(d.x - pip.x, d.y - PIP.y) < DROP.catchR) {
      brighten(pip);
      run.stats.maxGlow = Math.max(run.stats.maxGlow, pip.glow);
      if (pip.glow >= MAX_GLOW) popup(run, `MAX SHINE x${glowMultiplier(MAX_GLOW)}`, pip.x, PIP.y - 82, 'glow', 26);
      burst(run, d.x, d.y, 12, 'glow', 160);
      run.events.push('catch');
      continue;
    }
    if (d.y < H + 20) keep.push(d);
  }
  run.drops = keep;
}

function diversBite(run) {
  const pip = run.pip;
  for (const e of run.enemies) {
    if (e.state !== 'dive') continue;
    if (pip.inv > 0 || run.attract) return;
    if (gapToPip(pip, e.x, e.y, HUNTERS[e.kind].r) < 0) {
      run.enemies = run.enemies.filter((o) => o !== e);
      burst(run, e.x, e.y, 14, 'hunter', 200);
      hurtPip(run, `RAMMED BY A ${HUNTERS[e.kind].name}`);
      return;
    }
  }
}

/** Pip is hit: a heart and all unbanked shine are lost. No hearts left ends the run. */
function hurtPip(run, cause) {
  const pip = run.pip;
  run.hearts--;
  run.stats.hits++;
  const lost = pip.glow;
  pip.glow = 0;
  pip.inv = PIP.invuln;
  pip.hitT = 0.6;
  run.shake = 14;
  run.flash = 0.25;
  run.cause = cause;
  popup(run, lost > 0 ? `OUCH! SHINE x${lost + 1} LOST` : 'OUCH!', pip.x, PIP.y - 92, 'hurt', 26);
  burst(run, pip.x, PIP.y, 20, 'pip', 260);
  run.events.push('hit');
  if (run.hearts <= 0) endRun(run, 'eaten', cause);
}

/** Game over, by surviving the minute or by losing every heart. */
export function endRun(run, reason, cause) {
  run.over = true;
  run.reason = reason;
  run.cause = cause;
  run.overT = 0;
  run.stats.zoneReached = run.zone;
  if (run.score > run.best) { run.best = run.score; run.newBest = true; }
  run.events.push(reason === 'surfaced' ? 'surfaced' : 'eaten');
}

/** Restart: a clean run, carrying only the best score. */
export function restartRun(run, seed) {
  return newRun(seed, run.best);
}

/** Seconds left on the countdown. */
export function secondsLeft(run) {
  return Math.max(0, RUN_SECONDS - run.t);
}

function burst(run, x, y, n, tone, speed) {
  for (let i = 0; i < n; i++) {
    const a = run.rng.next() * Math.PI * 2;
    const v = speed * (0.3 + run.rng.next() * 0.7);
    run.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 0.4 + run.rng.next() * 0.4, tone });
  }
  if (run.particles.length > 320) run.particles.splice(0, run.particles.length - 320);
}

function ageEffects(run, dt) {
  run.shake = Math.max(0, run.shake - 40 * dt);
  run.flash = Math.max(0, run.flash - dt);
  for (const p of run.popups) { p.t += dt; p.y -= 34 * dt; }
  run.popups = run.popups.filter((p) => p.t < 1.2);
  for (const p of run.particles) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94; }
  run.particles = run.particles.filter((p) => p.t < p.life);
}

/** The seeded random stream (mulberry32): the same seed and inputs give the same run. */
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, int: (n) => Math.floor(next() * n) };
}

export { ZONES };
