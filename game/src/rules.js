// Bright Bait: the rules of the run, in one place. Every number the game shows comes from here.
export const GAME = 'Bright Bait: a 60-second space formation shooter';
export const HOOK = 'Shine brighter to score more. The brighter you shine, the harder they hunt.';
export const CONTROLS = 'arrow keys only: ← → fly, the blaster fires itself, ↓ cloak banks your shine';
export const RUN_SECONDS = 60;

// The four sectors: each adds a new kind of hunter or a new rule, not only more speed.
export const ZONES = [
  { name: 'THE RIM', short: 'RIM', from: 0, sparkEvery: 1.6, diveEvery: 3.4, divers: 1, pace: 0.85, scoreX: 1 },
  { name: 'NEBULA', short: 'NEBULA', from: 20, sparkEvery: 1.1, diveEvery: 2.7, divers: 1, pace: 0.95, scoreX: 1 },
  { name: 'DEEP VOID', short: 'DEEP VOID', from: 40, sparkEvery: 0.78, diveEvery: 2.0, divers: 2, pace: 1.08, scoreX: 1 },
  { name: 'BLACKOUT', short: 'BLACKOUT', from: 50, sparkEvery: 0.34, diveEvery: 1.2, divers: 3, pace: 1.22, scoreX: 2 },
];

// The hunters in the horde: hit radius r is also the radius their bodies are drawn to.
export const HUNTERS = {
  gobbler: { name: 'GOBBLER', points: 100, hp: 1, r: 38, drops: 1 },
  jelly: { name: 'NEBULA JELLY', points: 150, hp: 2, r: 37, drops: 2 },
  comet: { name: 'LUNGE COMET', points: 300, hp: 3, r: 32, drops: 1 },
};

export const MAX_GLOW = 8;
export const HEARTS = 3;
export const W = 960;
export const H = 600;

// Pip's pod: its hit test is two circles, the glass dome and the hull below, drawn to the same radii.
const POD = 1.15;
export const PIP = { y: 486, speed: 470, accel: 4200, size: POD, headR: 34 * POD, headDy: -10 * POD, skirtR: 29 * POD, skirtDy: 14 * POD, fireEvery: 0.15, invuln: 1.6 };
export const CLOAK = { cloudR: 118, cloudFor: 1.1, cooldown: 2.4, bankPerGlow: 150 };
export const SHOT = { r: 7, speed: 800 };
export const SPARK_R = 9;
export const DRIP_R = 11;
export const DROP = { r: 12, catchR: 52, fall: 150 };
export const CLOSE_CALL_PX = 24;
export const HUNGER_PER_GLOW = 0.12;
export const SURVIVOR_BONUS = 1000;

// Horde layout: 5 columns by 3 ranks, swaying as one.
export const HORDE = { cols: 5, rows: 3, dx: 156, dy: 88, top: 136, sway: 56 };

/** The zone in force at a run time t (seconds). */
export function zoneAt(t) {
  let z = 0;
  for (let i = 0; i < ZONES.length; i++) if (t >= ZONES[i].from) z = i;
  return z;
}

/** How hard the deep is at time t for a given glow: hazards launched per second, the stated measure of difficulty. */
export function pressureAt(t, glow) {
  const zone = ZONES[zoneAt(t)];
  const hunger = 1 + HUNGER_PER_GLOW * glow;
  return hunger * (1 / zone.sparkEvery + zone.divers / zone.diveEvery);
}

/** Score multiplier for a glow level. */
export function glowMultiplier(glow) {
  return 1 + glow;
}
