// One 60-second sortie: rising sectors, hits, heat, game over and a clean restart. Pure and seeded: no DOM, no clock.
import { RUN_SECONDS, ZONES, HUNTERS, HEARTS, SHIP, SHOT, VENT, DROP, HORDE, WRAITH, CLOSE_CALL_PX, W, H, zoneAt } from './rules.js';
import { newShip, flyShip, autoFireCannon, ventHeat, heatUp, gapToShip } from './ship.js';
import { wraithStirs, moveWraith, wraithDowned } from './wraith.js';
import { spawnHorde, moveHorde, huntShip, warpOf } from './horde.js';
import { scoreHunter, scoreWraith, scoreCloseCall, scoreVent, scoreSurvivor, popup } from './heat-score.js';
import { SPRITES, maskGap, hazardSprite, alienFrame, hitFrame, wraithMood } from './hulls.js';

export const STEP = 1 / 60;

/** A new run from a seed. Only the best score carries over from the last one. `attract` is the title's demo horde. */
export function newRun(seed, best = 0, attract = false) {
  const run = {
    seed, rng: makeRng(seed), t: 0, attract, zone: 0, zoneT: 0, wave: 0, nextId: 1,
    ship: newShip(), hearts: HEARTS, score: 0, best, newBest: false,
    shots: [], enemies: [], hazards: [], drops: [], popups: [], particles: [], blasts: [],
    // Looks only (sparks, pieces): their own random stream, so effects never change how a run plays.
    fx: makeRng(seed * 7 + 13),
    // A gentle opening: the first fire comes at 1.4 s, the first dive not before HORDE.calm, and two heat cells fall
    // to teach the heat before anything is aimed at the fighter.
    sparkClock: 1.4, diveClock: HORDE.calm, waveClock: 0, refillClock: HORDE.refill, lessons: 0, shake: 0, flash: 0,
    hordeX: W / 2, hordeSink: 0,
    wraith: null, wraithCd: WRAITH.firstAt, wraithMet: false, blackoutWraith: false,
    over: false, overT: 0, reason: '', cause: '', events: [], ventWas: false,
    stats: { kills: 0, maxHeat: 0, banks: 0, bestBank: 0, closeCalls: 0, hits: 0, zoneReached: 0, wraiths: 0, locksBroken: 0, shots: 0, boltHits: 0 },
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
  // Empty slots refill every few seconds, so the sky is never empty.
  run.refillClock -= dt;
  if (run.refillClock <= 0) {
    run.refillClock = HORDE.refill;
    if (run.enemies.length < HORDE.cols * HORDE.rows) spawnHorde(run);
  }

  const ship = run.ship;
  // The lesson: two heat cells fall to either side of the fighter early on.
  if (!run.attract && run.lessons < 2 && run.t > 1.4 + run.lessons * 1.8) {
    const side = run.lessons ? -1 : 1;
    dropHeat(run, Math.max(80, Math.min(W - 80, ship.x + side * 110)), 150, 1);
    run.lessons++;
  }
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
    // Heat-seeking bolts: each bends toward the nearest alien just ahead of it (within SHOT.seek px to the side).
    let aim = null;
    for (const e of run.enemies) {
      if (e.y > s.y - 10 || e.y < 20 || warpOf(e) < 0.6 || Math.abs(e.x - s.x) > SHOT.seek) continue;
      if (!aim || s.y - e.y < s.y - aim.y) aim = e;
    }
    s.vx = aim ? Math.max(-SHOT.bend, Math.min(SHOT.bend, (aim.x - s.x) * 6)) : (s.vx ?? 0) * 0.9;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    const w = run.wraith;
    const dmg = s.heavy ? 2 : 1;
    const shape = s.heavy ? SPRITES.heavy : SPRITES.bolt;
    if (w && w.y > 40 && w.state !== 'retreat' && maskGap(shape, s.x, s.y, hitFrame('wraith', w.turn, wraithMood(w)), w.x, w.y, 1) <= 0) {
      // While it warns its plates are shut and fire glances off; once it locks on, its jaw opens and hits land.
      run.stats.boltHits++;
      if (w.state !== 'warn') w.hp -= dmg;
      w.flash = 0.1;
      if (w.hp <= 0) popWraith(run, w);
      else run.events.push('clang');
      continue;
    }
    let hit = null;
    for (const e of run.enemies) {
      if (e.y < 20 || warpOf(e) < 0.6) continue;
      if (maskGap(shape, s.x, s.y, alienFrame(e), e.x, e.y, 1) <= 0) { hit = e; break; }
    }
    if (hit) {
      // A hit flashes the alien and jolts it upward.
      run.stats.boltHits++;
      hit.hp -= dmg;
      hit.flash = 0.12;
      hit.kick = 0.12;
      if (hit.hp <= 0) popHunter(run, hit);
      else run.events.push('thud');
    } else if (s.y > -20) keep.push(s);
  }
  run.shots = keep;
}

function popHunter(run, e) {
  scoreHunter(run, e);
  run.enemies = run.enemies.filter((o) => o !== e);
  const avg = HUNTERS[e.kind].drops;
  dropHeat(run, e.x, e.y, Math.floor(avg) + (run.rng.next() < avg % 1 ? 1 : 0));
  kaboom(run, e.x, e.y, e.kind);
  run.events.push('pop');
}

/** A kill: a flash of light, a ring, sparks, the hull's own pieces flying and a jolt, all bigger the hotter the
 *  fighter runs. */
function kaboom(run, x, y, kind) {
  const h = run.ship.heat;
  run.blasts.push({ x, y, t: 0, life: 0.34 + 0.03 * h, r: 56 + 9 * h, kind });
  if (run.blasts.length > 8) run.blasts.shift();
  burst(run, x, y, 20 + 3 * h, 'hunter', 260 + 24 * h);
  burst(run, x, y, 7 + Math.floor(h / 2), kind, 170 + 14 * h, true);
  run.shake = Math.max(run.shake, 2.5 + h * 0.6);
}

/** Heat left in the sky as one core worth `n`. Never more than DROP.max cores at once: past that, the heat joins the
 *  nearest cores that have room (up to DROP.most each), and what does not fit is lost. */
export function dropHeat(run, x, y, n) {
  while (n > 0 && run.drops.length < DROP.max) {
    const v = Math.min(n, DROP.most);
    run.drops.push({ x: x + (run.drops.length % 2 ? 26 : -26) * (n > v ? 1 : 0), y, t: run.rng.next() * 6, v });
    n -= v;
  }
  if (n <= 0) return;
  const room = run.drops.filter((d) => d.v < DROP.most).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
  for (const d of room) {
    const add = Math.min(n, DROP.most - d.v);
    d.v += add;
    n -= add;
    if (n <= 0) return;
  }
}

function popWraith(run, w) {
  scoreWraith(run, w);
  dropHeat(run, w.x, w.y, 3);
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
  if (gapToShip(ship, hitFrame('wraith', w.turn, wraithMood(w)), w.x, w.y, 1) <= 0) {
    // It has fed: for a moment its face shows it.
    w.fed = 1.2;
    hurtShip(run, 'SEIZED BY THE WRAITH');
  }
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
    // A heat cell drifts toward a fighter that comes near it: reaching for it is rewarded, not punished.
    const near = Math.hypot(d.x - ship.x, d.y - SHIP.y);
    if (near < DROP.pull && !run.attract) {
      const k = (DROP.drift * dt) / Math.max(1, near);
      d.x += (ship.x - d.x) * k;
      d.y += (SHIP.y - d.y) * k * 0.6;
    } else d.x += Math.sin(d.t * 2.5) * 30 * dt;
    if (Math.hypot(d.x - ship.x, d.y - SHIP.y) < DROP.catchR) {
      heatUp(ship, d.v);
      run.stats.maxHeat = Math.max(run.stats.maxHeat, ship.heat);
      // (Max heat is told once, by the call to act: "MAX HEAT / ↓ VENT +N", not by a popup per core.)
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

/** The fighter is hit: a shield and half its unvented heat are lost. No shields left ends the run. */
function hurtShip(run, cause) {
  const ship = run.ship;
  run.hearts--;
  run.stats.hits++;
  ship.heat = Math.floor(ship.heat * SHIP.keepHeat);
  ship.inv = SHIP.invuln;
  ship.hitT = 0.6;
  run.shake = 14;
  run.flash = 0.25;
  run.cause = cause;
  // The label stands well above the fighter, clear of it and of the fire coming down on it.
  popup(run, 'SHIELD DOWN', ship.x, SHIP.y - 170, 'hurt', 2.5);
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

function burst(run, x, y, n, tone, speed, piece = false) {
  const r = run.fx;
  for (let i = 0; i < n; i++) {
    const a = r.next() * Math.PI * 2;
    const v = speed * (0.3 + r.next() * 0.7);
    const p = { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 0.4 + r.next() * 0.4, tone };
    // A piece of the hull: a shard that spins as it flies, and lasts a little longer.
    if (piece) { p.piece = true; p.spin = (r.next() - 0.5) * 24; p.life += 0.3; p.size = 4 + r.next() * 5; }
    run.particles.push(p);
  }
  if (run.particles.length > 320) run.particles.splice(0, run.particles.length - 320);
}

function ageEffects(run, dt) {
  run.shake = Math.max(0, run.shake - 40 * dt);
  run.flash = Math.max(0, run.flash - dt);
  for (const p of run.popups) { p.t += dt; p.y -= 34 * dt; }
  run.popups = run.popups.filter((p) => p.t < 0.9);
  for (const p of run.particles) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.94; p.vy *= 0.94; }
  run.particles = run.particles.filter((p) => p.t < p.life);
  for (const b of run.blasts) b.t += dt;
  run.blasts = run.blasts.filter((b) => b.t < b.life);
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
