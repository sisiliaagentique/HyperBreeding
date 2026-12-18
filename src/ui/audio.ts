/** Tiny WebAudio synth for UI feedback (no audio files needed). */
import { store } from "./store";

let ctx: AudioContext | null = null;

function tone(freq: number, dur: number, type: OscillatorType, at = 0, gain = 0.08) {
  const vol = store.settings.volume;
  if (vol <= 0) return;
  ctx ??= new AudioContext();
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  const t0 = ctx.currentTime + at;
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain * vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

export function sfx(name: "click" | "coin" | "build" | "error" | "mutation" | "discover") {
  try {
    switch (name) {
      case "click": tone(660, 0.05, "square", 0, 0.04); break;
      case "coin": tone(880, 0.07, "square"); tone(1320, 0.1, "square", 0.06); break;
      case "build": tone(140, 0.12, "sawtooth"); tone(90, 0.15, "square", 0.05); break;
      case "error": tone(180, 0.15, "square"); tone(140, 0.2, "square", 0.1); break;
      case "discover": [523, 659, 784].forEach((f, i) => tone(f, 0.12, "triangle", i * 0.08, 0.1)); break;
      case "mutation": [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, "square", i * 0.09, 0.07)); break;
    }
  } catch {
    /* audio unavailable */
  }
}
