// Scoring: every point says what earned it. Heat multiplies everything; venting cashes the heat in.
import { HUNTERS, WRAITH, ZONES, SURVIVOR_BONUS, VENT, HEARTS, W, heatMultiplier } from './rules.js';

/** Points for downing an alien: its worth times the heat multiplier (times two in Blackout), double for divers. */
export function scoreHunter(run, e) {
  const mult = heatMultiplier(run.ship.heat) * ZONES[run.zone].scoreX;
  const diving = e.state === 'dive' ? 2 : 1;
  const pts = HUNTERS[e.kind].points * mult * diving;
  run.score += pts;
  run.stats.kills++;
  const tag = diving > 1 ? 'DIVER' : HUNTERS[e.kind].name;
  popup(run, diving > 1 ? `+${pts} ${tag}` : `+${pts}`, e.x, e.y - 10, 'hunter', pts >= 1000 ? 3 : 2.5);
  return pts;
}

/** Points for shooting down the Wraith: its bounty times the heat multiplier (times two in Blackout). */
export function scoreWraith(run, w) {
  const mult = heatMultiplier(run.ship.heat) * ZONES[run.zone].scoreX;
  const pts = WRAITH.points * mult;
  run.score += pts;
  // Its bounty includes a shield, as a hot vent would have given: the brave choice is not the poorer one.
  const shield = run.hearts < HEARTS;
  if (shield) run.hearts++;
  popup(run, `WRAITH DOWN +${pts}${shield ? ' +SHIELD' : ''}`, w.x, w.y, 'bank', 3.5);
  return pts;
}

/** Alien fire that slips past the fighter within CLOSE_CALL_PX pays out: risk is the other way to score. */
export function scoreCloseCall(run, h) {
  const mult = heatMultiplier(run.ship.heat) * ZONES[run.zone].scoreX;
  const pts = 25 * mult;
  run.score += pts;
  run.stats.closeCalls++;
  popup(run, `+${pts} CLOSE`, h.x, h.y - 30, 'close', 2.5);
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
  // Venting from x6 or hotter also repairs a shield: running hot is how you stay alive.
  const repair = heat >= VENT.repairAt && run.hearts < HEARTS;
  if (repair) run.hearts++;
  popup(run, repair ? `+${pts} +SHIELD` : `+${pts}`, run.ship.x, 330, 'bank', 3);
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
  // size is the pixel-font cell. Keep clear of the HUD bands and edges, and well above the fighter's row (never over
  // the fighter or the fire about to reach it); step under any young popup it would overlap. At most two at a time.
  // Never over the Wraith's face: beside it, on the side with more room.
  const w = run.wraith;
  if (w && w.state !== 'retreat' && Math.abs(x - w.x) < 240) x = w.x < W / 2 ? w.x + 300 : w.x - 300;
  x = Math.max(150, Math.min(W - 150, x));
  y = Math.max(150, Math.min(330, y));
  for (const p of run.popups) {
    if (p.t < 0.6 && Math.abs(p.x - x) < 220 && Math.abs(p.y - y) < 26) y = p.y + 26;
  }
  run.popups.push({ text, x, y, t: 0, tone, size });
  if (run.popups.length > 2) run.popups.shift();
}

/** The class a run earns, by score: a letter grade and 1 to 5 bars. */
export function rankFor(score) {
  const ranks = [
    [0, 'CLASS D', 1],
    [25000, 'CLASS C', 2],
    [70000, 'CLASS B', 3],
    [140000, 'CLASS A', 4],
    [240000, 'CLASS S', 5],
  ];
  let best = ranks[0];
  for (const r of ranks) if (score >= r[0]) best = r;
  const next = ranks.find((r) => r[0] > score);
  return { title: best[1], stars: best[2], next: next ? { title: next[1], at: next[0] } : null };
}
