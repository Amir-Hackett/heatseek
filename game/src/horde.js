// The horde: ranks of aliens that hold formation, sway as one, spit fire and peel off to dive at the fighter.
import { ZONES, HUNTERS, HORDE, SHIP, W, H, SPARK_R, DRIP_R, HUNGER_PER_HEAT } from './rules.js';
import { wraithBox } from './wraith.js';

/** Which hunter fills each rank in a sector: deeper sectors bring new kinds. */
export function ranksFor(zone) {
  if (zone === 0) return ['stalker', 'stalker', 'stalker'];
  if (zone === 1) return ['husk', 'stalker', 'stalker'];
  if (zone === 2) return ['lancer', 'husk', 'stalker'];
  return ['lancer', 'husk', 'husk'];
}

/** Where a slot of the formation sits now: the whole horde sways and breathes together. */
export function slotXY(run, c, r) {
  const sway = Math.sin(run.t * 0.7) * HORDE.sway;
  const breathe = 1 + Math.sin(run.t * 1.3) * 0.04;
  const x = (run.hordeX ?? W / 2) + sway + (c - (HORDE.cols - 1) / 2) * HORDE.dx * breathe;
  const y = HORDE.top + (run.hordeSink ?? 0) + r * HORDE.dy + Math.sin(run.t * 2 + c * 0.6) * 5;
  return { x, y };
}

/** The formation hunts as a body: it slides toward the fighter and sinks lower the hotter the fighter runs. */
function closeIn(run, dt) {
  const span = ((HORDE.cols - 1) / 2) * HORDE.dx + HORDE.sway + 50;
  const want = Math.max(span, Math.min(W - span, run.ship.x));
  run.hordeX += Math.sign(want - run.hordeX) * Math.min(Math.abs(want - run.hordeX), HORDE.follow * dt);
  const sink = run.ship.heat * HORDE.sink;
  run.hordeSink += (sink - run.hordeSink) * Math.min(1, dt);
}

/** Does a slot (or an alien holding it) sit under the Wraith? The horde makes way for it. */
function underWraith(f, x, y) {
  return f && x + 70 > f.x0 && x - 70 < f.x1 && y + 60 > f.y0 && y - 60 < f.y1;
}

/** Fill every empty slot with the sector's hunters, warping in from above in a staggered stream (never under the
 *  Wraith while it hunts). */
export function spawnHorde(run) {
  const kinds = ranksFor(run.zone);
  const taken = new Set(run.enemies.map((e) => e.r * 100 + e.c));
  const f = wraithBox(run.wraith);
  let order = 0;
  for (let r = 0; r < HORDE.rows; r++) {
    for (let c = 0; c < HORDE.cols; c++) {
      if (taken.has(r * 100 + c)) continue;
      const kind = kinds[r];
      const s = slotXY(run, c, r);
      if (underWraith(f, s.x, s.y)) continue;
      // Warp in: each alien drops straight down its own column into rank, column by column.
      run.enemies.push({
        id: run.nextId++, kind, hp: HUNTERS[kind].hp + (run.zone === 3 ? 1 : 0), c, r,
        x: s.x, y: -50 - r * 40,
        state: 'enter', t: -order * 0.07, ex: s.x, ey: -50 - r * 40,
        flash: 0, aim: 0, lane: 0, seed: run.rng.next(), turn: 0, turnT: 0, lx: s.x, ly: -50 - r * 40,
      });
      order++;
    }
  }
  run.wave++;
  run.events.push('wave');
}

const ease = (p) => (p < 0 ? 0 : p > 1 ? 1 : p * p * (3 - 2 * p));

/** Move every hunter one step: enter, hold rank, dive, return. */
export function moveHorde(run, dt) {
  const zone = ZONES[run.zone];
  const pace = zone.pace;
  if (!run.attract) closeIn(run, dt);
  const f = wraithBox(run.wraith);
  for (const e of run.enemies) {
    e.t += dt;
    e.flash = Math.max(0, e.flash - dt);
    e.kick = Math.max(0, (e.kick ?? 0) - dt);
    const slot = slotXY(run, e.c, e.r);
    // The horde makes way for the Wraith: ranks under its face fly up and out until it is gone.
    if ((e.state === 'hold' || e.state === 'enter') && underWraith(f, e.x, e.y)) { e.state = 'flee'; e.t = 0; }
    if (e.state === 'flee') {
      e.y -= 460 * dt;
    } else if (e.state === 'enter') {
      const p = ease(e.t / 1.25);
      e.x = e.ex + (slot.x - e.ex) * p;
      e.y = e.ey + (slot.y - e.ey) * p;
      if (e.t >= 1.25) { e.state = 'hold'; e.t = 0; }
    } else if (e.state === 'hold') {
      e.x = slot.x;
      e.y = slot.y;
    } else if (e.state === 'dive') {
      diveStep(run, e, dt, pace, slot);
    }
    tilt(e, dt, run.ship);
  }
  run.enemies = run.enemies.filter((e) => e.state !== 'flee' || e.y > -90);
}

/** The hunters lock on: divers, and the whole horde once the fighter runs at x6 or hotter. Their eyes go white. */
export function lockedOn(run, e) {
  return e.state === 'dive' || run.ship.heat >= 5;
}

/**
 * Divers bank into their swoop: the turn follows the direction of travel in steps (one pre-rendered pose each, up
 * to 3), easing one step at a time. Aliens holding rank turn toward the fighter as it runs hot.
 */
function tilt(e, dt, ship) {
  const vx = (e.x - e.lx) / dt;
  const vy = (e.y - e.ly) / dt;
  e.lx = e.x;
  e.ly = e.y;
  let want = 0;
  if (e.state === 'dive' && Math.hypot(vx, vy) > 40) {
    const deg = (Math.atan2(vx, Math.abs(vy)) * 180) / Math.PI;
    want = Math.max(-3, Math.min(3, Math.round(deg / 12)));
  } else if (e.state === 'hold' && ship.heat >= 3) {
    want = Math.max(-2, Math.min(2, Math.round(((ship.x - e.x) / 260) * Math.min(1, ship.heat / 6))));
  }
  e.turnT -= dt;
  if (want !== e.turn && e.turnT <= 0) { e.turn += Math.sign(want - e.turn); e.turnT = 0.06; }
}

function diveStep(run, e, dt, pace, slot) {
  const ship = run.ship;
  if (e.kind === 'stalker') {
    // A weaving S-curve, spitting plasma on the way down. Its lane is where the fighter was when it peeled off: it weaves down that lane, it does not home.
    e.y += 195 * pace * dt;
    const p = ease((e.y - e.ey) / (SHIP.y - e.ey));
    e.x = e.ex + (e.lane - e.ex) * p + Math.sin(e.t * 3.4) * 28 * (1 - p * 0.6);
    if (e.aim > 0 && e.y > e.ey + 50 + (2 - e.aim) * 90 && e.y < SHIP.y - 170) { e.aim--; fireSpark(run, e, run.zone >= 2); }
    if (e.y > H + 50) returnToRank(e);
  } else if (e.kind === 'husk') {
    // Drifts halfway down the sky, weeping acid drips, then rises back to its rank.
    const down = 1.7, up = 1.5;
    if (e.t < down) {
      e.y = e.ey + 190 * ease(e.t / down);
      e.x = e.ex + Math.sin(e.t * 2.2) * 50;
      if (e.aim > 0 && e.t > (3 - e.aim) * 0.5) { e.aim--; fireDrip(run, e); }
    } else {
      const p = ease((e.t - down) / up);
      e.x = e.ex + (slot.x - e.ex) * p;
      e.y = e.ey + 190 * (1 - p) + (slot.y - e.ey) * p;
      if (e.t >= down + up) { e.state = 'hold'; e.t = 0; }
    }
  } else {
    // The lancer shows its lane first (the warning line), slides over it, then lunges straight down; in Blackout it
    // shows it for less time.
    const warn = run.zone === 3 ? 0.55 : 0.8;
    if (e.t < warn) {
      e.x = e.ex + (e.lane - e.ex) * ease(e.t / (warn * 0.6));
      e.y = e.ey + Math.sin(e.t * 40) * 3;
    } else {
      if (!e.lunged) { e.lunged = true; run.events.push('lunge'); }
      e.x = e.lane;
      e.y += 820 * pace * dt;
      if (e.y > H + 90) returnToRank(e);
    }
  }
}

function returnToRank(e) {
  e.state = 'enter';
  e.t = 0;
  e.ex = e.x;
  e.ey = -60;
  e.lunged = false;
}

/** Spit a plasma spark: straight down, or aimed at the fighter (more often the hotter it runs). */
export function fireSpark(run, e, aimed) {
  const pace = ZONES[run.zone].pace;
  const speed = 195 * pace;
  let vx = (run.rng.next() - 0.5) * 60;
  let vy = speed;
  if (aimed) {
    // Aimed, but always mostly downward (at most about 40° off vertical), so plasma never skims along the bottom.
    const dy = Math.max(60, SHIP.y - e.y);
    const dx = Math.max(-0.85 * dy, Math.min(0.85 * dy, run.ship.x - e.x));
    const d = Math.hypot(dx, dy);
    vx = (dx / d) * speed;
    vy = (dy / d) * speed;
  }
  run.hazards.push({ kind: 'spark', x: e.x, y: e.y + 20, vx, vy, r: SPARK_R, near: false, t: 0 });
  run.events.push('spark');
}

/** A husk's acid drip: slow, swaying and wide; it leans toward the fighter more often the hotter it runs. */
export function fireDrip(run, e) {
  const vy = 150 * ZONES[run.zone].pace;
  let vx = 0;
  // Aimed more often the hotter the fighter runs, and always in Blackout, where standing still is never safe.
  if (run.rng.next() < 0.2 + 0.08 * run.ship.heat || run.zone === 3) {
    const time = Math.max(0.5, (SHIP.y - e.y) / vy);
    const slant = (run.zone === 3 ? 1.3 : 0.6) * vy;
    vx = Math.max(-slant, Math.min(slant, (run.ship.x - e.x) / time));
  }
  run.hazards.push({ kind: 'drip', x: e.x, y: e.y + 22, vx, vy, r: DRIP_R, near: false, t: 0, phase: run.rng.next() * 6 });
  run.events.push('drip');
}

/** The horde's clocks: how often it fires and how often aliens peel off, both sped up by the fighter's heat. */
export function huntShip(run, dt) {
  const zone = ZONES[run.zone];
  const hunger = 1 + HUNGER_PER_HEAT * run.ship.heat;
  const holding = run.enemies.filter((e) => e.state === 'hold');
  // A fighter that sits still is easy prey: after 1.5 s in one place, the ranks take aim at it.
  run.stillT = Math.abs(run.ship.x - (run.stillX ?? run.ship.x)) < 2 ? (run.stillT ?? 0) + dt : 0;
  run.stillX = run.ship.x;
  const camped = run.stillT > 1.5 ? 0.85 : 0;
  run.sparkClock -= dt * hunger;
  if (run.sparkClock <= 0) {
    run.sparkClock += zone.sparkEvery;
    // Ranks fire; while no rank can, an alien warping in fires once it is well on its way, so the sky never goes quiet.
    let shooters = holding.filter((e) => e.kind !== 'lancer');
    if (!shooters.length) shooters = run.enemies.filter((e) => e.state === 'enter' && e.t > 0.5 && e.kind !== 'lancer');
    if (shooters.length) {
      const e = shooters[run.rng.int(shooters.length)];
      if (e.kind === 'husk') fireDrip(run, e);
      else fireSpark(run, e, run.rng.next() < 0.08 + 0.05 * run.ship.heat + camped);
    }
  }
  // Nothing dives in the first seconds; then they peel off, in twos once the fighter runs at x5 or hotter.
  if (run.t < HORDE.calm) return;
  run.diveClock -= dt * hunger;
  if (run.diveClock <= 0) {
    run.diveClock += zone.diveEvery;
    const divers = zone.divers + (run.ship.heat >= 4 ? 1 : 0);
    for (let i = 0; i < divers; i++) {
      const pool = holding.filter((e) => e.state === 'hold');
      if (!pool.length) break;
      peelOff(run, pool[run.rng.int(pool.length)]);
    }
  }
}

/** Send one alien out of its rank toward the fighter. */
export function peelOff(run, e) {
  e.state = 'dive';
  e.t = 0;
  e.ex = e.x;
  e.ey = e.y;
  e.lane = Math.max(60, Math.min(W - 60, run.ship.x));
  e.aim = e.kind === 'stalker' ? (run.zone === 0 ? 1 : 2) : e.kind === 'husk' ? 3 : 0;
  e.lunged = false;
  run.events.push(e.kind === 'lancer' ? 'warn' : 'dive');
}
