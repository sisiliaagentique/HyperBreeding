import { describe, expect, it } from "vitest";
import {
  MAX_RANK,
  RARITY_TIERS,
  RarityError,
  byRarityDesc,
  compareRarity,
  deserializeRarity,
  globalRank,
  rarityFromRank,
  serializeRarity,
  validateRarity,
  type Rarity,
} from "../src/core/rarity";
import { loadDefaultCatalog } from "../src/core/catalog";

const ALL: Rarity[] = [];
for (const tier of RARITY_TIERS) for (let stars = 1; stars <= 5; stars++) ALL.push({ tier, stars });

describe("rarity: 20 ordered ranks", () => {
  it("has exactly 20 ranks numbered 1..20 in tier-then-star order", () => {
    expect(ALL).toHaveLength(20);
    expect(MAX_RANK).toBe(20);
    ALL.forEach((r, i) => expect(globalRank(r)).toBe(i + 1));
  });

  it("is strictly monotonic for every pair (exhaustive 20×20)", () => {
    for (let i = 0; i < ALL.length; i++) {
      for (let j = 0; j < ALL.length; j++) {
        const c = compareRarity(ALL[i], ALL[j]);
        if (i < j) expect(c).toBeLessThan(0);
        else if (i > j) expect(c).toBeGreaterThan(0);
        else expect(c).toBe(0);
      }
    }
  });

  it("tier boundaries: a higher-tier ★ always beats ★★★★★ of the previous tier", () => {
    const pairs: [Rarity, Rarity][] = [
      [{ tier: "yellow", stars: 5 }, { tier: "red", stars: 1 }],
      [{ tier: "red", stars: 5 }, { tier: "blue", stars: 1 }],
      [{ tier: "blue", stars: 5 }, { tier: "purple", stars: 1 }],
    ];
    for (const [lower, higher] of pairs) {
      expect(compareRarity(higher, lower)).toBeGreaterThan(0);
      expect(globalRank(higher)).toBe(globalRank(lower) + 1);
    }
    expect(globalRank({ tier: "yellow", stars: 5 })).toBe(5);
    expect(globalRank({ tier: "red", stars: 1 })).toBe(6);
    expect(globalRank({ tier: "red", stars: 5 })).toBe(10);
    expect(globalRank({ tier: "blue", stars: 1 })).toBe(11);
    expect(globalRank({ tier: "blue", stars: 5 })).toBe(15);
    expect(globalRank({ tier: "purple", stars: 1 })).toBe(16);
    expect(globalRank({ tier: "purple", stars: 5 })).toBe(20);
  });

  it("Blue ★ > Red ★★★★★ and Purple ★ > Blue ★★★★★", () => {
    expect(globalRank({ tier: "blue", stars: 1 })).toBeGreaterThan(globalRank({ tier: "red", stars: 5 }));
    expect(globalRank({ tier: "purple", stars: 1 })).toBeGreaterThan(globalRank({ tier: "blue", stars: 5 }));
  });

  it("sorting uses the canonical rank, never the star count alone (Red ★★★★★ vs Blue ★)", () => {
    const items = [
      { name: "red5", r: { tier: "red", stars: 5 } as Rarity },
      { name: "blue1", r: { tier: "blue", stars: 1 } as Rarity },
      { name: "yellow5", r: { tier: "yellow", stars: 5 } as Rarity },
      { name: "purple1", r: { tier: "purple", stars: 1 } as Rarity },
    ];
    const sorted = [...items].sort(byRarityDesc((x) => x.r)).map((x) => x.name);
    expect(sorted).toEqual(["purple1", "blue1", "red5", "yellow5"]);
    // naive star sort would have put red5/yellow5 first — make sure we differ from it
    const naive = [...items].sort((a, b) => b.r.stars - a.r.stars).map((x) => x.name);
    expect(naive).not.toEqual(sorted);
  });

  it("validation rejects zero / six / fractional stars and unknown colours", () => {
    expect(() => validateRarity({ tier: "yellow", stars: 0 })).toThrow(RarityError);
    expect(() => validateRarity({ tier: "purple", stars: 6 })).toThrow(RarityError);
    expect(() => validateRarity({ tier: "red", stars: 2.5 })).toThrow(RarityError);
    expect(() => validateRarity({ tier: "green", stars: 3 })).toThrow(RarityError);
    expect(() => validateRarity({ tier: "Yellow", stars: 3 })).toThrow(RarityError);
    expect(() => validateRarity(null)).toThrow(RarityError);
    expect(() => rarityFromRank(0)).toThrow(RarityError);
    expect(() => rarityFromRank(21)).toThrow(RarityError);
  });

  it("rank ↔ rarity and serialization round-trip for all 20 ranks", () => {
    for (let rank = 1; rank <= 20; rank++) {
      const r = rarityFromRank(rank);
      expect(globalRank(r)).toBe(rank);
      expect(deserializeRarity(serializeRarity(r))).toEqual(r);
      expect(JSON.parse(JSON.stringify(r))).toEqual(r);
    }
    expect(() => deserializeRarity("orange:3")).toThrow(RarityError);
  });
});

describe("rarity in the content catalog", () => {
  const cat = loadDefaultCatalog();

  it("every variety has a valid rarity and its computed rank", () => {
    for (const v of cat.varieties.values()) {
      expect(v.rank).toBe(globalRank(validateRarity(v)));
    }
  });

  it("all 20 ranks are represented by at least one variety", () => {
    const ranks = new Set([...cat.varieties.values()].map((v) => v.rank));
    for (let r = 1; r <= 20; r++) expect(ranks.has(r)).toBe(true);
  });

  it("valuation follows the canonical rank across all species (higher rank ⇒ higher base value)", () => {
    const vs = cat.varietiesByRank;
    for (let i = 0; i < vs.length; i++) {
      for (let j = 0; j < vs.length; j++) {
        if (vs[i].rank < vs[j].rank) expect(vs[i].baseValue).toBeLessThan(vs[j].baseValue);
      }
    }
  });

  it("catalog rejects invalid rarity data", async () => {
    const { Catalog } = await import("../src/core/catalog");
    const items = await import("../data/items/items.json");
    const species = await import("../data/species/species.json");
    const buildings = await import("../data/buildings/buildings.json");
    const recipes = await import("../data/recipes/recipes.json");
    const research = await import("../data/research/research.json");
    const balance = await import("../data/balance/balance.json");
    const mk = (variety: object) =>
      new Catalog({
        items: items.default,
        species: species.default,
        varieties: { varieties: [variety] },
        buildings: buildings.default,
        recipes: recipes.default,
        research: research.default,
        balance: balance.default,
      });
    const base = { id: "x", speciesId: "chicken", displayName: "X", isFictional: false, baseValue: 10, secret: false, merchant: true, auction: true, look: {}, mutationSources: [], description: "" };
    expect(() => mk({ ...base, tier: "yellow", stars: 0 })).toThrow(/Stars/);
    expect(() => mk({ ...base, tier: "yellow", stars: 6 })).toThrow(/Stars/);
    expect(() => mk({ ...base, tier: "gold", stars: 2 })).toThrow(/tier/);
    expect(() => mk({ ...base, tier: "red", stars: 3 })).not.toThrow();
  });
});
