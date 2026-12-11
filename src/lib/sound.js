// Short synthesized sounds (no audio files needed, works offline).
// Moves sound like a wooden piece set down: a short filtered noise burst plus a low thump.
let ctx = null;
let noise = null;
export let soundOn = true;
export function setSound(on) {
  soundOn = on;
}

function ac() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// iOS only allows audio after a tap.
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', () => ac(), { once: true, passive: true });
}

function noiseBuffer(c) {
  if (noise) return noise;
  noise = c.createBuffer(1, Math.floor(c.sampleRate * 0.2), c.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noise;
}

/** One wooden "tock". */
function tock({ at = 0, freq = 1700, q = 2.5, gain = 0.6, dur = 0.06, thump = 140 } = {}) {
  if (!soundOn) return;
  const c = ac();
  if (!c) return;
  const t = c.currentTime + at;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c);
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = freq;
  bp.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(bp).connect(g).connect(c.destination);
  src.start(t);
  src.stop(t + dur + 0.02);
  if (thump) {
    const o = c.createOscillator();
    const og = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(thump, t);
    o.frequency.exponentialRampToValueAtTime(thump * 0.6, t + 0.08);
    og.gain.setValueAtTime(gain * 0.5, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    o.connect(og).connect(c.destination);
    o.start(t);
    o.stop(t + 0.1);
  }
}

function tone(freq, dur, { at = 0, gain = 0.15, type = 'sine' } = {}) {
  if (!soundOn) return;
  const c = ac();
  if (!c) return;
  const t = c.currentTime + at;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export const sounds = {
  move: () => tock(),
  capture: () => {
    tock({ freq: 1300, gain: 0.75, dur: 0.08, thump: 110 });
    tock({ at: 0.045, freq: 2100, gain: 0.35, dur: 0.05, thump: 0 });
  },
  castle: () => {
    tock();
    tock({ at: 0.11, freq: 1500 });
  },
  check: () => {
    tock({ freq: 1900, gain: 0.6 });
    tone(880, 0.16, { at: 0.02, gain: 0.08, type: 'triangle' });
  },
  promote: () => {
    tock();
    tone(784, 0.18, { at: 0.05, gain: 0.09 });
  },
  good: () => {
    tone(660, 0.12);
    tone(990, 0.18, { at: 0.09 });
  },
  bad: () => tone(180, 0.3, { gain: 0.18, type: 'triangle' }),
  done: () => [523, 659, 784].forEach((f, i) => tone(f, 0.2, { at: i * 0.11 })),
  end: () => {
    tone(392, 0.3, { gain: 0.12 });
    tone(523, 0.45, { at: 0.18, gain: 0.12 });
  },
};

export function soundForMove(res) {
  if (!res) return;
  if (res.san.includes('+') || res.san.includes('#')) sounds.check();
  else if (res.promotion) sounds.promote();
  else if (res.san.startsWith('O-O')) sounds.castle();
  else if (res.captured) sounds.capture();
  else sounds.move();
}
