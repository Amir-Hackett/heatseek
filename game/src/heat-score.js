// Scoring: every point says what earned it. Heat multiplies everything; venting cashes the heat in.
import { HUNTERS, WRAITH, ZONES, SURVIVOR_BONUS, VENT, HEARTS, MAX_HEAT, SHIP, DROP, W, H, heatMultiplier } from './rules.js';
import { textWidth } from './font.js';
import { wraithBox } from './wraith.js';
import { alienFrame } from './hulls.js';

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

/** A floating number in the sky: what was earned and why. Where it is drawn is settled by placeMessages. */
export function popup(run, text, x, y, tone, size = 3) {
  run.popups.push({ text, x, y: Math.max(110, Math.min(420, y)), t: 0, tone, size: size * 6 });
  if (run.popups.length > 3) run.popups.shift();
}

// ---- One message at a time: the call to act, then the popups, each in its own clear place. ----

/** The playfield's no-go boxes: the panel, the bottom strip, the fighter, and the Wraith's face (as drawn now). */
export function keepOut(run) {
  const boxes = [{ x0: 0, y0: 0, x1: W, y1: PANEL_H }, { x0: 0, y0: H - 52, x1: W, y1: H }];
  // The fighter with its multiplier label, which rides on either side of it.
  if (!run.over) boxes.push({ x0: run.ship.x - 170, y0: SHIP.y - 76, x1: run.ship.x + 170, y1: H });
  const f = wraithBox(run.wraith, true);
  if (f) boxes.push(f);
  // Every alien's face in the sky (its drawn hull, a little inside its box: the eyes and the mouth).
  for (const e of run.enemies) {
    if (e.y < PANEL_H - 40 || e.y > H + 40) continue;
    const a = alienFrame(e);
    boxes.push({ x0: e.x - a.w * 0.4, y0: e.y - a.h * 0.4, x1: e.x + a.w * 0.4, y1: e.y + a.h * 0.4 });
  }
  return boxes;
}
/** The panel's height along the top of the screen. */
export const PANEL_H = 66;

export { wraithBox };

/** One message at a time: what a new sector brings shows at the bottom edge for its first 3 s, only while no call to
 *  act is up and the Wraith is not warning, locking or striking. */
export function newsShows(run) {
  const w = run.wraith;
  return run.zoneT < 3 && run.t > 1 && !run.over && (!w || w.state === 'retreat') && !callout(run);
}

/** The call to act, if the moment needs one: what to do now, in plain words, and what it is worth or costs. */
export function callout(run) {
  if (run.over || run.attract) return null;
  const ship = run.ship;
  const w = run.wraith;
  const bank = VENT.bankPerHeat * (ship.heat * (ship.heat + 1)) / 2 * ZONES[run.zone].scoreX;
  if (w && (w.state === 'warn' || w.state === 'lock')) {
    if (ship.ventCd > 0 || (w.state === 'lock' && w.t >= WRAITH.lock - WRAITH.commit)) {
      return { lines: [['GET OUT', 'act'], ['OF ITS LANE!', 'act'], ['OR LOSE A SHIELD', 'cost']], tone: 'act' };
    }
    return { lines: [['↓ VENT NOW', 'act'], [bank ? `CASH +${bank}` : 'BREAK ITS LOCK', 'gain'], ['OR LOSE A SHIELD', 'cost']], tone: 'act' };
  }
  if (w && w.state === 'strike' && Math.abs(w.x - ship.x) < 120) return { lines: [['GET OUT', 'act'], ['OF ITS LANE!', 'act']], tone: 'act' };
  if (w && w.state === 'retreat' && w.t < 1.2) return { lines: [['LOCK BROKEN', 'gain']], tone: 'gain' };
  if (ship.heat >= MAX_HEAT && ship.ventCd <= 0) return { lines: [['MAX HEAT', 'gain'], [`↓ VENT +${bank}`, 'act']], tone: 'gain' };
  if (run.t < 8 && ship.heat === 0 && run.drops.length) return { lines: [['CATCH THE CORES', 'gain'], ['HEAT UP · SCORE MORE', 'cost']], tone: 'gain' };
  return null;
}

/** Sizes of the call's lines: one large, the rest smaller. */
const CALL_SIZE = [26, 18, 16];

/**
 * Where every message goes this frame. The call to act stands beside the Wraith on the side with more room (or above
 * the fighter); each popup takes the nearest free place above or below where it was earned; nothing touches another
 * message, the fighter, the Wraith's face or the panel. A popup with no free place waits unseen.
 */
export function placeMessages(run) {
  const busy = keepOut(run);
  const out = { call: null, popups: [] };
  const c = callout(run);
  if (c) {
    const f = wraithBox(run.wraith, true);
    let sizes = c.lines.map((_, i) => CALL_SIZE[Math.min(i, 2)]);
    const widest = (z) => Math.max(...c.lines.map(([t], i) => textWidth(t, z[i], 0.22, 1))) + 12;
    // Beside the Wraith the lines shrink, if they must, to fit the room on the wider side.
    const room = f ? Math.max(f.x0, W - f.x1) - 26 : W - 32;
    if (widest(sizes) > room) sizes = sizes.map((z) => z * Math.max(0.5, room / widest(sizes)));
    // The free place nearest where it belongs: beside the Wraith on its wider side, or, with no Wraith, beside the
    // fighter's lane (never in it, where the cores and the fire come down). Free means on screen and clear of the
    // panel, the fighter, the Wraith and every alien's face. Where nothing is free the lines shrink a step and it
    // looks again; failing that, it stands where it belongs.
    const lane = { x0: run.ship.x - 70, y0: PANEL_H, x1: run.ship.x + 70, y1: H };
    const full = sizes;
    let wide, tall, best = null, ax, ay;
    for (const k of [1, 0.85, 0.72, 0.62]) {
      sizes = full.map((z) => z * k);
      wide = widest(sizes);
      tall = sizes.reduce((s, z) => s + z * 1.6, 0);
      if (f) {
        ax = W - f.x1 >= f.x0 ? f.x1 + 10 : f.x0 - 10 - wide;
        ay = Math.max(PANEL_H + 10, run.wraith.y - tall / 2 - 10);
      } else {
        ax = run.ship.x < W / 2 ? run.ship.x + 84 : run.ship.x - 84 - wide;
        ay = SHIP.y - 110 - tall;
      }
      for (let y = PANEL_H + 6; y <= H - 56 - tall; y += 12) {
        for (let x = 8; x <= W - 8 - wide; x += 16) {
          const d = Math.hypot(x - ax, (y - ay) * 1.5);
          if (best && d >= best.d) continue;
          const b = { x0: x, y0: y, x1: x + wide, y1: y + tall };
          if (!overlaps(b, lane) && !busy.some((q) => overlaps(b, q))) best = { x, y, d };
        }
      }
      if (best) break;
    }
    let [x0, y0] = best ? [best.x, best.y] : [ax, ay];
    x0 = Math.max(8, Math.min(W - 8 - wide, x0));
    // On screen, between the panel and the bottom strip, even beside a Wraith diving down its lane.
    y0 = Math.max(PANEL_H + 6, Math.min(H - 56 - tall, y0));
    const box = { x0, y0, x1: x0 + wide, y1: y0 + tall };
    const lines = [];
    let y = y0;
    c.lines.forEach(([t, tone], i) => { y += sizes[i] * 0.8; lines.push({ text: t, tone, size: sizes[i], x: x0 + wide / 2, y }); y += sizes[i] * 0.8; });
    out.call = { ...c, box, lines };
    busy.push(box);
  }
  // Newest first: the latest news gets the best place.
  for (const p of [...run.popups].reverse()) {
    const size = Math.min(p.size, 20);
    const w2 = textWidth(p.text, size, 0.2, 1) / 2 + 6;
    const h2 = size * 0.5 + 6;
    const x = Math.max(w2 + 8, Math.min(W - w2 - 8, p.x));
    let spot = null;
    for (const dy of [0, -34, 34, -68, 68, -102, 102, -136, -170]) {
      const y = p.y + dy;
      const b = { x0: x - w2, y0: y - h2, x1: x + w2, y1: y + h2 };
      const onScreen = b.y0 >= PANEL_H + 4 && b.y1 <= H - 56;
      if (onScreen && !busy.some((q) => overlaps(b, q))) { spot = { p, x, y, size, box: b }; break; }
    }
    if (spot) { out.popups.push(spot); busy.push(spot.box); }
  }
  return out;
}

/**
 * The countdown's look: white, 30 px; in the last 10 s the brightest value on the panel, glowing red, and at each
 * second it swells and settles back (it never dims).
 */
export function clockLook(left) {
  if (left > 10) return { size: 30, fill: '#ffffff', glow: null, alpha: 1 };
  const into = Math.ceil(left) - left;
  const swell = left > 0 ? Math.max(0, 1 - into / 0.35) : 0;
  return { size: 31 + 8 * swell, fill: ['#ffffff', '#fff4b0'], glow: 'rgba(255,50,60,0.95)', glowBlur: 14 + 10 * swell, alpha: 1 };
}

/**
 * Where the fighter's label ("YOU", or its multiplier) goes: beside the fighter, on the side away from the screen
 * edge, or the other side when a heat core is there; while cores are on both sides it waits unseen, so a core never
 * sits on it. Returns {x, align, box} or null.
 */
export function labelSpot(run) {
  const ship = run.ship;
  const text = ship.heat ? `x${ship.heat + 1}` : 'YOU';
  const size = ship.heat ? 26 : 18;
  // The one vent prompt rides under it, where the player is looking (not while a call to act says it instead).
  const bank = VENT.bankPerHeat * (ship.heat * (ship.heat + 1)) / 2 * ZONES[run.zone].scoreX;
  const vent = ship.heat && ship.ventCd <= 0 && ship.ventT <= 0 && !callout(run) ? `↓ VENT +${bank}` : null;
  const w = Math.max(textWidth(text, size, 0.22), vent ? textWidth(vent, 13, 0.22, 1) : 0);
  const low = vent ? 30 : 0;
  const first = ship.x > W - 190 ? -1 : 1;
  for (const side of [first, -first]) {
    const x = ship.x + side * 78;
    const box = side > 0 ? { x0: x - 4, y0: SHIP.y - 2 - size, x1: x + w + 4, y1: SHIP.y - 2 + size + low } : { x0: x - w - 4, y0: SHIP.y - 2 - size, x1: x + 4, y1: SHIP.y - 2 + size + low };
    if (box.x0 < 2 || box.x1 > W - 2) continue;
    const reach = DROP.r + 10;
    if (run.drops.some((d) => overlaps(box, { x0: d.x - reach, y0: d.y - reach, x1: d.x + reach, y1: d.y + reach }))) continue;
    return { x, align: side > 0 ? 'left' : 'right', box, text, size, vent };
  }
  return null;
}

/** Do two boxes touch? */
export const overlaps = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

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
