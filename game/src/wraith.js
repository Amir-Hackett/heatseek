// The Wraith locks on: the hunter that heat calls in. It warns, drops in over the fighter, locks its eyes on, fixes
// its lane, then strikes straight down it. ↓ (vent) before the strike breaks the lock; leaving the lane dodges it;
// enough fire while it is locked on brings it down. Pure and seeded.
import { WRAITH, SHIP, W, H, ZONES } from './rules.js';
import { hitFrame, wraithMood } from './hulls.js';

/** Heat at x6 or more calls the Wraith; Blackout calls it once whatever the heat. */
export function wraithStirs(run, dt) {
  run.wraithCd = Math.max(0, run.wraithCd - dt);
  if (run.wraith || run.wraithCd > 0 || run.over) return;
  const hot = run.ship.heat >= WRAITH.heat;
  const dark = run.zone === 3 && !run.blackoutWraith;
  // Its first visit comes at WRAITH.firstAt whatever the heat: every player meets it.
  const first = !run.wraithMet && run.t >= WRAITH.firstAt && !run.attract;
  if (!hot && !dark && !first) return;
  if (dark) run.blackoutWraith = true;
  run.wraithMet = true;
  const x = Math.max(140, Math.min(W - 140, run.ship.x));
  // It arrives whole, below the panel: it materialises just above its post and settles onto it.
  run.wraith = { state: 'warn', t: 0, x, y: WRAITH.top - WRAITH.rise, vx: 0, vy: 0, hp: WRAITH.hp + run.zone * 2, flash: 0, fed: 0, lock: 0, turn: 0, turnT: 0, path: [] };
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
  w.fed = Math.max(0, (w.fed ?? 0) - dt);
  if ((w.state === 'warn' || w.state === 'lock') && ship.ventT > 0) {
    w.state = 'retreat';
    w.t = 0;
    w.lock = 0;
    run.stats.locksBroken++;
    run.events.push('unlock');
  }
  if (w.state === 'warn') {
    const p = Math.min(1, w.t / WRAITH.warn);
    w.y = WRAITH.top - WRAITH.rise * (1 - p) * (1 - p);
    w.x += (clampX(ship.x) - w.x) * Math.min(1, 2.2 * dt);
    w.lock = 0.6 * p;
    if (w.t >= WRAITH.warn) { w.state = 'lock'; w.t = 0; run.events.push('lock'); }
  } else if (w.state === 'lock') {
    // It tracks the fighter, then for the last `commit` seconds holds its lane: the lane it will strike down.
    if (!committed(w)) w.x += (clampX(ship.x) - w.x) * Math.min(1, 4 * dt);
    w.y = WRAITH.top + Math.sin(w.t * 30) * 2;
    w.lock = 0.6 + 0.4 * Math.min(1, w.t / WRAITH.lock);
    if (w.t >= WRAITH.lock) {
      w.vx = 0;
      w.vy = WRAITH.speed * ZONES[run.zone].pace;
      w.state = 'strike';
      w.t = 0;
      run.events.push('strike');
    }
  } else if (w.state === 'strike') {
    // Straight down its lane, accelerating: a fighter that has left the lane is missed.
    w.vy += 500 * dt;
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

/** The box the Wraith fills now (its hull as drawn, with a margin for its glow), or null when it is not hunting
 *  (`even` also gives it while it pulls back, when its face is still there to keep clear). */
export function wraithBox(w, even = false) {
  if (!w || (w.state === 'retreat' && !even)) return null;
  const f = hitFrame('wraith', w.turn ?? 0, wraithMood(w));
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of f.rects) { x0 = Math.min(x0, r[0]); y0 = Math.min(y0, r[1]); x1 = Math.max(x1, r[2]); y1 = Math.max(y1, r[3]); }
  return { x0: w.x + x0 - 8, y0: w.y + y0 - 8, x1: w.x + x1 + 8, y1: w.y + y1 + 8 };
}

/** How far it has materialised (0..1): it fades in over its first moments, whole, where it will hunt. */
export function arrival(w) {
  return w.state === 'warn' ? Math.min(1, w.t / WRAITH.appear) : 1;
}

/** Has the Wraith stopped tracking and fixed its lane? */
export function committed(w) {
  return w.state === 'lock' && w.t >= WRAITH.lock - WRAITH.commit;
}

/** The warning line: while it tracks, a curve bending from the Wraith to the fighter; once its lane is fixed, the
 *  lane itself, straight down. */
export function strikeLine(run, n = 12) {
  const w = run.wraith;
  if (!w || (w.state !== 'lock' && w.state !== 'warn')) return [];
  const pts = [];
  const sx = committed(w) ? w.x : run.ship.x, sy = SHIP.y;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    pts.push([w.x + (sx - w.x) * t * t, w.y + 70 + (sy - w.y - 70) * t]);
  }
  return pts;
}

function leave(run, cd) {
  run.wraith = null;
  run.wraithCd = cd;
}

const clampX = (x) => Math.max(180, Math.min(W - 180, x));

/** The Wraith is shot down: it leaves for a long while. */
export function wraithDowned(run) {
  leave(run, WRAITH.cooldown + 3);
  run.stats.wraiths++;
}
