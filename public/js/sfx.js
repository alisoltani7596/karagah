// Small game sounds, made in the browser (no sound files). One quiet master level, an
// on/off switch kept on this device, and nothing plays until the first tap on the page,
// because phones keep audio silent until then.

const KEY = "karagah:sound";
let on = (() => { try { return localStorage.getItem(KEY) !== "off"; } catch { return true; } })();
let ctx = null, master = null, noiseBuf = null;

export const soundOn = () => on;
export function setSound(v) {
  on = !!v;
  try { localStorage.setItem(KEY, on ? "on" : "off"); } catch {}
  if (master) master.gain.value = on ? 0.3 : 0;
}

function unlock() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = on ? 0.3 : 0;
      master.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === "suspended") ctx.resume();
  } catch {}
}
window.addEventListener("pointerdown", unlock, { capture: true });
window.addEventListener("keydown", unlock, { capture: true });

const ready = () => on && ctx && ctx.state === "running";

function tone(freq, t, dur, { type = "sine", vol = 0.5, to = null } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + dur + 0.02);
}
function noise(t, dur, { vol = 0.4, freq = 2000, q = 1, kind = "bandpass" } = {}) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf;
  f.type = kind; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master);
  s.start(t, Math.random() * 0.3); s.stop(t + dur + 0.02);
}
const vary = (x, p = 0.08) => x * (1 + (Math.random() * 2 - 1) * p);

// Each sound is a small, separate cue; routine ones are the quietest.
export const sfx = {
  // dice rattling in a cup, then landing
  dice() {
    if (!ready()) return;
    const t = ctx.currentTime;
    for (let i = 0; i < 7; i++) noise(t + i * 0.06 + Math.random() * 0.02, 0.035, { vol: 0.35, freq: vary(3200, 0.25), q: 3 });
    noise(t + 0.5, 0.06, { vol: 0.5, freq: 1800, q: 2 });
    noise(t + 0.6, 0.05, { vol: 0.35, freq: 2200, q: 2 });
  },
  // a few soft footsteps along the courtyard
  steps(n = 3) {
    if (!ready()) return;
    const t = ctx.currentTime;
    for (let i = 0; i < Math.min(n, 4); i++) noise(t + i * 0.11, 0.05, { vol: 0.18, freq: vary(700, 0.15), q: 1.5, kind: "lowpass" });
  },
  // stepping through a door into a room: a wooden creak and a soft thud
  door() {
    if (!ready()) return;
    const t = ctx.currentTime;
    tone(vary(210), t, 0.22, { type: "triangle", vol: 0.25, to: 150 });
    noise(t + 0.05, 0.08, { vol: 0.25, freq: 400, kind: "lowpass" });
  },
  // a hiding-place token moving to another room
  item() {
    if (!ready()) return;
    const t = ctx.currentTime;
    noise(t, 0.25, { vol: 0.12, freq: 1500, q: 0.7 });
    tone(740, t + 0.18, 0.18, { vol: 0.12 });
  },
  // a card shown to you
  reveal() {
    if (!ready()) return;
    const t = ctx.currentTime;
    noise(t, 0.12, { vol: 0.15, freq: 5000, q: 0.8, kind: "highpass" });
    tone(880, t + 0.08, 0.6, { vol: 0.22 });
    tone(1320, t + 0.16, 0.7, { vol: 0.14 });
  },
  // it's your turn (or you must show a card)
  turn() {
    if (!ready()) return;
    const t = ctx.currentTime;
    tone(587, t, 0.25, { type: "triangle", vol: 0.25 });
    tone(880, t + 0.14, 0.4, { type: "triangle", vol: 0.25 });
  },
  // a right accusation
  win() {
    if (!ready()) return;
    const t = ctx.currentTime;
    [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.13, i === 3 ? 0.9 : 0.3, { type: "triangle", vol: 0.25 }));
  },
  // a wrong accusation
  lose() {
    if (!ready()) return;
    const t = ctx.currentTime;
    tone(392, t, 0.35, { type: "triangle", vol: 0.22 });
    tone(311, t + 0.28, 0.6, { type: "triangle", vol: 0.22, to: 262 });
  },
};
