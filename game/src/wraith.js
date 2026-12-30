// The Wraith locks on: the hunter that heat calls in. It warns, drops in over the fighter, locks its four eyes on,
// then strikes in a dive that bends toward it. ↓ (vent) before the strike breaks the lock. Pure and seeded.
import { WRAITH, SHIP, W, H, ZONES } from './rules.js';

/** Heat at x6 or more calls the Wraith; Blackout calls it once whatever the heat. */
export function wraithStirs(run, dt) {
  run.wraithCd = Math.max(0, run.wraithCd - dt);
  if (run.wraith || run.wraithCd > 0 || run.over) return;
  const hot = run.ship.heat >= WRAITH.heat;
  const dark = run.zone === 3 && !run.blackoutWraith;
  if (!hot && !dark) return;
  if (dark) run.blackoutWraith = true;
  const x = Math.max(140, Math.min(W - 140, run.ship.x));
  run.wraith = { state: 'warn', t: 0, x, y: -150, vx: 0, vy: 0, hp: WRAITH.hp + run.zone * 2, flash: 0, lock: 0, turn: 0, turnT: 0, path: [] };
  run.events.push('siren');
}

/** Move the Wraith one step: warn and drop in, lock on, strike, or pull back when the lock is broken. */
export function moveWraith(run, dt) {
  const w = run.wraith;
  if (!w) return;
  const ship = run.ship;
  const x0 = w.x;
  w.t += dt;
  w.flash = Math.max(0, w.flash - dt);
  if ((w.state === 'warn' || w.state === 'lock') && ship.ventT > 0) {
    w.state = 'retreat';
    w.t = 0;
    w.lock = 0;
    run.stats.locksBroken++;
    run.events.push('unlock');
  }
  if (w.state === 'warn') {
    const p = Math.min(1, w.t / WRAITH.warn);
    w.y = -150 + (WRAITH.top + 150) * (1 - (1 - p) * (1 - p));
    w.x += (clampX(ship.x) - w.x) * Math.min(1, 2.2 * dt);
    w.lock = 0.6 * p;
    if (w.t >= WRAITH.warn) { w.state = 'lock'; w.t = 0; run.events.push('lock'); }
  } else if (w.state === 'lock') {
    w.x += (clampX(ship.x) - w.x) * Math.min(1, 4 * dt);
    w.y = WRAITH.top + Math.sin(w.t * 30) * 2;
    w.lock = 0.6 + 0.4 * Math.min(1, w.t / WRAITH.lock);
    if (w.t >= WRAITH.lock) {
      const speed = WRAITH.speed * ZONES[run.zone].pace;
      const dx = ship.x - w.x, dy = SHIP.y - w.y;
      const d = Math.hypot(dx, dy);
      w.vx = (dx / d) * speed;
      w.vy = (dy / d) * speed;
      w.state = 'strike';
      w.t = 0;
      run.events.push('strike');
    }
  } else if (w.state === 'strike') {
    // The dive bends toward the fighter while it is still far above it, then runs straight.
    if (w.y < SHIP.y - 160) {
      const want = Math.atan2(SHIP.y - w.y, ship.x - w.x);
      const now = Math.atan2(w.vy, w.vx);
      let da = want - now;
      while (da > Math.PI) da -= 2 * Math.PI;
      while (da < -Math.PI) da += 2 * Math.PI;
      const a = now + Math.max(-WRAITH.steer * dt, Math.min(WRAITH.steer * dt, da));
      const speed = Math.hypot(w.vx, w.vy);
      w.vx = Math.cos(a) * speed;
      w.vy = Math.sin(a) * speed;
    }
    w.x += w.vx * dt;
    w.y += w.vy * dt;
    if (w.y > H + 170 || w.x < -200 || w.x > W + 200) leave(run, WRAITH.cooldown);
  } else if (w.state === 'retreat') {
    w.y -= 430 * dt;
    if (w.y < -170) leave(run, WRAITH.cooldown - 2);
  }
  if (!run.wraith) return;
  w.lock = w.state === 'strike' ? 1 : w.lock;
  // It banks toward where it flies, in the same tilt steps as the aliens.
  const vx = (w.x - x0) / dt;
  const want = Math.max(-3, Math.min(3, Math.round(vx / 110)));
  w.turnT -= dt;
  if (want !== w.turn && w.turnT <= 0) { w.turn += Math.sign(want - w.turn); w.turnT = 0.07; }
}

/** Where the strike will go, from the Wraith toward the fighter, bending as the dive will: the warning line. */
export function strikeLine(run, n = 12) {
  const w = run.wraith;
  if (!w || (w.state !== 'lock' && w.state !== 'warn')) return [];
  const pts = [];
  const sx = run.ship.x, sy = SHIP.y;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    // A curve that leaves the Wraith straight down and arrives at the fighter.
    pts.push([w.x + (sx - w.x) * t * t, w.y + 70 + (sy - w.y - 70) * t]);
  }
  return pts;
}

function leave(run, cd) {
  run.wraith = null;
  run.wraithCd = cd;
}

const clampX = (x) => Math.max(140, Math.min(W - 140, x));

/** The Wraith is shot down: it leaves for a long while. */
export function wraithDowned(run) {
  leave(run, WRAITH.cooldown + 3);
  run.stats.wraiths++;
}
