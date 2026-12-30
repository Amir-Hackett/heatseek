// The fighter at the bottom of the screen: flies on the arrow keys, fires by itself, runs hot, vents heat.
import { SHIP, SHOT, VENT, MAX_HEAT, W } from './rules.js';
import { maskGap } from './pixels.js';
import { hitFrame } from './voxels.js';

/** A fresh fighter in the middle of the bottom of the screen. */
export function newShip() {
  return { x: W / 2, vx: 0, fireCd: 0.2, inv: 0, heat: 0, ventCd: 0, ventT: 0, hitT: 0, hotT: 0, bank: 0, trail: [], trailT: 0 };
}

/** Fly left or right: the fighter answers at once and stops at once, with a little easing so it reads as a craft. */
export function flyShip(ship, input, dt) {
  const want = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const target = want * SHIP.speed;
  const step = SHIP.accel * dt;
  ship.vx = Math.abs(target - ship.vx) <= step ? target : ship.vx + Math.sign(target - ship.vx) * step;
  ship.x += ship.vx * dt;
  const margin = 48;
  if (ship.x < margin) { ship.x = margin; ship.vx = 0; }
  if (ship.x > W - margin) { ship.x = W - margin; ship.vx = 0; }
  // It banks into the turn (the drawn tilt, and so the hit cells), and leaves a trail of where it has been.
  ship.bank = Math.max(-2, Math.min(2, Math.round(ship.vx / 200)));
  ship.trailT += dt;
  if (ship.trailT >= 0.04) {
    ship.trailT -= 0.04;
    ship.trail.unshift(ship.x);
    if (ship.trail.length > 10) ship.trail.pop();
  }
  ship.inv = Math.max(0, ship.inv - dt);
  ship.ventCd = Math.max(0, ship.ventCd - dt);
  ship.ventT = Math.max(0, ship.ventT - dt);
  ship.hitT = Math.max(0, ship.hitT - dt);
  ship.hotT = Math.max(0, ship.hotT - dt);
}

/** The cannon fires by itself, twin bolts from the wing roots: the player only steers. Heat makes it fire faster,
 *  and from x6 a third, heavy bolt flies up the middle. */
export function autoFireCannon(run, dt) {
  const ship = run.ship;
  ship.fireCd -= dt;
  if (ship.fireCd > 0) return;
  ship.fireCd += fireEvery(ship.heat);
  for (const side of [-1, 1]) run.shots.push({ x: ship.x + side * SHIP.gun, y: SHIP.y - 30, vy: -SHOT.speed, hot: ship.heat >= 5 });
  if (ship.heat >= 5) run.shots.push({ x: ship.x, y: SHIP.y - 44, vy: -SHOT.speed, hot: true, heavy: true });
  run.stats.shots += ship.heat >= 5 ? 3 : 2;
  run.events.push('blast');
}

/** Seconds between volleys at a heat level: hotter fires faster. */
export function fireEvery(heat) {
  return SHIP.fireEvery / (1 + SHIP.hotFire * heat);
}

/** ↓ vents the heat: it is cashed in as points, the fighter runs cold, and the vent field eats nearby fire. */
export function ventHeat(run) {
  const ship = run.ship;
  if (ship.ventCd > 0) return 0;
  ship.ventCd = VENT.cooldown;
  ship.ventT = VENT.fieldFor;
  const g = ship.heat;
  const banked = VENT.bankPerHeat * (g * (g + 1)) / 2;
  ship.heat = 0;
  run.events.push('vent');
  return banked;
}

/** One more heat cell: the fighter runs hotter, its multiplier rises, and the aliens hunt it harder. */
export function heatUp(ship) {
  ship.heat = Math.min(MAX_HEAT, ship.heat + 1);
  ship.hotT = 0.5;
}

/** The gap between the fighter's drawn cells and a sprite at (x, y): 0 or less is a hit. */
export function gapToShip(ship, sprite, x, y, limit = 40) {
  return maskGap(hitFrame('fighter', ship.bank), ship.x, SHIP.y, sprite, x, y, limit);
}
