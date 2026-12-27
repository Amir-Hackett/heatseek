// The live scene from a run's state: black space and pixel stars, the formation, fire, the fighter, explosions.
import { W, H, SHIP, VENT } from './rules.js';
import { INK } from './pixels.js';
import { drawShip, drawAlien, drawBolt, drawHazard, drawHeatCell, drawVent, drawParticles, drawText } from './draw-pixels.js';

// Stars: single square points in a few colours at three depths, drifting down; some blink hard on and off.
const STAR_INKS = [INK.W, INK.W, INK.W, INK.C, INK.Y, INK.M, INK.B];
const STARS = Array.from({ length: 150 }, (_, i) => ({
  x: (i * 137.508) % W, y: (i * 91.7) % H, size: i % 9 === 0 ? 3 : 2,
  v: [10, 24, 46][i % 3], ink: STAR_INKS[i % STAR_INKS.length], blink: i % 5 === 0 ? 1.5 + (i % 4) : 0,
}));

/** Pure black space and the star field, a function of the clock alone. */
export function drawSpace(ctx, clock, dim = 1) {
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, W, H);
  for (const s of STARS) {
    if (s.blink && Math.floor(clock * s.blink + s.x) % 3 === 0) continue;
    const y = Math.floor((s.y + clock * s.v) % H);
    ctx.globalAlpha = (s.v > 30 ? 1 : 0.55) * dim;
    ctx.fillStyle = s.ink;
    ctx.fillRect(Math.floor(s.x), y, s.size, s.size);
  }
  ctx.globalAlpha = 1;
}

/** The whole live scene from a run. `hideShip` leaves out the fighter and its bolts (the title's demo). */
export function drawRunScene(ctx, run, o = {}) {
  const clock = o.clock ?? run.t;
  const blackout = run.zone === 3;
  ctx.save();
  if (run.shake > 0) ctx.translate(Math.round(Math.sin(clock * 91) * run.shake * 0.6), Math.round(Math.cos(clock * 77) * run.shake * 0.6));
  drawSpace(ctx, clock, blackout ? 0.45 : 1);
  const ship = run.ship;

  // Lancer warning lanes: red chevrons marching down the lane where the lunge will land.
  for (const e of run.enemies) {
    if (e.kind !== 'lancer' || e.state !== 'dive' || e.lunged) continue;
    const march = Math.floor(e.t * 12) % 3;
    ctx.fillStyle = INK.R;
    for (let i = 0, y = e.y + 56; y < H - 40; i++, y += 46) {
      ctx.globalAlpha = (i % 3) === march ? 1 : 0.35;
      const cx = Math.round(e.lane), cy = Math.round(y);
      for (let k = 0; k < 3; k++) {
        ctx.fillRect(cx - 18 + k * 6, cy + k * 6, 6, 6);
        ctx.fillRect(cx + 12 - k * 6, cy + k * 6, 6, 6);
      }
    }
    ctx.globalAlpha = 1;
  }

  for (const e of run.enemies) drawAlien(ctx, e, e.x, e.y, { alpha: blackout ? 0.7 : 1 });
  for (const d of run.drops) drawHeatCell(ctx, d);
  if (!o.hideShip) for (const s of run.shots) drawBolt(ctx, s);
  for (const h of run.hazards) drawHazard(ctx, h);

  if (!o.hideShip) {
    if (ship.ventT > 0) drawVent(ctx, ship.x, SHIP.y - 6, VENT.fieldR, ship.ventT / VENT.fieldFor, clock);
    drawShip(ctx, ship.x, SHIP.y, { t: clock, heat: ship.heat, blink: ship.inv > 0 && !run.over });
    // The multiplier rides beside the fighter, where the player is looking.
    if (ship.heat > 0 && !run.over) {
      const side = ship.x > W - 170 ? -1 : 1;
      const hot = ship.heat >= 5;
      const x = ship.x + side * 62;
      drawText(ctx, `x${ship.heat + 1}`, x, SHIP.y - 4, 4, hot ? INK.Y : INK.M, side > 0 ? 'left' : 'right', { glow: 0.7 });
      if (hot) drawText(ctx, 'HUNTED', x, SHIP.y + 26, 2, INK.Y, side > 0 ? 'left' : 'right', { glow: 0.5 });
    }
  }

  drawParticles(ctx, run.particles);
  if (run.flash > 0) {
    ctx.globalAlpha = Math.min(0.5, run.flash * 1.6);
    ctx.fillStyle = INK.R;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  drawPopups(ctx, run);
}

const TONE = { hunter: INK.Y, heat: INK.Y, bank: INK.C, close: INK.W, hurt: INK.R, vent: INK.C };

/** Score popups: what was earned and why, in pixel type. */
export function drawPopups(ctx, run) {
  for (const p of run.popups) {
    const a = p.t > 0.9 ? Math.max(0, (1.2 - p.t) / 0.3) : 1;
    if (p.t < 0.08 && Math.floor(p.t * 60) % 2) continue;
    drawText(ctx, p.text, p.x, Math.round(p.y), p.size, TONE[p.tone] ?? INK.W, 'center', { alpha: a, glow: 0.6 });
  }
}
