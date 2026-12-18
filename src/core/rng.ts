/**
 * Deterministic PRNG (mulberry32). The whole state is a single uint32 that
 * lives inside the save file, so a seed reproduces breeding outcomes,
 * market drift, merchant offers and auctions exactly.
 */
export interface RngState {
  s: number;
}

export function createRng(seed: number): RngState {
  return { s: seed >>> 0 };
}

/** Uniform float in [0, 1). Mutates the state. */
export function next(rng: RngState): number {
  rng.s = (rng.s + 0x6d2b79f5) >>> 0;
  let t = rng.s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function range(rng: RngState, min: number, max: number): number {
  return min + (max - min) * next(rng);
}

/** Integer in [min, max] inclusive. */
export function int(rng: RngState, min: number, max: number): number {
  return Math.floor(range(rng, min, max + 1));
}

export function chance(rng: RngState, p: number): boolean {
  return next(rng) < p;
}

export function pick<T>(rng: RngState, items: readonly T[]): T {
  if (items.length === 0) throw new Error("pick() on empty list");
  return items[Math.floor(next(rng) * items.length)];
}

export function weightedPick<T>(rng: RngState, items: readonly T[], weight: (t: T) => number): T {
  const total = items.reduce((a, t) => a + Math.max(0, weight(t)), 0);
  if (total <= 0) return pick(rng, items);
  let r = next(rng) * total;
  for (const t of items) {
    r -= Math.max(0, weight(t));
    if (r < 0) return t;
  }
  return items[items.length - 1];
}

/** Approximately normal (Irwin–Hall, 4 samples), mean 0, sd≈1. */
export function gauss(rng: RngState): number {
  return (next(rng) + next(rng) + next(rng) + next(rng) - 2) * Math.sqrt(3);
}

/** Deterministic id from the RNG (no Math.random, no crypto) — keeps saves reproducible. */
export function makeId(rng: RngState, prefix: string): string {
  const a = Math.floor(next(rng) * 0xffffffff).toString(36);
  const b = Math.floor(next(rng) * 0xffffffff).toString(36);
  return `${prefix}_${a}${b}`;
}

/** Stateless hash for map generation (tile noise). */
export function hash2(x: number, y: number, seed: number): number {
  let h = (seed ^ Math.imul(x, 374761393) ^ Math.imul(y, 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
