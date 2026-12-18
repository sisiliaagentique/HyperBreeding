/**
 * Bounded, explainable dynamic pricing.
 *   price = refPrice × clamp(drift × max(minFactor, 1 − saturation), minFactor, maxFactor)
 * - drift: slow mean-reverting random walk (seeded), bounded [driftMin, driftMax]
 * - saturation: grows by 1/marketDepth per unit sold, decays exponentially.
 * The player can only SELL raw/processed goods, so there is no buy-low/sell-high
 * loop on items; animals are bought with a markup and sold at a discount.
 */
import type { Balance, ItemDef } from "../core/catalog";
import { gauss, type RngState } from "../core/rng";
import type { MarketEntry } from "../simulation/state";

export function newMarketEntry(ref: number): MarketEntry {
  return { drift: 1, saturation: 0, history: [ref] };
}

export function priceFactor(m: MarketEntry, bal: Balance["market"]): number {
  const f = m.drift * Math.max(bal.minFactor, 1 - m.saturation);
  return Math.min(bal.maxFactor, Math.max(bal.minFactor, f));
}

export function unitPrice(item: ItemDef, m: MarketEntry, bal: Balance["market"]): number {
  return item.refPrice * priceFactor(m, bal);
}

/** Sells qty units one by one (each sale saturates the market). Mutates m. Returns total revenue (float). */
export function applySale(item: ItemDef, m: MarketEntry, bal: Balance["market"], qty: number, fee = 0): number {
  let total = 0;
  for (let i = 0; i < qty; i++) {
    total += unitPrice(item, m, bal) * (1 - fee);
    m.saturation += 1 / item.marketDepth;
  }
  return total;
}

/** Revenue estimate without mutating. */
export function quoteSale(item: ItemDef, m: MarketEntry, bal: Balance["market"], qty: number, fee = 0): number {
  const copy: MarketEntry = { drift: m.drift, saturation: m.saturation, history: [] };
  return applySale(item, copy, bal, qty, fee);
}

export function decaySaturation(m: MarketEntry, dt: number, halfLife: number) {
  m.saturation *= Math.pow(0.5, dt / halfLife);
  if (m.saturation < 1e-4) m.saturation = 0;
}

export function stepDrift(m: MarketEntry, rng: RngState, bal: Balance["market"]) {
  m.drift += gauss(rng) * bal.driftSd - (m.drift - 1) * bal.driftReversion;
  m.drift = Math.min(bal.driftMax, Math.max(bal.driftMin, m.drift));
}
