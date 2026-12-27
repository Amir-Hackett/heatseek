// Pip, a small pink pilot in a glass-dome pod at the bottom of the sky: flies on the arrow keys, fires by itself.
import { PIP, SHOT, CLOAK, MAX_GLOW, W } from './rules.js';

/** A fresh Pip in the middle of the bottom of the screen. */
export function newPip() {
  return { x: W / 2, vx: 0, fireCd: 0.2, inv: 0, glow: 0, cloakCd: 0, cloakT: 0, hitT: 0, happyT: 0, side: 0 };
}

/** Fly left or right: the pod answers at once and stops at once, with a little easing so it reads as a craft. */
export function flyPip(pip, input, dt) {
  const want = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const target = want * PIP.speed;
  const step = PIP.accel * dt;
  pip.vx = Math.abs(target - pip.vx) <= step ? target : pip.vx + Math.sign(target - pip.vx) * step;
  pip.x += pip.vx * dt;
  const margin = 40;
  if (pip.x < margin) { pip.x = margin; pip.vx = 0; }
  if (pip.x > W - margin) { pip.x = W - margin; pip.vx = 0; }
  pip.inv = Math.max(0, pip.inv - dt);
  pip.cloakCd = Math.max(0, pip.cloakCd - dt);
  pip.cloakT = Math.max(0, pip.cloakT - dt);
  pip.hitT = Math.max(0, pip.hitT - dt);
  pip.happyT = Math.max(0, pip.happyT - dt);
}

/** The blaster fires by itself: two wing guns take turns, so the stream is steady and the player only steers. */
export function autoFireBlaster(run, dt) {
  const pip = run.pip;
  pip.fireCd -= dt;
  if (pip.fireCd > 0) return;
  pip.fireCd += PIP.fireEvery;
  pip.side = pip.side ? 0 : 1;
  const ox = (pip.side ? 22 : -22) * PIP.size;
  run.shots.push({ x: pip.x + ox, y: PIP.y + 4, vy: -SHOT.speed });
  run.events.push('blast');
}

/** ↓ cloaks the pod: it cashes the shine in as points, goes dark, and the cloak field swallows nearby shots. */
export function cloakAndBank(run) {
  const pip = run.pip;
  if (pip.cloakCd > 0) return 0;
  pip.cloakCd = CLOAK.cooldown;
  pip.cloakT = CLOAK.cloudFor;
  const g = pip.glow;
  const banked = CLOAK.bankPerGlow * (g * (g + 1)) / 2;
  pip.glow = 0;
  run.events.push('cloak');
  return banked;
}

/** One more star shard: Pip shines brighter, its score multiplier rises, and the horde hunts it harder. */
export function brighten(pip) {
  pip.glow = Math.min(MAX_GLOW, pip.glow + 1);
  pip.happyT = 0.5;
}

/** How far a circle at (x, y) of radius r is from touching the pod: below 0 is a hit. Same circles as drawPip draws. */
export function gapToPip(pip, x, y, r) {
  const hy = PIP.y + PIP.headDy;
  const sy = PIP.y + PIP.skirtDy;
  const head = Math.hypot(x - pip.x, y - hy) - (PIP.headR + r);
  const skirt = Math.hypot(x - pip.x, y - sy) - (PIP.skirtR + r);
  return Math.min(head, skirt);
}
