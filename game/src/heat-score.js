// Scoring: every point says what earned it. Heat multiplies everything; venting cashes the heat in.
import { HUNTERS, WRAITH, ZONES, CLOSE_CALL_PX, SURVIVOR_BONUS, W, heatMultiplier } from './rules.js';

/** Points for downing an alien: its worth times the heat multiplier (times two in Blackout), double for divers. */
export function scoreHunter(run, e) {
  const mult = heatMultiplier(run.ship.heat) * ZONES[run.zone].scoreX;
  const diving = e.state === 'dive' ? 2 : 1;
  const pts = HUNTERS[e.kind].points * mult * diving;
  run.score += pts;
  run.stats.kills++;
  const tag = diving > 1 ? 'DIVER' : HUNTERS[e.kind].name;
  popup(run, `+${pts} ${tag} x${mult * diving}`, e.x, e.y - 10, 'hunter', pts >= 1000 ? 4 : 3);
  return pts;
}

/** Points for shooting down the Wraith: its bounty times the heat multiplier (times two in Blackout). */
export function scoreWraith(run, w) {
  const mult = heatMultiplier(run.ship.heat) * ZONES[run.zone].scoreX;
  const pts = WRAITH.points * mult;
  run.score += pts;
  popup(run, `+${pts} WRAITH DOWN x${mult}`, w.x, w.y, 'bank', 4);
  return pts;
}

/** Alien fire that slips past the fighter within CLOSE_CALL_PX pays out: risk is the other way to score. */
export function scoreCloseCall(run, h) {
  const mult = heatMultiplier(run.ship.heat) * ZONES[run.zone].scoreX;
  const pts = 25 * mult;
  run.score += pts;
  run.stats.closeCalls++;
  popup(run, `+${pts} CLOSE CALL`, h.x, h.y - 30, 'close', 3);
  run.events.push('close');
  return pts;
}

/** Vent: the heat becomes points and the fighter runs cold again. */
export function scoreVent(run, banked, heat) {
  if (heat <= 0) {
    popup(run, 'VENT', run.ship.x, 400, 'vent', 3);
    return 0;
  }
  const pts = banked * ZONES[run.zone].scoreX;
  run.score += pts;
  run.stats.banks++;
  run.stats.bestBank = Math.max(run.stats.bestBank, pts);
  popup(run, `VENTED +${pts}`, run.ship.x, 400, 'bank', 4);
  return pts;
}

/** Surviving to 60 s pays per heart left. */
export function scoreSurvivor(run) {
  const pts = SURVIVOR_BONUS * run.hearts;
  run.score += pts;
  return pts;
}

/** A floating number in the sky: what was earned and why. */
export function popup(run, text, x, y, tone, size = 3) {
  // size is the pixel-font cell. Keep clear of the HUD bands and edges; step under any young popup it would overlap.
  x = Math.max(190, Math.min(W - 190, x));
  y = Math.max(150, Math.min(440, y));
  for (const p of run.popups) {
    if (p.t < 0.8 && Math.abs(p.x - x) < 320 && Math.abs(p.y - y) < 30) y = p.y + 32;
  }
  run.popups.push({ text, x, y, t: 0, tone, size });
  if (run.popups.length > 7) run.popups.shift();
}

export const CLOSE_CALL = CLOSE_CALL_PX;

/** The class a run earns, by score: a letter grade and 1 to 5 bars. */
export function rankFor(score) {
  const ranks = [
    [0, 'CLASS D', 1],
    [6000, 'CLASS C', 2],
    [15000, 'CLASS B', 3],
    [30000, 'CLASS A', 4],
    [50000, 'CLASS S', 5],
  ];
  let best = ranks[0];
  for (const r of ranks) if (score >= r[0]) best = r;
  const next = ranks.find((r) => r[0] > score);
  return { title: best[1], stars: best[2], next: next ? { title: next[1], at: next[0] } : null };
}
