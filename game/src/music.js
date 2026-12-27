// Music, synthesised on the sound effects' bus (so M mutes it too) and only after the first key.
// An original drifting synth loop in A minor (Am, F, C, G) that gains a layer per sector.
import { audioBus } from './sfx.js';
import { secondsLeft } from './run.js';

const LEVEL = 0.2;          // low by default, under the effects
const AHEAD = 0.12;         // schedule this far ahead, from the 60 Hz tick
const CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

let bus = null;
let gain = null;
let next = 0;
let step = 0;
let mode = '';
let ending = false;

export function startMusic() {
  const b = audioBus();
  if (!b || gain) return;
  bus = b;
  gain = bus.ac.createGain();
  gain.gain.setValueAtTime(0.0001, bus.ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(LEVEL, bus.ac.currentTime + 1.5);
  gain.connect(bus.out);
  next = bus.ac.currentTime + 0.05;
}

function note(type, m, t, dur, vol, cutoff = 4000) {
  const { ac } = bus;
  const o = ac.createOscillator();
  const f = ac.createBiquadFilter();
  const g = ac.createGain();
  o.type = type;
  o.frequency.value = hz(m);
  f.type = 'lowpass';
  f.frequency.value = cutoff;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, dur / 4));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(f).connect(g).connect(gain);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function kick(t) {
  const { ac } = bus;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.frequency.setValueAtTime(130, t);
  o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
  g.gain.setValueAtTime(0.5, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
  o.connect(g).connect(gain);
  o.start(t);
  o.stop(t + 0.2);
}

/** One sixteenth of the loop. Layers: 0 pad, 1 bass + arpeggio, 2 + pulse, 3 + kick, 4 + high lead. */
function play16(t, layers, urgent) {
  const bar = Math.floor(step / 16) % 4;
  const s = step % 16;
  const ch = CHORDS[bar];
  if (s === 0) ch.forEach((m) => note('triangle', m, t, 2.2, 0.05, 1200));
  if (layers >= 1) {
    if (s % 4 === 0) note('sawtooth', ch[0] - 24, t, 0.22, 0.12, 500);
    const arp = [0, 1, 2, 1, 0, 2, 1, 2][(s / 2) | 0];
    if (s % 2 === 0) note('square', ch[arp] + 12, t, 0.12, 0.035, 2600);
  }
  if (layers >= 2 && s % 4 === 2) note('sine', ch[2] + 12, t, 0.08, 0.05);
  if (layers >= 3 && s % 4 === 0) kick(t);
  if (layers >= 4 && (s === 3 || s === 6 || s === 11)) note('triangle', ch[(s / 3) % 3 | 0] + 24, t, 0.3, 0.05, 5000);
  if (urgent && s % 2 === 1) note('square', ch[0] + 24, t, 0.04, 0.025, 6000);
}

/** The game-over cue: down to the tonic when shot down, up to a bright major chord when Pip made it. */
function cue(won) {
  const t = bus.ac.currentTime + 0.05;
  const line = won ? [64, 67, 72, 76] : [64, 62, 60, 57];
  line.forEach((m, i) => note('triangle', m, t + i * 0.18, 0.5, 0.08));
  (won ? [60, 64, 67] : [57, 60, 64]).forEach((m) => note('triangle', m, t + 0.8, 2.4, 0.06, 1800));
}

/** Called every fixed step: follow the screen, sector, close calls and the clock. */
export function musicFollows(app) {
  if (!gain) return;
  const now = bus.ac.currentTime;
  if (app.mode !== mode) {
    if (app.mode === 'over' && !ending) { ending = true; cue(app.run.reason !== 'eaten'); }
    if (app.mode !== 'over') ending = false;
    mode = app.mode;
    step = 0;
    next = Math.max(next, now + 0.05);
  }
  if (mode === 'over') return;
  const run = app.run;
  const playing = mode === 'play' && run;
  const layers = playing ? 1 + run.zone : 0;
  const urgent = playing && secondsLeft(run) <= 10;
  const bpm = mode === 'title' ? 84 : urgent ? 132 : 112 + 4 * (playing ? run.zone : 0);
  if (playing && run.events.includes('close')) note('sine', 88 + (step % 3) * 3, now + 0.01, 0.25, 0.04);
  if (next < now - 0.25) next = now + 0.02;
  while (next < now + AHEAD) {
    play16(next, layers, urgent);
    next += 60 / bpm / 4;
    step++;
  }
}
