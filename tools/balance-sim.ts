/**
 * Deterministic balance simulation.
 *
 * Plays the real Sim (same code as the game, no rendering) with scripted
 * "player bots" for N in-game days and several seeds, then writes
 * docs/balance-report.md + docs/balance-report.json.
 *
 *   npm run balance                 # 120 days, 4 seeds, all strategies
 *   npm run balance -- --days 200 --seeds 8
 *
 * Bots only use public Sim commands (the same ones the UI calls) and act on a
 * fixed cadence, so a run is fully reproducible from (strategy, seed).
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { loadDefaultCatalog } from "../src/core/catalog";
import { mutationOdds } from "../src/animals/breeding";
import { RARITY_TIERS } from "../src/core/rarity";
import { Sim, type Result } from "../src/simulation/sim";
import type { BuildingInstance, Dir } from "../src/simulation/state";

const cat = loadDefaultCatalog();
const args = process.argv.slice(2);
const argNum = (k: string, d: number) => {
  const i = args.indexOf(k);
  return i >= 0 ? Number(args[i + 1]) : d;
};
const DAYS = argNum("--days", 120);
// experiment knob: override the coop stock (e.g. --coop leghorn,holstein)
if (args.includes("--coop")) (cat.balance.coop as { stock: string[] }).stock = args[args.indexOf("--coop") + 1].split(",");
const SEEDS = argNum("--seeds", 4);

// ───────────────────────────── strategy knobs ─────────────────────────────

interface Strategy {
  id: string;
  label: string;
  /** game seconds between manual collect+sell rounds (player attention) */
  collectEvery: number;
  expand: boolean;
  breed: boolean;
  industry: boolean;
  research: string[];
}

const STRATEGIES: Strategy[] = [
  { id: "idle", label: "AFK — collects & sells once per day, nothing else", collectEvery: 120, expand: false, breed: false, industry: false, research: [] },
  {
    id: "casual",
    label: "Casual farmer — collects every minute, buys animals/enclosures/parcels",
    collectEvery: 60,
    expand: true,
    breed: false,
    industry: false,
    research: ["husbandry", "storage_2", "productivity", "troughs", "vet_care", "coop_heating", "pen_pasture", "quality_label", "productivity_2"],
  },
  {
    id: "breeder",
    label: "Breeder — casual + continuous breeding, keeps rarities, genetics research",
    collectEvery: 60,
    expand: true,
    breed: true,
    industry: false,
    research: ["genetics_1", "husbandry", "fertility", "nursery", "merchant_network", "exotic_fauna", "genetics_2", "productivity", "biolab", "genetics_3"],
  },
  {
    id: "industrial",
    label: "Industrialist — automation lines (collector → belt → packer → storage/dock)",
    collectEvery: 90,
    expand: true,
    breed: false,
    industry: true,
    research: ["automation_1", "auto_shipping", "husbandry", "storage_2", "logistics_2", "productivity", "storage_3", "troughs", "vet_care", "productivity_2"],
  },
];

// ───────────────────────────── bot ─────────────────────────────

const ENCLOSURE_FOR: Record<string, string> = { coop: "coop", pen: "pen", exotic: "exotic", lab: "lab" };

class Bot {
  sim: Sim;
  st: Strategy;
  lines = 0;
  failures: Record<string, number> = {};
  constructor(sim: Sim, st: Strategy) {
    this.sim = sim;
    this.st = st;
  }

  private note(r: Result<unknown>) {
    if (!r.ok) this.failures[r.error] = (this.failures[r.error] ?? 0) + 1;
    return r.ok;
  }

  /** Net income per game-second of one adult of this variety, at current prices. */
  incomeRate(varietyId: string) {
    const sp = this.sim.cat.speciesOf(varietyId);
    let r = 0;
    for (const p of sp.products) r += (this.sim.price(p.itemId) * p.qty) / p.seconds;
    return r - sp.baseUpkeep / (this.sim.ticksPerDay / this.sim.tps);
  }

  collectAndSell() {
    const s = this.sim;
    s.collectAll();
    // every active player fills the client orders it can (the AFK one never opens the Orders tab)
    if (this.st.id !== "idle") for (const o of [...s.state.orders]) if ((s.state.inventory[o.itemId] ?? 0) >= o.qty) this.note(s.deliverOrder(o.id));
    for (const [item, qty] of Object.entries({ ...s.state.inventory })) {
      if (qty <= 0) continue;
      // sell while the marginal price is at least 70% of reference (like a sensible player)
      let n = qty;
      const ref = s.cat.item(item).refPrice;
      while (n > 0 && s.quote(item, n) / n < ref * 0.55) n = Math.floor(n / 2);
      if (n > 0) this.note(s.sellItem(item, n));
      // inventory nearly full → dump anyway
      if (s.inventoryFree() < 20 && (s.state.inventory[item] ?? 0) > 0) this.note(s.sellItem(item, s.state.inventory[item] ?? 0));
    }
  }

  /** Scan owned land for a spot. */
  findSpot(type: string, near?: { x: number; y: number }): { x: number; y: number } | null {
    const s = this.sim;
    const ps = s.map.parcelSize;
    let best: { x: number; y: number; d: number } | null = null;
    for (const key of s.state.ownedParcels) {
      const [px, py] = key.split(",").map(Number);
      for (let y = py * ps; y < (py + 1) * ps; y++) {
        for (let x = px * ps; x < (px + 1) * ps; x++) {
          if (!s.canPlace(type, x, y, true).ok) continue;
          const d = near ? Math.abs(x - near.x) + Math.abs(y - near.y) : y * 1000 + x;
          if (!best || d < best.d) best = { x, y, d };
        }
      }
    }
    return best;
  }

  buyCheapestParcel(): boolean {
    const s = this.sim;
    let best: { px: number; py: number; price: number } | null = null;
    for (let py = 0; py < s.map.parcelsY; py++) {
      for (let px = 0; px < s.map.parcelsX; px++) {
        const r = s.canBuyParcel(px, py);
        if (!r.ok) continue;
        if (!best || r.value < best.price) best = { px, py, price: r.value };
      }
    }
    if (!best) return false;
    return this.note(s.buyParcel(best.px, best.py));
  }

  research() {
    const s = this.sim;
    for (const id of this.st.research) {
      if (s.state.research.includes(id)) continue;
      const r = s.canResearch(id);
      if (r.ok && s.state.money >= r.value + 150) this.note(s.doResearch(id));
      return; // research in order: wait for the next one
    }
  }

  /** Best variety to buy now among what the coop sells (and the merchant offers, for breeders). */
  expandHerd() {
    const s = this.sim;
    const reserve = 120;
    // storage is the first wall of a growing farm: add a warehouse when the shed is >80% full
    if (s.inventoryUsed() > s.inventoryCapacity() * 0.8 && s.state.money > s.cat.building("warehouse").cost + reserve) {
      const spot = this.findSpot("warehouse");
      if (spot) return this.note(s.build("warehouse", spot.x, spot.y));
    }
    const stock = s.cat.balance.coop.stock;
    const ranked = [...stock].sort((a, b) => this.incomeRate(b) / s.coopPrice(b) - this.incomeRate(a) / s.coopPrice(a));
    for (const v of ranked) {
      // a sensible player stops buying an animal whose output no longer pays its upkeep at today's prices
      if (this.incomeRate(v) <= 0) continue;
      if (s.state.money < s.coopPrice(v) + reserve) continue;
      const home = s.findHome(v);
      if (!home) continue;
      // breeders keep 2 free slots per enclosure as a nursery (babies need room)
      if (this.st.breed && s.capacityOf(home) - s.usedSlots(home.id) <= 2) continue;
      if (this.note(s.buyFromCoop(v, home.id))) return true;
    }
    // no room: build the enclosure for the best variety
    const best = ranked[0];
    if (this.incomeRate(best) <= 0) return false;
    const hab = s.cat.speciesOf(best).habitat;
    const type = ENCLOSURE_FOR[hab];
    const def = s.cat.building(type);
    if (s.state.money < def.cost + s.coopPrice(best) + reserve) return false;
    const spot = this.findSpot(type);
    if (spot) return this.note(s.build(type, spot.x, spot.y));
    return this.buyCheapestParcel();
  }

  breed() {
    const s = this.sim;
    const encs = Object.values(s.state.buildings).filter((b) => s.def(b).kind === "enclosure");
    for (const enc of encs) {
      const adults = s.animalsIn(enc.id).filter((a) => s.isAdult(a));
      // prefer pairs with mutation candidates, rarest first
      const pairs: { a: string; b: string; score: number }[] = [];
      for (let i = 0; i < adults.length; i++) {
        for (let j = i + 1; j < adults.length; j++) {
          const A = adults[i];
          const B = adults[j];
          if (s.cat.speciesOf(A.varietyId).id !== s.cat.speciesOf(B.varietyId).id) continue;
          const odds = mutationOdds(s.cat, A.varietyId, B.varietyId);
          const score = odds.reduce((acc, o) => acc + o.chance * o.variety.baseValue, 0);
          pairs.push({ a: A.id, b: B.id, score });
        }
      }
      pairs.sort((x, y) => y.score - x.score);
      for (const p of pairs) {
        if (s.canBreed(p.a, p.b).ok && s.state.money > 350) {
          s.startBreeding(p.a, p.b);
          break;
        }
      }
    }
    // cull: keep at most 6 adults per bred variety (coop-stock producers are never culled)
    const stock = new Set(s.cat.balance.coop.stock);
    const byVar = new Map<string, string[]>();
    for (const a of Object.values(s.state.animals)) {
      if (!s.isAdult(a) || stock.has(a.varietyId)) continue;
      (byVar.get(a.varietyId) ?? byVar.set(a.varietyId, []).get(a.varietyId)!).push(a.id);
    }
    for (const [, ids] of byVar) for (const id of ids.slice(6)) s.sellAnimal(id);
    // keep a 2-slot nursery: sell the least valuable adult of a variety we hold ≥3 of
    for (const enc of encs) {
      if (s.capacityOf(enc) - s.usedSlots(enc.id) >= 2) continue;
      const adults = s.animalsIn(enc.id).filter((a) => s.isAdult(a));
      const count = (v: string) => adults.filter((a) => a.varietyId === v).length;
      const victim = adults
        .filter((a) => count(a.varietyId) >= 3)
        .sort((a, b) => s.cat.variety(a.varietyId).rank - s.cat.variety(b.varietyId).rank)[0];
      if (victim) s.sellAnimal(victim.id);
    }
    // dock animals → find homes or sell
    for (const a of s.dockAnimals()) {
      const home = s.findHome(a.varietyId);
      if (home) s.moveAnimal(a.id, home.id);
      else if (s.cat.variety(a.varietyId).tier === "yellow") s.sellAnimal(a.id);
    }
    // merchant: buy a non-yellow offer when rich enough (breeding stock)
    s.state.merchant.offers.forEach((o, i) => {
      if (o.sold) return;
      const v = s.cat.variety(o.varietyId);
      if (v.tier !== "yellow" && s.state.money > o.price * 2.5 && s.findHome(v.id)) s.buyMerchantOffer(i);
    });
  }

  /**
   * Industry template (relative to origin, all facing east):
   *   coop 3×3 · collector · belt · egg packer 2×2 · belt · sink (warehouse 3×3 / shipping dock 2×2)
   */
  buildLine(): boolean {
    const s = this.sim;
    if (!s.isBuildingUnlocked("collector")) return false;
    const useDock = s.isBuildingUnlocked("shipping_dock");
    const sink = useDock ? "shipping_dock" : "warehouse";
    const parts: { type: string; dx: number; dy: number; dir: Dir }[] = [
      { type: "coop", dx: 0, dy: 0, dir: 0 },
      { type: "collector", dx: 3, dy: 1, dir: 0 },
      { type: "conveyor", dx: 4, dy: 1, dir: 0 },
      { type: "egg_packer", dx: 5, dy: 1, dir: 0 },
      { type: "conveyor", dx: 7, dy: 1, dir: 0 },
      { type: sink, dx: 8, dy: 0, dir: 0 },
    ];
    const cost = parts.reduce((a, p) => a + s.cat.building(p.type).cost, 0) + 6 * s.coopPrice("leghorn");
    if (s.state.money < cost + 150) return false;
    const ps = s.map.parcelSize;
    for (const key of s.state.ownedParcels) {
      const [px, py] = key.split(",").map(Number);
      for (let y = py * ps; y < (py + 1) * ps; y++) {
        for (let x = px * ps; x < (px + 1) * ps; x++) {
          // collector adjacency is only checkable once the coop exists → check tiles via a dry run
          const okAll = parts.every((p) => p.type === "collector" || s.canPlace(p.type, x + p.dx, y + p.dy, true).ok);
          const colFree = s.canPlace("conveyor", x + 3, y + 1, true).ok; // same footprint as the collector
          if (!okAll || !colFree) continue;
          for (const p of parts) {
            const r = s.build(p.type, x + p.dx, y + p.dy, p.dir);
            if (!this.note(r)) throw new Error(`line build failed at ${p.type}: ${!r.ok && r.error}`);
          }
          const coop = s.buildingAt(x, y)!;
          // mixed coops (ducks) would jam the egg packer: filter the collector to hen eggs
          const col = s.buildingAt(x + 3, y + 1)!;
          s.setFilter(col.id, "egg");
          for (let i = 0; i < 6; i++) s.buyFromCoop("leghorn", coop.id);
          this.lines++;
          return true;
        }
      }
    }
    return this.buyCheapestParcel();
  }

  /** Upgrade warehouse sinks to shipping docks once unlocked. */
  upgradeSinks() {
    const s = this.sim;
    if (!s.isBuildingUnlocked("shipping_dock")) return;
    for (const b of Object.values(s.state.buildings) as BuildingInstance[]) {
      if (b.type !== "warehouse") continue;
      const left = s.buildingAt(b.x - 1, b.y + 1);
      if (!left || left.type !== "conveyor") continue;
      if (s.state.money < s.cat.building("shipping_dock").cost + 200) return;
      const { x, y } = b;
      s.demolish(b.id);
      this.note(s.build("shipping_dock", x, y + 1 - 1, 0));
    }
  }

  act(sec: number) {
    if (sec % this.st.collectEvery === 0) this.collectAndSell();
    if (sec % 10 !== 0) return;
    this.research();
    if (this.st.industry) {
      // storage first: a full shed stops manual collection of every non-line enclosure
      const s = this.sim;
      if (s.inventoryUsed() > s.inventoryCapacity() * 0.8 && s.state.money > s.cat.building("warehouse").cost + 120) {
        const spot = this.findSpot("warehouse");
        if (spot) this.note(s.build("warehouse", spot.x, spot.y));
      }
      this.upgradeSinks();
      if (this.lines < 1 + Math.floor(this.sim.state.ownedParcels.length * 1.5)) this.buildLine();
    }
    if (this.st.expand) this.expandHerd();
    if (this.st.breed) this.breed();
  }
}

// ───────────────────────────── run ─────────────────────────────

interface DayRow {
  day: number;
  money: number;
  netWorth: number;
  earnedToday: number;
  animals: number;
  buildings: number;
  parcels: number;
  discovered: number;
  research: number;
}

function netWorth(sim: Sim) {
  let w = sim.state.money;
  for (const a of Object.values(sim.state.animals)) w += sim.animalSellPrice(a);
  for (const [item, q] of Object.entries(sim.state.inventory)) w += sim.price(item) * q * 0.8;
  for (const b of Object.values(sim.state.buildings)) w += sim.def(b).cost * 0.5;
  return Math.round(w);
}

function runOne(st: Strategy, seed: number) {
  const sim = Sim.newGame(cat, seed);
  sim.skipTutorial(); // tutorial rewards would otherwise distort early-game numbers
  const bot = new Bot(sim, st);
  const secPerDay = sim.ticksPerDay / sim.tps;
  const rows: DayRow[] = [];
  let lastEarned = 0;
  const t0 = performance.now();
  for (let sec = 1; sec <= DAYS * secPerDay; sec++) {
    sim.tick(sim.tps);
    bot.act(sec);
    if (sec % secPerDay === 0) {
      const enc = sim.state.encyclopedia;
      rows.push({
        day: sec / secPerDay,
        money: Math.round(sim.state.money),
        netWorth: netWorth(sim),
        earnedToday: Math.round(sim.state.stats.totalEarned - lastEarned),
        animals: Object.keys(sim.state.animals).length,
        buildings: Object.keys(sim.state.buildings).length,
        parcels: sim.state.ownedParcels.length,
        discovered: Object.values(enc).filter((e) => e.discovered).length,
        research: sim.state.research.length,
      });
      lastEarned = sim.state.stats.totalEarned;
    }
  }
  const ms = performance.now() - t0;
  if (args.includes("--diag")) {
    const byType: Record<string, Record<string, number>> = {};
    for (const b of Object.values(sim.state.buildings)) ((byType[b.type] ??= {})[b.status] = (byType[b.type]?.[b.status] ?? 0) + 1);
    const byVar: Record<string, number> = {};
    for (const a of Object.values(sim.state.animals)) byVar[a.varietyId] = (byVar[a.varietyId] ?? 0) + 1;
    console.error(JSON.stringify({ strategy: st.id, seed, money: Math.round(sim.state.money), parcels: sim.state.ownedParcels.length, lines: bot.lines, byType, byVar, inv: sim.state.inventory, fails: bot.failures, sold: sim.state.stats.itemsSold }, null, 1));
  }
  const firstTier: Record<string, number | null> = {};
  for (const tier of RARITY_TIERS) {
    let best: number | null = null;
    for (const [id, e] of Object.entries(sim.state.encyclopedia)) {
      if (!e.discovered || cat.variety(id).tier !== tier) continue;
      const d = e.firstDiscoveryTick / sim.ticksPerDay;
      if (best === null || d < best) best = d;
    }
    firstTier[tier] = best === null ? null : Math.round(best * 10) / 10;
  }
  const researchDay: Record<string, number> = {};
  for (const [k, v] of Object.entries(sim.state.stats.milestones)) researchDay[k] = Math.round((v / sim.ticksPerDay) * 10) / 10;
  return {
    strategy: st.id,
    seed,
    rows,
    final: rows[rows.length - 1],
    firstTier,
    milestones: researchDay,
    researched: sim.state.research,
    breedings: sim.state.stats.breedings,
    mutations: sim.state.stats.mutations,
    aid: sim.state.stats.aidCount,
    orders: sim.state.stats.ordersDone,
    lines: bot.lines,
    failures: bot.failures,
    itemsSold: sim.state.stats.itemsSold,
    msPerDay: Math.round((ms / DAYS) * 100) / 100,
    rarest: sim.rarestOwned()?.id ?? null,
  };
}

// ───────────────────────────── analytic mutation table ─────────────────────────────

function mutationTable() {
  const pity = cat.balance.breeding;
  const rows: string[] = [];
  for (const v of [...cat.varieties.values()].sort((a, b) => a.rank - b.rank)) {
    for (const src of v.mutationSources) {
      const p = mutationOdds(cat, src.a, src.b).find((o) => o.variety.id === v.id)!.chance;
      // expected breedings to first success with pity (each fail +perFail, capped)
      let surv = 1;
      let exp = 0;
      let p50 = 0;
      for (let n = 1; n < 200000; n++) {
        const pn = Math.min(0.5, p * Math.min(pity.pityCap, 1 + (n - 1) * pity.pityPerFail));
        exp += surv;
        surv *= 1 - pn;
        if (!p50 && surv <= 0.5) p50 = n;
        if (surv < 1e-9) break;
      }
      rows.push(`| ${v.id} | ${v.tier} ${"★".repeat(v.stars)} (rank ${v.rank}) | ${src.a} × ${src.b} | ${(p * 100).toFixed(2)} % | ${exp.toFixed(0)} | ${p50} |`);
    }
  }
  return rows;
}

// ───────────────────────────── main ─────────────────────────────

const seeds = Array.from({ length: SEEDS }, (_, i) => 1000 + i * 7919);
const ONLY = args.includes("--only") ? args[args.indexOf("--only") + 1].split(",") : null;
if (ONLY) STRATEGIES.splice(0, STRATEGIES.length, ...STRATEGIES.filter((s) => ONLY.includes(s.id)));
const results = STRATEGIES.flatMap((st) => seeds.map((seed) => runOne(st, seed)));

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
const checkpoints = [1, 5, 10, 20, 30, 50, 75, 100, DAYS].filter((d, i, a) => d <= DAYS && a.indexOf(d) === i);

const md: string[] = [];
md.push(`# Balance report`, ``);
md.push(`Generated by \`npm run balance -- --days ${DAYS} --seeds ${SEEDS}\` (deterministic: same args → same report).`);
md.push(`One in-game day = ${cat.balance.dayLengthSeconds} s. Seeds: ${seeds.join(", ")}. Tutorial rewards disabled.`, ``);
md.push(`## Strategies`, ``);
for (const st of STRATEGIES) md.push(`- **${st.id}** — ${st.label}`);
md.push(``, `## Net worth (mean over seeds)`, ``);
md.push(`| day | ${STRATEGIES.map((s) => s.id).join(" | ")} |`, `|---:|${STRATEGIES.map(() => "---:").join("|")}|`);
for (const d of checkpoints) {
  md.push(`| ${d} | ${STRATEGIES.map((st) => fmt(mean(results.filter((r) => r.strategy === st.id).map((r) => r.rows[d - 1].netWorth)))).join(" | ")} |`);
}
md.push(``, `## Earnings per day (mean)`, ``);
md.push(`| day | ${STRATEGIES.map((s) => s.id).join(" | ")} |`, `|---:|${STRATEGIES.map(() => "---:").join("|")}|`);
for (const d of checkpoints) {
  md.push(`| ${d} | ${STRATEGIES.map((st) => fmt(mean(results.filter((r) => r.strategy === st.id).map((r) => r.rows[d - 1].earnedToday)))).join(" | ")} |`);
}
md.push(``, `## End state (day ${DAYS}, mean)`, ``);
md.push(`| strategy | money | animals | buildings | parcels | discovered /${cat.varieties.size} | research | breedings | mutations | orders | aid | ms/day |`);
md.push(`|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|`);
for (const st of STRATEGIES) {
  const rs = results.filter((r) => r.strategy === st.id);
  const f = (k: keyof DayRow) => fmt(mean(rs.map((r) => r.final[k])));
  md.push(
    `| ${st.id} | ${f("money")} | ${f("animals")} | ${f("buildings")} | ${f("parcels")} | ${mean(rs.map((r) => r.final.discovered)).toFixed(1)} | ${f("research")} | ${fmt(mean(rs.map((r) => r.breedings)))} | ${mean(rs.map((r) => r.mutations)).toFixed(1)} | ${mean(rs.map((r) => r.orders)).toFixed(1)} | ${mean(rs.map((r) => r.aid)).toFixed(1)} | ${mean(rs.map((r) => r.msPerDay)).toFixed(2)} |`,
  );
}
md.push(``, `## Unlock / milestone days (per seed)`, ``);
for (const st of STRATEGIES) {
  const rs = results.filter((r) => r.strategy === st.id);
  md.push(`**${st.id}**`, ``);
  md.push(`| seed | first red | first blue | first purple | first parcel | research done (in order) | rarest owned |`);
  md.push(`|---|---:|---:|---:|---:|---|---|`);
  for (const r of rs) {
    md.push(
      `| ${r.seed} | ${r.firstTier.red ?? "—"} | ${r.firstTier.blue ?? "—"} | ${r.firstTier.purple ?? "—"} | ${r.milestones.firstParcel ?? "—"} | ${r.researched.join(", ") || "—"} | ${r.rarest ?? "—"} |`,
    );
  }
  md.push(``);
}
md.push(`## Mutation odds (catalog, research ×1, pity applied)`, ``);
md.push(`Expected breedings = mean number of breedings of that exact pair until the first success, with the pity multiplier (+${cat.balance.breeding.pityPerFail * 100} % per fail, cap ×${cat.balance.breeding.pityCap}).`, ``);
md.push(`| target | rarity | pair | base chance | expected breedings | median |`, `|---|---|---|---:|---:|---:|`);
md.push(...mutationTable());
md.push(``, `## Bot command failures (sum over seeds)`, ``);
for (const st of STRATEGIES) {
  const agg: Record<string, number> = {};
  for (const r of results.filter((x) => x.strategy === st.id)) for (const [k, v] of Object.entries(r.failures)) agg[k] = (agg[k] ?? 0) + v;
  md.push(`- ${st.id}: ${Object.entries(agg).map(([k, v]) => `${k}×${v}`).join(", ") || "none"}`);
}

mkdirSync(join(process.cwd(), "docs"), { recursive: true });
writeFileSync(join(process.cwd(), "docs", "balance-report.md"), md.join("\n") + "\n");
writeFileSync(
  join(process.cwd(), "docs", "balance-report.json"),
  JSON.stringify({ days: DAYS, seeds, results: results.map(({ rows, ...r }) => ({ ...r, daily: rows.filter((x) => checkpoints.includes(x.day)) })) }, null, 1),
);
console.log(md.slice(0, 40).join("\n"));
console.log(`\n… full report: docs/balance-report.md`);
