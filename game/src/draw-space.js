// Space and everything in it, drawn from the run's state: the deeper the sector, the darker the sky.
import { W, H, PIP, ZONES, RUN_SECONDS } from './rules.js';
import { glow, drawPip, drawGobbler, drawJelly, drawComet, drawSpark, drawDrip, drawDrop, drawShot, drawCloak, PINK, GOLD, LIME } from './draw-cast.js';

// Sky colours per sector, top and bottom: saturated all the way down.
const SKY = [
  ['#3a1aa8', '#1478c8'],
  ['#4a0f8a', '#a02a9a'],
  ['#2c0c8a', '#5a2ab8'],
  ['#1c0640', '#6a0f6a'],
];
// Nebula clouds per sector: two big soft colours drifting behind everything.
const NEBULA = [['#ff4fd8', '#3ad7ff'], ['#ff4fd8', '#ffb03a'], ['#7a5cff', '#3ad7ff'], ['#ff2e6a', '#7a2cff']];

const mix = (a, b, k) => {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (s) => Math.round(((pa >> s) & 255) * (1 - k) + ((pb >> s) & 255) * k);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
};

function sectorBlend(t) {
  const zi = t < 20 ? 0 : t < 40 ? 1 : t < 50 ? 2 : 3;
  const from = ZONES[zi].from;
  const to = zi < 3 ? ZONES[zi + 1].from : RUN_SECONDS;
  const k = Math.max(0, Math.min(1, ((t - from) / (to - from) - 0.75) * 4));
  return { zi, k, next: Math.min(3, zi + 1) };
}

// Stars: fixed points streaming down at three depths, so every frame is a function of the clock alone.
const STARS = Array.from({ length: 110 }, (_, i) => ({ x: (i * 137.5) % W, y: (i * 89.3) % H, s: 1 + (i % 3), v: 14 + (i % 3) * 22 }));

/** Deep space: a nebula sky, drifting clouds, streaming stars, a ringed planet and the curve of a world below. */
export function drawSpace(ctx, t, clock) {
  const { zi, k, next } = sectorBlend(t);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, mix(SKY[zi][0], SKY[next][0], k));
  g.addColorStop(1, mix(SKY[zi][1], SKY[next][1], k));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  const [c1, c2] = NEBULA[zi];
  glow(ctx, 230 + Math.sin(clock * 0.1) * 40, 230, 400, c1, 0.4);
  glow(ctx, 760 + Math.cos(clock * 0.12) * 40, 330, 440, c2, 0.36);
  glow(ctx, 520, 90, 260, '#ffffff', 0.08);

  ctx.globalCompositeOperation = 'lighter';
  for (const f of STARS) {
    const y = (f.y + clock * f.v) % H;
    const tw = 0.5 + 0.5 * Math.sin(clock * 3 + f.x);
    ctx.fillStyle = `rgba(255,255,255,${0.35 + 0.5 * tw * (f.s / 3)})`;
    ctx.fillRect(f.x, y, f.s, f.s * (f.v > 40 ? 2.5 : 1));
  }
  ctx.globalCompositeOperation = 'source-over';

  // A ringed planet hanging off to the left.
  const px = 86, py = 300, pr = 52;
  ctx.strokeStyle = 'rgba(255,214,120,0.55)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(px, py, pr * 1.8, pr * 0.45, -0.35, Math.PI, Math.PI * 2);
  ctx.stroke();
  const pg = ctx.createRadialGradient(px - pr * 0.4, py - pr * 0.4, pr * 0.1, px, py, pr);
  pg.addColorStop(0, '#ffcf8a');
  pg.addColorStop(0.6, '#e0663a');
  pg.addColorStop(1, '#6a1a4a');
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.arc(px, py, pr, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(px, py, pr * 1.8, pr * 0.45, -0.35, 0, Math.PI);
  ctx.stroke();

  // The curve of a world below, with its glowing atmosphere.
  const wr = 1500;
  const wy = 562 + wr;
  glow(ctx, W / 2, 560, 520, '#3ad7ff', 0.25);
  const wg = ctx.createLinearGradient(0, 548, 0, H);
  wg.addColorStop(0, '#2a7fd0');
  wg.addColorStop(0.3, '#1a3a8a');
  wg.addColorStop(1, '#100a3a');
  ctx.fillStyle = wg;
  ctx.beginPath();
  ctx.arc(W / 2, wy, wr, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8ff0ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(W / 2, wy, wr, Math.PI * 1.3, Math.PI * 1.7);
  ctx.stroke();
}

/** The whole live scene from a run: space, horde, hazards, shards, cloak, Pip, bursts and score popups. */
export function drawRunScene(ctx, run, o = {}) {
  const clock = o.clock ?? run.t;
  ctx.save();
  if (run.shake > 0) {
    const k = run.shake;
    ctx.translate(Math.sin(clock * 91) * k * 0.6, Math.cos(clock * 77) * k * 0.6);
  }
  drawSpace(ctx, run.t, clock);
  const lightsOut = run.zone === 3;
  const pip = run.pip;

  // Comet warning lanes: where the lunge will land, before it lands.
  for (const e of run.enemies) {
    if (e.kind !== 'comet' || e.state !== 'dive' || e.lunged) continue;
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
    if (e.kind === 'gobbler') drawGobbler(ctx, e.x, e.y, opt);
    else if (e.kind === 'jelly') drawJelly(ctx, e.x, e.y, opt);
    else drawComet(ctx, e.x, e.y, opt);
  }
  for (const d of run.drops) drawDrop(ctx, d);
  if (!o.hidePip) for (const s of run.shots) drawShot(ctx, s);
  for (const h of run.hazards) (h.kind === 'drip' ? drawDrip : drawSpark)(ctx, h);

  if (!o.hidePip) {
    if (pip.cloakT > 0) drawCloak(ctx, pip.x, PIP.y - 10, pip.cloakT / 1.1, clock);
    const danger = nearestDanger(run);
    drawPip(ctx, pip.x, PIP.y, {
      t: clock, glow: pip.glow, blink: pip.inv > 0 && !run.over,
      mood: pip.hitT > 0 || (run.over && run.reason === 'eaten') ? 'hurt' : pip.happyT > 0 || pip.glow >= 4 ? 'happy' : 'focus',
      lookX: danger ? (danger.x - pip.x) / 120 : pip.vx / PIP.speed, lookY: -1,
    });
  }

  // The multiplier rides beside the pod, so the risk is read where the player is looking.
  if (!o.hidePip && pip.glow > 0 && !run.over) {
    const side = pip.x > W - 160 ? -1 : 1;
    const tag = `x${pip.glow + 1}`;
    ctx.font = `900 30px "Arial Rounded MT Bold", "Arial Black", system-ui, sans-serif`;
    ctx.textAlign = side > 0 ? 'left' : 'right';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#14052e';
    ctx.strokeText(tag, pip.x + side * 46, PIP.y + 6);
    ctx.fillStyle = pip.glow >= 5 ? GOLD : '#ff8fd0';
    ctx.fillText(tag, pip.x + side * 46, PIP.y + 6);
    if (pip.glow >= 5) {
      ctx.font = `900 20px "Arial Rounded MT Bold", "Arial Black", system-ui, sans-serif`;
      ctx.strokeText('HUNTED!', pip.x + side * 46, PIP.y + 34);
      ctx.fillText('HUNTED!', pip.x + side * 46, PIP.y + 34);
    }
  }

  for (const p of run.particles) {
    const k = 1 - p.t / p.life;
    const c = p.tone === 'hunter' ? LIME : p.tone === 'glow' ? GOLD : p.tone === 'cloak' ? '#b44cff' : PINK;
    glow(ctx, p.x, p.y, 10 * k + 3, c, k);
  }

  if (lightsOut) {
    // Blackout: space goes black except around Pip, who now lights the scene alone.
    const r = 230 + pip.glow * 22;
    const g = ctx.createRadialGradient(pip.x, PIP.y - 40, r * 0.3, pip.x, PIP.y - 40, r * 2.6);
    g.addColorStop(0, 'rgba(10,0,30,0)');
    g.addColorStop(1, 'rgba(10,0,30,0.4)');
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

const TONE = { hunter: '#fff27a', glow: '#ff8fd0', bank: '#7ff4ff', close: '#ffb84a', hurt: '#ff4a5a', cloak: '#d6a8ff' };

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
