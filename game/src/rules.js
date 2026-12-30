// Heatseek: the rules of the run, in one place. Every number the game shows comes from here.
export const GAME = 'Heatseek: a 60-second neon pixel space shooter';
export const HOOK = 'Run hot to score more. The hotter you burn, the harder they hunt.';
export const CONTROLS = 'arrow keys only: ← → fly, the cannon fires itself, ↓ vents your heat as points';
export const RUN_SECONDS = 60;

// The four sectors: each adds a new kind of hunter or a new rule, not only more speed.
export const ZONES = [
  { name: 'THE RIM', short: 'RIM', from: 0, sparkEvery: 1.8, diveEvery: 3.4, divers: 1, pace: 0.85, scoreX: 1 },
  { name: 'NEBULA', short: 'NEBULA', from: 20, sparkEvery: 1.25, diveEvery: 2.7, divers: 1, pace: 0.95, scoreX: 1 },
  { name: 'DEEP VOID', short: 'DEEP VOID', from: 40, sparkEvery: 0.78, diveEvery: 2.0, divers: 2, pace: 1.08, scoreX: 1 },
  { name: 'BLACKOUT', short: 'BLACKOUT', from: 50, sparkEvery: 0.3, diveEvery: 1.15, divers: 3, pace: 1.22, scoreX: 2 },
];

// The aliens in the formation. Hits are tested against their drawn pixel cells (pixels.js); r is their rough
// reach, used only by the autopilot.
export const HUNTERS = {
  stalker: { name: 'STALKER', points: 100, hp: 1, r: 42, drops: 1 },
  husk: { name: 'HUSK', points: 150, hp: 2, r: 42, drops: 2 },
  lancer: { name: 'LANCER', points: 300, hp: 3, r: 39, drops: 1 },
};

// The Wraith: the hunter that heat calls in. At heat x6 or more (and once in Blackout, whatever the heat) it warns,
// locks on, and strikes in a dive that bends toward the fighter. Venting before the strike breaks the lock.
export const WRAITH = {
  name: 'WRAITH', heat: 5, warn: 1.5, lock: 1.1, hp: 14, points: 2000, speed: 520, steer: 1.7, cooldown: 7, top: 214,
};

export const MAX_HEAT = 8;
export const HEARTS = 3;
export const W = 960;
export const H = 600;

// The fighter: its hit test is its own drawn pixel cells. reach is its rough radius, for the autopilot only.
export const SHIP = { y: 484, speed: 480, accel: 4200, reach: 46, gun: 21, fireEvery: 0.15, invuln: 1.6 };
export const VENT = { fieldR: 118, fieldFor: 1.1, cooldown: 2.4, bankPerHeat: 150 };
export const SHOT = { speed: 820 };
export const SPARK_R = 9;
export const DRIP_R = 10;
export const DROP = { r: 12, catchR: 52, fall: 150 };
export const CLOSE_CALL_PX = 24;
export const HUNGER_PER_HEAT = 0.12;
export const SURVIVOR_BONUS = 1000;

// Horde layout: 5 columns by 3 ranks, swaying as one.
export const HORDE = { cols: 5, rows: 3, dx: 162, dy: 94, top: 136, sway: 50 };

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
