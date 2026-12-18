/**
 * Save system: versioned envelope + checksum, migrations, safe write with
 * temp slot + rotating backup, graceful fallback on corruption.
 *
 * Storage is abstracted (localStorage in the browser, memory in tests).
 */
import type { Catalog } from "../core/catalog";
import { SCHEMA_VERSION, type GameState } from "../simulation/state";
import { createRng } from "../core/rng";
import { ORDER_SEED } from "../simulation/sim";

export interface KVStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export class MemoryStorage implements KVStorage {
  data = new Map<string, string>();
  getItem(k: string) {
    return this.data.has(k) ? this.data.get(k)! : null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, v);
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
}

export const SLOT_MAIN = "hyperbreeding.save.main";
export const SLOT_BACKUP = "hyperbreeding.save.backup";
export const SLOT_TMP = "hyperbreeding.save.tmp";

export interface SaveEnvelope {
  format: "hyperbreeding-save";
  schemaVersion: number;
  savedAt: string;
  checksum: string;
  payload: string;
}

export class SaveError extends Error {}

export function fnv1a(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

export function serialize(state: GameState, now = new Date()): string {
  const payload = JSON.stringify(state);
  const env: SaveEnvelope = { format: "hyperbreeding-save", schemaVersion: state.schemaVersion, savedAt: now.toISOString(), checksum: fnv1a(payload), payload };
  return JSON.stringify(env);
}

type Migration = (s: Record<string, any>) => Record<string, any>;

/** migrations[n] upgrades a schema n state to n+1 */
export const MIGRATIONS: Record<number, Migration> = {
  1: (s) => {
    // v1 → v2: introduced breeding pity counters and the subsidy counter
    s.pity ??= {};
    s.stats ??= {};
    s.stats.aidCount ??= 0;
    s.schemaVersion = 2;
    return s;
  },
  2: (s) => {
    // v2 → v3: client orders (own RNG stream) and the delivered-orders counter
    s.orders ??= [];
    s.orderRng ??= createRng((Number(s.seed) >>> 0) ^ ORDER_SEED);
    s.stats ??= {};
    s.stats.ordersDone ??= 0;
    s.schemaVersion = 3;
    return s;
  },
  3: (s) => {
    // v3 → v4: family trees. Lineage is rebuilt from the parents still on the farm, oldest first;
    // ancestors already sold were never remembered, so their lines restart at 1.
    s.pedigree ??= {};
    const animals = Object.values<any>(s.animals ?? {}).sort((a, b) => a.bornTick - b.bornTick);
    for (const a of animals) {
      const ps = (a.parentIds ?? []).map((id: string) => s.animals[id]).filter(Boolean);
      a.lineage ??= ps.length === 2 && ps.every((p: any) => p.varietyId === a.varietyId && p.lineage) ? Math.min(99, Math.min(ps[0].lineage, ps[1].lineage) + 1) : 1;
    }
    s.schemaVersion = 4;
    return s;
  },
};

export function migrate(raw: Record<string, any>): Record<string, any> {
  let s = raw;
  let v = Number(s.schemaVersion);
  if (!Number.isInteger(v) || v < 1) throw new SaveError("Invalid schema version");
  if (v > SCHEMA_VERSION) throw new SaveError(`Save is from a newer version (${v})`);
  while (v < SCHEMA_VERSION) {
    const m = MIGRATIONS[v];
    if (!m) throw new SaveError(`No migration from schema ${v}`);
    s = m(s);
    v = s.schemaVersion;
  }
  return s;
}

/** Structural validation against the catalog: rejects references to unknown content. */
export function validateState(s: any, cat: Catalog): GameState {
  const need = (cond: unknown, msg: string) => {
    if (!cond) throw new SaveError(`Invalid save: ${msg}`);
  };
  need(typeof s === "object" && s, "not an object");
  need(Number.isFinite(s.money) && s.money >= 0, "money");
  need(Number.isInteger(s.tick) && s.tick >= 0, "tick");
  need(s.rng && Number.isInteger(s.rng.s), "rng");
  need(Array.isArray(s.ownedParcels) && s.ownedParcels.length > 0, "parcels");
  need(typeof s.buildings === "object", "buildings");
  for (const b of Object.values<any>(s.buildings)) {
    need(cat.buildings.has(b.type), `building type ${b.type}`);
    need(b.filter == null || cat.items.has(b.filter), `filter ${b.filter}`);
  }
  need(typeof s.animals === "object", "animals");
  for (const a of Object.values<any>(s.animals)) {
    need(cat.varieties.has(a.varietyId), `variety ${a.varietyId}`);
    need(a.enclosureId === null || s.buildings[a.enclosureId], `animal ${a.id} enclosure`);
    need(Number.isInteger(a.lineage) && a.lineage >= 1, `animal ${a.id} lineage`);
  }
  need(typeof s.pedigree === "object" && s.pedigree !== null, "pedigree");
  for (const [id, p] of Object.entries<any>(s.pedigree)) need(cat.varieties.has(p.varietyId) && Number.isInteger(p.lineage), `pedigree ${id}`);
  for (const [item, q] of Object.entries<any>(s.inventory ?? {})) need(cat.items.has(item) && Number.isInteger(q) && q >= 0, `inventory ${item}`);
  for (const r of s.research ?? []) need(cat.research.has(r), `research ${r}`);
  for (const id of Object.keys(s.encyclopedia ?? {})) need(cat.varieties.has(id), `encyclopedia ${id}`);
  need(Array.isArray(s.orders), "orders");
  for (const o of s.orders) need(cat.items.has(o.itemId) && Number.isInteger(o.qty) && o.qty > 0 && Number.isFinite(o.reward), `order ${o.id}`);
  need(s.orderRng && Number.isInteger(s.orderRng.s), "orderRng");
  for (const it of cat.items.keys()) s.market[it] ??= { drift: 1, saturation: 0, history: [cat.item(it).refPrice] };
  return s as GameState;
}

export function deserialize(text: string, cat: Catalog): GameState {
  let env: SaveEnvelope;
  try {
    env = JSON.parse(text);
  } catch {
    throw new SaveError("Corrupted save (not JSON)");
  }
  if (env?.format !== "hyperbreeding-save" || typeof env.payload !== "string") throw new SaveError("Not a HyperBreeding save");
  if (fnv1a(env.payload) !== env.checksum) throw new SaveError("Checksum mismatch (corrupted save)");
  let raw: Record<string, any>;
  try {
    raw = JSON.parse(env.payload);
  } catch {
    throw new SaveError("Corrupted payload");
  }
  return validateState(migrate(raw), cat);
}

/**
 * Safe write: serialize → write temp slot → read back & verify → rotate
 * main→backup → commit main → clear temp. A crash at any point leaves at
 * least one valid copy (main, backup or tmp).
 */
export function writeSave(storage: KVStorage, state: GameState, cat: Catalog): void {
  const text = serialize(state);
  storage.setItem(SLOT_TMP, text);
  deserialize(storage.getItem(SLOT_TMP) ?? "", cat); // throws if the write is unreadable
  const prev = storage.getItem(SLOT_MAIN);
  if (prev) storage.setItem(SLOT_BACKUP, prev);
  storage.setItem(SLOT_MAIN, text);
  storage.removeItem(SLOT_TMP);
}

export interface LoadResult {
  state: GameState;
  slot: string;
  recovered: boolean;
  errors: string[];
}

/** Tries main, then tmp, then backup. Returns null when nothing is loadable. */
export function readSave(storage: KVStorage, cat: Catalog): LoadResult | null {
  const errors: string[] = [];
  for (const slot of [SLOT_MAIN, SLOT_TMP, SLOT_BACKUP]) {
    const text = storage.getItem(slot);
    if (!text) continue;
    try {
      return { state: deserialize(text, cat), slot, recovered: slot !== SLOT_MAIN || errors.length > 0, errors };
    } catch (e) {
      errors.push(`${slot}: ${(e as Error).message}`);
    }
  }
  if (errors.length) throw new SaveError(errors.join("; "));
  return null;
}

export function hasSave(storage: KVStorage): boolean {
  return [SLOT_MAIN, SLOT_TMP, SLOT_BACKUP].some((s) => storage.getItem(s));
}
