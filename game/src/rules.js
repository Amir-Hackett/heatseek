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

// The aliens in the formation. Hits are tested against their drawn hulls (hulls.js); r is their rough reach, used
// only by the autopilot.
export const HUNTERS = {
  // drops: heat left behind, on average, in one heat core (a husk's core carries one or two).
  stalker: { name: 'STALKER', points: 100, hp: 1, r: 62, drops: 0.75 },
  husk: { name: 'HUSK', points: 150, hp: 2, r: 62, drops: 1.5 },
  lancer: { name: 'LANCER', points: 300, hp: 3, r: 58, drops: 2 },
};

// The Wraith: the hunter that heat calls in. At heat x6 or more (and once in Blackout, whatever the heat) it warns,
// locks on and strikes. Venting before the strike breaks the lock (the safe choice). Its first visit comes at
// `firstAt` seconds whatever the heat, so every player meets it. While it warns it is armoured; while it locks on
// it can be shot down (hot fire does it in the time; the bounty includes a shield). For the last `commit` seconds
// of the lock its lane is fixed and it strikes straight down it, so a fighter that leaves the lane is missed.
export const WRAITH = {
  name: 'WRAITH', heat: 5, firstAt: 13, warn: 1.5, lock: 1.3, commit: 0.45, hp: 34, points: 2000, speed: 430, cooldown: 7, top: 214,
  // It arrives whole below the panel: it fades in over `appear` s, `rise` px above its post, and settles.
  appear: 0.45, rise: 14,
};

export const MAX_HEAT = 8;
export const HEARTS = 3;
export const W = 960;
export const H = 600;

// The fighter: its hit test is its drawn core (the fuselage, hulls.js), smaller than the whole drawing, so a graze
// of a wing is forgiven. reach is its rough radius, for the autopilot only.
// The cannon fires twin bolts; heat speeds it up (fireEvery shrinks by hotFire per heat level) and from x6 a third
// bolt flies up the middle. A hit costs a shield and half the heat (keepHeat), not all of it.
export const SHIP = { y: 478, speed: 480, accel: 4200, reach: 36, gun: 30, fireEvery: 0.2, hotFire: 0.06, invuln: 2, keepHeat: 0.5 };
// Venting banks the heat as points; venting from heat 7 (x8) or more also repairs a shield.
export const VENT = { fieldR: 118, fieldFor: 1.1, cooldown: 2.4, bankPerHeat: 150, repairAt: 7 };
// Bolts seek heat: each bends (up to `bend` px/s sideways) toward an alien within `seek` px to its side.
export const SHOT = { speed: 820, seek: 130, bend: 420 };
export const SPARK_R = 9;
export const DRIP_R = 10;
// Heat cores fall slowly and drift toward a fighter within `pull` px. At most `max` are in the sky at once: heat
// that would make another joins the nearest core instead, up to `most` heat in one core. A core gives all its heat.
export const DROP = { r: 14, catchR: 50, fall: 120, pull: 170, drift: 160, max: 4, most: 3 };
export const CLOSE_CALL_PX = 24;
export const HUNGER_PER_HEAT = 0.08;
export const SURVIVOR_BONUS = 1000;

// Horde layout: 3 columns by 2 ranks of large ships (never more than 6 aliens in the sky) with open lanes between them, swaying as one and leaning toward
// the fighter (follow, px/s), lower the hotter it runs (sink px per heat). Empty slots refill every `refill` seconds;
// the ranks make way for the Wraith while it hunts. Nothing dives before `calm` seconds.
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
