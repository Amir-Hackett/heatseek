// Heatseek: the rules of the run, in one place. Every number the game shows comes from here.
export const GAME = 'Heatseek: a 60-second neon pixel space shooter';
export const HOOK = 'Run hot to score more. The hotter you burn, the harder they hunt.';
export const CONTROLS = 'arrow keys only: ← → fly, the cannon fires itself, ↓ vents your heat as points';
export const RUN_SECONDS = 60;

// The four sectors: each adds a new kind of hunter or a new rule, not only more speed.
export const ZONES = [
  { name: 'THE RIM', short: 'RIM', from: 0, sparkEvery: 1.6, diveEvery: 3.4, divers: 1, pace: 0.85, scoreX: 1 },
  { name: 'NEBULA', short: 'NEBULA', from: 20, sparkEvery: 1.25, diveEvery: 2.8, divers: 1, pace: 0.95, scoreX: 1 },
  { name: 'DEEP VOID', short: 'DEEP VOID', from: 40, sparkEvery: 0.95, diveEvery: 2.2, divers: 1, pace: 1.05, scoreX: 1 },
  { name: 'BLACKOUT', short: 'BLACKOUT', from: 50, sparkEvery: 0.42, diveEvery: 1.4, divers: 2, pace: 1.18, scoreX: 2 },
];

// The aliens in the formation. Hits are tested against their drawn pixel cells (pixels.js); r is their rough
// reach, used only by the autopilot.
export const HUNTERS = {
  // drops: heat cells left behind, on average (a stalker leaves one about every other time).
  stalker: { name: 'STALKER', points: 100, hp: 1, r: 42, drops: 0.5 },
  husk: { name: 'HUSK', points: 150, hp: 2, r: 42, drops: 1 },
  lancer: { name: 'LANCER', points: 300, hp: 3, r: 39, drops: 1 },
};

// The Wraith: the hunter that heat calls in. At heat x6 or more (and once in Blackout, whatever the heat) it warns,
// locks on and strikes. Venting before the strike breaks the lock (the safe choice). Its first visit comes at
// `firstAt` seconds whatever the heat, so every player meets it. While it warns it is armoured; while it locks on
// it can be shot down (hot fire does it in the time; the bounty includes a shield). For the last `commit` seconds
// of the lock its lane is fixed and it strikes straight down it, so a fighter that leaves the lane is missed.
export const WRAITH = {
  name: 'WRAITH', heat: 5, firstAt: 13, warn: 1.5, lock: 1.3, commit: 0.45, hp: 34, points: 2000, speed: 430, cooldown: 7, top: 214,
};

export const MAX_HEAT = 8;
export const HEARTS = 4;
export const W = 960;
export const H = 600;

// The fighter: its hit test is the drawn cells of its core (fuselage and wing roots, voxels.js), smaller than the
// whole drawing, so a graze of a wingtip is forgiven. reach is its rough radius, for the autopilot only.
// The cannon fires twin bolts; heat speeds it up (fireEvery shrinks by hotFire per heat level) and from x6 a third
// bolt flies up the middle. A hit costs a shield and half the heat (keepHeat), not all of it.
export const SHIP = { y: 484, speed: 480, accel: 4200, reach: 34, gun: 22, fireEvery: 0.17, hotFire: 0.06, invuln: 1.6, keepHeat: 0.5 };
// Venting banks the heat as points; venting from heat 6 (x7) or more also repairs a shield.
export const VENT = { fieldR: 118, fieldFor: 1.1, cooldown: 2.4, bankPerHeat: 150, repairAt: 6 };
// Bolts seek heat: each bends (up to `bend` px/s sideways) toward an alien within `seek` px to its side.
export const SHOT = { speed: 820, seek: 70, bend: 260 };
export const SPARK_R = 9;
export const DRIP_R = 10;
// Heat cells fall slowly and drift toward a fighter within `pull` px.
export const DROP = { r: 14, catchR: 50, fall: 120, pull: 170, drift: 160 };
export const CLOSE_CALL_PX = 24;
export const HUNGER_PER_HEAT = 0.08;
export const SURVIVOR_BONUS = 1000;

// Horde layout: 6 columns by 3 ranks, swaying as one and leaning toward the fighter (follow, px/s), lower the hotter
// it runs (sink px per heat). Empty slots refill every `refill` seconds. Nothing dives before `calm` seconds.
export const HORDE = { cols: 6, rows: 3, dx: 112, dy: 88, top: 136, sway: 36, follow: 140, sink: 9, refill: 3, calm: 5 };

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
