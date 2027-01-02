// Small synthesised sounds, so there is nothing to download. Silent until the visitor switches sound on.
const KEY = 'gacha-sound';
let on = false;
try { on = localStorage.getItem(KEY) === 'on'; } catch { /* private mode */ }
let ctx: AudioContext | null = null;

export function soundOn(): boolean { return on; }
export function setSound(next: boolean): void {
  on = next;
  try { localStorage.setItem(KEY, next ? 'on' : 'off'); } catch { /* private mode */ }
  if (on) { audio(); play('coin'); }
}
function audio(): AudioContext | null {
  if (!on) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch { return null; }
}
function tone(freq: number, to: number, time: number, gain: number, type: OscillatorType = 'sine', delay = 0): void {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(to, t + time);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + time);
  o.connect(g).connect(a.destination);
  o.start(t); o.stop(t + time);
}
function click(gain: number, freq: number, time = 0.03): void {
  const a = audio();
  if (!a) return;
  const n = Math.floor(a.sampleRate * time);
  const b = a.createBuffer(1, n, a.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq * (0.9 + Math.random() * 0.2); f.Q.value = 1.2; g.gain.value = gain;
  s.connect(f).connect(g).connect(a.destination);
  s.start();
}
export function play(name: 'coin' | 'ratchet' | 'drop' | 'pop' | 'four' | 'five', pitch = 1): void {
  if (!on) return;
  if (name === 'coin') { tone(2100 * pitch, 1900 * pitch, 0.09, 0.07, 'triangle'); tone(2900 * pitch, 2700 * pitch, 0.22, 0.05, 'triangle', 0.06); }
  if (name === 'ratchet') click(0.5, 1500);
  if (name === 'drop') { click(0.9, 420, 0.07); tone(190, 90, 0.1, 0.12); }
  if (name === 'pop') { const k = 0.92 + Math.random() * 0.16; tone(380 * k, 900 * k, 0.07, 0.14); click(0.35, 2200); }
  if (name === 'four') [660, 880].forEach((f, i) => tone(f, f, 0.25, 0.07, 'triangle', i * 0.08));
  if (name === 'five') [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.5, 0.08, 'triangle', i * 0.09));
}
