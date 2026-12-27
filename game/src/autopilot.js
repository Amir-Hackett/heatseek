// A simple scripted pilot: the screenshots and the tests drive the real run with it.
import { PIP, W, HUNTERS } from './rules.js';
import { gapToPip } from './pip.js';

/** Pick this step's input: dodge what is coming, drift under star shards, bank shine at `cloakAt`. */
export function autopilot(run, cloakAt = 5) {
  const pip = run.pip;
  let bestX = pip.x;
  let bestCost = Infinity;
  for (const dx of [-170, -110, -60, -25, 0, 25, 60, 110, 170]) {
    const x = Math.max(40, Math.min(W - 40, pip.x + dx));
    const edge = Math.max(0, 170 - Math.min(x, W - x)) * 0.01;
    const cost = danger(run, x) + pull(run, x) + Math.abs(dx) * 0.0006 + edge + Math.abs(x - W / 2) * 0.0008;
    if (cost < bestCost) { bestCost = cost; bestX = x; }
  }
  const input = { left: bestX < pip.x - 6, right: bestX > pip.x + 6, cloak: false };
  const threat = danger(run, pip.x);
  if (pip.cloakCd <= 0 && (pip.glow >= cloakAt || (threat > 6 && pip.glow > 0))) input.cloak = true;
  return input;
}

function danger(run, x) {
  const pip = run.pip;
  const probe = { ...pip };
  let cost = 0;
  for (let tau = 0.05; tau <= 0.8; tau += 0.05) {
    const move = Math.max(-PIP.speed * tau, Math.min(PIP.speed * tau, x - pip.x));
    probe.x = pip.x + move;
    for (const h of run.hazards) {
      const hx = h.x + h.vx * tau;
      const hy = h.y + h.vy * tau;
      if (gapToPip(probe, hx, hy, h.r) < 10) cost += 1 / (tau + 0.08);
    }
    for (const e of run.enemies) {
      if (e.state !== 'dive') continue;
      const vy = e.kind === 'comet' ? (e.lunged ? 900 : 0) : e.kind === 'jelly' ? 60 : 270;
      const ex = e.kind === 'comet' ? e.lane : e.x;
      const ey = e.y + vy * tau;
      if (e.kind === 'comet' && !e.lunged && Math.abs(probe.x - e.lane) < 64) cost += 3;
      if (e.kind === 'gobbler' && e.y < PIP.y && PIP.y - e.y < 300 && Math.abs(probe.x - e.x) < 110) cost += 0.6;
      const margin = e.kind === 'gobbler' ? 75 : 20;
      if (gapToPip(probe, ex, ey, HUNTERS[e.kind].r) < margin) cost += 1.5 / (tau + 0.08);
    }
  }
  return cost;
}

function pull(run, x) {
  let best = null;
  for (const d of run.drops) {
    if (d.y > PIP.y + 10) continue;
    const dist = Math.abs(d.x - x);
    if (!best || dist < best) best = dist;
  }
  if (best !== null) return best * 0.004;
  let near = Infinity;
  for (const e of run.enemies) near = Math.min(near, Math.abs(e.x - x));
  return near === Infinity ? 0 : near * 0.002;
}
