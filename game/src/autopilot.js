// A simple scripted pilot: the screenshots and the tests drive the real run with it.
// It plans with round reaches (fast, and good enough to dodge); the run itself tests hits on the drawn cells.
import { SHIP, W, HUNTERS } from './rules.js';
import { committed } from './wraith.js';

/** Pick this step's input: dodge what is coming, drift under heat cells, vent the heat at `ventAt`. */
export function autopilot(run, ventAt = 5, o = {}) {
  const ship = run.ship;
  let bestX = ship.x;
  let bestCost = Infinity;
  for (const dx of [-170, -110, -60, -25, 0, 25, 60, 110, 170]) {
    const x = Math.max(40, Math.min(W - 40, ship.x + dx));
    const edge = Math.max(0, 170 - Math.min(x, W - x)) * 0.01;
    // `o.cold`: a pilot that keeps cold steers clear of heat cells instead of reaching for them.
    const cost = danger(run, x) + pull(run, x, o.cold) + Math.abs(dx) * 0.0006 + edge + Math.abs(x - W / 2) * 0.0008;
    if (cost < bestCost) { bestCost = cost; bestX = x; }
  }
  const input = { left: bestX < ship.x - 6, right: bestX > ship.x + 6, vent: false };
  const threat = danger(run, ship.x, false);
  // Hunting a locking Wraith, it holds its heat (and its vent) for the kill.
  const hunting = run.wraith?.state === 'lock' && ship.heat >= 5 && ventAt < 99;
  if (ship.ventCd <= 0 && !hunting && (ship.heat >= ventAt || (threat > 6 && ship.heat > 0))) input.vent = true;
  // A locking Wraith. Running hot, the pilot holds under it and pours fire into its open jaw; once its lane is fixed,
  // it vents if the Wraith still has fight in it (the safe choice), or else slips out of the lane for the kill.
  // Running cooler, it simply vents to break the lock (unless it was told to hold its heat).
  const w = run.wraith;
  if (w && ventAt < 99 && ship.ventCd <= 0) {
    const tryKill = ship.heat >= 5;
    if (!tryKill && (w.state === 'lock' || (w.state === 'warn' && w.t > 0.6))) input.vent = true;
    if (tryKill && committed(w) && w.hp > (o.brave ?? 5)) input.vent = true;
  }
  if (w && w.state === 'lock' && !committed(w) && ship.heat >= 5) {
    input.left = w.x < ship.x - 10;
    input.right = w.x > ship.x + 10;
  }
  return input;
}

/** A round stand-in for the fighter's cells (slightly squashed: the fighter is wider than it is tall). */
const reachGap = (x, hx, hy, r) => Math.hypot(hx - x, (hy - SHIP.y) * 1.1) - (SHIP.reach + r);

/** What threatens the fighter at x soon. `steer` adds the wish to stand clear of a locking Wraith's strike lane. */
function danger(run, x, steer = true) {
  const ship = run.ship;
  let cost = 0;
  for (let tau = 0.05; tau <= 0.8; tau += 0.05) {
    const px = ship.x + Math.max(-SHIP.speed * tau, Math.min(SHIP.speed * tau, x - ship.x));
    for (const h of run.hazards) {
      if (reachGap(px, h.x + h.vx * tau, h.y + h.vy * tau, h.r) < 12) cost += 1 / (tau + 0.08);
    }
    const w = run.wraith;
    if (w && w.state === 'strike' && Math.abs(px - w.x) < 150) cost += 3 / (tau + 0.08);
    if (steer && w && w.state === 'lock' && Math.abs(px - w.x) < 150) cost += committed(w) ? 4 : 0.8;
    for (const e of run.enemies) {
      if (e.state !== 'dive') continue;
      const vy = e.kind === 'lancer' ? (e.lunged ? 900 : 0) : e.kind === 'husk' ? 60 : 270;
      const ex = e.kind === 'lancer' ? e.lane : e.x;
      const ey = e.y + vy * tau;
      if (e.kind === 'lancer' && !e.lunged && Math.abs(px - e.lane) < 66) cost += 3;
      if (e.kind === 'stalker' && e.y < SHIP.y && SHIP.y - e.y < 320 && Math.abs(px - e.x) < 135) cost += 0.6;
      const margin = e.kind === 'stalker' ? 95 : 24;
      if (reachGap(px, ex, ey, HUNTERS[e.kind].r) < margin) cost += 1.5 / (tau + 0.08);
    }
  }
  return cost;
}

function pull(run, x, cold = false) {
  let best = null;
  let shun = 0;
  for (const d of run.drops) {
    if (d.y > SHIP.y + 10) continue;
    const dist = Math.abs(d.x - x);
    if (cold && d.y > 250 && dist < 200) shun += (200 - dist) * 0.004;
    if (!best || dist < best) best = dist;
  }
  if (best !== null && !cold) return best * 0.004;
  let near = Infinity;
  for (const e of run.enemies) near = Math.min(near, Math.abs(e.x - x));
  return shun + (near === Infinity ? 0 : near * 0.002);
}
