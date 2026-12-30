// The live scene from a run's state: the sector's nebula and its star, the formation, the Wraith, fire, the fighter.
import { W, H, SHIP, VENT } from './rules.js';
import { INK } from './pixels.js';
import { lockedOn } from './horde.js';
import { strikeLine } from './wraith.js';
import { drawShip, drawAlien, drawWraith, drawBolt, drawHazard, drawHeatCell, drawVent, drawParticles, drawText, bloom } from './draw-pixels.js';
import { skyFor } from './draw-voxels.js';

// Near stars: square points at two depths, drifting down over the painted sky.
const STARS = Array.from({ length: 60 }, (_, i) => ({ x: (i * 137.508) % W, y: (i * 91.7) % H, size: i % 7 === 0 ? 3 : 2, v: [30, 60][i % 2] }));

// The play sky: near-black deep blue with a few thin neon shapes far back, in the sector's accent colour, so that
// the ships are always the brightest things on the screen. Painted once per sector.
const ACCENT = ['#22e8ff', '#ff3ad8', '#9a5bff', '#ff3a4a'];
const playSkies = [];
function playSky(zone) {
  if (playSkies[zone]) return playSkies[zone];
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#01020a');
  grad.addColorStop(1, zone === 3 ? '#07020a' : '#050a24');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  const a = ACCENT[zone];
  g.strokeStyle = a;
  g.lineWidth = 2;
  // A far planet: a thin ring of neon, mostly off the screen, and its rings.
  const [px, py, pr] = [[840, 640, 300], [110, 660, 320], [880, 700, 360], [480, 760, 380]][zone];
  g.globalAlpha = 0.32;
  g.beginPath(); g.arc(px, py, pr, 0, Math.PI * 2); g.stroke();
  g.globalAlpha = 0.16;
  g.beginPath(); g.ellipse(px, py, pr * 1.5, pr * 0.32, -0.25, 0, Math.PI * 2); g.stroke();
  // A few small far beacons: hollow diamonds.
  g.globalAlpha = 0.28;
  for (let i = 0; i < 4; i++) {
    const x = 90 + ((i * 263 + zone * 151) % 800), y = 110 + ((i * 157 + zone * 89) % 260), s = 5 + (i % 2) * 3;
    g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s, y); g.lineTo(x, y + s); g.lineTo(x - s, y); g.closePath(); g.stroke();
  }
  g.globalAlpha = 1;
  playSkies[zone] = c;
  return c;
}

/** A sector's place: its painted nebula and burning star (on the title), or in play (`dim` < 1) the clean neon sky;
 *  near stars drift past either way. */
export function drawSpace(ctx, clock, dim = 1, zone = 0) {
  ctx.drawImage(dim < 1 ? playSky(zone) : skyFor(zone), 0, 0, W, H);
  ctx.fillStyle = '#ffffff';
  for (const s of STARS) {
    ctx.globalAlpha = (s.v > 40 ? 0.8 : 0.45) * (dim < 1 ? dim : 1);
    ctx.fillRect(Math.floor(s.x), Math.floor((s.y + clock * s.v) % H), s.size, s.size);
  }
  ctx.globalAlpha = 1;
}

/** The Wraith's warning: where its strike will land, bending toward the fighter, and a reticle closing on it. */
export function drawLock(ctx, run, clock) {
  const w = run.wraith;
  if (!w || (w.state !== 'warn' && w.state !== 'lock')) return;
  const march = Math.floor(clock * 14);
  ctx.fillStyle = INK.R;
  strikeLine(run).forEach(([x, y], i) => {
    ctx.globalAlpha = (i + march) % 3 === 0 ? 1 : 0.5;
    ctx.fillRect(Math.round(x) - 5, Math.round(y) - 5, 10, 10);
  });
  const r = 92 - 34 * w.lock;
  const x = run.ship.x, y = SHIP.y + 2;
  ctx.globalAlpha = 0.6 + 0.4 * Math.sin(clock * 20);
  ctx.fillStyle = w.lock >= 0.99 ? INK.W : INK.R;
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    ctx.fillRect(Math.round(x + sx * r - (sx > 0 ? 18 : 0)), Math.round(y + sy * r - (sy > 0 ? 5 : 0)), 18, 5);
    ctx.fillRect(Math.round(x + sx * r - (sx > 0 ? 5 : 0)), Math.round(y + sy * r - (sy > 0 ? 18 : 0)), 5, 18);
  }
  ctx.globalAlpha = 1;
}

/** The whole live scene from a run. `hideShip` leaves out the fighter and its bolts (the title's demo). */
export function drawRunScene(ctx, run, o = {}) {
  const clock = o.clock ?? run.t;
  const blackout = run.zone === 3;
  ctx.save();
  if (run.shake > 0) ctx.translate(Math.round(Math.sin(clock * 91) * run.shake * 0.6), Math.round(Math.cos(clock * 77) * run.shake * 0.6));
  // In play the sky is the clean neon one (dimmer stars in Blackout), so the ships and the fire stand out.
  drawSpace(ctx, clock, blackout ? 0.5 : 0.7, run.zone);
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

  // A hot fighter lights the aliens near it from below.
  const glow = ship.heat >= 3 && !o.hideShip ? ship.heat / 8 : 0;
  for (const e of run.enemies) {
    // A hit jolts it upward for a moment (drawn only; it is hit where it stands).
    drawAlien(ctx, e, e.x, e.y - (e.kick ?? 0) * 60, { locked: lockedOn(run, e) });
    const near = glow * Math.max(0, 1 - Math.hypot(e.x - ship.x, e.y - SHIP.y) / 380);
    if (near > 0.02) bloom(ctx, e.x, e.y + 22, 56, '#ff7a20', near * 0.8);
  }
  if (run.wraith && !o.hideShip) drawWraith(ctx, run.wraith);
  if (!o.hideShip) drawLock(ctx, run, clock);
  for (const d of run.drops) drawHeatCell(ctx, d);
  if (!o.hideShip) for (const s of run.shots) drawBolt(ctx, s);
  for (const h of run.hazards) drawHazard(ctx, h);

  if (!o.hideShip) {
    if (ship.ventT > 0) drawVent(ctx, ship.x, SHIP.y - 6, VENT.fieldR, ship.ventT / VENT.fieldFor, clock);
    drawShip(ctx, ship.x, SHIP.y, { t: clock, heat: ship.heat, bank: ship.bank, trail: ship.trail, blink: ship.inv > 0 && !run.over });
    // The multiplier rides beside the fighter, where the player is looking.
    if (ship.heat > 0 && !run.over) {
      const side = ship.x > W - 170 ? -1 : 1;
      const hot = ship.heat >= 5;
      // Clear of the hull and its glow, in a dark outline.
      const x = ship.x + side * 92;
      drawText(ctx, `x${ship.heat + 1}`, x, SHIP.y - 6, 4, hot ? INK.Y : INK.M, side > 0 ? 'left' : 'right', { glow: 0, bold: true, outline: '#05010a' });
      if (hot) drawText(ctx, 'HUNTED', x, SHIP.y + 28, 2.5, INK.Y, side > 0 ? 'left' : 'right', { glow: 0, bold: true, outline: '#05010a' });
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
