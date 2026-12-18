/**
 * Serializable game state. Plain JSON only — no classes, no Maps, no functions —
 * so it round-trips through the save system unchanged.
 */
import type { RngState } from "../core/rng";

export const SCHEMA_VERSION = 4;

export type Dir = 0 | 1 | 2 | 3; // 0=E, 1=S, 2=W, 3=N

export interface ConveyorItem {
  itemId: string;
  progress: number; // 0..1 along the tile
}

export interface BuildingInstance {
  id: string;
  type: string;
  x: number;
  y: number;
  dir: Dir;
  /** enclosure product buffer, collector buffer */
  buffer: Record<string, number>;
  /** machine buffers */
  input: Record<string, number>;
  output: Record<string, number>;
  recipeId: string | null;
  /** collector item filter (null/absent = take everything) */
  filter?: string | null;
  progress: number; // seconds into current craft
  crafting: boolean;
  /** conveyor slot */
  item: ConveyorItem | null;
  /** human-readable status key for the inspector */
  status: string;
  /** rolling throughput counter (items moved/produced in the last minute) */
  throughput: number[];
  builtTick: number;
}

export interface AnimalInstance {
  id: string;
  varietyId: string;
  name: string;
  bornTick: number;
  adultAtTick: number;
  enclosureId: string | null; // null = arrival dock (unplaced)
  /** 0..1, 1 = well fed */
  condition: number;
  /** seconds accumulated per product item */
  progress: Record<string, number>;
  parentIds: [string, string] | null;
  breedCooldownUntil: number;
  /** how the animal was obtained */
  origin: "start" | "coop" | "merchant" | "auction" | "breeding" | "mutation";
  /** generations of the same variety in a row (1 = founder: bought, or a mutation) */
  lineage: number;
}

/** what the farm remembers of an ancestor that left (sold, processed) */
export interface PedigreeEntry {
  varietyId: string;
  name: string;
  parentIds: [string, string] | null;
  origin: AnimalInstance["origin"];
  lineage: number;
}

export interface Breeding {
  id: string;
  enclosureId: string;
  parentA: string;
  parentB: string;
  startTick: number;
  endTick: number;
}

export interface MarketEntry {
  drift: number;
  saturation: number;
  history: number[];
}

export interface MerchantOffer {
  varietyId: string;
  price: number;
  sold: boolean;
}

export interface AuctionBidder {
  name: string;
  maxBid: number;
}

export interface AuctionState {
  id: string;
  varietyId: string;
  startTick: number;
  endTick: number;
  currentBid: number;
  leader: string | null; // "player" or bidder name
  playerEscrow: number;
  bidders: AuctionBidder[];
  nextNpcTick: number;
  history: { who: string; amount: number; tick: number }[];
  resolved: boolean;
}

/** A client order: deliver qty × itemId from the warehouse before expiresTick for a fixed reward (no market saturation). */
export interface Order {
  id: string;
  client: number; // index into the client name list
  itemId: string;
  qty: number;
  reward: number;
  createdTick: number;
  expiresTick: number;
}

export interface EncyclopediaEntry {
  discovered: boolean;
  firstDiscoveryTick: number;
  highestOwnedCount: number;
  mutationDiscovered: boolean;
  sources: string[];
}

export interface LogEntry {
  tick: number;
  kind: "info" | "sale" | "mutation" | "discovery" | "warning" | "research" | "auction";
  text: string;
  rank?: number;
}

export interface GameStats {
  totalEarned: number;
  totalSpent: number;
  itemsSold: Record<string, number>;
  breedings: number;
  mutations: number;
  milestones: Record<string, number>; // name -> tick
  aidCount: number;
  ordersDone: number;
}

export interface GameState {
  schemaVersion: number;
  seed: number;
  rng: RngState;
  tick: number;
  money: number;
  speed: number;
  inventory: Record<string, number>;
  ownedParcels: string[]; // "px,py"
  buildings: Record<string, BuildingInstance>;
  animals: Record<string, AnimalInstance>;
  breedings: Breeding[];
  market: Record<string, MarketEntry>;
  research: string[];
  encyclopedia: Record<string, EncyclopediaEntry>;
  merchant: { offers: MerchantOffer[]; nextRefreshTick: number };
  auction: AuctionState | null;
  nextAuctionTick: number;
  pity: Record<string, number>;
  tutorialStep: number;
  stats: GameStats;
  log: LogEntry[];
  nameCounter: number;
  lastDay: number;
  orders: Order[];
  /** ancestors no longer on the farm, kept while a living animal descends from them (3 generations) */
  pedigree: Record<string, PedigreeEntry>;
  /** separate stream so orders never shift the main simulation RNG (keeps balance runs comparable) */
  orderRng: RngState;
}
