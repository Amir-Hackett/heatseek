// The sea and everything in it, drawn from the run's state: the deeper the zone, the darker the water.
import { W, H, PIP, ZONES, RUN_SECONDS } from './rules.js';
import { glow, drawPip, drawGulper, drawJelly, drawEel, drawSpark, drawDrip, drawDrop, drawShot, drawInkCloud, PINK, GOLD, LIME } from './draw-cast.js';

// Water colours per zone, top and bottom: saturated all the way down.
const WATER = [
  ['#4a1fb0', '#0a78b8'],
  ['#3a148f', '#0b4fa0'],
  ['#2a0c6e', '#13307e'],
  ['#2a0752', '#4a0b6a'],
];

const mix = (a, b, k) => {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (s) => Math.round(((pa >> s) & 255) * (1 - k) + ((pb >> s) & 255) * k);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
};

function water(t) {
  const z = Math.min(3, Math.floor(t / 20) + (t >= 50 ? 1 : 0));
  const zi = t < 20 ? 0 : t < 40 ? 1 : t < 50 ? 2 : 3;
  const from = ZONES[zi].from;
  const to = zi < 3 ? ZONES[zi + 1].from : RUN_SECONDS;
  const k = Math.max(0, Math.min(1, ((t - from) / (to - from) - 0.75) * 4));
  const next = WATER[Math.min(3, zi + 1)];
  return [mix(WATER[zi][0], next[0], k), mix(WATER[zi][1], next[1], k), z];
}

// Marine snow: fixed flecks drifting with time, so every frame is a function of the clock alone.
const SNOW = Array.from({ length: 70 }, (_, i) => ({ x: (i * 137.5) % W, y: (i * 89.3) % H, s: 1 + (i % 3), v: 8 + (i % 5) * 4 }));

/** The water, light shafts from far above, drifting snow and the glowing sea floor. */
export function drawSea(ctx, t, clock) {
  const [top, bottom] = water(t);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  const light = Math.max(0.25, 1 - t / 70);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const x = 120 + i * 190 + Math.sin(clock * 0.3 + i) * 40;
    ctx.fillStyle = `rgba(140,200,255,${0.05 * light})`;
    ctx.beginPath();
    ctx.moveTo(x - 30, 0);
    ctx.lineTo(x + 40, 0);
    ctx.lineTo(x + 160, H);
    ctx.lineTo(x - 10, H);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(200,230,255,0.35)';
  for (const f of SNOW) {
    const y = (f.y + clock * f.v) % H;
    const x = (f.x + Math.sin(clock * 0.5 + f.y) * 12 + W) % W;
    ctx.fillRect(x, y, f.s, f.s);
  }
  ctx.globalCompositeOperation = 'source-over';

  // Sea floor: soft dunes with glowing sea-pens.
  ctx.fillStyle = '#160a45';
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 40) ctx.lineTo(x, 566 + Math.sin(x * 0.012) * 10 + Math.sin(x * 0.031) * 5);
  ctx.lineTo(W, H);
  ctx.fill();
  for (let i = 0; i < 9; i++) {
    const x = 50 + i * 110 + (i % 2) * 30;
    const y = 566 + Math.sin(x * 0.012) * 10;
    glow(ctx, x, y - 8, 22, '#3ac8ff', 0.5 + 0.3 * Math.sin(clock * 2 + i));
    ctx.strokeStyle = '#3ac8ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y + 4);
    ctx.quadraticCurveTo(x + 6, y - 8, x + Math.sin(clock + i) * 4, y - 16);
    ctx.stroke();
  }
}

/** The whole live scene from a run: sea, shoal, hazards, drops, ink, Pip, bursts and score popups. */
export function drawRunScene(ctx, run, o = {}) {
  const clock = o.clock ?? run.t;
  ctx.save();
  if (run.shake > 0) {
    const k = run.shake;
    ctx.translate(Math.sin(clock * 91) * k * 0.6, Math.cos(clock * 77) * k * 0.6);
  }
  drawSea(ctx, run.t, clock);
  const lightsOut = run.zone === 3;
  const pip = run.pip;

  // Eel warning lanes: where the lunge will land, before it lands.
  for (const e of run.enemies) {
    if (e.kind !== 'eel' || e.state !== 'dive' || e.lunged) continue;
    const a = 0.35 + 0.35 * Math.sin(e.t * 30);
    ctx.fillStyle = `rgba(255,70,60,${a * 0.35})`;
    ctx.fillRect(e.lane - 24, e.y, 48, H - e.y);
    ctx.strokeStyle = `rgba(255,110,80,${a + 0.2})`;
    ctx.setLineDash([14, 10]);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(e.lane, e.y + 30);
    ctx.lineTo(e.lane, H);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  for (const e of run.enemies) {
    const look = Math.max(-1, Math.min(1, (pip.x - e.x) / 300));
    const opt = { t: clock, seed: e.seed, flash: e.flash > 0, lookX: look, dim: lightsOut ? 0.55 : 1, hp: e.hp, lunging: e.lunged };
    if (e.kind === 'gulper') drawGulper(ctx, e.x, e.y, opt);
    else if (e.kind === 'jelly') drawJelly(ctx, e.x, e.y, opt);
    else drawEel(ctx, e.x, e.y, opt);
  }
  for (const d of run.drops) drawDrop(ctx, d);
  for (const s of run.shots) drawShot(ctx, s);
  for (const h of run.hazards) (h.kind === 'drip' ? drawDrip : drawSpark)(ctx, h);

  if (!o.hidePip) {
    if (pip.inkT > 0) drawInkCloud(ctx, pip.x, PIP.y - 10, pip.inkT / 1.1, clock);
    const danger = nearestDanger(run);
    drawPip(ctx, pip.x, PIP.y, {
      t: clock, glow: pip.glow, blink: pip.inv > 0 && !run.over,
      mood: pip.hitT > 0 || (run.over && run.reason === 'eaten') ? 'hurt' : pip.happyT > 0 || pip.glow >= 4 ? 'happy' : 'focus',
      lookX: danger ? (danger.x - pip.x) / 120 : pip.vx / PIP.speed, lookY: -1,
    });
  }

  for (const p of run.particles) {
    const k = 1 - p.t / p.life;
    const c = p.tone === 'hunter' ? LIME : p.tone === 'glow' ? GOLD : p.tone === 'ink' ? '#b44cff' : PINK;
    glow(ctx, p.x, p.y, 10 * k + 3, c, k);
  }

  if (lightsOut) {
    // Lights Out: the sea goes black except around Pip, who now lights the scene alone.
    const r = 230 + pip.glow * 22;
    const g = ctx.createRadialGradient(pip.x, PIP.y - 40, r * 0.3, pip.x, PIP.y - 40, r * 2.6);
    g.addColorStop(0, 'rgba(10,0,30,0)');
    g.addColorStop(1, 'rgba(10,0,30,0.55)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  if (run.flash > 0) {
    ctx.fillStyle = `rgba(255,60,120,${run.flash * 1.2})`;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
  drawPopups(ctx, run);
}

function nearestDanger(run) {
  let best = null;
  let bd = 260;
  for (const h of run.hazards) {
    const d = Math.hypot(h.x - run.pip.x, h.y - PIP.y);
    if (d < bd) { bd = d; best = h; }
  }
  return best;
}

const TONE = { hunter: '#fff27a', glow: '#ff8fd0', bank: '#7ff4ff', close: '#ffb84a', hurt: '#ff4a5a', ink: '#d6a8ff' };

/** Score popups: what was earned and why, in big outlined type. */
export function drawPopups(ctx, run) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const p of run.popups) {
    const k = p.t < 0.1 ? p.t / 0.1 : 1;
    ctx.globalAlpha = p.t > 0.9 ? Math.max(0, (1.2 - p.t) / 0.3) : 1;
    const size = Math.round(p.size * (0.8 + 0.2 * k));
    ctx.font = `900 ${size}px "Arial Rounded MT Bold", "Arial Black", system-ui, sans-serif`;
    const x = Math.max(130, Math.min(W - 130, p.x));
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#14052e';
    ctx.lineJoin = 'round';
    ctx.strokeText(p.text, x, p.y);
    ctx.fillStyle = TONE[p.tone] ?? '#ffffff';
    ctx.fillText(p.text, x, p.y);
  }
  ctx.globalAlpha = 1;
}
