/**
 * HyperBreeding rarity system — the identity of the game.
 *
 * Rarity belongs to a VARIETY, never to an individual animal.
 * Four tiers × five local stars = 20 strictly ordered global ranks:
 *   rank = tierIndex * 5 + stars   (yellow=0, red=1, blue=2, purple=3)
 * A single star of a higher tier is ALWAYS rarer than five stars of the
 * previous tier. Every sort / comparison in the game must go through
 * `globalRank` or `compareRarity` — never through the star count alone.
 */

export const RARITY_TIERS = ["yellow", "red", "blue", "purple"] as const;
export type RarityTier = (typeof RARITY_TIERS)[number];

export const STARS_PER_TIER = 5;
export const MAX_RANK = RARITY_TIERS.length * STARS_PER_TIER; // 20

export interface Rarity {
  tier: RarityTier;
  stars: number; // 1..5, local to the tier
}

export interface TierStyle {
  color: string;
  /** darker variant for borders / shadows */
  dark: string;
  /** distinct glyph so colour is never the only signal (accessibility) */
  symbol: string;
  labelKey: string;
}

export const TIER_STYLES: Record<RarityTier, TierStyle> = {
  yellow: { color: "#E9C34A", dark: "#7A6420", symbol: "●", labelKey: "tier.yellow" },
  red: { color: "#E75C62", dark: "#7C2328", symbol: "▲", labelKey: "tier.red" },
  blue: { color: "#4D91FF", dark: "#1F3F7A", symbol: "◆", labelKey: "tier.blue" },
  purple: { color: "#AD72F8", dark: "#4C2685", symbol: "✦", labelKey: "tier.purple" },
};

export class RarityError extends Error {}

export function tierIndex(tier: RarityTier): number {
  const i = RARITY_TIERS.indexOf(tier);
  if (i < 0) throw new RarityError(`Unknown rarity tier: ${String(tier)}`);
  return i;
}

export function isRarityTier(value: unknown): value is RarityTier {
  return typeof value === "string" && (RARITY_TIERS as readonly string[]).includes(value);
}

/** Throws on anything that is not exactly a known tier with 1..5 integer stars. */
export function validateRarity(value: unknown): Rarity {
  if (typeof value !== "object" || value === null) throw new RarityError("Rarity must be an object");
  const { tier, stars } = value as { tier: unknown; stars: unknown };
  if (!isRarityTier(tier)) throw new RarityError(`Unknown rarity tier: ${String(tier)}`);
  if (typeof stars !== "number" || !Number.isInteger(stars) || stars < 1 || stars > STARS_PER_TIER) {
    throw new RarityError(`Stars must be an integer in 1..${STARS_PER_TIER}, got ${String(stars)}`);
  }
  return { tier, stars };
}

/** Canonical ordinal, 1 (Yellow ★) … 20 (Purple ★★★★★). */
export function globalRank(r: Rarity): number {
  const v = validateRarity(r);
  return tierIndex(v.tier) * STARS_PER_TIER + v.stars;
}

export function rarityFromRank(rank: number): Rarity {
  if (!Number.isInteger(rank) || rank < 1 || rank > MAX_RANK) {
    throw new RarityError(`Rank must be an integer in 1..${MAX_RANK}, got ${rank}`);
  }
  const t = Math.floor((rank - 1) / STARS_PER_TIER);
  return { tier: RARITY_TIERS[t], stars: rank - t * STARS_PER_TIER };
}

/** Negative if a is more common than b, positive if rarer, 0 if same rank. */
export function compareRarity(a: Rarity, b: Rarity): number {
  return globalRank(a) - globalRank(b);
}

/** Sort helper: rarest first. */
export function byRarityDesc<T>(get: (item: T) => Rarity) {
  return (x: T, y: T) => compareRarity(get(y), get(x));
}

/** Sort helper: most common first. */
export function byRarityAsc<T>(get: (item: T) => Rarity) {
  return (x: T, y: T) => compareRarity(get(x), get(y));
}

export function starString(stars: number): string {
  return "★".repeat(stars) + "☆".repeat(STARS_PER_TIER - stars);
}

export function serializeRarity(r: Rarity): string {
  const v = validateRarity(r);
  return `${v.tier}:${v.stars}`;
}

export function deserializeRarity(s: string): Rarity {
  const [tier, stars] = s.split(":");
  return validateRarity({ tier, stars: Number(stars) });
}
