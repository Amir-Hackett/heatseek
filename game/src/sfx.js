// Sound effects, synthesised with Web Audio: nothing loads, nothing plays before the first key press. M mutes.
let ac = null;
let out = null;
let noise = null;
let muted = false;
let lastZap = 0;

/** Start audio on the first key press (browsers allow sound only after one). */
export function unlockSound() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return ac; }
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AC) return null;
  ac = new AC();
  out = ac.createGain();
  out.gain.value = muted ? 0 : 0.5;
  out.connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
  const d = noise.getChannelData(0);
  let s = 7;
  for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1; }
  return ac;
}

/** The context and master bus, for the music module. */
export function audioBus() {
  return ac ? { ac, out } : null;
}

export function toggleMute() {
  muted = !muted;
  if (out) out.gain.setTargetAtTime(muted ? 0 : 0.5, ac.currentTime, 0.02);
  return muted;
}

function tone(type, f0, f1, dur, vol, delay = 0) {
  const t = ac.currentTime + delay;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function hiss(f0, f1, dur, vol, q = 1) {
  const t = ac.currentTime;
  const src = ac.createBufferSource();
  src.buffer = noise;
  const f = ac.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(out);
  src.start(t);
  src.stop(t + dur);
}

/** Play the sound for one game event. */
export function playSfx(name, heat = 0) {
  if (!ac || muted) return;
  switch (name) {
    case 'blast': {
      // A soft laser zap, at most one every 0.12 s so the auto-blaster never drones.
      if (ac.currentTime - lastZap < 0.12) return;
      lastZap = ac.currentTime;
      tone('square', 1400, 420, 0.06, 0.018);
      break;
    }
    // An alien goes up: a noise crack over a falling square tone.
    case 'pop': hiss(2400, 200, 0.28, 0.2, 0.7); tone('square', 440, 60, 0.22, 0.07); break;
    case 'thud': tone('square', 220, 160, 0.05, 0.05); break;
    // A heat cell: a two-note blip that climbs with the heat.
    case 'catch': {
      const base = 660 * Math.pow(2, heat / 6);
      tone('square', base, base, 0.05, 0.05);
      tone('square', base * 1.5, base * 1.5, 0.07, 0.05, 0.05);
      break;
    }
    case 'vent': hiss(3200, 120, 0.5, 0.24, 0.6); tone('triangle', 330, 70, 0.45, 0.12); break;
    case 'bank': [523, 784, 1046, 1568].forEach((f, i) => tone('square', f, f, 0.08, 0.06, i * 0.05)); break;
    case 'hit': hiss(1400, 60, 0.55, 0.3, 0.5); tone('sawtooth', 160, 30, 0.5, 0.2); break;
    case 'close': tone('square', 1800, 2600, 0.05, 0.04); break;
    case 'warn': tone('square', 1046, 1046, 0.06, 0.05); tone('square', 784, 784, 0.06, 0.05, 0.1); break;
    case 'lunge': hiss(300, 4000, 0.32, 0.16, 1.4); break;
    case 'zone': [262, 330, 392].forEach((f, i) => tone('square', f, f * 2, 0.18, 0.06, i * 0.09)); break;
    case 'tick': tone('square', 1568, 1568, 0.03, 0.04); break;
    case 'survived': [523, 659, 784, 1046, 1318].forEach((f, i) => tone('square', f, f, 0.16, 0.07, i * 0.09)); break;
    case 'downed': hiss(1000, 40, 1.0, 0.3, 0.4); [392, 330, 262, 196].forEach((f, i) => tone('square', f, f * 0.94, 0.22, 0.06, 0.1 + i * 0.16)); break;
    case 'start': tone('square', 262, 1046, 0.22, 0.07); break;
    // The Wraith: a deep growl and a falling two-tone siren as it materialises, a rising whine as its eyes lock, a roar
    // as it strikes.
    case 'siren':
      tone('sawtooth', 70, 46, 0.9, 0.16); tone('square', 92, 58, 0.8, 0.07, 0.04); hiss(300, 120, 0.7, 0.12, 0.9);
      for (let i = 0; i < 3; i++) { tone('sawtooth', 880, 440, 0.22, 0.06, 0.25 + i * 0.3); tone('sawtooth', 660, 330, 0.12, 0.04, 0.25 + i * 0.3 + 0.15); }
      break;
    case 'lock': tone('square', 300, 2400, 0.9, 0.06); tone('sawtooth', 150, 1200, 0.9, 0.04); break;
    case 'strike': hiss(200, 3000, 0.5, 0.3, 1.2); tone('sawtooth', 110, 55, 0.5, 0.2); break;
    case 'unlock': tone('triangle', 1200, 300, 0.3, 0.08); break;
    case 'clang': tone('square', 1900, 1700, 0.04, 0.035); break;
    case 'wraithDown': hiss(900, 50, 1.2, 0.35, 0.5); [196, 262, 392, 523].forEach((f, i) => tone('square', f, f * 2, 0.2, 0.07, i * 0.08)); break;
    default: break;
  }
}
