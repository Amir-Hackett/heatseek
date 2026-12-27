// The shoal: ranks of deep-sea hunters that hold formation, sway as one, spit sparks and peel off to dive at Pip.
import { ZONES, HUNTERS, SHOAL, PIP, W, H, SPARK_R, DRIP_R, HUNGER_PER_GLOW } from './rules.js';

/** Which hunter fills each rank in a zone: deeper zones bring new kinds. */
export function ranksFor(zone) {
  if (zone === 0) return ['gulper', 'gulper', 'gulper'];
  if (zone === 1) return ['jelly', 'gulper', 'gulper'];
  return ['eel', 'jelly', 'gulper'];
}

/** Where a slot of the formation sits now: the whole shoal sways and breathes together. */
export function slotXY(run, c, r) {
  const sway = Math.sin(run.t * 0.7) * SHOAL.sway;
  const breathe = 1 + Math.sin(run.t * 1.3) * 0.04;
  const x = W / 2 + sway + (c - (SHOAL.cols - 1) / 2) * SHOAL.dx * breathe;
  const y = SHOAL.top + r * SHOAL.dy + Math.sin(run.t * 2 + c * 0.6) * 5;
  return { x, y };
}

/** Fill every empty slot with the zone's hunters, swimming in from above in a staggered stream. */
export function spawnShoal(run) {
  const kinds = ranksFor(run.zone);
  const taken = new Set(run.enemies.map((e) => e.r * 100 + e.c));
  let order = 0;
  for (let r = 0; r < SHOAL.rows; r++) {
    for (let c = 0; c < SHOAL.cols; c++) {
      if (taken.has(r * 100 + c)) continue;
      const kind = kinds[r];
      const fromLeft = (c + r) % 2 === 0;
      run.enemies.push({
        id: run.nextId++, kind, hp: HUNTERS[kind].hp, c, r,
        x: fromLeft ? -60 : W + 60, y: -40 - r * 30,
        state: 'enter', t: -order * 0.07, ex: fromLeft ? -60 : W + 60, ey: -40 - r * 30,
        flash: 0, aim: 0, lane: 0, seed: run.rng.next(),
      });
      order++;
    }
  }
  run.wave++;
  run.events.push('wave');
}

const ease = (p) => (p < 0 ? 0 : p > 1 ? 1 : p * p * (3 - 2 * p));

/** Move every hunter one step: enter, hold rank, dive, return. */
export function moveShoal(run, dt) {
  const zone = ZONES[run.zone];
  const pace = zone.pace;
  for (const e of run.enemies) {
    e.t += dt;
    e.flash = Math.max(0, e.flash - dt);
    const slot = slotXY(run, e.c, e.r);
    if (e.state === 'enter') {
      const p = ease(e.t / 1.25);
      const arc = Math.sin(p * Math.PI) * (e.ex < W / 2 ? 90 : -90);
      e.x = e.ex + (slot.x - e.ex) * p + arc;
      e.y = e.ey + (slot.y - e.ey) * p;
      if (e.t >= 1.25) { e.state = 'hold'; e.t = 0; }
    } else if (e.state === 'hold') {
      e.x = slot.x;
      e.y = slot.y;
    } else if (e.state === 'dive') {
      diveStep(run, e, dt, pace, slot);
    }
  }
}

function diveStep(run, e, dt, pace, slot) {
  const pip = run.pip;
  if (e.kind === 'gulper') {
    // A swimming S-curve that bends toward where Pip is, spitting sparks on the way down.
    e.lane += Math.sign(pip.x - e.lane) * Math.min(Math.abs(pip.x - e.lane), 70 * dt);
    e.y += 250 * pace * dt;
    const p = ease((e.y - e.ey) / (PIP.y - e.ey));
    e.x = e.ex + (e.lane - e.ex) * p + Math.sin(e.t * 3.4) * 60 * (1 - p * 0.5);
    if (e.aim > 0 && e.y > e.ey + 60 + (2 - e.aim) * 120) { e.aim--; fireSpark(run, e, true); }
    if (e.y > H + 50) returnToRank(e);
  } else if (e.kind === 'jelly') {
    // Sinks halfway down the sea, weeping stinging drips, then rises back to its rank.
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
    // The eel shows its lane first (the warning line), slides over it, then lunges straight down.
    const warn = 0.8;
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

/** Spit a spark from a hunter's lure: straight down, or aimed at Pip (more often the brighter Pip glows). */
export function fireSpark(run, e, aimed) {
  const pace = ZONES[run.zone].pace;
  const speed = 225 * pace;
  let vx = (run.rng.next() - 0.5) * 60;
  let vy = speed;
  if (aimed) {
    const dx = run.pip.x - e.x;
    const dy = PIP.y - e.y;
    const d = Math.hypot(dx, dy) || 1;
    vx = (dx / d) * speed;
    vy = (dy / d) * speed;
  }
  run.hazards.push({ kind: 'spark', x: e.x, y: e.y + 20, vx, vy, r: SPARK_R, near: false, t: 0 });
  run.events.push('spark');
}

/** A lantern jelly's drip: slow, swaying, and wide. */
export function fireDrip(run, e) {
  run.hazards.push({ kind: 'drip', x: e.x, y: e.y + 22, vx: 0, vy: 150 * ZONES[run.zone].pace, r: DRIP_R, near: false, t: 0, phase: run.rng.next() * 6 });
  run.events.push('drip');
}

/** The shoal's clocks: how often it spits and how often hunters peel off, both sped up by Pip's glow (its hunger). */
export function huntPip(run, dt) {
  const zone = ZONES[run.zone];
  const hunger = 1 + HUNGER_PER_GLOW * run.pip.glow;
  const holding = run.enemies.filter((e) => e.state === 'hold');
  run.sparkClock -= dt * hunger;
  if (run.sparkClock <= 0) {
    run.sparkClock += zone.sparkEvery;
    const shooters = holding.filter((e) => e.kind !== 'eel');
    if (shooters.length) {
      const e = shooters[run.rng.int(shooters.length)];
      if (e.kind === 'jelly') fireDrip(run, e);
      else fireSpark(run, e, run.rng.next() < 0.25 + 0.07 * run.pip.glow);
    }
  }
  run.diveClock -= dt * hunger;
  if (run.diveClock <= 0) {
    run.diveClock += zone.diveEvery;
    for (let i = 0; i < zone.divers; i++) {
      const pool = holding.filter((e) => e.state === 'hold');
      if (!pool.length) break;
      peelOff(run, pool[run.rng.int(pool.length)]);
    }
  }
}

/** Send one hunter out of its rank toward Pip. */
export function peelOff(run, e) {
  e.state = 'dive';
  e.t = 0;
  e.ex = e.x;
  e.ey = e.y;
  e.lane = Math.max(60, Math.min(W - 60, run.pip.x));
  e.aim = e.kind === 'gulper' ? 2 : e.kind === 'jelly' ? 3 : 0;
  e.lunged = false;
  run.events.push(e.kind === 'eel' ? 'warn' : 'dive');
}
