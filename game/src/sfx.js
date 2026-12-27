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

export function isMuted() {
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
export function playSfx(name, glow = 0) {
  if (!ac || muted) return;
  switch (name) {
    case 'blast': {
      // A soft laser zap, at most one every 0.12 s so the auto-blaster never drones.
      if (ac.currentTime - lastZap < 0.12) return;
      lastZap = ac.currentTime;
      tone('square', 1400, 420, 0.06, 0.018);
      break;
    }
    case 'pop': tone('square', 620, 140, 0.14, 0.09); hiss(3000, 600, 0.12, 0.08, 2); break;
    case 'thud': tone('triangle', 300, 200, 0.06, 0.08); break;
    case 'catch': {
      const base = 520 * Math.pow(2, glow / 12 * 2);
      tone('sine', base, base * 1.01, 0.09, 0.12);
      tone('sine', base * 1.5, base * 1.5, 0.12, 0.08, 0.05);
      break;
    }
    case 'cloak': hiss(1800, 160, 0.45, 0.25, 0.8); tone('sine', 220, 90, 0.35, 0.12); break;
    case 'bank': [523, 659, 784, 1046].forEach((f, i) => tone('triangle', f, f, 0.16, 0.12, i * 0.06)); break;
    case 'hit': tone('sawtooth', 180, 40, 0.45, 0.22); hiss(900, 80, 0.4, 0.2); break;
    case 'close': tone('sine', 1500, 2200, 0.08, 0.07); break;
    case 'warn': tone('square', 880, 880, 0.07, 0.05); tone('square', 880, 880, 0.07, 0.05, 0.12); break;
    case 'lunge': hiss(400, 3000, 0.3, 0.15, 1.5); break;
    case 'zone': tone('sine', 196, 194, 1.2, 0.18); tone('sine', 293, 290, 1.2, 0.1, 0.05); break;
    case 'tick': tone('square', 1320, 1320, 0.04, 0.05); break;
    case 'surfaced': [392, 494, 587, 784].forEach((f, i) => tone('triangle', f, f, 0.3, 0.14, i * 0.11)); break;
    case 'eaten': [330, 262, 196, 131].forEach((f, i) => tone('sawtooth', f, f * 0.97, 0.3, 0.1, i * 0.14)); break;
    case 'start': tone('sine', 330, 660, 0.25, 0.14); break;
    default: break;
  }
}
