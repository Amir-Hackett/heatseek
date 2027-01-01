// Heatseek: the rules of the run, in one place. Every number the game shows comes from here.
export const GAME = 'Heatseek: a 60-second neon space shooter';
export const HOOK = 'Run hot to score more. The hotter you burn, the harder they hunt.';
export const CONTROLS = 'arrow keys only: ← → fly, the cannon fires itself, ↓ vents your heat as points';
export const RUN_SECONDS = 60;

// The four sectors: each adds a new kind of hunter or a new rule, not only more speed.
export const ZONES = [
  { name: 'THE RIM', short: 'RIM', from: 0, sparkEvery: 1.15, diveEvery: 2.6, divers: 1, pace: 0.85, scoreX: 1 },
  { name: 'NEBULA', short: 'NEBULA', from: 20, sparkEvery: 0.95, diveEvery: 2.1, divers: 1, pace: 0.95, scoreX: 1 },
  { name: 'DEEP VOID', short: 'DEEP VOID', from: 40, sparkEvery: 0.76, diveEvery: 1.8, divers: 1, pace: 1.08, scoreX: 1 },
  { name: 'BLACKOUT', short: 'BLACKOUT', from: 50, sparkEvery: 0.34, diveEvery: 1.2, divers: 2, pace: 1.22, scoreX: 2 },
];

// The aliens (r: rough reach, for the autopilot; drops: heat left behind).
export const HUNTERS = {
  stalker: { name: 'STALKER', points: 100, hp: 1, r: 62, drops: 0.75 },
  husk: { name: 'HUSK', points: 150, hp: 2, r: 62, drops: 1.5 },
  lancer: { name: 'LANCER', points: 300, hp: 3, r: 58, drops: 2 },
};

// The Wraith: heat x6+ (and once in Blackout) calls it; it warns (armoured), locks on (can be shot down), and for
// the last `commit` s strikes straight down its lane. Venting first breaks the lock. It fades in below the panel.
export const WRAITH = {
  name: 'WRAITH', heat: 5, firstAt: 13, warn: 1.5, lock: 1.3, commit: 0.45, hp: 34, points: 2000, speed: 430, cooldown: 7, top: 214,
  appear: 0.45, rise: 14,
};

export const MAX_HEAT = 8;
export const HEARTS = 3;
export const W = 960;
export const H = 600;

// The fighter: hit on its drawn core only; twin bolts, faster when hot; a hit costs a shield and half the heat.
export const SHIP = { y: 478, speed: 480, accel: 4200, reach: 36, gun: 30, fireEvery: 0.2, hotFire: 0.06, invuln: 2, keepHeat: 0.5 };
export const VENT = { fieldR: 118, fieldFor: 1.1, cooldown: 2.4, bankPerHeat: 150, repairAt: 7 };
export const SHOT = { speed: 820, seek: 130, bend: 420 };
export const SPARK_R = 9;
export const DRIP_R = 10;
// Heat cores: at most `max` in the sky; extra heat joins the nearest (up to `most`).
export const DROP = { r: 14, catchR: 50, fall: 120, pull: 170, drift: 160, max: 4, most: 3 };
export const CLOSE_CALL_PX = 24;
export const HUNGER_PER_HEAT = 0.08;
export const SURVIVOR_BONUS = 1000;

// The horde: 3 by 2, swaying as one, lower the hotter the fighter runs; no dive before `calm` s.
export const HORDE = { cols: 3, rows: 2, dx: 240, dy: 128, top: 150, sway: 40, follow: 140, sink: 9, refill: 1, calm: 5 };

/** The zone in force at a run time t (seconds). */
export function zoneAt(t) {
  let z = 0;
  for (let i = 0; i < ZONES.length; i++) if (t >= ZONES[i].from) z = i;
  return z;
}

/** How hard a sector is at time t for a given heat: hazards launched per second, the stated measure of difficulty. */
export function pressureAt(t, heat) {
  const zone = ZONES[zoneAt(t)];
  const hunger = 1 + HUNGER_PER_HEAT * heat;
  return hunger * (1 / zone.sparkEvery + zone.divers / zone.diveEvery);
}

/** Score multiplier for a heat level. */
export function heatMultiplier(heat) {
  return 1 + heat;
}
