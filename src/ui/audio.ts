/**
 * Procedural WebAudio sound effects (no audio files).
 * Everything goes through a master gain + compressor so stacked effects
 * (collect-all combos, many coins) never clip.
 */
import { store } from "./store";

export type SfxName =
  | "click"
  | "coin"
  | "build"
  | "error"
  | "mutation"
  | "discover"
  | "pop"
  | "land"
  | "cash"
  | "ship"
  | "craft"
  | "birth"
  | "research"
  | "whoosh"
  | "demolish";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let combo = 0;
let lastPop = 0;
const lastPlayed: Partial<Record<SfxName, number>> = {};

function audio(): AudioContext | null {
  if (store.settings.volume <= 0) return null;
  if (!ctx) {
    ctx = new AudioContext();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 6;
    master = ctx.createGain();
    master.connect(comp).connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    let seed = 1234567;
    for (let i = 0; i < d.length; i++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      d[i] = (seed / 0x3fffffff - 1) * 0.9;
    }
  }
  if (ctx.state === "suspended") void ctx.resume();
  master!.gain.value = store.settings.volume * 0.9;
  return ctx;
}

interface ToneOpts {
  type?: OscillatorType;
  at?: number;
  gain?: number;
  /** end frequency (exponential glide) */
  to?: number;
  attack?: number;
  detune?: number;
}

function tone(freq: number, dur: number, o: ToneOpts = {}) {
  const c = audio();
  if (!c) return;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = o.type ?? "square";
  const t0 = c.currentTime + (o.at ?? 0);
  osc.frequency.setValueAtTime(freq, t0);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
  if (o.detune) osc.detune.value = o.detune;
  const peak = o.gain ?? 0.08;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(peak, t0 + (o.attack ?? 0.006));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master!);
  osc.start(t0);
  osc.stop(t0 + dur + 0.03);
}

function noise(dur: number, o: { at?: number; gain?: number; freq?: number; q?: number; type?: BiquadFilterType; to?: number } = {}) {
  const c = audio();
  if (!c || !noiseBuf) return;
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  const f = c.createBiquadFilter();
  f.type = o.type ?? "bandpass";
  const t0 = c.currentTime + (o.at ?? 0);
  f.frequency.setValueAtTime(o.freq ?? 2000, t0);
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
  f.Q.value = o.q ?? 1;
  const g = c.createGain();
  g.gain.setValueAtTime(o.gain ?? 0.1, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(master!);
  src.start(t0, Math.random() * 0.3);
  src.stop(t0 + dur + 0.02);
}

/** Pentatonic steps so rising combos always sound musical. */
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const semis = (base: number, n: number) => base * Math.pow(2, n / 12);

function throttled(name: SfxName, ms: number) {
  const now = performance.now();
  if (now - (lastPlayed[name] ?? 0) < ms) return true;
  lastPlayed[name] = now;
  return false;
}

/**
 * @param opts.amount money involved (coin/cash scale their richness with it)
 * @param opts.delay seconds before playing (staggered combos)
 */
export function sfx(name: SfxName, opts: { amount?: number; delay?: number } = {}) {
  try {
    const at = opts.delay ?? 0;
    switch (name) {
      case "click":
        tone(1400, 0.03, { type: "square", gain: 0.025, at });
        noise(0.02, { freq: 4000, gain: 0.03, at });
        break;
      case "pop": {
        // juicy bubble pop; consecutive pops climb a pentatonic scale
        const now = performance.now() + at * 1000;
        combo = now - lastPop < 1400 ? Math.min(combo + 1, PENTA.length - 1) : 0;
        lastPop = now;
        const f = semis(520, PENTA[combo]);
        tone(f * 0.6, 0.09, { type: "sine", to: f * 1.6, gain: 0.16, at });
        tone(f * 2, 0.05, { type: "triangle", gain: 0.05, at: at + 0.02 });
        noise(0.04, { freq: 3000, q: 2, gain: 0.07, at });
        break;
      }
      case "land":
        if (throttled("land", 45)) break;
        tone(1900 + Math.random() * 300, 0.035, { type: "triangle", gain: 0.035, at });
        break;
      case "whoosh":
        noise(0.22, { freq: 600, to: 3200, q: 0.8, gain: 0.05, at });
        break;
      case "coin": {
        const amt = opts.amount ?? 10;
        tone(988, 0.08, { type: "square", gain: 0.06, at });
        tone(1319, 0.22, { type: "square", gain: 0.06, at: at + 0.07 });
        tone(2637, 0.18, { type: "sine", gain: 0.03, at: at + 0.07 });
        if (amt >= 100) tone(1760, 0.25, { type: "triangle", gain: 0.05, at: at + 0.14 });
        break;
      }
      case "cash": {
        // register "ka-ching": richness grows with log10(amount)
        const amt = Math.max(1, opts.amount ?? 50);
        const notes = Math.min(6, 2 + Math.floor(Math.log10(amt)));
        noise(0.06, { freq: 5000, q: 3, gain: 0.08, at });
        tone(140, 0.08, { type: "square", gain: 0.05, at, to: 90 });
        for (let i = 0; i < notes; i++) {
          const f = semis(1047, PENTA[i * 2 % PENTA.length]);
          tone(f, 0.18 + i * 0.03, { type: "square", gain: 0.045, at: at + 0.06 + i * 0.055 });
          tone(f * 2, 0.12, { type: "sine", gain: 0.02, at: at + 0.06 + i * 0.055 });
        }
        noise(0.35, { freq: 8000, type: "highpass", gain: 0.04, at: at + 0.08 });
        break;
      }
      case "ship":
        if (throttled("ship", 350)) break;
        tone(1568, 0.06, { type: "triangle", gain: 0.035, at });
        tone(2093, 0.1, { type: "triangle", gain: 0.03, at: at + 0.05 });
        break;
      case "craft":
        if (throttled("craft", 400)) break;
        noise(0.05, { freq: 900, q: 4, gain: 0.05, at });
        tone(330, 0.07, { type: "square", gain: 0.03, at: at + 0.03, to: 440 });
        break;
      case "build":
        tone(160, 0.22, { type: "sine", to: 45, gain: 0.22, at });
        noise(0.18, { freq: 400, type: "lowpass", gain: 0.18, at });
        tone(90, 0.12, { type: "square", gain: 0.05, at: at + 0.05 });
        noise(0.08, { freq: 2500, q: 3, gain: 0.05, at: at + 0.12 });
        break;
      case "demolish":
        noise(0.35, { freq: 1200, to: 200, type: "lowpass", gain: 0.2, at });
        tone(120, 0.3, { type: "sawtooth", to: 40, gain: 0.06, at });
        break;
      case "error":
        tone(220, 0.09, { type: "square", gain: 0.06, at });
        tone(165, 0.16, { type: "square", gain: 0.06, at: at + 0.09 });
        break;
      case "birth":
        tone(880, 0.08, { type: "sine", to: 1320, gain: 0.07, at });
        tone(1320, 0.12, { type: "sine", to: 1760, gain: 0.06, at: at + 0.09 });
        break;
      case "research":
        [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, { type: "triangle", gain: 0.07, at: at + i * 0.07 }));
        noise(0.5, { freq: 7000, type: "highpass", gain: 0.03, at: at + 0.2 });
        break;
      case "discover":
        [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, { type: "triangle", gain: 0.09, at: at + i * 0.08 }));
        break;
      case "mutation":
        [392, 523, 659, 784, 1047, 1319].forEach((f, i) => {
          tone(f, 0.3, { type: "square", gain: 0.05, at: at + i * 0.085 });
          tone(f * 1.005, 0.3, { type: "sawtooth", gain: 0.02, at: at + i * 0.085 });
        });
        tone(1568, 0.9, { type: "triangle", gain: 0.06, at: at + 0.55 });
        noise(0.9, { freq: 9000, type: "highpass", gain: 0.05, at: at + 0.5 });
        break;
    }
  } catch {
    /* audio unavailable */
  }
}
