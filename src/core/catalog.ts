/**
 * Content catalogs: loaded from /data JSON, validated once, then frozen.
 * Simulation code only ever reads content through a Catalog instance.
 */
import { globalRank, validateRarity, type Rarity, type RarityTier } from "./rarity";
import itemsJson from "../../data/items/items.json";
import speciesJson from "../../data/species/species.json";
import varietiesJson from "../../data/varieties/varieties.json";
import buildingsJson from "../../data/buildings/buildings.json";
import recipesJson from "../../data/recipes/recipes.json";
import researchJson from "../../data/research/research.json";
import balanceJson from "../../data/balance/balance.json";

export interface ItemDef {
  id: string;
  name: string;
  nameEn: string;
  refPrice: number;
  marketDepth: number;
  category: "raw" | "processed";
}

export interface ProductDef {
  itemId: string;
  seconds: number;
  qty: number;
}

export type Habitat = "coop" | "pen" | "exotic" | "lab";

export interface SpeciesDef {
  id: string;
  commonName: string;
  commonNameEn: string;
  scientificName: string | null;
  category: "conventional" | "exotic" | "fictional";
  isFictional: boolean;
  habitat: Habitat;
  products: ProductDef[];
  baseUpkeep: number;
  growSeconds: number;
  breedSeconds: number;
  breedCooldown: number;
  meatYield: number;
  visualFamily: string;
}

export interface MutationSource {
  a: string;
  b: string;
  chance: number;
}

export interface VarietyLook {
  body: string;
  shade: string;
  light: string;
  accent: string;
  pattern: string;
  extra?: string;
  glow?: string;
}

export interface VarietyDef extends Rarity {
  id: string;
  speciesId: string;
  displayName: string;
  isFictional: boolean;
  tier: RarityTier;
  stars: number;
  /** computed: tierIndex*5 + stars */
  rank: number;
  baseValue: number;
  secret: boolean;
  merchant: boolean;
  auction: boolean;
  look: VarietyLook;
  mutationSources: MutationSource[];
  description: string;
}

export type BuildingKind = "enclosure" | "storage" | "machine" | "slaughter" | "collector" | "conveyor" | "shipping";

export interface BuildingDef {
  id: string;
  name: string;
  kind: BuildingKind;
  w: number;
  h: number;
  cost: number;
  habitat?: Habitat;
  capacity?: number;
  buffer?: number;
  storage?: number;
  recipes?: string[];
  inputBuffer?: number;
  outputBuffer?: number;
  intervalSeconds?: number;
  research: string | null;
  description: string;
}

export interface RecipeDef {
  id: string;
  name: string;
  inputs: { itemId: string; qty: number }[];
  outputs: { itemId: string; qty: number }[];
  seconds: number;
}

export type ResearchEffect =
  | { type: "unlockBuilding"; id: string }
  | { type: "unlockSpecies"; id: string }
  | { type: "storageBonus"; value: number }
  | { type: "capacityBonus"; value: number }
  | { type: "mutationMult"; value: number }
  | { type: "merchantOffers"; value: number }
  | { type: "unlockAuctions" }
  | { type: "productionMult"; value: number }
  | { type: "conveyorSpeedMult"; value: number }
  | { type: "breedTimeMult"; value: number }
  | { type: "upkeepMult"; value: number }
  | { type: "habitatProductionMult"; id: Habitat; value: number }
  | { type: "bufferBonus"; value: number }
  | { type: "growTimeMult"; value: number }
  | { type: "breedCooldownMult"; value: number }
  | { type: "machineSpeedMult"; value: number }
  | { type: "saleMult"; value: number }
  | { type: "orderSlots"; value: number }
  | { type: "orderRewardMult"; value: number }
  | { type: "shopPriceMult"; value: number }
  | { type: "animalSellMult"; value: number };

export interface ResearchDef {
  id: string;
  name: string;
  cost: number;
  prerequisites: string[];
  effects: ResearchEffect[];
  description: string;
}

export type Balance = typeof balanceJson;

export class CatalogError extends Error {}

export class Catalog {
  readonly items = new Map<string, ItemDef>();
  readonly species = new Map<string, SpeciesDef>();
  readonly varieties = new Map<string, VarietyDef>();
  readonly buildings = new Map<string, BuildingDef>();
  readonly recipes = new Map<string, RecipeDef>();
  readonly research = new Map<string, ResearchDef>();
  readonly balance: Balance;
  /** varieties sorted by canonical rank, most common first */
  readonly varietiesByRank: VarietyDef[];

  constructor(raw: {
    items: unknown;
    species: unknown;
    varieties: unknown;
    buildings: unknown;
    recipes: unknown;
    research: unknown;
    balance: Balance;
  }) {
    this.balance = raw.balance;
    for (const it of list<ItemDef>(raw.items, "items")) put(this.items, it, "item");
    for (const sp of list<SpeciesDef>(raw.species, "species")) put(this.species, sp, "species");
    for (const v of list<Omit<VarietyDef, "rank">>(raw.varieties, "varieties")) {
      let rarity: Rarity;
      try {
        rarity = validateRarity(v);
      } catch (e) {
        throw new CatalogError(`Variety ${v.id}: ${(e as Error).message}`);
      }
      if (!this.species.has(v.speciesId)) throw new CatalogError(`Variety ${v.id}: unknown species ${v.speciesId}`);
      const sp = this.species.get(v.speciesId)!;
      if (sp.isFictional && !v.isFictional) throw new CatalogError(`Variety ${v.id}: fictional species must have fictional varieties`);
      if (!(v.baseValue > 0)) throw new CatalogError(`Variety ${v.id}: baseValue must be > 0`);
      put(this.varieties, { ...v, ...rarity, rank: globalRank(rarity) } as VarietyDef, "variety");
    }
    for (const v of this.varieties.values()) {
      for (const src of v.mutationSources) {
        for (const p of [src.a, src.b]) {
          const pv = this.varieties.get(p);
          if (!pv) throw new CatalogError(`Variety ${v.id}: mutation source ${p} unknown`);
          if (pv.speciesId !== v.speciesId) throw new CatalogError(`Variety ${v.id}: cross-species mutation source ${p}`);
        }
        if (!(src.chance > 0 && src.chance < 1)) throw new CatalogError(`Variety ${v.id}: mutation chance out of range`);
      }
    }
    for (const r of list<RecipeDef>(raw.recipes, "recipes")) {
      for (const io of [...r.inputs, ...r.outputs]) {
        if (!this.items.has(io.itemId)) throw new CatalogError(`Recipe ${r.id}: unknown item ${io.itemId}`);
      }
      put(this.recipes, r, "recipe");
    }
    for (const b of list<BuildingDef>(raw.buildings, "buildings")) {
      for (const rid of b.recipes ?? []) if (!this.recipes.has(rid)) throw new CatalogError(`Building ${b.id}: unknown recipe ${rid}`);
      put(this.buildings, b, "building");
    }
    for (const r of list<ResearchDef>(raw.research, "research")) put(this.research, r, "research");
    for (const r of this.research.values()) {
      for (const p of r.prerequisites) if (!this.research.has(p)) throw new CatalogError(`Research ${r.id}: unknown prerequisite ${p}`);
      for (const e of r.effects) {
        if (e.type === "unlockBuilding" && !this.buildings.has(e.id)) throw new CatalogError(`Research ${r.id}: unknown building ${e.id}`);
        if (e.type === "unlockSpecies" && !this.species.has(e.id)) throw new CatalogError(`Research ${r.id}: unknown species ${e.id}`);
      }
    }
    for (const b of this.buildings.values()) {
      if (b.research && !this.research.has(b.research)) throw new CatalogError(`Building ${b.id}: unknown research ${b.research}`);
    }
    for (const sp of this.species.values()) {
      for (const p of sp.products) if (!this.items.has(p.itemId)) throw new CatalogError(`Species ${sp.id}: unknown product ${p.itemId}`);
    }
    this.varietiesByRank = [...this.varieties.values()].sort((a, b) => a.rank - b.rank || a.id.localeCompare(b.id));
  }

  item(id: string): ItemDef {
    return must(this.items, id, "item");
  }
  sp(id: string): SpeciesDef {
    return must(this.species, id, "species");
  }
  variety(id: string): VarietyDef {
    return must(this.varieties, id, "variety");
  }
  building(id: string): BuildingDef {
    return must(this.buildings, id, "building");
  }
  recipe(id: string): RecipeDef {
    return must(this.recipes, id, "recipe");
  }
  res(id: string): ResearchDef {
    return must(this.research, id, "research");
  }
  speciesOf(varietyId: string): SpeciesDef {
    return this.sp(this.variety(varietyId).speciesId);
  }
}

function list<T>(raw: unknown, key: string): T[] {
  const arr = (raw as Record<string, unknown>)?.[key];
  if (!Array.isArray(arr)) throw new CatalogError(`Catalog '${key}' must be an array`);
  return arr as T[];
}

function put<T extends { id: string }>(map: Map<string, T>, value: T, what: string) {
  if (!value.id || typeof value.id !== "string") throw new CatalogError(`${what} without id`);
  if (map.has(value.id)) throw new CatalogError(`Duplicate ${what} id: ${value.id}`);
  map.set(value.id, value);
}

function must<T>(map: Map<string, T>, id: string, what: string): T {
  const v = map.get(id);
  if (!v) throw new CatalogError(`Unknown ${what}: ${id}`);
  return v;
}

export function loadDefaultCatalog(): Catalog {
  return new Catalog({
    items: itemsJson,
    species: speciesJson,
    varieties: varietiesJson,
    buildings: buildingsJson,
    recipes: recipesJson,
    research: researchJson,
    balance: balanceJson,
  });
}
