/**
 * Simple, explicit breeding rules (a game mechanic — NOT real genetics).
 *
 * 1. Two compatible adults (same species) produce one offspring.
 * 2. The configured mutation table lists, per target variety, which parent
 *    pairs can produce it and with what base chance.
 * 3. One uniform roll is compared against the cumulative mutation chances
 *    (rarest candidate first). Below → mutation into that variety.
 * 4. Otherwise the offspring inherits one parent's variety (50/50).
 * Effective chance = base × research multiplier × pity multiplier, capped.
 */
import type { Catalog, VarietyDef } from "../core/catalog";
import { next, type RngState } from "../core/rng";

export const MAX_SINGLE_MUTATION_CHANCE = 0.5;

export interface MutationOdd {
  variety: VarietyDef;
  baseChance: number;
  chance: number;
}

export interface OffspringResult {
  varietyId: string;
  mutation: boolean;
}

function pairMatches(a: string, b: string, src: { a: string; b: string }): boolean {
  return (src.a === a && src.b === b) || (src.a === b && src.b === a);
}

/** All varieties that the pair (a,b) can mutate into, rarest first, with effective odds. */
export function mutationOdds(cat: Catalog, varA: string, varB: string, mult = 1): MutationOdd[] {
  const out: MutationOdd[] = [];
  for (const v of cat.varieties.values()) {
    let base = 0;
    for (const src of v.mutationSources) if (pairMatches(varA, varB, src)) base += src.chance;
    if (base > 0) out.push({ variety: v, baseChance: base, chance: Math.min(MAX_SINGLE_MUTATION_CHANCE, base * mult) });
  }
  out.sort((x, y) => y.variety.rank - x.variety.rank || x.variety.id.localeCompare(y.variety.id));
  return out;
}

export function pityMultiplier(fails: number, perFail: number, cap: number): number {
  return Math.min(cap, 1 + Math.max(0, fails) * perFail);
}

export function rollOffspring(cat: Catalog, rng: RngState, varA: string, varB: string, mult = 1): OffspringResult {
  const a = cat.variety(varA);
  const b = cat.variety(varB);
  if (a.speciesId !== b.speciesId) throw new Error("Incompatible species");
  const odds = mutationOdds(cat, varA, varB, mult);
  const roll = next(rng);
  let cum = 0;
  for (const o of odds) {
    cum += o.chance;
    if (roll < cum) return { varietyId: o.variety.id, mutation: true };
  }
  const inherit = next(rng) < 0.5 ? varA : varB;
  return { varietyId: inherit, mutation: false };
}
