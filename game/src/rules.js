// Bright Bait: the rules of the run, in one place. Every number the game shows comes from here.
export const GAME = 'Bright Bait: a 60-second deep-sea formation shooter';
export const HOOK = 'Glow brighter to score more. The brighter you glow, the harder they hunt.';
export const CONTROLS = 'arrow keys only: ← → swim, ink fires itself, ↓ ink cloud banks your glow';
export const RUN_SECONDS = 60;

// The four depth zones: each adds a new kind of hunter or a new rule, not only more speed.
export const ZONES = [
  { name: 'TWILIGHT ZONE', short: 'TWILIGHT', from: 0, sparkEvery: 1.3, diveEvery: 3.2, divers: 1, pace: 0.9, scoreX: 1 },
  { name: 'MIDNIGHT ZONE', short: 'MIDNIGHT', from: 20, sparkEvery: 0.9, diveEvery: 2.5, divers: 1, pace: 1.0, scoreX: 1 },
  { name: 'THE ABYSS', short: 'ABYSS', from: 40, sparkEvery: 0.62, diveEvery: 1.9, divers: 2, pace: 1.12, scoreX: 1 },
  { name: 'LIGHTS OUT', short: 'LIGHTS OUT', from: 50, sparkEvery: 0.45, diveEvery: 1.35, divers: 2, pace: 1.25, scoreX: 2 },
];

// The hunters in the shoal: hit radius r is also the radius their bodies are drawn to.
export const HUNTERS = {
  gulper: { name: 'GULPER', points: 100, hp: 1, r: 25, drops: 1 },
  jelly: { name: 'LANTERN JELLY', points: 150, hp: 2, r: 25, drops: 2 },
  eel: { name: 'LUNGE EEL', points: 200, hp: 1, r: 21, drops: 1 },
};

export const MAX_GLOW = 8;
export const HEARTS = 3;
export const W = 960;
export const H = 600;

// Pip the octopus: its hit test is two circles, the head and the curled skirt of arms, drawn to the same radii.
export const PIP = { y: 516, speed: 440, accel: 3800, headR: 27, headDy: -8, skirtR: 18, skirtDy: 24, fireEvery: 0.15, invuln: 1.6 };
export const INK = { cloudR: 96, cloudFor: 1.1, cooldown: 2.4, bankPerGlow: 150 };
export const SHOT = { r: 6, speed: 780 };
export const SPARK_R = 7;
export const DRIP_R = 9;
export const DROP = { r: 10, catchR: 42, fall: 150 };
export const CLOSE_CALL_PX = 22;
export const HUNGER_PER_GLOW = 0.12;
export const SURVIVOR_BONUS = 1000;

// Shoal layout: 7 columns by 3 ranks, swaying as one.
export const SHOAL = { cols: 7, rows: 3, dx: 108, dy: 70, top: 128, sway: 54 };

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
