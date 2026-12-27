// Scoring: every point says what earned it. Shine multiplies everything; the cloak cashes shine in.
import { HUNTERS, ZONES, CLOSE_CALL_PX, SURVIVOR_BONUS, W, glowMultiplier } from './rules.js';

/** Points for popping a hunter: its worth times Pip's shine multiplier (times two in Blackout). */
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

/** Cloak: the shine becomes points and Pip goes dark again. */
export function scoreCloakBank(run, banked, glow) {
  if (glow <= 0) {
    popup(run, 'CLOAK!', run.pip.x, 400, 'cloak', 24);
    return 0;
  }
  const pts = banked * ZONES[run.zone].scoreX;
  run.score += pts;
  run.stats.banks++;
  run.stats.bestBank = Math.max(run.stats.bestBank, pts);
  popup(run, `+${pts} BANKED x${glow} SHINE`, run.pip.x, 400, 'bank', 30);
  return pts;
}

/** Surviving to 60 s pays per heart left. */
export function scoreSurvivor(run) {
  const pts = SURVIVOR_BONUS * run.hearts;
  run.score += pts;
  return pts;
}

/** A floating number in the sky: what was earned and why. */
export function popup(run, text, x, y, tone, size = 24) {
  // Keep clear of the HUD bands and edges, and step down below any young popup it would overlap.
  x = Math.max(170, Math.min(W - 170, x));
  y = Math.max(160, y);
  for (const p of run.popups) {
    if (p.t < 0.8 && Math.abs(p.x - x) < 300 && Math.abs(p.y - y) < 30) y = p.y + 32;
  }
  run.popups.push({ text, x, y, t: 0, tone, size });
  if (run.popups.length > 7) run.popups.shift();
}

export const CLOSE_CALL = CLOSE_CALL_PX;

/** The rank a run earns, by score: a title and 1 to 5 stars. */
export function rankFor(score) {
  const ranks = [
    [0, 'SPACE DUST', 1],
    [6000, 'SPARK', 2],
    [15000, 'FLARE', 3],
    [30000, 'SUPERNOVA', 4],
    [50000, 'BRIGHTEST STAR', 5],
  ];
  let best = ranks[0];
  for (const r of ranks) if (score >= r[0]) best = r;
  return { title: best[1], stars: best[2] };
}
