// Scoring: every point says what earned it. Glow multiplies everything; the ink cloud cashes glow in.
import { HUNTERS, ZONES, CLOSE_CALL_PX, SURVIVOR_BONUS, glowMultiplier } from './rules.js';

/** Points for popping a hunter: its worth times Pip's glow multiplier (times two in Lights Out). */
export function scoreHunter(run, e) {
  const mult = glowMultiplier(run.pip.glow) * ZONES[run.zone].scoreX;
  const diving = e.state === 'dive' ? 2 : 1;
  const pts = HUNTERS[e.kind].points * mult * diving;
  run.score += pts;
  run.stats.kills++;
  const tag = diving > 1 ? 'DIVER' : HUNTERS[e.kind].name;
  popup(run, `+${pts} ${tag} x${mult * diving}`, e.x, e.y - 10, 'hunter', pts >= 1000 ? 30 : 24);
  return pts;
}

/** A spark that slips past Pip within CLOSE_CALL_PX pays out: risk is the other way to score. */
export function scoreCloseCall(run, h) {
  const mult = glowMultiplier(run.pip.glow) * ZONES[run.zone].scoreX;
  const pts = 25 * mult;
  run.score += pts;
  run.stats.closeCalls++;
  popup(run, `+${pts} CLOSE CALL`, h.x, h.y - 30, 'close', 22);
  run.events.push('close');
  return pts;
}

/** Ink cloud: the glow becomes points and Pip goes dark again. */
export function scoreInkBank(run, banked, glow) {
  if (glow <= 0) {
    popup(run, 'INK!', run.pip.x, 470, 'ink', 24);
    return 0;
  }
  const pts = banked * ZONES[run.zone].scoreX;
  run.score += pts;
  run.stats.banks++;
  run.stats.bestBank = Math.max(run.stats.bestBank, pts);
  popup(run, `+${pts} BANKED x${glow} GLOW`, run.pip.x, 440, 'bank', 30);
  return pts;
}

/** Surviving to 60 s pays per heart left. */
export function scoreSurvivor(run) {
  const pts = SURVIVOR_BONUS * run.hearts;
  run.score += pts;
  return pts;
}

/** A floating number in the sea: what was earned and why. */
export function popup(run, text, x, y, tone, size = 24) {
  run.popups.push({ text, x, y, t: 0, tone, size });
  if (run.popups.length > 7) run.popups.shift();
}

export const CLOSE_CALL = CLOSE_CALL_PX;

/** The rank a run earns, by score: a title and 1 to 5 stars. */
export function rankFor(score) {
  const ranks = [
    [0, 'PLANKTON', 1],
    [6000, 'SHRIMP', 2],
    [15000, 'SQUID', 3],
    [30000, 'KRAKEN', 4],
    [50000, 'ABYSS LEGEND', 5],
  ];
  let best = ranks[0];
  for (const r of ranks) if (score >= r[0]) best = r;
  return { title: best[1], stars: best[2] };
}
