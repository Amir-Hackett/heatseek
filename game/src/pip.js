// Pip, the little octopus at the bottom of the deep: swims on the arrow keys, squirts ink upward by itself.
import { PIP, SHOT, INK, MAX_GLOW, W } from './rules.js';

/** A fresh Pip in the middle of the sea floor. */
export function newPip() {
  return { x: W / 2, vx: 0, fireCd: 0.2, inv: 0, glow: 0, inkCd: 0, inkT: 0, hitT: 0, happyT: 0, side: 0 };
}

/** Swim left or right: Pip answers at once and stops at once, with a little easing so it reads as a swimmer. */
export function swimPip(pip, input, dt) {
  const want = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const target = want * PIP.speed;
  const step = PIP.accel * dt;
  pip.vx = Math.abs(target - pip.vx) <= step ? target : pip.vx + Math.sign(target - pip.vx) * step;
  pip.x += pip.vx * dt;
  const margin = 40;
  if (pip.x < margin) { pip.x = margin; pip.vx = 0; }
  if (pip.x > W - margin) { pip.x = W - margin; pip.vx = 0; }
  pip.inv = Math.max(0, pip.inv - dt);
  pip.inkCd = Math.max(0, pip.inkCd - dt);
  pip.inkT = Math.max(0, pip.inkT - dt);
  pip.hitT = Math.max(0, pip.hitT - dt);
  pip.happyT = Math.max(0, pip.happyT - dt);
}

/** Ink fires by itself: two arms take turns, so the stream is steady and the player only steers. */
export function autoFireInk(run, dt) {
  const pip = run.pip;
  pip.fireCd -= dt;
  if (pip.fireCd > 0) return;
  pip.fireCd += PIP.fireEvery;
  pip.side = pip.side ? 0 : 1;
  const ox = pip.side ? 9 : -9;
  run.shots.push({ x: pip.x + ox, y: PIP.y + PIP.headDy - PIP.headR, vy: -SHOT.speed });
  run.events.push('squirt');
}

/** ↓ squirts an ink cloud: it cashes the glow in as points, goes dark, and swallows the sparks around Pip. */
export function squirtInkCloud(run) {
  const pip = run.pip;
  if (pip.inkCd > 0) return 0;
  pip.inkCd = INK.cooldown;
  pip.inkT = INK.cloudFor;
  const g = pip.glow;
  const banked = INK.bankPerGlow * (g * (g + 1)) / 2;
  pip.glow = 0;
  run.events.push('ink');
  return banked;
}

/** One more glow: Pip shines brighter, its score multiplier rises, and the shoal hunts it harder. */
export function brighten(pip) {
  pip.glow = Math.min(MAX_GLOW, pip.glow + 1);
  pip.happyT = 0.5;
}

/** How far a circle at (x, y) of radius r is from touching Pip: below 0 is a hit. Same circles as drawPip draws. */
export function gapToPip(pip, x, y, r) {
  const hy = PIP.y + PIP.headDy;
  const sy = PIP.y + PIP.skirtDy;
  const head = Math.hypot(x - pip.x, y - hy) - (PIP.headR + r);
  const skirt = Math.hypot(x - pip.x, y - sy) - (PIP.skirtR + r);
  return Math.min(head, skirt);
}
