// Screenshot switches: ?shot=title|play|end&seed=N plays a seeded run with the autopilot to that moment and freezes.
import { newRun, stepRun, STEP } from './run.js';
import { autopilot } from './autopilot.js';

/** Put the app in the state a screenshot shows. Same seed, same frame, every time. */
export function prepareShot(app, params) {
  const shot = params.get('shot');
  const seed = Number(params.get('seed') ?? 1) || 1;
  const at = Number(params.get('t') ?? 0);
  // &vent=N: the autopilot holds its heat until xN+1 before venting (5 by default), to show the heat at work.
  const ventAt = Number(params.get('vent') ?? 5) || 5;
  // &quit=T: from T seconds on, the pilot lets go of the keys (to show how a run ends when the hunter is not fled).
  const quitAt = Number(params.get('quit') ?? 99);
  // &hold=1: the pilot never vents (to show the last seconds at full heat, the Wraith locked on).
  const hold = params.get('hold') === '1';
  const pilot = (run) => (run.t >= quitAt ? {} : hold ? { ...autopilot(run, ventAt), vent: false } : autopilot(run, ventAt));
  if (shot === 'title') {
    app.mode = 'title';
    app.demo = newRun(seed, 0, true);
    playTo(app.demo, at || 5.5);
    app.clock = app.demo.t;
  } else if (shot === 'play') {
    app.mode = 'play';
    app.run = newRun(seed);
    playTo(app.run, at || 47, pilot);
    app.clock = app.run.t;
  } else if (shot === 'end') {
    app.mode = 'over';
    app.run = newRun(seed);
    playTo(app.run, 61, pilot);
    for (let i = 0; i < 70; i++) stepRun(app.run, {});
    app.best = app.run.best;
    app.clock = app.run.t + app.run.overT;
  } else {
    return false;
  }
  return true;
}

function playTo(run, t, pilot = autopilot) {
  let guard = 0;
  while (!run.over && run.t < t - 1e-9 && guard++ < 20000) stepRun(run, pilot(run), STEP);
}
