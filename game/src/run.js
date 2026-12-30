// One 60-second sortie: rising sectors, hits, heat, game over and a clean restart. Pure and seeded: no DOM, no clock.
import { RUN_SECONDS, ZONES, HUNTERS, HEARTS, SHIP, VENT, DROP, CLOSE_CALL_PX, MAX_HEAT, W, H, zoneAt, heatMultiplier } from './rules.js';
import { newShip, flyShip, autoFireCannon, ventHeat, heatUp, gapToShip } from './ship.js';
import { wraithStirs, moveWraith, wraithDowned } from './wraith.js';
import { spawnHorde, moveHorde, huntShip } from './horde.js';
import { scoreHunter, scoreWraith, scoreCloseCall, scoreVent, scoreSurvivor, popup } from './heat-score.js';
import { SPRITES, maskGap, hazardSprite } from './pixels.js';
import { alienFrame, hitFrame } from './voxels.js';

export const STEP = 1 / 60;

/** A new run from a seed. Only the best score carries over from the last one. `attract` is the title's demo horde. */
export function newRun(seed, best = 0, attract = false) {
  const run = {
    seed, rng: makeRng(seed), t: 0, attract, zone: 0, zoneT: 0, wave: 0, nextId: 1,
    ship: newShip(), hearts: HEARTS, score: 0, best, newBest: false,
    shots: [], enemies: [], hazards: [], drops: [], popups: [], particles: [],
    sparkClock: 1.6, diveClock: 2.4, waveClock: 0, shake: 0, flash: 0,
    wraith: null, wraithCd: 4, blackoutWraith: false,
    over: false, overT: 0, reason: '', cause: '', events: [], ventWas: false,
    stats: { kills: 0, maxHeat: 0, banks: 0, bestBank: 0, closeCalls: 0, hits: 0, zoneReached: 0, wraiths: 0, locksBroken: 0 },
  };
  spawnHorde(run);
  return run;
}

/** Advance the run by one fixed step with this step's input {left, right, vent}. */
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

  const ship = run.ship;
  flyShip(ship, input, dt);
  if (input.vent && !run.ventWas && ship.ventCd <= 0) {
    const g = ship.heat;
    scoreVent(run, ventHeat(run), g);
    if (g > 0) run.events.push('bank');
    burst(run, ship.x, SHIP.y - 10, 26, 'vent', 240);
  }
  run.ventWas = !!input.vent;
  if (!run.attract) autoFireCannon(run, dt);
  moveHorde(run, dt);
  huntShip(run, dt);
  wraithStirs(run, dt);
  moveWraith(run, dt);
  moveBolts(run, dt);
  moveHazards(run, dt);
  moveDrops(run, dt);
  diversBite(run);
  wraithSeizes(run);

  if (!run.over && run.t >= RUN_SECONDS) {
    run.t = RUN_SECONDS;
    const pts = scoreSurvivor(run);
    endRun(run, 'survived', `SURVIVED +${pts}`);
  }
  return run;
}

function moveBolts(run, dt) {
  const keep = [];
  for (const s of run.shots) {
    s.y += s.vy * dt;
    const w = run.wraith;
    if (w && w.y > 40 && w.state !== 'retreat' && maskGap(SPRITES.bolt, s.x, s.y, hitFrame('wraith', w.turn), w.x, w.y, 1) <= 0) {
      // While it warns its plates are shut and fire glances off; once it locks on, its jaw opens and hits land.
      if (w.state !== 'warn') w.hp--;
      w.flash = 0.1;
      if (w.hp <= 0) popWraith(run, w);
      else run.events.push('clang');
      continue;
    }
    let hit = null;
    for (const e of run.enemies) {
      if (e.y < 20) continue;
      if (maskGap(SPRITES.bolt, s.x, s.y, alienFrame(e), e.x, e.y, 1) <= 0) { hit = e; break; }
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

function popWraith(run, w) {
  scoreWraith(run, w);
  for (let i = 0; i < 3; i++) run.drops.push({ x: w.x + (i - 1) * 40, y: w.y, t: run.rng.next() * 6 });
  burst(run, w.x, w.y, 40, 'hunter', 340);
  burst(run, w.x, w.y, 20, 'heat', 200);
  run.shake = 12;
  run.events.push('wraithDown');
  wraithDowned(run);
}

/** The Wraith's claws: touching its drawn cells costs a shield, like any diver. */
function wraithSeizes(run) {
  const w = run.wraith;
  const ship = run.ship;
  if (!w || w.state === 'retreat' || ship.inv > 0 || run.attract || run.over) return;
  if (gapToShip(ship, hitFrame('wraith', w.turn), w.x, w.y, 1) <= 0) hurtShip(run, 'SEIZED BY THE WRAITH');
}

function moveHazards(run, dt) {
  const ship = run.ship;
  const keep = [];
  for (const h of run.hazards) {
    h.t += dt;
    h.x += h.vx * dt;
    if (h.kind === 'drip') h.x += Math.cos(h.t * 3 + h.phase) * 40 * dt;
    h.y += h.vy * dt;
    if (ship.ventT > 0 && Math.hypot(h.x - ship.x, h.y - (SHIP.y - 10)) < VENT.fieldR) {
      burst(run, h.x, h.y, 4, 'vent', 80);
      run.events.push('swallow');
      continue;
    }
    const gap = gapToShip(ship, hazardSprite(h), h.x, h.y, CLOSE_CALL_PX);
    if (gap <= 0) {
      if (ship.inv <= 0 && !run.attract) { hurtShip(run, h.kind === 'drip' ? 'MELTED BY ACID' : 'HIT BY PLASMA'); continue; }
    } else if (gap < CLOSE_CALL_PX && ship.inv <= 0) h.near = true;
    if (h.near && !h.paid && h.y > SHIP.y + 34) { h.paid = true; scoreCloseCall(run, h); }
    if (h.y < H + 20 && h.x > -20 && h.x < W + 20) keep.push(h);
  }
  run.hazards = keep;
}

function moveDrops(run, dt) {
  const ship = run.ship;
  const keep = [];
  for (const d of run.drops) {
    d.t += dt;
    d.y += DROP.fall * dt;
    d.x += Math.sin(d.t * 2.5) * 30 * dt;
    if (Math.hypot(d.x - ship.x, d.y - SHIP.y) < DROP.catchR) {
      heatUp(ship);
      run.stats.maxHeat = Math.max(run.stats.maxHeat, ship.heat);
      if (ship.heat >= MAX_HEAT) popup(run, `MAX HEAT x${heatMultiplier(MAX_HEAT)}`, ship.x, SHIP.y - 82, 'heat', 3);
      burst(run, d.x, d.y, 12, 'heat', 160);
      run.events.push('catch');
      continue;
    }
    if (d.y < H + 20) keep.push(d);
  }
  run.drops = keep;
}

function diversBite(run) {
  const ship = run.ship;
  for (const e of run.enemies) {
    if (e.state !== 'dive') continue;
    if (ship.inv > 0 || run.attract) return;
    if (gapToShip(ship, alienFrame(e), e.x, e.y, 1) <= 0) {
      run.enemies = run.enemies.filter((o) => o !== e);
      burst(run, e.x, e.y, 14, 'hunter', 200);
      hurtShip(run, `RAMMED BY A ${HUNTERS[e.kind].name}`);
      return;
    }
  }
}

/** The fighter is hit: a shield and all unvented heat are lost. No shields left ends the run. */
function hurtShip(run, cause) {
  const ship = run.ship;
  run.hearts--;
  run.stats.hits++;
  const lost = ship.heat;
  ship.heat = 0;
  ship.inv = SHIP.invuln;
  ship.hitT = 0.6;
  run.shake = 14;
  run.flash = 0.25;
  run.cause = cause;
  popup(run, lost > 0 ? `SHIELD DOWN · HEAT x${lost + 1} LOST` : 'SHIELD DOWN', ship.x, SHIP.y - 92, 'hurt', 3);
  burst(run, ship.x, SHIP.y, 20, 'ship', 260);
  run.events.push('hit');
  if (run.hearts <= 0) endRun(run, 'downed', cause);
}

/** Game over, by surviving the minute or by losing every heart. */
export function endRun(run, reason, cause) {
  run.over = true;
  run.reason = reason;
  run.cause = cause;
  run.overT = 0;
  run.stats.zoneReached = run.zone;
  if (run.score > run.best) { run.best = run.score; run.newBest = true; }
  run.events.push(reason);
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
