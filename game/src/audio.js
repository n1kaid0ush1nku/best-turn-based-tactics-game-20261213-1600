// Synthesised WebAudio sounds — no audio files, no network.
let ctx = null, muted = false;
export function toggleMute() { muted = !muted; return muted; }
function ac() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type = 'sine', vol = 0.12, slide = 0, delay = 0) {
  if (muted) return;
  try {
    const a = ac(), t = a.currentTime + delay;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
  } catch (e) { /* audio is decoration */ }
}
export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.06),
  move: () => { tone(220, 0.09, 'triangle', 0.05, 80); tone(280, 0.09, 'triangle', 0.04, 60, 0.09); },
  sword: () => tone(1400, 0.14, 'sawtooth', 0.05, -1100),
  bow: () => tone(900, 0.16, 'triangle', 0.08, -650),
  fire: () => { tone(160, 0.4, 'sawtooth', 0.09, 240); tone(90, 0.45, 'square', 0.05, 60, 0.05); },
  heal: () => { tone(523, 0.22, 'sine', 0.09); tone(659, 0.22, 'sine', 0.09, 0, 0.12); tone(784, 0.3, 'sine', 0.09, 0, 0.24); },
  hit: () => tone(140, 0.18, 'square', 0.11, -70),
  miss: () => tone(1200, 0.12, 'sine', 0.04, 500),
  death: () => tone(320, 0.55, 'triangle', 0.1, -260),
  stun: () => { tone(1046, 0.12, 'square', 0.05); tone(1046, 0.12, 'square', 0.05, 0, 0.16); },
  phase: () => { tone(392, 0.18, 'triangle', 0.08); tone(587, 0.24, 'triangle', 0.08, 0, 0.14); },
  victory: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.1, 0, i * 0.16)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.1, 0, i * 0.2)),
};
