/**
 * The deterministic simulation core. No rendering, no DOM, no Math.random.
 * All player actions are methods returning a Result; all time passes through tick().
 */
import type { BuildingDef, Catalog, VarietyDef } from "../core/catalog";
import { Emitter } from "../core/events";
import { createRng, int, makeId, next, pick, range, weightedPick } from "../core/rng";
import { RARITY_TIERS, type RarityTier } from "../core/rarity";
import { mutationOdds, pityMultiplier, rollOffspring, type MutationOdd } from "../animals/breeding";
import { applySale, decaySaturation, newMarketEntry, quoteSale, stepDrift, unitPrice } from "../economy/market";
import { generateMap, GROUND_BUILDABLE, parcelKey, type MapInfo } from "../world/map";
import {
  SCHEMA_VERSION,
  type AnimalInstance,
  type BuildingInstance,
  type Dir,
  type GameState,
  type LogEntry,
  type Order,
  type PedigreeEntry,
} from "./state";

export type Result<T = undefined> = { ok: true; value: T } | { ok: false; error: string; params?: Record<string, string | number> };
const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const fail = (error: string, params?: Record<string, string | number>): Result<never> => ({ ok: false, error, params });

export const DIRS: [number, number][] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];

export const MAX_DOCK = 12;

/** Salt for the order RNG stream and number of client names (ui: order.client.N). */
export const ORDER_SEED = 0x5bd1e995;
export const ORDER_CLIENTS = 12;

export interface SimEvents extends Record<string, unknown> {
  log: LogEntry;
  built: BuildingInstance;
  dockSettled: { enclosureId: string; n: number };
  orderDone: { orderId: string; itemId: string; qty: number; reward: number };
  removed: string;
  animalAdded: AnimalInstance;
  animalRemoved: string;
  parcel: string;
  research: string;
  discovery: { varietyId: string; mutation: boolean };
  money: number;
  tutorial: number;
  /** feedback-only events (rendering/audio); never needed to reproduce the state */
  collected: { buildingId: string; items: Record<string, number> };
  earned: { amount: number; source: "sale" | "ship" | "animal" | "refund" | "order"; buildingId?: string; itemId?: string; qty?: number };
  crafted: { buildingId: string; items: Record<string, number> };
  born: { animalId: string; enclosureId: string; mutation: boolean };
}

export interface Effects {
  buildings: Set<string>;
  species: Set<string>;
  storageBonus: number;
  capacityBonus: number;
  mutationMult: number;
  merchantOffers: number;
  auctions: boolean;
  productionMult: number;
  conveyorSpeedMult: number;
  breedTimeMult: number;
  /** daily animal upkeep × */
  upkeepMult: number;
  /** production × per building habitat (coop, pen, exotic, lab) */
  habitatProduction: Record<string, number>;
  /** extra goods an enclosure holds before it needs collecting */
  bufferBonus: number;
  /** babies' growing time × */
  growTimeMult: number;
  /** rest between two breedings × */
  breedCooldownMult: number;
  /** machines craft this many times faster */
  machineSpeedMult: number;
  /** market sales pay × */
  saleMult: number;
  /** extra client orders open at once */
  orderSlots: number;
  /** order rewards × */
  orderRewardMult: number;
  /** co-op and merchant prices × */
  shopPriceMult: number;
  /** price when selling an animal back × */
  animalSellMult: number;
}

export const TUTORIAL_STEPS = [
  { id: "build_enclosure", reward: 60 },
  { id: "acquire_animal", reward: 40 },
  { id: "collect", reward: 20 },
  { id: "sell", reward: 40 },
  { id: "breed", reward: 80 },
  { id: "automation", reward: 150 },
  { id: "parcel", reward: 250 },
] as const;

const NAMES = [
  "Rouille", "Boulon", "Clé", "Suie", "Grenaille", "Ferraille", "Pistons", "Cendre", "Vapeur", "Bielle", "Écrou",
  "Charbon", "Turbine", "Cuivre", "Silo", "Gravier", "Brume", "Tôle", "Rivet", "Fonte", "Zinc", "Dynamo", "Ampère",
  "Graisse", "Poulie", "Ballast", "Benne", "Grue", "Lisette", "Margot", "Gaston", "Hector", "Odette", "Firmin", "Josette",
  "Marcel", "Paulette", "Léon", "Suzon", "Victor", "Ginette", "Raoul", "Yvette", "Lucien", "Berthe", "Émile",
];
const NPC_BIDDERS = ["Agro-Holding Vex", "Comtesse Ferrand", "Coop. Grisval", "M. Duclos", "Élevages Korr", "Baron Melchior"];

export class Sim {
  readonly cat: Catalog;
  state: GameState;
  readonly map: MapInfo;
  readonly events = new Emitter<SimEvents>();
  effects!: Effects;
  /** tile index -> building id (derived, rebuilt on load) */
  private occ: (string | undefined)[] = [];

  constructor(cat: Catalog, state: GameState) {
    this.cat = cat;
    this.state = state;
    const m = cat.balance.map;
    this.map = generateMap(state.seed, m.parcelsX, m.parcelsY, m.parcelSize, m.startParcel as [number, number]);
    this.rebuildCaches();
  }

  // ───────────────────────────── creation ─────────────────────────────

  static newGame(cat: Catalog, seed: number): Sim {
    const bal = cat.balance;
    const state: GameState = {
      schemaVersion: SCHEMA_VERSION,
      seed: seed >>> 0,
      rng: createRng(seed ^ 0x9e3779b9),
      tick: 0,
      money: bal.startMoney,
      speed: 1,
      inventory: {},
      ownedParcels: [parcelKey(bal.map.startParcel[0], bal.map.startParcel[1])],
      buildings: {},
      animals: {},
      breedings: [],
      market: {},
      research: [],
      encyclopedia: {},
      merchant: { offers: [], nextRefreshTick: 0 },
      auction: null,
      nextAuctionTick: -1,
      pity: {},
      tutorialStep: 0,
      stats: { totalEarned: 0, totalSpent: 0, itemsSold: {}, breedings: 0, mutations: 0, milestones: {}, aidCount: 0, ordersDone: 0 },
      log: [],
      nameCounter: 0,
      lastDay: 0,
      orders: [],
      pedigree: {},
      orderRng: createRng(seed ^ ORDER_SEED),
    };
    for (const it of cat.items.values()) state.market[it.id] = newMarketEntry(it.refPrice);
    const sim = new Sim(cat, state);
    for (const b of bal.start.buildings) {
      const r = sim.placeBuilding(b.type, b.x, b.y, 0);
      if (!r.ok) throw new Error(`Start building failed: ${r.error}`);
    }
    const firstEnclosure = Object.values(state.buildings).find((b) => cat.building(b.type).kind === "enclosure");
    for (const a of bal.start.animals) {
      for (let i = 0; i < a.count; i++) sim.addAnimal(a.varietyId, firstEnclosure?.id ?? null, "start", null, true);
    }
    sim.refreshMerchant();
    sim.log("info", "log.welcome");
    return sim;
  }

  rebuildCaches() {
    this.occ = new Array(this.map.width * this.map.height);
    for (const b of Object.values(this.state.buildings)) this.occupy(b, b.id);
    this.recomputeEffects();
  }

  private occupy(b: BuildingInstance, id: string | undefined) {
    const def = this.cat.building(b.type);
    for (let dy = 0; dy < def.h; dy++) for (let dx = 0; dx < def.w; dx++) this.occ[(b.y + dy) * this.map.width + b.x + dx] = id;
  }

  recomputeEffects() {
    const e: Effects = {
      buildings: new Set([...this.cat.buildings.values()].filter((b) => !b.research).map((b) => b.id)),
      species: new Set([...this.cat.species.values()].filter((s) => s.category === "conventional").map((s) => s.id)),
      storageBonus: 0,
      capacityBonus: 0,
      mutationMult: 1,
      merchantOffers: 0,
      auctions: false,
      productionMult: 1,
      upkeepMult: 1,
      habitatProduction: {},
      bufferBonus: 0,
      growTimeMult: 1,
      breedCooldownMult: 1,
      machineSpeedMult: 1,
      saleMult: 1,
      orderSlots: 0,
      orderRewardMult: 1,
      shopPriceMult: 1,
      animalSellMult: 1,
      conveyorSpeedMult: 1,
      breedTimeMult: 1,
    };
    for (const id of this.state.research) {
      for (const fx of this.cat.res(id).effects) {
        switch (fx.type) {
          case "unlockBuilding": e.buildings.add(fx.id); break;
          case "unlockSpecies": e.species.add(fx.id); break;
          case "storageBonus": e.storageBonus += fx.value; break;
          case "capacityBonus": e.capacityBonus += fx.value; break;
          case "mutationMult": e.mutationMult *= fx.value; break;
          case "merchantOffers": e.merchantOffers += fx.value; break;
          case "unlockAuctions": e.auctions = true; break;
          case "productionMult": e.productionMult *= fx.value; break;
          case "conveyorSpeedMult": e.conveyorSpeedMult *= fx.value; break;
          case "breedTimeMult": e.breedTimeMult *= fx.value; break;
          case "upkeepMult": e.upkeepMult *= fx.value; break;
          case "habitatProductionMult": e.habitatProduction[fx.id] = (e.habitatProduction[fx.id] ?? 1) * fx.value; break;
          case "bufferBonus": e.bufferBonus += fx.value; break;
          case "growTimeMult": e.growTimeMult *= fx.value; break;
          case "breedCooldownMult": e.breedCooldownMult *= fx.value; break;
          case "machineSpeedMult": e.machineSpeedMult *= fx.value; break;
          case "saleMult": e.saleMult *= fx.value; break;
          case "orderSlots": e.orderSlots += fx.value; break;
          case "orderRewardMult": e.orderRewardMult *= fx.value; break;
          case "shopPriceMult": e.shopPriceMult *= fx.value; break;
          case "animalSellMult": e.animalSellMult *= fx.value; break;
        }
      }
    }
    this.effects = e;
  }

  // ───────────────────────────── time ─────────────────────────────

  get tps() {
    return this.cat.balance.ticksPerSecond;
  }
  get dt() {
    return 1 / this.tps;
  }
  get ticksPerDay() {
    return this.cat.balance.dayLengthSeconds * this.tps;
  }
  get day() {
    return Math.floor(this.state.tick / this.ticksPerDay) + 1;
  }
  /** 0..1 within current day */
  get dayFraction() {
    return (this.state.tick % this.ticksPerDay) / this.ticksPerDay;
  }
  /** Clock hour shown to the player: a day starts at 06:00. */
  get clockHours() {
    return (this.dayFraction * 24 + 6) % 24;
  }
  seconds(s: number) {
    return Math.round(s * this.tps);
  }

  tick(n = 1) {
    for (let i = 0; i < n; i++) this.step();
  }

  private step() {
    const s = this.state;
    s.tick++;
    const dt = this.dt;
    const day = Math.floor(s.tick / this.ticksPerDay);
    if (day !== s.lastDay) {
      s.lastDay = day;
      this.onNewDay();
    }
    this.stepMarket(dt);
    this.stepAnimals(dt);
    this.stepBreedings();
    if (s.tick % this.tps === 0) this.stepCollectors();
    this.stepMachines(dt);
    this.stepConveyors(dt);
    this.stepAuction();
    if (s.tick >= s.merchant.nextRefreshTick) this.refreshMerchant();
    if (s.tick % this.tps === 0) this.checkTutorial();
  }

  private onNewDay() {
    const s = this.state;
    this.stepOrders();
    this.prunePedigree();
    // upkeep
    let cost = 0;
    for (const a of Object.values(s.animals)) {
      const sp = this.cat.speciesOf(a.varietyId);
      cost += this.isAdult(a) ? sp.baseUpkeep : sp.baseUpkeep / 2;
    }
    cost = Math.round(cost * this.effects.upkeepMult);
    if (cost > 0) {
      if (s.money >= cost) {
        this.spend(cost);
        for (const a of Object.values(s.animals)) a.condition = 1;
        this.log("info", "log.upkeepPaid", { cost });
      } else {
        for (const a of Object.values(s.animals)) a.condition = 0.5;
        this.log("warning", "log.upkeepFailed", { cost });
      }
    }
    // anti soft-lock: emergency subsidy when the player cannot restart production
    const cheapest = Math.min(...this.cat.balance.coop.stock.map((v) => this.coopPrice(v)));
    const sellable = Object.values(s.inventory).reduce((a, b) => a + b, 0);
    if (Object.keys(s.animals).length === 0 && s.money < cheapest * 2 && sellable === 0) {
      const aid = Math.ceil(cheapest * 2 - s.money);
      s.money += aid;
      s.stats.aidCount++;
      this.log("info", "log.aid", { aid });
    }
  }

  // ───────────────────────────── helpers ─────────────────────────────

  log(kind: LogEntry["kind"], text: string, params?: Record<string, string | number>, rank?: number) {
    const entry: LogEntry = { tick: this.state.tick, kind, text: params ? `${text}|${JSON.stringify(params)}` : text, rank };
    this.state.log.push(entry);
    if (this.state.log.length > 60) this.state.log.splice(0, this.state.log.length - 60);
    this.events.emit("log", entry);
  }

  private earn(amount: number, info?: Omit<SimEvents["earned"], "amount">) {
    const a = Math.floor(amount);
    this.state.money += a;
    this.state.stats.totalEarned += a;
    this.events.emit("money", this.state.money);
    if (info && a > 0) this.events.emit("earned", { amount: a, ...info });
  }

  private spend(amount: number) {
    if (amount > this.state.money) throw new Error("spend() beyond balance");
    this.state.money -= amount;
    this.state.stats.totalSpent += amount;
    this.events.emit("money", this.state.money);
  }

  private milestone(name: string) {
    if (this.state.stats.milestones[name] === undefined) this.state.stats.milestones[name] = this.state.tick;
  }

  buildingAt(x: number, y: number): BuildingInstance | undefined {
    if (x < 0 || y < 0 || x >= this.map.width || y >= this.map.height) return undefined;
    const id = this.occ[y * this.map.width + x];
    return id ? this.state.buildings[id] : undefined;
  }

  def(b: BuildingInstance): BuildingDef {
    return this.cat.building(b.type);
  }

  isAdult(a: AnimalInstance) {
    return this.state.tick >= a.adultAtTick;
  }

  animalsIn(enclosureId: string): AnimalInstance[] {
    return Object.values(this.state.animals).filter((a) => a.enclosureId === enclosureId);
  }

  dockAnimals(): AnimalInstance[] {
    return Object.values(this.state.animals).filter((a) => a.enclosureId === null);
  }

  capacityOf(b: BuildingInstance): number {
    return (this.def(b).capacity ?? 0) + this.effects.capacityBonus;
  }

  /** occupants + births already reserved */
  usedSlots(enclosureId: string): number {
    return this.animalsIn(enclosureId).length + this.state.breedings.filter((br) => br.enclosureId === enclosureId).length;
  }

  inventoryCapacity(): number {
    let cap = this.cat.balance.inventory.baseCapacity + this.effects.storageBonus;
    for (const b of Object.values(this.state.buildings)) cap += this.def(b).storage ?? 0;
    return cap;
  }

  inventoryUsed(): number {
    let n = 0;
    for (const v of Object.values(this.state.inventory)) n += v;
    return n;
  }

  inventoryFree(): number {
    return Math.max(0, this.inventoryCapacity() - this.inventoryUsed());
  }

  private addInv(itemId: string, qty: number) {
    this.state.inventory[itemId] = (this.state.inventory[itemId] ?? 0) + qty;
  }

  private bump(b: BuildingInstance, n = 1) {
    // 6 buckets of 10 s → items per minute
    const bucketTicks = 10 * this.tps;
    const idx = Math.floor(this.state.tick / bucketTicks) % 6;
    const stamp = Math.floor(this.state.tick / bucketTicks);
    if (b.throughput.length !== 7) b.throughput = [0, 0, 0, 0, 0, 0, stamp];
    if (b.throughput[6] !== stamp) {
      // clear buckets skipped since last stamp
      const gap = Math.min(6, stamp - b.throughput[6]);
      for (let k = 0; k < gap; k++) b.throughput[(idx - k + 6) % 6] = 0;
      b.throughput[6] = stamp;
    }
    b.throughput[idx] += n;
  }

  ratePerMinute(b: BuildingInstance): number {
    if (b.throughput.length !== 7) return 0;
    const stamp = Math.floor(this.state.tick / (10 * this.tps));
    if (stamp - b.throughput[6] >= 6) return 0;
    return b.throughput.slice(0, 6).reduce((a, c) => a + c, 0);
  }

  isBuildingUnlocked(type: string) {
    return this.effects.buildings.has(type);
  }

  // ───────────────────────────── parcels ─────────────────────────────

  ownsParcel(px: number, py: number) {
    return this.state.ownedParcels.includes(parcelKey(px, py));
  }

  ownsTile(x: number, y: number) {
    return this.ownsParcel(Math.floor(x / this.map.parcelSize), Math.floor(y / this.map.parcelSize));
  }

  parcelPrice(px: number, py: number): number {
    const p = this.cat.balance.parcels;
    const [sx, sy] = this.cat.balance.map.startParcel;
    const owned = this.state.ownedParcels.length;
    const dist = Math.max(Math.abs(px - sx), Math.abs(py - sy));
    return Math.round((p.basePrice * Math.pow(p.growth, owned - 1) * (1 + p.distancePremium * dist)) / 10) * 10;
  }

  canBuyParcel(px: number, py: number): Result<number> {
    if (px < 0 || py < 0 || px >= this.map.parcelsX || py >= this.map.parcelsY) return fail("err.outOfMap");
    if (this.ownsParcel(px, py)) return fail("err.parcelOwned");
    const adjacent = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => this.ownsParcel(px + dx, py + dy));
    if (!adjacent) return fail("err.parcelNotAdjacent");
    const price = this.parcelPrice(px, py);
    if (this.state.money < price) return fail("err.noMoney", { price });
    return ok(price);
  }

  buyParcel(px: number, py: number): Result<number> {
    const r = this.canBuyParcel(px, py);
    if (!r.ok) return r;
    this.spend(r.value);
    this.state.ownedParcels.push(parcelKey(px, py));
    this.milestone("firstParcel");
    this.log("info", "log.parcel", { price: r.value });
    this.events.emit("parcel", parcelKey(px, py));
    return r;
  }

  // ───────────────────────────── construction ─────────────────────────────

  canPlace(type: string, x: number, y: number, ignoreCost = false): Result<BuildingDef> {
    const def = this.cat.buildings.get(type);
    if (!def) return fail("err.unknown");
    if (!this.isBuildingUnlocked(type)) return fail("err.locked");
    if (!ignoreCost && this.state.money < def.cost) return fail("err.noMoney", { price: def.cost });
    for (let dy = 0; dy < def.h; dy++) {
      for (let dx = 0; dx < def.w; dx++) {
        const tx = x + dx;
        const ty = y + dy;
        if (tx < 0 || ty < 0 || tx >= this.map.width || ty >= this.map.height) return fail("err.outOfMap");
        if (!this.ownsTile(tx, ty)) return fail("err.notOwned");
        if (!GROUND_BUILDABLE[this.map.ground[ty * this.map.width + tx] as 0]) return fail("err.badGround");
        if (this.occ[ty * this.map.width + tx]) return fail("err.occupied");
      }
    }
    if (def.kind === "collector") {
      const hasEnclosure = DIRS.some(([dx, dy]) => {
        const nb = this.buildingAt(x + dx, y + dy);
        return nb && this.def(nb).kind === "enclosure";
      });
      if (!hasEnclosure) return fail("err.collectorNeedsEnclosure");
    }
    return ok(def);
  }

  /** Places without charging (used for start layout). */
  private placeBuilding(type: string, x: number, y: number, dir: Dir): Result<BuildingInstance> {
    const r = this.canPlace(type, x, y, true);
    if (!r.ok) return r;
    const def = r.value;
    const b: BuildingInstance = {
      id: makeId(this.state.rng, "b"),
      type,
      x,
      y,
      dir,
      buffer: {},
      input: {},
      output: {},
      recipeId: def.recipes?.[0] ?? null,
      progress: 0,
      crafting: false,
      item: null,
      status: "ok",
      throughput: [],
      builtTick: this.state.tick,
    };
    this.state.buildings[b.id] = b;
    this.occupy(b, b.id);
    this.events.emit("built", b);
    return ok(b);
  }

  build(type: string, x: number, y: number, dir: Dir = 0): Result<BuildingInstance> {
    const r = this.canPlace(type, x, y);
    if (!r.ok) return r;
    const def = r.value;
    const placed = this.placeBuilding(type, x, y, dir);
    if (!placed.ok) return placed;
    this.spend(def.cost);
    if (def.kind === "enclosure" && type !== "coop") this.milestone("builtEnclosure");
    if (def.kind === "conveyor" || def.kind === "collector") this.milestone("firstAutomation");
    if (def.kind === "enclosure") this.settleDock(placed.value.id);
    return placed;
  }

  /** Moves waiting dock animals that live in this enclosure's habitat into it, oldest first, until it is full. */
  settleDock(enclosureId: string): number {
    const b = this.state.buildings[enclosureId];
    if (!b || this.def(b).kind !== "enclosure") return 0;
    let moved = 0;
    for (const a of this.dockAnimals()) {
      if (this.usedSlots(b.id) >= this.capacityOf(b)) break;
      if (this.cat.speciesOf(a.varietyId).habitat !== this.def(b).habitat) continue;
      if (this.moveAnimal(a.id, b.id).ok) moved++;
    }
    if (moved > 0) {
      this.log("info", moved === 1 ? "log.dockSettledOne" : "log.dockSettled", { n: moved, building: this.def(b).name });
      this.events.emit("dockSettled", { enclosureId, n: moved });
    }
    return moved;
  }

  demolish(id: string): Result<number> {
    const b = this.state.buildings[id];
    if (!b) return fail("err.unknown");
    const def = this.def(b);
    if (def.kind === "enclosure" && this.usedSlots(id) > 0) return fail("err.enclosureNotEmpty");
    if (def.kind === "storage") {
      const cap = this.inventoryCapacity() - (def.storage ?? 0);
      if (this.inventoryUsed() > cap) return fail("err.storageInUse");
    }
    // return buffered goods to the warehouse when possible
    for (const buf of [b.buffer, b.input, b.output]) {
      for (const [item, qty] of Object.entries(buf)) this.addInv(item, Math.min(qty, this.inventoryFree()));
    }
    const refund = Math.floor(def.cost / 2);
    this.occupy(b, undefined);
    delete this.state.buildings[id];
    this.earn(refund, { source: "refund", buildingId: id });
    this.events.emit("removed", id);
    return ok(refund);
  }

  setDir(id: string, dir: Dir): Result {
    const b = this.state.buildings[id];
    if (!b || this.def(b).kind !== "conveyor") return fail("err.unknown");
    b.dir = dir;
    return ok(undefined);
  }

  rotate(id: string): Result {
    const b = this.state.buildings[id];
    if (!b) return fail("err.unknown");
    b.dir = (((b.dir + 1) % 4) as Dir);
    return ok(undefined);
  }

  // ───────────────────────────── animals ─────────────────────────────

  private newName(): string {
    const s = this.state;
    s.nameCounter++;
    const base = pick(s.rng, NAMES);
    return `${base}-${s.nameCounter}`;
  }

  /** Finds an enclosure with the right habitat and a free slot. */
  findHome(varietyId: string, exclude?: string): BuildingInstance | null {
    const sp = this.cat.speciesOf(varietyId);
    for (const b of Object.values(this.state.buildings)) {
      const def = this.def(b);
      if (b.id === exclude || def.kind !== "enclosure" || def.habitat !== sp.habitat) continue;
      if (this.usedSlots(b.id) < this.capacityOf(b)) return b;
    }
    return null;
  }

  private addAnimal(
    varietyId: string,
    enclosureId: string | null,
    origin: AnimalInstance["origin"],
    parents: [string, string] | null,
    adult: boolean,
  ): AnimalInstance {
    const sp = this.cat.speciesOf(varietyId);
    const a: AnimalInstance = {
      id: makeId(this.state.rng, "a"),
      varietyId,
      name: this.newName(),
      bornTick: this.state.tick,
      adultAtTick: adult ? this.state.tick : this.state.tick + this.seconds(this.growSeconds(sp.id)),
      enclosureId,
      condition: 1,
      progress: Object.fromEntries(sp.products.map((p) => [p.itemId, range(this.state.rng, 0, p.seconds * 0.5)])),
      parentIds: parents,
      breedCooldownUntil: 0,
      origin,
      lineage: this.lineageOf(varietyId, parents),
    };
    this.state.animals[a.id] = a;
    this.discover(varietyId, origin);
    this.events.emit("animalAdded", a);
    return a;
  }

  private placeNew(varietyId: string, enclosureId?: string): Result<string | null> {
    if (enclosureId) {
      const b = this.state.buildings[enclosureId];
      if (!b || this.def(b).kind !== "enclosure") return fail("err.unknown");
      if (this.def(b).habitat !== this.cat.speciesOf(varietyId).habitat) return fail("err.wrongHabitat");
      if (this.usedSlots(b.id) >= this.capacityOf(b)) return fail("err.enclosureFull");
      return ok(b.id);
    }
    const home = this.findHome(varietyId);
    if (home) return ok(home.id);
    if (this.dockAnimals().length >= MAX_DOCK) return fail("err.dockFull");
    return ok(null);
  }

  /** The entry variety of every unlocked species that is not one of the six base breeds: the co-op's
   * catalogue, so a species you just researched can always be bought (dearer than the merchant). */
  coopCatalog(): string[] {
    const base = new Set(this.cat.balance.coop.stock);
    const out: string[] = [];
    for (const sp of this.cat.species.values()) {
      if (!this.effects.species.has(sp.id)) continue;
      if ([...this.cat.varieties.values()].some((v) => v.speciesId === sp.id && base.has(v.id))) continue;
      const entry = [...this.cat.varieties.values()]
        .filter((v) => v.speciesId === sp.id && !v.secret && v.mutationSources.length === 0)
        .sort((a, b) => a.rank - b.rank)[0];
      if (entry) out.push(entry.id);
    }
    return out;
  }

  coopStock(): string[] {
    return [...this.cat.balance.coop.stock, ...this.coopCatalog()];
  }

  coopPrice(varietyId: string) {
    const bal = this.cat.balance.coop;
    const m = bal.stock.includes(varietyId) ? bal.markup : bal.catalogMarkup;
    return Math.round(this.cat.variety(varietyId).baseValue * m * this.effects.shopPriceMult);
  }

  /** seconds a baby of this species takes to grow up (research shortens it) */
  growSeconds(speciesId: string): number {
    return this.cat.sp(speciesId).growSeconds * this.effects.growTimeMult;
  }

  /** goods an enclosure (or collector) holds before it is full */
  bufferCap(b: BuildingInstance): number {
    const def = this.def(b);
    return (def.buffer ?? 0) + (def.kind === "enclosure" ? this.effects.bufferBonus : 0);
  }

  buyFromCoop(varietyId: string, enclosureId?: string): Result<AnimalInstance> {
    if (!this.coopStock().includes(varietyId)) return fail("err.unknown");
    const price = this.coopPrice(varietyId);
    if (this.state.money < price) return fail("err.noMoney", { price });
    const where = this.placeNew(varietyId, enclosureId);
    if (!where.ok) return where;
    this.spend(price);
    const a = this.addAnimal(varietyId, where.value, "coop", null, true);
    this.milestone("firstPurchase");
    return ok(a);
  }

  buyMerchantOffer(index: number, enclosureId?: string): Result<AnimalInstance> {
    const offer = this.state.merchant.offers[index];
    if (!offer || offer.sold) return fail("err.offerGone");
    if (this.state.money < offer.price) return fail("err.noMoney", { price: offer.price });
    const where = this.placeNew(offer.varietyId, enclosureId);
    if (!where.ok) return where;
    this.spend(offer.price);
    offer.sold = true;
    const a = this.addAnimal(offer.varietyId, where.value, "merchant", null, true);
    this.milestone("firstPurchase");
    return ok(a);
  }

  animalSellPrice(a: AnimalInstance): number {
    const v = this.cat.variety(a.varietyId);
    const ratio = this.cat.balance.merchant.sellRatio * (this.isAdult(a) ? 1 : 0.5);
    return Math.max(1, Math.floor(v.baseValue * ratio * this.effects.animalSellMult));
  }

  private isBreeding(animalId: string) {
    return this.state.breedings.some((b) => b.parentA === animalId || b.parentB === animalId);
  }

  /** a baby continues its parents' line when both are its own variety; anything else starts a new line */
  private lineageOf(varietyId: string, parents: [string, string] | null): number {
    if (!parents) return 1;
    const [a, b] = parents.map((id) => this.ancestor(id));
    if (!a || !b || a.varietyId !== varietyId || b.varietyId !== varietyId) return 1;
    return Math.min(99, Math.min(a.lineage, b.lineage) + 1);
  }

  /** a living animal or a remembered ancestor */
  ancestor(id: string): (PedigreeEntry & { id: string; alive: boolean }) | null {
    const a = this.state.animals[id];
    if (a) return { id, varietyId: a.varietyId, name: a.name, parentIds: a.parentIds, origin: a.origin, lineage: a.lineage, alive: true };
    const p = this.state.pedigree[id];
    return p ? { id, ...p, alive: false } : null;
  }

  /** mutation bonus of a pair: +5 % per shared generation of pure line, capped */
  lineageBonus(aId: string, bId: string): number {
    const a = this.state.animals[aId];
    const b = this.state.animals[bId];
    if (!a || !b || a.varietyId !== b.varietyId) return 1;
    const l = this.cat.balance.lineage;
    return 1 + Math.min(l.maxBonus, l.bonusPerGen * (Math.min(a.lineage, b.lineage) - 1));
  }

  /** drop remembered ancestors no living animal descends from (within keepGenerations) */
  private prunePedigree() {
    const s = this.state;
    if (!Object.keys(s.pedigree).length) return;
    const keep = new Set<string>();
    const walk = (ids: [string, string] | null, depth: number) => {
      if (!ids || depth > this.cat.balance.lineage.keepGenerations) return;
      for (const id of ids) {
        if (s.pedigree[id]) keep.add(id);
        walk(this.ancestor(id)?.parentIds ?? null, depth + 1);
      }
    };
    for (const a of Object.values(s.animals)) walk(a.parentIds, 1);
    for (const id of Object.keys(s.pedigree)) if (!keep.has(id)) delete s.pedigree[id];
  }

  private removeAnimal(id: string) {
    const a = this.state.animals[id];
    if (a) this.state.pedigree[id] = { varietyId: a.varietyId, name: a.name, parentIds: a.parentIds, origin: a.origin, lineage: a.lineage };
    delete this.state.animals[id];
    this.events.emit("animalRemoved", id);
  }

  sellAnimal(id: string): Result<number> {
    const a = this.state.animals[id];
    if (!a) return fail("err.unknown");
    if (this.isBreeding(id)) return fail("err.animalBusy");
    const price = this.animalSellPrice(a);
    this.removeAnimal(id);
    this.earn(price, { source: "animal" });
    this.log("sale", "log.animalSold", { name: a.name, price });
    return ok(price);
  }

  moveAnimal(id: string, enclosureId: string): Result {
    const a = this.state.animals[id];
    const b = this.state.buildings[enclosureId];
    if (!a || !b) return fail("err.unknown");
    if (a.enclosureId === enclosureId) return ok(undefined);
    if (this.isBreeding(id)) return fail("err.animalBusy");
    const def = this.def(b);
    if (def.kind !== "enclosure") return fail("err.unknown");
    if (def.habitat !== this.cat.speciesOf(a.varietyId).habitat) return fail("err.wrongHabitat");
    if (this.usedSlots(b.id) >= this.capacityOf(b)) return fail("err.enclosureFull");
    a.enclosureId = enclosureId;
    return ok(undefined);
  }

  renameAnimal(id: string, name: string): Result {
    const a = this.state.animals[id];
    if (!a) return fail("err.unknown");
    const clean = name.trim().slice(0, 24);
    if (!clean) return fail("err.badName");
    a.name = clean;
    return ok(undefined);
  }

  slaughter(id: string): Result<number> {
    const a = this.state.animals[id];
    if (!a) return fail("err.unknown");
    const hasPlant = Object.values(this.state.buildings).some((b) => this.def(b).kind === "slaughter");
    if (!hasPlant) return fail("err.noSlaughterhouse");
    if (this.isBreeding(id)) return fail("err.animalBusy");
    const sp = this.cat.speciesOf(a.varietyId);
    const qty = this.isAdult(a) ? sp.meatYield : Math.max(1, Math.floor(sp.meatYield / 2));
    if (this.inventoryFree() < qty) return fail("err.inventoryFull");
    this.removeAnimal(id);
    this.addInv("meat_crate", qty);
    this.log("info", "log.processed", { name: a.name, qty });
    return ok(qty);
  }

  private stepAnimals(dt: number) {
    const s = this.state;
    const pm = this.effects.productionMult;
    const hungry = this.cat.balance.upkeep.hungryProductionMult;
    for (const a of Object.values(s.animals)) {
      if (a.enclosureId === null || s.tick < a.adultAtTick) continue;
      const enc = s.buildings[a.enclosureId];
      if (!enc) continue;
      const sp = this.cat.speciesOf(a.varietyId);
      const mult = pm * (this.effects.habitatProduction[sp.habitat] ?? 1) * (a.condition >= 1 ? 1 : hungry);
      const cap = this.bufferCap(enc);
      for (const p of sp.products) {
        let prog = (a.progress[p.itemId] ?? 0) + dt * mult;
        if (prog >= p.seconds) {
          let used = 0;
          for (const v of Object.values(enc.buffer)) used += v;
          if (used + p.qty <= cap) {
            enc.buffer[p.itemId] = (enc.buffer[p.itemId] ?? 0) + p.qty;
            prog -= p.seconds;
            this.bump(enc, p.qty);
          } else {
            prog = p.seconds; // blocked: buffer full
          }
        }
        a.progress[p.itemId] = prog;
      }
    }
  }

  // ───────────────────────────── breeding ─────────────────────────────

  breedingFee(aId: string, bId: string): number {
    const bal = this.cat.balance.breeding;
    const va = this.cat.variety(this.state.animals[aId].varietyId);
    const vb = this.cat.variety(this.state.animals[bId].varietyId);
    return Math.round(bal.baseFee + bal.feeValueRatio * (va.baseValue + vb.baseValue) / 2);
  }

  breedingMultiplier(speciesId: string): number {
    const bal = this.cat.balance.breeding;
    return this.effects.mutationMult * pityMultiplier(this.state.pity[speciesId] ?? 0, bal.pityPerFail, bal.pityCap);
  }

  breedingOdds(aId: string, bId: string): MutationOdd[] {
    const a = this.state.animals[aId];
    const b = this.state.animals[bId];
    if (!a || !b) return [];
    return mutationOdds(this.cat, a.varietyId, b.varietyId, this.breedingMultiplier(this.cat.speciesOf(a.varietyId).id) * this.lineageBonus(aId, bId));
  }

  canBreed(aId: string, bId: string): Result<number> {
    const a = this.state.animals[aId];
    const b = this.state.animals[bId];
    if (!a || !b) return fail("err.unknown");
    if (aId === bId) return fail("err.sameAnimal");
    if (this.cat.speciesOf(a.varietyId).id !== this.cat.speciesOf(b.varietyId).id) return fail("err.incompatible");
    if (!this.isAdult(a) || !this.isAdult(b)) return fail("err.notAdult");
    if (a.enclosureId === null || a.enclosureId !== b.enclosureId) return fail("err.notSameEnclosure");
    if (this.isBreeding(aId) || this.isBreeding(bId)) return fail("err.animalBusy");
    const t = this.state.tick;
    if (a.breedCooldownUntil > t || b.breedCooldownUntil > t) {
      const secs = Math.ceil((Math.max(a.breedCooldownUntil, b.breedCooldownUntil) - t) / this.tps);
      return fail("err.cooldown", { secs });
    }
    const enc = this.state.buildings[a.enclosureId];
    if (this.usedSlots(enc.id) >= this.capacityOf(enc)) return fail("err.enclosureFull");
    const fee = this.breedingFee(aId, bId);
    if (this.state.money < fee) return fail("err.noMoney", { price: fee });
    return ok(fee);
  }

  startBreeding(aId: string, bId: string): Result<number> {
    const r = this.canBreed(aId, bId);
    if (!r.ok) return r;
    const a = this.state.animals[aId];
    const sp = this.cat.speciesOf(a.varietyId);
    this.spend(r.value);
    const dur = this.seconds(sp.breedSeconds * this.effects.breedTimeMult);
    this.state.breedings.push({ id: makeId(this.state.rng, "br"), enclosureId: a.enclosureId!, parentA: aId, parentB: bId, startTick: this.state.tick, endTick: this.state.tick + dur });
    this.milestone("firstBreed");
    return ok(dur);
  }

  private stepBreedings() {
    const s = this.state;
    if (s.breedings.length === 0) return;
    const done = s.breedings.filter((b) => b.endTick <= s.tick);
    if (done.length === 0) return;
    s.breedings = s.breedings.filter((b) => b.endTick > s.tick);
    for (const br of done) {
      const a = s.animals[br.parentA];
      const b = s.animals[br.parentB];
      if (!a || !b || !s.buildings[br.enclosureId]) continue;
      const sp = this.cat.speciesOf(a.varietyId);
      const res = rollOffspring(this.cat, s.rng, a.varietyId, b.varietyId, this.breedingMultiplier(sp.id) * this.lineageBonus(a.id, b.id));
      const cd = this.seconds(sp.breedCooldown * this.effects.breedCooldownMult);
      a.breedCooldownUntil = s.tick + cd;
      b.breedCooldownUntil = s.tick + cd;
      s.stats.breedings++;
      const hasCandidates = mutationOdds(this.cat, a.varietyId, b.varietyId).length > 0;
      if (res.mutation) {
        s.pity[sp.id] = 0;
        s.stats.mutations++;
      } else if (hasCandidates) {
        s.pity[sp.id] = (s.pity[sp.id] ?? 0) + 1;
      }
      const baby = this.addAnimal(res.varietyId, br.enclosureId, res.mutation ? "mutation" : "breeding", [a.id, b.id], false);
      this.events.emit("born", { animalId: baby.id, enclosureId: br.enclosureId, mutation: res.mutation });
      const v = this.cat.variety(res.varietyId);
      if (res.mutation) this.log("mutation", "log.mutation", { name: baby.name, variety: v.id }, v.rank);
      else this.log("info", "log.birth", { name: baby.name, variety: v.id }, v.rank);
    }
  }

  // ───────────────────────────── encyclopedia ─────────────────────────────

  private discover(varietyId: string, origin: AnimalInstance["origin"]) {
    const s = this.state;
    const e = (s.encyclopedia[varietyId] ??= { discovered: false, firstDiscoveryTick: -1, highestOwnedCount: 0, mutationDiscovered: false, sources: [] });
    const isNew = !e.discovered;
    e.discovered = true;
    if (e.firstDiscoveryTick < 0) e.firstDiscoveryTick = s.tick;
    if (!e.sources.includes(origin)) e.sources.push(origin);
    if (origin === "mutation") e.mutationDiscovered = true;
    const owned = this.ownedCount(varietyId);
    e.highestOwnedCount = Math.max(e.highestOwnedCount, owned);
    if (isNew && origin !== "start") {
      const v = this.cat.variety(varietyId);
      this.log("discovery", "log.discovery", { variety: varietyId }, v.rank);
      this.events.emit("discovery", { varietyId, mutation: origin === "mutation" });
    }
  }

  ownedCount(varietyId: string): number {
    let n = 0;
    for (const a of Object.values(this.state.animals)) if (a.varietyId === varietyId) n++;
    return n;
  }

  collectionProgress() {
    const total = this.cat.varieties.size;
    const found = Object.values(this.state.encyclopedia).filter((e) => e.discovered).length;
    const byTier: Record<RarityTier, { found: number; total: number }> = {
      yellow: { found: 0, total: 0 },
      red: { found: 0, total: 0 },
      blue: { found: 0, total: 0 },
      purple: { found: 0, total: 0 },
    };
    for (const v of this.cat.varieties.values()) {
      byTier[v.tier].total++;
      if (this.state.encyclopedia[v.id]?.discovered) byTier[v.tier].found++;
    }
    return { found, total, byTier };
  }

  /** Rarest variety currently owned (canonical rank). */
  rarestOwned(): VarietyDef | null {
    let best: VarietyDef | null = null;
    for (const a of Object.values(this.state.animals)) {
      const v = this.cat.variety(a.varietyId);
      if (!best || v.rank > best.rank) best = v;
    }
    return best;
  }

  // ───────────────────────────── collection & market ─────────────────────────────

  /** Moves a building's buffer (enclosure/collector/machine output) into the global inventory. */
  collect(id: string): Result<number> {
    const b = this.state.buildings[id];
    if (!b) return fail("err.unknown");
    const kind = this.def(b).kind;
    const buf = kind === "machine" ? b.output : b.buffer;
    let moved = 0;
    const got: Record<string, number> = {};
    for (const item of Object.keys(buf)) {
      const n = Math.min(buf[item], this.inventoryFree());
      if (n <= 0) continue;
      buf[item] -= n;
      if (buf[item] === 0) delete buf[item];
      this.addInv(item, n);
      moved += n;
      got[item] = n;
    }
    if (moved > 0) this.events.emit("collected", { buildingId: id, items: got });
    const left = Object.values(buf).reduce((a, c) => a + c, 0);
    if (moved === 0 && left > 0) return fail("err.inventoryFull");
    if (moved > 0) this.milestone("firstCollect");
    return ok(moved);
  }

  collectAll(): Result<number> {
    let total = 0;
    let blocked = false;
    for (const b of Object.values(this.state.buildings)) {
      const kind = this.def(b).kind;
      if (kind !== "enclosure" && kind !== "collector" && kind !== "machine") continue;
      const r = this.collect(b.id);
      if (r.ok) total += r.value;
      else if (r.error === "err.inventoryFull") blocked = true;
    }
    if (total === 0 && blocked) return fail("err.inventoryFull");
    return ok(total);
  }

  price(itemId: string): number {
    return unitPrice(this.cat.item(itemId), this.state.market[itemId], this.cat.balance.market);
  }

  quote(itemId: string, qty: number): number {
    return Math.floor(quoteSale(this.cat.item(itemId), this.state.market[itemId], this.cat.balance.market, qty) * this.effects.saleMult);
  }

  sellItem(itemId: string, qty: number): Result<number> {
    const have = this.state.inventory[itemId] ?? 0;
    if (!Number.isInteger(qty) || qty <= 0) return fail("err.badQty");
    if (qty > have) return fail("err.notEnough");
    const revenue = Math.floor(applySale(this.cat.item(itemId), this.state.market[itemId], this.cat.balance.market, qty) * this.effects.saleMult);
    this.state.inventory[itemId] = have - qty;
    if (this.state.inventory[itemId] === 0) delete this.state.inventory[itemId];
    this.earn(revenue, { source: "sale", itemId, qty });
    this.state.stats.itemsSold[itemId] = (this.state.stats.itemsSold[itemId] ?? 0) + qty;
    this.milestone("firstSale");
    return ok(revenue);
  }

  // ───────────────────────────── client orders ─────────────────────────────

  reputationLevel(): number {
    const o = this.cat.balance.orders;
    return Math.min(o.repMaxLevel, Math.floor(this.state.stats.ordersDone / o.repPerLevel));
  }

  /** Items the farm can make right now: products of placed animals + outputs of built machines. */
  producibleItems(): Set<string> {
    const out = new Set<string>();
    for (const a of Object.values(this.state.animals)) {
      if (a.enclosureId === null) continue;
      for (const p of this.cat.speciesOf(a.varietyId).products) out.add(p.itemId);
    }
    for (const b of Object.values(this.state.buildings)) {
      for (const rid of this.def(b).recipes ?? []) for (const o of this.cat.recipes.get(rid)?.outputs ?? []) out.add(o.itemId);
    }
    return out;
  }

  /** Expire old orders, then top up to the open count. Called each new day; public for tests and the UI. */
  stepOrders() {
    const s = this.state;
    const bal = this.cat.balance.orders;
    for (const o of s.orders.filter((x) => x.expiresTick <= s.tick)) {
      this.log("warning", "log.orderExpired", { item: this.cat.item(o.itemId).name, qty: o.qty });
    }
    s.orders = s.orders.filter((x) => x.expiresTick > s.tick);
    const day = Math.floor(s.tick / this.ticksPerDay);
    if (day < bal.firstDay) return;
    let added = 0;
    while (s.orders.length < bal.open + this.effects.orderSlots) {
      const o = this.makeOrder();
      if (!o) break;
      s.orders.push(o);
      added++;
    }
    if (added > 0) this.log("info", "log.newOrders", { n: added });
  }

  private makeOrder(): Order | null {
    const s = this.state;
    const bal = this.cat.balance.orders;
    const r = s.orderRng;
    const taken = new Set(s.orders.map((o) => o.itemId));
    const can = this.producibleItems();
    const known = [...can].filter((i) => !taken.has(i));
    const discoverOpen = s.orders.filter((o) => !can.has(o.itemId)).length;
    const discover = new Set<string>();
    for (const sp of this.effects.species) for (const p of this.cat.sp(sp).products) if (!taken.has(p.itemId)) discover.add(p.itemId);
    const day = Math.floor(s.tick / this.ticksPerDay);
    // early days: only what the farm already makes; later, some orders point at species not owned yet
    const allowDiscover = day >= bal.discoverFromDay;
    // at most one order at a time for goods the farm cannot make yet
    const mayDiscover = allowDiscover && discoverOpen < 1;
    if (!mayDiscover && known.length === 0) return null;
    const roll = next(r);
    const pool = known.length > 0 && (!mayDiscover || roll >= bal.discoverChance) ? known : [...discover].sort();
    if (pool.length === 0) return null;
    const itemId = pool[int(r, 0, pool.length - 1)];
    const item = this.cat.item(itemId);
    const target = Math.min(bal.maxValue, bal.baseValue + bal.valuePerDay * day) * range(r, 0.7, 1.3);
    const qty = Math.max(item.refPrice >= 100 ? 1 : 2, Math.min(80, Math.round(target / item.refPrice)));
    const mult = (item.category === "processed" ? bal.processedBonus : bal.rawBonus) * (1 + bal.repBonus * this.reputationLevel()) * this.effects.orderRewardMult;
    return {
      id: `o${s.tick}-${s.stats.ordersDone}-${s.orders.length}`,
      client: int(r, 0, ORDER_CLIENTS - 1),
      itemId,
      qty,
      reward: Math.round(qty * item.refPrice * mult),
      createdTick: s.tick,
      expiresTick: s.tick + bal.durationDays * this.ticksPerDay,
    };
  }

  deliverOrder(id: string): Result<number> {
    const s = this.state;
    const o = s.orders.find((x) => x.id === id);
    if (!o) return fail("err.unknown");
    const have = s.inventory[o.itemId] ?? 0;
    if (have < o.qty) return fail("err.orderMissing", { missing: o.qty - have });
    const levelBefore = this.reputationLevel();
    s.inventory[o.itemId] = have - o.qty;
    if (s.inventory[o.itemId] === 0) delete s.inventory[o.itemId];
    s.orders = s.orders.filter((x) => x !== o);
    s.stats.ordersDone++;
    this.earn(o.reward, { source: "order", itemId: o.itemId, qty: o.qty });
    this.events.emit("orderDone", { orderId: o.id, itemId: o.itemId, qty: o.qty, reward: o.reward });
    this.log("sale", "log.orderDone", { qty: o.qty, item: this.cat.item(o.itemId).name, reward: o.reward });
    const lv = this.reputationLevel();
    if (lv > levelBefore) this.log("research", "log.reputationUp", { level: lv, bonus: Math.round(lv * this.cat.balance.orders.repBonus * 100) });
    return ok(o.reward);
  }

  /** Turn an order down; a new one comes the next morning. */
  dismissOrder(id: string): Result {
    const s = this.state;
    if (!s.orders.some((x) => x.id === id)) return fail("err.unknown");
    s.orders = s.orders.filter((x) => x.id !== id);
    return ok(undefined);
  }

  /** What selling every stored resource right now would pay (saturation included). */
  sellAllQuote(): { items: number; revenue: number } {
    let items = 0;
    let revenue = 0;
    for (const [id, qty] of Object.entries(this.state.inventory)) {
      if (qty <= 0) continue;
      items += qty;
      revenue += this.quote(id, qty);
    }
    return { items, revenue };
  }

  /** Sell every stored resource at the market. Returns the total revenue. */
  sellAll(): Result<{ items: number; revenue: number }> {
    let items = 0;
    let revenue = 0;
    for (const id of Object.keys(this.state.inventory).sort()) {
      const qty = this.state.inventory[id] ?? 0;
      if (qty <= 0) continue;
      const r = this.sellItem(id, qty);
      if (r.ok) {
        items += qty;
        revenue += r.value;
      }
    }
    if (items === 0) return fail("err.nothingToSell");
    return ok({ items, revenue });
  }

  private stepMarket(dt: number) {
    const s = this.state;
    const bal = this.cat.balance.market;
    for (const m of Object.values(s.market)) decaySaturation(m, dt, bal.saturationHalfLifeSeconds);
    const hourTicks = Math.max(1, Math.round(this.ticksPerDay / 24));
    if (s.tick % hourTicks === 0) for (const id of Object.keys(s.market).sort()) stepDrift(s.market[id], s.rng, bal);
    if (s.tick % (hourTicks * 3) === 0) {
      for (const [id, m] of Object.entries(s.market)) {
        m.history.push(Math.round(this.price(id) * 100) / 100);
        if (m.history.length > bal.historyLength) m.history.splice(0, m.history.length - bal.historyLength);
      }
    }
  }

  // ───────────────────────────── merchant & auctions ─────────────────────────────

  private tierPool(tier: RarityTier, flag: "merchant" | "auction", only?: Set<string>): VarietyDef[] {
    return [...this.cat.varieties.values()].filter(
      (v) =>
        v.tier === tier &&
        v[flag] &&
        this.effects.species.has(v.speciesId) &&
        (!only || only.has(v.speciesId)) &&
        (!v.secret || this.state.encyclopedia[v.id]?.discovered),
    );
  }

  private pickByTier(weights: Record<string, number>, flag: "merchant" | "auction", only?: Set<string>): VarietyDef | null {
    const tiers = RARITY_TIERS.filter((t) => (weights[t] ?? 0) > 0 && this.tierPool(t, flag, only).length > 0);
    if (tiers.length === 0) return null;
    const tier = weightedPick(this.state.rng, tiers, (t) => weights[t]);
    return pick(this.state.rng, this.tierPool(tier, flag, only));
  }

  /** Species the player currently keeps (the merchant leans towards these). */
  ownedSpecies(): Set<string> {
    const out = new Set<string>();
    for (const a of Object.values(this.state.animals)) out.add(this.cat.speciesOf(a.varietyId).id);
    return out;
  }

  refreshMerchant() {
    const s = this.state;
    const bal = this.cat.balance.merchant;
    const n = bal.offers + this.effects.merchantOffers;
    s.merchant.offers = [];
    // With many species unlocked, a uniform pick rarely shows the species you
    // breed; part of the offers lean towards the species already on the farm.
    const owned = this.ownedSpecies();
    for (let i = 0; i < n; i++) {
      const lean = owned.size > 0 && next(s.rng) < bal.ownedSpeciesBias;
      const v = (lean ? this.pickByTier(bal.tierWeights, "merchant", owned) : null) ?? this.pickByTier(bal.tierWeights, "merchant");
      if (!v) break;
      const price = Math.round(v.baseValue * bal.markup * range(s.rng, 0.92, 1.15) * this.effects.shopPriceMult);
      s.merchant.offers.push({ varietyId: v.id, price, sold: false });
    }
    s.merchant.nextRefreshTick = s.tick + Math.round(bal.refreshDays * this.ticksPerDay);
  }

  /** Odds the merchant shows per tier (approximate, for transparency). */
  merchantTierOdds(): Record<RarityTier, number> {
    const w = this.cat.balance.merchant.tierWeights as Record<RarityTier, number>;
    const avail = RARITY_TIERS.filter((t) => w[t] > 0 && this.tierPool(t, "merchant").length > 0);
    const total = avail.reduce((a, t) => a + w[t], 0);
    return Object.fromEntries(RARITY_TIERS.map((t) => [t, avail.includes(t) ? w[t] / total : 0])) as Record<RarityTier, number>;
  }

  private stepAuction() {
    const s = this.state;
    if (!this.effects.auctions) return;
    if (s.nextAuctionTick < 0) s.nextAuctionTick = s.tick + this.seconds(30);
    if (!s.auction && s.tick >= s.nextAuctionTick) this.openAuction();
    const au = s.auction;
    if (!au || au.resolved) return;
    if (s.tick >= au.nextNpcTick && s.tick < au.endTick) {
      const minNext = this.minNextBid();
      const candidates = au.bidders.filter((b) => b.name !== au.leader && b.maxBid >= minNext);
      if (candidates.length) {
        const who = pick(s.rng, candidates);
        const bid = Math.min(who.maxBid, Math.round(minNext * range(s.rng, 1, 1.08)));
        this.applyBid(who.name, bid);
      }
      au.nextNpcTick = s.tick + int(s.rng, this.seconds(3), this.seconds(12));
    }
    if (s.tick >= au.endTick) this.resolveAuction();
  }

  private openAuction() {
    const s = this.state;
    const bal = this.cat.balance.auction;
    const v = this.pickByTier(bal.tierWeights, "auction");
    if (!v) {
      s.nextAuctionTick = s.tick + this.ticksPerDay;
      return;
    }
    const nb = int(s.rng, 2, 4);
    const names = [...NPC_BIDDERS];
    const bidders = [];
    for (let i = 0; i < nb; i++) {
      const name = names.splice(Math.floor(next(s.rng) * names.length), 1)[0];
      bidders.push({ name, maxBid: Math.round(v.baseValue * range(s.rng, bal.npcMaxMin, bal.npcMaxMax)) });
    }
    s.auction = {
      id: makeId(s.rng, "au"),
      varietyId: v.id,
      startTick: s.tick,
      endTick: s.tick + this.seconds(bal.durationSeconds),
      currentBid: Math.round(v.baseValue * bal.startRatio),
      leader: null,
      playerEscrow: 0,
      bidders,
      nextNpcTick: s.tick + this.seconds(5),
      history: [],
      resolved: false,
    };
    this.log("auction", "log.auctionOpen", { variety: v.id }, v.rank);
  }

  minNextBid(): number {
    const au = this.state.auction;
    if (!au) return 0;
    if (!au.leader) return au.currentBid;
    return Math.ceil(au.currentBid * (1 + this.cat.balance.auction.minIncrementRatio));
  }

  private applyBid(who: string, amount: number) {
    const s = this.state;
    const au = s.auction!;
    if (au.leader === "player" && who !== "player") {
      s.money += au.playerEscrow; // refund outbid player
      au.playerEscrow = 0;
      this.log("auction", "log.outbid", { who, amount });
    }
    au.currentBid = amount;
    au.leader = who;
    au.history.push({ who, amount, tick: s.tick });
    if (au.history.length > 12) au.history.shift();
    // anti-sniping: late bids extend the clock
    const tenSec = this.seconds(10);
    if (au.endTick - s.tick < tenSec) au.endTick = s.tick + tenSec;
  }

  placeBid(amount: number): Result<number> {
    const s = this.state;
    const au = s.auction;
    if (!au || au.resolved || s.tick >= au.endTick) return fail("err.noAuction");
    if (au.leader === "player") return fail("err.alreadyLeading");
    amount = Math.floor(amount);
    const min = this.minNextBid();
    if (amount < min) return fail("err.bidTooLow", { price: min });
    if (s.money < amount) return fail("err.noMoney", { price: amount });
    s.money -= amount; // escrow (refunded if outbid)
    au.playerEscrow = amount;
    this.applyBid("player", amount);
    return ok(amount);
  }

  private resolveAuction() {
    const s = this.state;
    const au = s.auction!;
    au.resolved = true;
    const v = this.cat.variety(au.varietyId);
    if (au.leader === "player") {
      const where = this.placeNew(v.id);
      const target = where.ok ? where.value : null;
      s.stats.totalSpent += au.playerEscrow;
      au.playerEscrow = 0;
      this.addAnimal(v.id, target, "auction", null, true);
      this.log("auction", "log.auctionWon", { variety: v.id, price: au.currentBid }, v.rank);
    } else {
      this.log("auction", "log.auctionLost", { variety: v.id, who: au.leader ?? "—", price: au.currentBid }, v.rank);
    }
    s.auction = null;
    s.nextAuctionTick = s.tick + Math.round(this.cat.balance.auction.everyDays * this.ticksPerDay);
  }

  // ───────────────────────────── research ─────────────────────────────

  canResearch(id: string): Result<number> {
    const r = this.cat.research.get(id);
    if (!r) return fail("err.unknown");
    if (this.state.research.includes(id)) return fail("err.alreadyResearched");
    const missing = r.prerequisites.filter((p) => !this.state.research.includes(p));
    if (missing.length) return fail("err.missingPrereq", { prereq: missing.join(",") });
    if (this.state.money < r.cost) return fail("err.noMoney", { price: r.cost });
    return ok(r.cost);
  }

  doResearch(id: string): Result<number> {
    const r = this.canResearch(id);
    if (!r.ok) return r;
    this.spend(r.value);
    this.state.research.push(id);
    this.recomputeEffects();
    if (id === "automation_1") this.milestone("automationResearched");
    this.log("research", "log.research", { id });
    this.events.emit("research", id);
    return r;
  }

  // ───────────────────────────── industry ─────────────────────────────

  setRecipe(id: string, recipeId: string): Result {
    const b = this.state.buildings[id];
    if (!b) return fail("err.unknown");
    if (!(this.def(b).recipes ?? []).includes(recipeId)) return fail("err.badRecipe");
    if (b.crafting) return fail("err.machineBusy");
    b.recipeId = recipeId;
    return ok(undefined);
  }

  /** Collector filter: only pull `itemId` from adjacent enclosures (null = everything). */
  setFilter(id: string, itemId: string | null): Result {
    const b = this.state.buildings[id];
    if (!b || this.def(b).kind !== "collector") return fail("err.unknown");
    if (itemId !== null && !this.cat.items.has(itemId)) return fail("err.unknown");
    b.filter = itemId;
    return ok(undefined);
  }

  /** Items the enclosures next to a collector can produce (for its filter menu). */
  collectorSources(b: BuildingInstance): string[] {
    const out = new Set<string>();
    for (const [dx, dy] of DIRS) {
      const enc = this.buildingAt(b.x + dx, b.y + dy);
      if (!enc || this.def(enc).kind !== "enclosure") continue;
      for (const a of this.animalsIn(enc.id)) for (const p of this.cat.speciesOf(a.varietyId).products) out.add(p.itemId);
      for (const k of Object.keys(enc.buffer)) out.add(k);
    }
    return [...out].sort();
  }

  private machineAccepts(b: BuildingInstance, itemId: string): boolean {
    const def = this.def(b);
    if (!b.recipeId) return false;
    const recipe = this.cat.recipe(b.recipeId);
    if (!recipe.inputs.some((i) => i.itemId === itemId)) return false;
    let used = 0;
    for (const v of Object.values(b.input)) used += v;
    return used < (def.inputBuffer ?? 0);
  }

  /** Loads as much of the recipe inputs as possible from the global inventory. */
  loadMachine(id: string): Result<number> {
    const b = this.state.buildings[id];
    if (!b || this.def(b).kind !== "machine" || !b.recipeId) return fail("err.unknown");
    const recipe = this.cat.recipe(b.recipeId);
    let moved = 0;
    let progress = true;
    while (progress) {
      progress = false;
      for (const inp of recipe.inputs) {
        if ((this.state.inventory[inp.itemId] ?? 0) > 0 && this.machineAccepts(b, inp.itemId)) {
          this.state.inventory[inp.itemId]--;
          if (this.state.inventory[inp.itemId] === 0) delete this.state.inventory[inp.itemId];
          b.input[inp.itemId] = (b.input[inp.itemId] ?? 0) + 1;
          moved++;
          progress = true;
        }
      }
    }
    if (moved === 0) return fail("err.nothingToLoad");
    return ok(moved);
  }

  private stepMachines(dt: number) {
    for (const b of Object.values(this.state.buildings)) {
      const def = this.def(b);
      if (def.kind !== "machine") continue;
      if (!b.recipeId) {
        b.status = "noRecipe";
        continue;
      }
      const recipe = this.cat.recipe(b.recipeId);
      if (!b.crafting) {
        const hasInputs = recipe.inputs.every((i) => (b.input[i.itemId] ?? 0) >= i.qty);
        let outUsed = 0;
        for (const v of Object.values(b.output)) outUsed += v;
        const outQty = recipe.outputs.reduce((a, o) => a + o.qty, 0);
        if (!hasInputs) b.status = "waitingInput";
        else if (outUsed + outQty > (def.outputBuffer ?? 0)) b.status = "outputFull";
        else {
          for (const i of recipe.inputs) {
            b.input[i.itemId] -= i.qty;
            if (b.input[i.itemId] === 0) delete b.input[i.itemId];
          }
          b.crafting = true;
          b.progress = 0;
        }
      }
      if (b.crafting) {
        b.status = "working";
        b.progress += dt * this.effects.machineSpeedMult;
        if (b.progress >= recipe.seconds) {
          for (const o of recipe.outputs) b.output[o.itemId] = (b.output[o.itemId] ?? 0) + o.qty;
          this.events.emit("crafted", { buildingId: b.id, items: Object.fromEntries(recipe.outputs.map((o) => [o.itemId, o.qty])) });
          b.crafting = false;
          b.progress = 0;
          this.bump(b, recipe.outputs.reduce((a, o) => a + o.qty, 0));
        }
      }
      this.pushOut(b, b.output);
    }
  }

  private stepCollectors() {
    for (const b of Object.values(this.state.buildings)) {
      const def = this.def(b);
      if (def.kind !== "collector") continue;
      const interval = def.intervalSeconds ?? 2;
      if ((this.state.tick / this.tps) % interval !== 0) continue;
      let used = Object.values(b.buffer).reduce((a, c) => a + c, 0);
      const cap = def.buffer ?? 20;
      let found = false;
      for (const [dx, dy] of DIRS) {
        const enc = this.buildingAt(b.x + dx, b.y + dy);
        if (!enc || this.def(enc).kind !== "enclosure") continue;
        found = true;
        for (const item of Object.keys(enc.buffer).sort()) {
          if (b.filter && item !== b.filter) continue;
          const n = Math.min(enc.buffer[item], 6, cap - used);
          if (n <= 0) continue;
          enc.buffer[item] -= n;
          if (enc.buffer[item] === 0) delete enc.buffer[item];
          b.buffer[item] = (b.buffer[item] ?? 0) + n;
          used += n;
          this.bump(b, n);
        }
      }
      b.status = !found ? "noEnclosure" : used >= cap ? "outputFull" : "working";
    }
    // collectors push every tick, handled in stepConveyors via pushOut
  }

  /** Output conveyors adjacent to a building that lead away from it. */
  private outputConveyors(b: BuildingInstance): BuildingInstance[] {
    const def = this.def(b);
    const out: BuildingInstance[] = [];
    const seen = new Set<string>();
    for (let dy = -1; dy <= def.h; dy++) {
      for (let dx = -1; dx <= def.w; dx++) {
        const edge = dx === -1 || dy === -1 || dx === def.w || dy === def.h;
        const corner = (dx === -1 || dx === def.w) && (dy === -1 || dy === def.h);
        if (!edge || corner) continue;
        const c = this.buildingAt(b.x + dx, b.y + dy);
        if (!c || seen.has(c.id) || this.def(c).kind !== "conveyor") continue;
        const [vx, vy] = DIRS[c.dir];
        const target = this.buildingAt(c.x + vx, c.y + vy);
        if (target?.id === b.id) continue; // conveyor feeds INTO this building
        seen.add(c.id);
        out.push(c);
      }
    }
    return out;
  }

  private pushOut(b: BuildingInstance, buf: Record<string, number>) {
    const keys = Object.keys(buf);
    if (keys.length === 0) return;
    for (const c of this.outputConveyors(b)) {
      if (c.item) continue;
      const item = keys.find((k) => (buf[k] ?? 0) > 0);
      if (!item) return;
      buf[item]--;
      if (buf[item] === 0) delete buf[item];
      c.item = { itemId: item, progress: 0 };
    }
  }

  /** Can `target` receive `itemId` from conveyor `from`? Performs the insertion when it can. */
  private insertInto(target: BuildingInstance, itemId: string, from: BuildingInstance): boolean {
    const def = this.def(target);
    switch (def.kind) {
      case "conveyor": {
        if (target.item) return false;
        const [vx, vy] = DIRS[target.dir];
        if (target.x + vx === from.x && target.y + vy === from.y) return false; // head-on
        target.item = { itemId, progress: 0 };
        return true;
      }
      case "machine":
        if (!this.machineAccepts(target, itemId)) {
          target.status = target.crafting ? "working" : "wrongInput";
          return false;
        }
        target.input[itemId] = (target.input[itemId] ?? 0) + 1;
        return true;
      case "storage":
        if (this.inventoryFree() <= 0) {
          target.status = "outputFull";
          return false;
        }
        this.addInv(itemId, 1);
        target.status = "working";
        this.bump(target);
        return true;
      case "shipping": {
        const fee = this.cat.balance.shipping.fee;
        const rev = applySale(this.cat.item(itemId), this.state.market[itemId], this.cat.balance.market, 1, fee);
        this.earn(rev, { source: "ship", buildingId: target.id, itemId, qty: 1 });
        this.state.stats.itemsSold[itemId] = (this.state.stats.itemsSold[itemId] ?? 0) + 1;
        this.milestone("firstSale");
        target.status = "working";
        this.bump(target);
        return true;
      }
      default:
        return false;
    }
  }

  private stepConveyors(dt: number) {
    const speed = this.cat.balance.conveyor.tilesPerSecond * this.effects.conveyorSpeedMult;
    // collectors feed conveyors
    for (const b of Object.values(this.state.buildings)) if (this.def(b).kind === "collector") this.pushOut(b, b.buffer);
    for (const c of Object.values(this.state.buildings)) {
      if (!c.item || this.def(c).kind !== "conveyor") continue;
      c.item.progress = Math.min(1, c.item.progress + speed * dt);
      if (c.item.progress < 1) {
        c.status = "working";
        continue;
      }
      const [vx, vy] = DIRS[c.dir];
      const target = this.buildingAt(c.x + vx, c.y + vy);
      if (target && this.insertInto(target, c.item.itemId, c)) {
        c.item = null;
        c.status = "working";
        this.bump(c);
      } else {
        c.status = target ? "blocked" : "noOutput";
      }
    }
  }

  // ───────────────────────────── tutorial ─────────────────────────────

  private checkTutorial() {
    const s = this.state;
    if (s.tutorialStep >= TUTORIAL_STEPS.length) return;
    const m = s.stats.milestones;
    const step = TUTORIAL_STEPS[s.tutorialStep];
    const done =
      (step.id === "build_enclosure" && m.builtEnclosure !== undefined) ||
      (step.id === "acquire_animal" && m.firstPurchase !== undefined) ||
      (step.id === "collect" && m.firstCollect !== undefined) ||
      (step.id === "sell" && m.firstSale !== undefined) ||
      (step.id === "breed" && m.firstBreed !== undefined) ||
      (step.id === "automation" && (m.automationResearched !== undefined || m.firstAutomation !== undefined)) ||
      (step.id === "parcel" && m.firstParcel !== undefined);
    if (done) {
      s.money += step.reward;
      this.log("info", "log.tutorialDone", { step: step.id, reward: step.reward });
      s.tutorialStep++;
      this.events.emit("tutorial", s.tutorialStep);
    }
  }

  skipTutorial() {
    this.state.tutorialStep = TUTORIAL_STEPS.length;
    this.events.emit("tutorial", this.state.tutorialStep);
  }
}
