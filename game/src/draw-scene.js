// The live scene from a run's state.
import { W, H, SHIP, VENT } from './rules.js';
import { lockedOn, warpOf } from './horde.js';
import { strikeLine, arrival } from './wraith.js';
import { placeMessages, labelSpot } from './heat-score.js';
import { drawShip, drawAlien, drawWraith, drawBolt, drawHazard, drawHeatCore, drawVent, drawParticles, drawBlasts, LOOK } from './draw-ships.js';
import { canvas, bloom, letter } from './draw-neon.js';

// Near stars: soft points at two depths, drifting down over the painted sky.
const STARS = Array.from({ length: 60 }, (_, i) => ({ x: (i * 137.508) % W, y: (i * 91.7) % H, size: i % 7 === 0 ? 1.8 : 1.1, v: [30, 60][i % 2] }));

/** Each sector burns its own colours, top to bottom, with glows to every corner; in play, a sun or planet. */
export const SKY = [
  { name: 'THE RIM', stops: ['#12042e', '#3a0850', '#8a0f4a', '#d8361e'], glows: [[180, 120, 420, '#6a1aa8'], [820, 560, 380, '#ff6a1a'], [60, 600, 300, '#ff2a6a'], [940, 40, 260, '#2a2aff']],
    orb: [110, 170, 80, '#ff3a1a', '#d8501a', '#5a0a10'], rim: '#ff8a4a' },
  { name: 'NEBULA', stops: ['#06123a', '#2a0a5a', '#7a0a6a', '#ff2a8a'], glows: [[820, 120, 420, '#1a8aa8'], [140, 560, 380, '#ff3ad8'], [900, 600, 300, '#ff6a3a'], [40, 40, 260, '#4a2aff']],
    orb: [850, 190, 80, '#b02aff', '#a04aa0', '#1a0630'], rim: '#ff5ae0' },
  { name: 'DEEP VOID', stops: ['#020a2a', '#0a1a6a', '#3a0a8a', '#8a1aff'], glows: [[200, 100, 400, '#0a6aff'], [800, 560, 380, '#b02aff'], [60, 600, 300, '#2a8aff'], [940, 40, 260, '#ff2ad8']],
    orb: [110, 330, 110, '#2a6aff', '#3a7ac0', '#040c3a'], rim: '#4ab0ff' },
  // Dark and cold, so that red means only danger: an eclipse.
  { name: 'BLACKOUT', stops: ['#010208', '#03081c', '#060c2a', '#0c0a30'], glows: [[200, 100, 400, '#10205a'], [980, 620, 150, '#ff2a3a'], [60, 600, 340, '#0a3a7a'], [940, 40, 260, '#2a0a5a']],
    orb: [800, 170, 100, '#3a8aff', '#0a1430', '#000000'], rim: '#6a9aff' },
];

const skies = new Map();
const PX = 8;
/** Smooth value noise on a lattice, three octaves, 0..1. */
function noise(x, y, seed) {
  const h = (i, j) => { const n = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453; return n - Math.floor(n); };
  let v = 0, a = 0.5;
  for (let o = 0; o < 3; o++, x *= 2.1, y *= 2.1, a *= 0.5) {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, w = y - j, su = u * u * (3 - 2 * u), sw = w * w * (3 - 2 * w);
    v += a * ((h(i, j) * (1 - su) + h(i + 1, j) * su) * (1 - sw) + (h(i, j + 1) * (1 - su) + h(i + 1, j + 1) * su) * sw);
  }
  return v / 0.875;
}
const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
/** A sector's sky, painted once in big pixels: its colours top to bottom, nebula clouds in hard bands, the far stars;
 *  in play a pixel planet, and the sky held dark behind the action. */
export function skyFor(zone, play = false) {
  const k = `${zone}${play}`;
  if (skies.has(k)) return skies.get(k);
  const sky = SKY[zone], w = W / PX, h = H / PX;
  const lo = canvas(w, h), g = lo.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, h);
  sky.stops.forEach((s, i) => grad.addColorStop(i / (sky.stops.length - 1), s));
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  for (const [x, y, r, col] of sky.glows) bloom(g, x / PX, y / PX, r / PX, col, 0.5);
  const img = g.getImageData(0, 0, w, h), d = img.data;
  const cloud = sky.glows.map((q) => rgb(q[3])), [ox, oy, or] = sky.orb.map((v) => v / PX);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    // Nebula: two clouds of the sector's colours, banded into three hard tones.
    const n = noise(x / 22, y / 16, zone), m = noise(x / 14 + 9, y / 11, zone + 5);
    const a = Math.floor(Math.max(0, n - 0.45) * 7) / 3, b = Math.floor(Math.max(0, m - 0.52) * 7) / 3;
    const c1 = cloud[(zone + 1) % 4], c2 = cloud[zone % 2 ? 0 : 1];
    let p = [0, 1, 2].map((j) => d[i + j] * (1 - 0.5 * a) + c1[j] * 0.75 * a + c2[j] * 0.5 * b);
    if (play) {
      // Darker behind the action; the planet in stepped rings of light.
      const e = Math.exp(-(((x - w / 2) / (w * 0.32)) ** 2) - (((y - h * 0.56) / (h * 0.34)) ** 2));
      p = p.map((v) => v * 0.8 * (1 - 0.6 * e) * (1 - 0.35 * Math.max(0, y / h - 0.6) / 0.4));
      const r = Math.hypot(x + 0.5 - ox, y + 0.5 - oy) / or;
      if (r < 1) {
        const l = Math.floor((1.25 - Math.hypot(x + 0.5 - ox + or * 0.4, y + 0.5 - oy + or * 0.4) / (or * 1.1)) * 4) / 4;
        const [L, E] = [rgb(sky.orb[4]), rgb(sky.orb[5])];
        p = r > 0.88 ? rgb(sky.orb[3]) : l > 1 ? L.map((v) => v + (255 - v) * 0.4) : E.map((v, j) => v + (L[j] - v) * Math.max(0, l));
      }
    }
    for (let j = 0; j < 3; j++) d[i + j] = Math.min(255, p[j]);
  }
  g.putImageData(img, 0, 0);
  const c = canvas(W, H), f = c.getContext('2d');
  f.imageSmoothingEnabled = false;
  f.drawImage(lo, 0, 0, W, H);
  if (play) bloom(f, sky.orb[0], sky.orb[1], sky.orb[2] * 2.6, sky.orb[3], 0.35);
  // Far stars: dim squares on the grid.
  let s = 11 + zone;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  f.fillStyle = '#ffffff';
  for (let i = 0; i < 120; i++) {
    f.globalAlpha = 0.3 + rnd() * 0.5;
    const q = rnd() < 0.2 ? 4 : 2;
    f.fillRect(Math.floor(rnd() * W / 4) * 4, Math.floor(rnd() * H / 4) * 4, q, q);
  }
  f.globalAlpha = 1;
  skies.set(k, c);
  return c;
}

/** A sector's sky and drifting near stars: square, the bright ones crossed, at two speeds. */
export function drawSpace(ctx, clock, play = false, zone = 0) {
  ctx.drawImage(skyFor(zone, play), 0, 0, W, H);
  ctx.fillStyle = '#ffffff';
  for (const s of STARS) {
    const x = Math.round(s.x / 2) * 2, y = Math.round(((s.y + clock * s.v) % H) / 2) * 2, q = s.size > 1.5 ? 4 : 2;
    ctx.globalAlpha = (s.v > 40 ? 0.85 : 0.5) * (play ? 0.75 : 1);
    ctx.fillRect(x, y, q, q);
    if (q > 2) { ctx.globalAlpha *= 0.5; ctx.fillRect(x - 4, y + 1, 12, 2); ctx.fillRect(x + 1, y - 4, 2, 12); }
  }
  ctx.globalAlpha = 1;
}

/** The Wraith's warning: its strike lane and a reticle closing on the fighter. */
export function drawLock(ctx, run, clock) {
  const w = run.wraith;
  if (!w || (w.state !== 'warn' && w.state !== 'lock')) return;
  const march = Math.floor(clock * 14);
  ctx.save();
  // The strike lane: a broad red band from its jaws, with chevrons.
  const pts = [[w.x, w.y + 60], ...strikeLine(run)];
  const half = 46;
  ctx.globalAlpha = 0.3 + 0.4 * w.lock;
  const band = ctx.createLinearGradient(0, w.y, 0, SHIP.y);
  band.addColorStop(0, 'rgba(255,40,60,0.2)'); band.addColorStop(1, 'rgba(255,40,60,1)');
  ctx.fillStyle = band;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x - half * (0.4 + 0.6 * i / pts.length), y) : ctx.moveTo(x - half * 0.4, y)));
  for (let i = pts.length - 1; i >= 0; i--) ctx.lineTo(pts[i][0] + half * (0.4 + 0.6 * i / pts.length), pts[i][1]);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ff2a3a';
  ctx.shadowColor = '#ff2a3a';
  ctx.shadowBlur = 10;
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  strikeLine(run).forEach(([x, y], i) => {
    ctx.globalAlpha = (i + march) % 3 === 0 ? 1 : 0.4;
    const s = 10 + 8 * (i / 12);
    ctx.beginPath(); ctx.moveTo(x - s, y - s * 0.6); ctx.lineTo(x, y + s * 0.2); ctx.lineTo(x + s, y - s * 0.6); ctx.stroke();
  });
  // The reticle: four red corners closing on the fighter, white once the lock is whole.
  const r = 96 - 30 * w.lock;
  const x = run.ship.x, y = SHIP.y;
  ctx.globalAlpha = 0.7 + 0.3 * Math.sin(clock * 20);
  ctx.strokeStyle = w.lock >= 0.99 ? '#ffffff' : '#ff2a3a';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    ctx.beginPath(); ctx.moveTo(x + sx * r, y + sy * (r - 20)); ctx.lineTo(x + sx * r, y + sy * r); ctx.lineTo(x + sx * (r - 20), y + sy * r); ctx.stroke();
  }
  ctx.restore();
}

/** Each alien's trail colour (an rgba prefix). */
const TRAIL = { stalker: 'rgba(255,90,110,', husk: 'rgba(120,255,120,', lancer: 'rgba(190,140,255,' };

/** Speed lines: the hotter the fighter runs, the more streaks rush down past it. */
function speedStreaks(ctx, heat, clock) {
  if (heat < 4) return;
  const n = Math.round((heat - 3) * 7);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const x = ((i * 137.5) % W + W) % W;
    const speed = 900 + (i % 5) * 260;
    const len = 50 + (i % 4) * 40;
    const y = ((clock * speed + i * 263) % (H + len)) - len;
    ctx.strokeStyle = `rgba(255,${180 + (i % 3) * 30},140,${0.06 + 0.02 * (heat - 4)})`;
    ctx.lineWidth = 1 + (i % 2);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + len); ctx.stroke();
  }
  ctx.restore();
}

/** The whole live scene from a run. `hideShip` leaves out the fighter and its bolts (the title's demo). */
export function drawRunScene(ctx, run, o = {}) {
  const clock = o.clock ?? run.t;
  ctx.save();
  if (run.shake > 0) ctx.translate(Math.round(Math.sin(clock * 91) * run.shake * 0.6), Math.round(Math.cos(clock * 77) * run.shake * 0.6));
  drawSpace(ctx, clock, true, run.zone);
  LOOK.rim = SKY[run.zone].rim;
  const ship = run.ship;
  if (!o.hideShip) speedStreaks(ctx, ship.heat, clock);
  const target = [ship.x, SHIP.y], w = run.wraith;
  // The Wraith comes in against a burst of light, so that its dark head stands out.
  if (w && !o.hideShip) {
    const a = arrival(w), g = ctx.createRadialGradient(w.x, w.y, 30, w.x, w.y, 330);
    g.addColorStop(0, '#ffa040'); g.addColorStop(0.3, '#d01a8a'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6 * a; ctx.fillStyle = g; ctx.beginPath();
    for (let i = 0; i < 20; i++) { const t = i * 0.314 + clock * 0.2; ctx.moveTo(w.x, w.y); ctx.arc(w.x, w.y, 330, t, t + 0.16); }
    ctx.fill(); bloom(ctx, w.x, w.y, 220, '#ff5a30', 0.5 * a); ctx.restore();
  }

  // Lancer warning lanes: red chevrons marching down the lane where the lunge will land.
  ctx.save();
  ctx.strokeStyle = '#ff2a3a';
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  for (const e of run.enemies) {
    if (e.kind !== 'lancer' || e.state !== 'dive' || e.lunged) continue;
    const march = Math.floor(e.t * 12) % 3;
    for (let i = 0, y = e.y + 76; y < H - 40; i++, y += 46) {
      ctx.globalAlpha = (i % 3) === march ? 1 : 0.35;
      ctx.beginPath(); ctx.moveTo(e.lane - 18, y); ctx.lineTo(e.lane, y + 16); ctx.lineTo(e.lane + 18, y); ctx.stroke();
    }
  }
  ctx.restore();

  // A hot fighter lights the aliens near it from below.
  const glow = ship.heat >= 3 && !o.hideShip ? ship.heat / 8 : 0;
  for (const e of run.enemies) {
    const warp = warpOf(e);
    if (warp <= 0) continue;
    if (warp < 1 && e.state === 'enter') bloom(ctx, e.x, e.y, 70, '#c0a0ff', (1 - warp) * 0.8);
    const v = Math.hypot(e.vx ?? 0, e.vy ?? 0);
    if (e.state === 'dive' && v > 50) {
      const len = Math.max(70, Math.min(180, v * 0.4)), ux = e.vx / v, uy = e.vy / v;
      const tr = ctx.createLinearGradient(e.x, e.y, e.x - ux * len, e.y - uy * len);
      tr.addColorStop(0, TRAIL[e.kind] + '0.75)'); tr.addColorStop(1, TRAIL[e.kind] + '0)');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = tr; ctx.lineCap = 'round';
      for (const [wd, off] of [[34, 0], [10, -16], [10, 16]]) {
        ctx.lineWidth = wd;
        ctx.beginPath(); ctx.moveTo(e.x - uy * off, e.y + ux * off); ctx.lineTo(e.x - ux * len - uy * off, e.y - uy * len + ux * off); ctx.stroke();
      }
      ctx.restore();
    }
    ctx.save();
    ctx.globalAlpha = warp;
    drawAlien(ctx, e, e.x, e.y - (e.kick ?? 0) * 60, { locked: lockedOn(run, e), target, heat: o.hideShip ? 0 : ship.heat, t: clock });
    ctx.restore();
    const near = glow * Math.max(0, 1 - Math.hypot(e.x - ship.x, e.y - SHIP.y) / 380);
    if (near > 0.02) bloom(ctx, e.x, e.y + 30, 60, '#ff7a20', near * 0.7);
  }
  if (run.wraith && !o.hideShip) drawWraith(ctx, run.wraith, { t: clock });
  if (!o.hideShip) drawLock(ctx, run, clock);
  for (const d of run.drops) drawHeatCore(ctx, d, o.hideShip ? 999 : Math.hypot(d.x - ship.x, d.y - SHIP.y), clock);
  if (!o.hideShip) for (const s of run.shots) drawBolt(ctx, s);
  for (const h of run.hazards) drawHazard(ctx, h);

  if (!o.hideShip) {
    if (ship.ventT > 0) drawVent(ctx, ship.x, SHIP.y - 6, VENT.fieldR, ship.ventT / VENT.fieldFor, clock);
    if (ship.heat >= 5) bloom(ctx, ship.x, SHIP.y, 80 + 12 * ship.heat, '#ff8a20', 0.2 + 0.08 * (ship.heat - 5));
    drawShip(ctx, ship.x, SHIP.y, { t: clock, heat: ship.heat, bank: ship.bank, blink: ship.inv > 0 && !run.over });
    const spot = run.over ? null : labelSpot(run);
    if (spot) {
      const hot = ship.heat >= 5;
      letter(ctx, spot.text, spot.x, SHIP.y - 2, spot.size, { fill: hot ? ['#ffffff', '#ffb040'] : ship.heat ? '#ff8af0' : '#a0f8ff', align: spot.align, weight: 0.22 });
      if (spot.vent) letter(ctx, spot.vent, spot.x, SHIP.y + 28, 13, { fill: ['#ffffff', '#ffe070'], align: spot.align, weight: 0.22, wide: 1 });
    }
  }

  drawBlasts(ctx, run.blasts ?? []);
  drawParticles(ctx, run.particles);
  if (run.flash > 0) {
    ctx.globalAlpha = Math.min(0.5, run.flash * 1.6);
    ctx.fillStyle = '#ff2a3a';
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  if (!o.hideShip) drawMessages(ctx, run, clock);
}

/** The colours of the messages. */
export const TONE = { act: ['#ffffff', '#ffe070'], gain: ['#e8fff6', '#3dffb4'], cost: '#ff6a7a', hunter: ['#ffffff', '#ffd040'], heat: ['#e8fff6', '#3dffb4'], bank: ['#ffffff', '#40f0ff'], close: '#ffffff', hurt: '#ff4a5a', vent: '#a0f8ff' };

/** The call to act (one at a time) and the popups, each where placeMessages put it. */
export function drawMessages(ctx, run, clock) {
  const m = placeMessages(run);
  if (m.call) {
    const b = m.call.box;
    ctx.save();
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = '#05010c';
    ctx.beginPath(); ctx.roundRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0, 10); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = Math.floor(clock * 6) % 2 ? '#ff2a3a' : '#ffe070';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
    for (const l of m.call.lines) letter(ctx, l.text, l.x, l.y, l.size, { fill: TONE[l.tone], align: 'center', weight: 0.22, wide: 1 });
  }
  for (const s of m.popups) {
    const a = s.p.t > 0.7 ? Math.max(0, (0.9 - s.p.t) / 0.2) : 1;
    letter(ctx, s.p.text, s.x, s.y, s.size, { fill: TONE[s.p.tone] ?? '#ffffff', align: 'center', wide: 1, alpha: a });
  }
}
