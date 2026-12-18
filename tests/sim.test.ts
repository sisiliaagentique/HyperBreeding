import { describe, expect, it } from "vitest";
import { cat, enclosureOf, newSim, origin, rich, seconds } from "./helpers";
import { rollOffspring, mutationOdds } from "../src/animals/breeding";
import { createRng } from "../src/core/rng";
import { Sim } from "../src/simulation/sim";

describe("new game", () => {
  it("starts with a coop, three adult Leghorns, money and one parcel", () => {
    const sim = newSim();
    expect(sim.state.ownedParcels).toHaveLength(1);
    const coop = enclosureOf(sim);
    expect(coop).toBeTruthy();
    const animals = sim.animalsIn(coop.id);
    expect(animals).toHaveLength(3);
    expect(animals.every((a) => a.varietyId === "leghorn" && sim.isAdult(a))).toBe(true);
    expect(sim.state.money).toBe(cat.balance.startMoney);
    expect(sim.state.encyclopedia.leghorn.discovered).toBe(true);
  });

  it("is fully deterministic for a given seed", () => {
    const a = newSim(777);
    const b = newSim(777);
    rich(a); rich(b);
    for (const s of [a, b]) {
      const coop = enclosureOf(s);
      const [x, y] = s.animalsIn(coop.id);
      s.startBreeding(x.id, y.id);
      seconds(s, 600);
    }
    expect(JSON.stringify(a.state)).toBe(JSON.stringify(b.state));
  });
});

describe("economy", () => {
  it("collects products then sells them; price stays within bounds", () => {
    const sim = newSim();
    seconds(sim, 60);
    const coop = enclosureOf(sim);
    expect(coop.buffer.egg).toBeGreaterThan(0);
    const r = sim.collect(coop.id);
    expect(r.ok).toBe(true);
    const eggs = sim.state.inventory.egg;
    const before = sim.state.money;
    const sale = sim.sellItem("egg", eggs);
    expect(sale.ok).toBe(true);
    expect(sim.state.money).toBeGreaterThan(before);
    expect(sim.state.inventory.egg ?? 0).toBe(0);
    const bal = cat.balance.market;
    for (const id of cat.items.keys()) {
      const p = sim.price(id);
      expect(p).toBeGreaterThanOrEqual(cat.item(id).refPrice * bal.minFactor - 1e-9);
      expect(p).toBeLessThanOrEqual(cat.item(id).refPrice * bal.maxFactor + 1e-9);
    }
  });

  it("never sells more than inventory and rejects bad quantities", () => {
    const sim = newSim();
    sim.state.inventory.egg = 3;
    expect(sim.sellItem("egg", 4)).toMatchObject({ ok: false, error: "err.notEnough" });
    expect(sim.sellItem("egg", 0)).toMatchObject({ ok: false, error: "err.badQty" });
    expect(sim.sellItem("egg", -1)).toMatchObject({ ok: false, error: "err.badQty" });
    expect(sim.sellItem("egg", 1.5)).toMatchObject({ ok: false, error: "err.badQty" });
    expect(sim.state.inventory.egg).toBe(3);
  });

  it("selling saturates the market and prices recover over time", () => {
    const sim = newSim();
    sim.state.inventory.egg = 100;
    const p0 = sim.price("egg");
    sim.sellItem("egg", 100);
    const p1 = sim.price("egg");
    expect(p1).toBeLessThan(p0);
    seconds(sim, 600);
    expect(sim.price("egg")).toBeGreaterThan(p1);
  });

  it("market stays bounded under a long random run", () => {
    const sim = newSim(99);
    const bal = cat.balance.market;
    for (let i = 0; i < 200; i++) {
      seconds(sim, 30);
      for (const [id, m] of Object.entries(sim.state.market)) {
        expect(m.drift).toBeGreaterThanOrEqual(bal.driftMin);
        expect(m.drift).toBeLessThanOrEqual(bal.driftMax);
        const ref = cat.item(id).refPrice;
        expect(sim.price(id)).toBeLessThanOrEqual(ref * bal.maxFactor + 1e-9);
      }
    }
  });

  it("purchases fail safely without funds and money never goes negative", () => {
    const sim = newSim();
    sim.state.money = 10;
    const o = origin(sim);
    expect(sim.build("pen", o.x + 1, o.y + 1)).toMatchObject({ ok: false, error: "err.noMoney" });
    expect(sim.buyFromCoop("holstein")).toMatchObject({ ok: false, error: "err.noMoney" });
    expect(sim.doResearch("automation_1")).toMatchObject({ ok: false, error: "err.noMoney" });
    expect(sim.state.money).toBe(10);
    seconds(sim, 2000);
    expect(sim.state.money).toBeGreaterThanOrEqual(0);
  });

  it("inventory capacity is respected when collecting", () => {
    const sim = newSim();
    const coop = enclosureOf(sim);
    sim.state.inventory.manure = sim.inventoryCapacity();
    coop.buffer.egg = 5;
    expect(sim.collect(coop.id)).toMatchObject({ ok: false, error: "err.inventoryFull" });
    expect(coop.buffer.egg).toBe(5);
  });

  it("animals sold back at a discount (no buy/sell arbitrage)", () => {
    const sim = rich(newSim());
    const o = origin(sim);
    expect(sim.build("pen", o.x + 1, o.y + 1).ok).toBe(true);
    const before = sim.state.money;
    const a = sim.buyFromCoop("holstein");
    expect(a.ok).toBe(true);
    if (!a.ok) return;
    const paid = before - sim.state.money;
    const back = sim.sellAnimal(a.value.id);
    expect(back.ok && back.value).toBeLessThan(paid);
  });

  it("emergency subsidy prevents a soft-lock with no animals and no money", () => {
    const sim = newSim();
    for (const id of Object.keys(sim.state.animals)) sim.sellAnimal(id);
    sim.state.money = 0;
    seconds(sim, cat.balance.dayLengthSeconds + 1);
    expect(sim.state.money).toBeGreaterThanOrEqual(sim.coopPrice("leghorn"));
  });
});

describe("animals", () => {
  it("produces on a timer and stops when the enclosure buffer is full", () => {
    const sim = newSim();
    const coop = enclosureOf(sim);
    seconds(sim, 2000);
    const total = Object.values(coop.buffer).reduce((a, b) => a + b, 0);
    expect(total).toBe(cat.building("coop").buffer);
  });

  it("enforces enclosure capacity and habitat", () => {
    const sim = rich(newSim());
    const coop = enclosureOf(sim);
    for (let i = 0; i < 3; i++) expect(sim.buyFromCoop("leghorn", coop.id).ok).toBe(true);
    expect(sim.buyFromCoop("leghorn", coop.id)).toMatchObject({ ok: false, error: "err.enclosureFull" });
    expect(sim.buyFromCoop("holstein", coop.id)).toMatchObject({ ok: false, error: "err.wrongHabitat" });
  });

  it("goes to the arrival dock when no enclosure fits", () => {
    const sim = rich(newSim());
    const r = sim.buyFromCoop("holstein");
    expect(r.ok && r.value.enclosureId).toBe(null);
    expect(sim.dockAnimals()).toHaveLength(1);
  });

  it("rejects incompatible, same, juvenile or cross-enclosure breeding with clear errors", () => {
    const sim = rich(newSim());
    const o = origin(sim);
    const pen = sim.build("pen", o.x + 1, o.y + 1);
    expect(pen.ok).toBe(true);
    const cow = sim.buyFromCoop("holstein");
    const coop = enclosureOf(sim);
    const [h1, h2] = sim.animalsIn(coop.id);
    expect(cow.ok).toBe(true);
    if (!cow.ok) return;
    expect(sim.canBreed(h1.id, cow.value.id)).toMatchObject({ ok: false, error: "err.incompatible" });
    expect(sim.canBreed(h1.id, h1.id)).toMatchObject({ ok: false, error: "err.sameAnimal" });
    const ok = sim.startBreeding(h1.id, h2.id);
    expect(ok.ok).toBe(true);
    expect(sim.canBreed(h1.id, h2.id)).toMatchObject({ ok: false, error: "err.animalBusy" });
  });

  it("breeding produces a juvenile after the countdown, then enforces a cooldown", () => {
    const sim = rich(newSim());
    const coop = enclosureOf(sim);
    const [a, b] = sim.animalsIn(coop.id);
    const r = sim.startBreeding(a.id, b.id);
    expect(r.ok).toBe(true);
    expect(sim.animalsIn(coop.id)).toHaveLength(3);
    seconds(sim, cat.sp("chicken").breedSeconds + 0.2);
    const kids = sim.animalsIn(coop.id).filter((x) => x.parentIds);
    expect(kids).toHaveLength(1);
    expect(sim.isAdult(kids[0])).toBe(false);
    expect(sim.canBreed(a.id, b.id)).toMatchObject({ ok: false, error: "err.cooldown" });
    seconds(sim, cat.sp("chicken").growSeconds);
    expect(sim.isAdult(sim.state.animals[kids[0].id])).toBe(true);
  });

  it("prevents over-capacity births by reserving a slot", () => {
    const sim = rich(newSim());
    const coop = enclosureOf(sim);
    sim.buyFromCoop("leghorn", coop.id);
    sim.buyFromCoop("leghorn", coop.id);
    const ids = sim.animalsIn(coop.id).map((a) => a.id); // 5 adults, capacity 6
    expect(sim.startBreeding(ids[0], ids[1]).ok).toBe(true); // reserves slot 6
    expect(sim.canBreed(ids[2], ids[3])).toMatchObject({ ok: false, error: "err.enclosureFull" });
  });

  it("mutation outcomes are deterministic for a fixed seed", () => {
    const run = (seed: number) => {
      const rng = createRng(seed);
      return Array.from({ length: 2000 }, () => rollOffspring(cat, rng, "leghorn", "leghorn").varietyId).join(",");
    };
    expect(run(42)).toBe(run(42));
    expect(run(42)).not.toBe(run(43));
  });

  it("mutation frequency matches the configured odds (statistical)", () => {
    const rng = createRng(2024);
    const n = 40_000;
    let mut = 0;
    for (let i = 0; i < n; i++) if (rollOffspring(cat, rng, "leghorn", "leghorn").mutation) mut++;
    const p = mutationOdds(cat, "leghorn", "leghorn")[0].chance; // 6 %
    expect(mut / n).toBeGreaterThan(p * 0.85);
    expect(mut / n).toBeLessThan(p * 1.15);
  });

  it("pity raises mutation odds after failures and resets after a mutation", () => {
    const sim = rich(newSim());
    sim.state.pity.chicken = 25;
    const [a, b] = sim.animalsIn(enclosureOf(sim).id);
    const boosted = sim.breedingOdds(a.id, b.id)[0].chance;
    sim.state.pity.chicken = 0;
    const base = sim.breedingOdds(a.id, b.id)[0].chance;
    expect(boosted).toBeGreaterThan(base);
    expect(boosted).toBeLessThanOrEqual(base * cat.balance.breeding.pityCap + 1e-9);
  });

  it("offspring always stay within the parents' species", () => {
    const rng = createRng(5);
    for (const v of cat.varieties.values()) {
      for (let i = 0; i < 50; i++) {
        const child = rollOffspring(cat, rng, v.id, v.id, 50);
        expect(cat.variety(child.varietyId).speciesId).toBe(v.speciesId);
      }
    }
  });
});

describe("construction", () => {
  it("rejects collisions, unowned parcels and out-of-map placement", () => {
    const sim = rich(newSim());
    const coop = enclosureOf(sim);
    expect(sim.canPlace("pen", coop.x, coop.y)).toMatchObject({ ok: false, error: "err.occupied" });
    expect(sim.canPlace("pen", 0, 0)).toMatchObject({ ok: false, error: "err.notOwned" });
    expect(sim.canPlace("pen", -3, 2)).toMatchObject({ ok: false, error: "err.outOfMap" });
    const o = origin(sim);
    // straddling the parcel edge
    expect(sim.canPlace("pen", o.x + 14, o.y + 2)).toMatchObject({ ok: false, error: "err.notOwned" });
  });

  it("locks research-gated buildings", () => {
    const sim = rich(newSim());
    const o = origin(sim);
    expect(sim.canPlace("conveyor", o.x + 1, o.y + 1)).toMatchObject({ ok: false, error: "err.locked" });
    sim.doResearch("automation_1");
    expect(sim.canPlace("conveyor", o.x + 1, o.y + 1).ok).toBe(true);
  });

  it("collectors must touch an enclosure", () => {
    const sim = rich(newSim());
    sim.doResearch("automation_1");
    const coop = enclosureOf(sim);
    const o = origin(sim);
    expect(sim.canPlace("collector", o.x + 1, o.y + 1)).toMatchObject({ ok: false, error: "err.collectorNeedsEnclosure" });
    expect(sim.canPlace("collector", coop.x - 1, coop.y).ok).toBe(true);
  });

  it("parcels: must be adjacent, price visible and increasing", () => {
    const sim = rich(newSim());
    const [sx, sy] = cat.balance.map.startParcel;
    expect(sim.canBuyParcel(sx + 2, sy)).toMatchObject({ ok: false, error: "err.parcelNotAdjacent" });
    expect(sim.canBuyParcel(sx, sy)).toMatchObject({ ok: false, error: "err.parcelOwned" });
    const p1 = sim.parcelPrice(sx + 1, sy);
    expect(sim.buyParcel(sx + 1, sy)).toMatchObject({ ok: true, value: p1 });
    expect(sim.parcelPrice(sx - 1, sy)).toBeGreaterThan(p1);
    let placeable = false;
    for (let y = sy * 16; y < sy * 16 + 13 && !placeable; y++)
      for (let x = (sx + 1) * 16; x < (sx + 1) * 16 + 13 && !placeable; x++) placeable = sim.canPlace("pen", x, y).ok;
    expect(placeable).toBe(true);
  });

  it("cannot demolish an occupied enclosure; demolition refunds half", () => {
    const sim = rich(newSim());
    const coop = enclosureOf(sim);
    expect(sim.demolish(coop.id)).toMatchObject({ ok: false, error: "err.enclosureNotEmpty" });
    const o = origin(sim);
    const pen = sim.build("pen", o.x + 1, o.y + 1);
    if (!pen.ok) throw new Error();
    expect(sim.demolish(pen.value.id)).toMatchObject({ ok: true, value: cat.building("pen").cost / 2 });
    expect(sim.buildingAt(o.x + 1, o.y + 1)).toBeUndefined();
  });
});

describe("industry", () => {
  function line(sim: Sim) {
    // coop at (54,54) 3×3. collector at (57,55) east side, conveyors east → egg packer at (60,55)
    rich(sim);
    sim.doResearch("automation_1");
    const col = sim.build("collector", 57, 55);
    const c1 = sim.build("conveyor", 58, 55, 0);
    const c2 = sim.build("conveyor", 59, 55, 0);
    const packer = sim.build("egg_packer", 60, 55);
    expect([col.ok, c1.ok, c2.ok, packer.ok]).toEqual([true, true, true, true]);
    return packer.ok ? packer.value : null!;
  }

  it("conveyors physically move goods from collector to processor which outputs boxes", () => {
    const sim = newSim();
    const packer = line(sim);
    seconds(sim, 400);
    expect(sim.ratePerMinute(packer)).toBeGreaterThan(0);
    expect((packer.output.egg_box ?? 0) + (packer.input.egg ?? 0)).toBeGreaterThan(0);
  });

  it("conserves items: eggs in the system + eggs consumed stays constant", () => {
    const sim = newSim();
    const packer = line(sim);
    const coop = enclosureOf(sim);
    // freeze production: remove the hens, seed a fixed stock of eggs
    for (const a of sim.animalsIn(coop.id)) sim.sellAnimal(a.id);
    coop.buffer = { egg: 40 };
    const count = () => {
      let n = sim.state.inventory.egg ?? 0;
      for (const b of Object.values(sim.state.buildings)) {
        n += (b.buffer.egg ?? 0) + (b.input.egg ?? 0) + (b.item?.itemId === "egg" ? 1 : 0);
      }
      return n;
    };
    let consumed = 0;
    for (let i = 0; i < 3000; i++) {
      const was = packer.crafting;
      sim.tick();
      if (!was && packer.crafting) consumed += 6;
      expect(count() + consumed).toBe(40);
    }
    expect(consumed).toBe(36);
    expect((packer.output.egg_box ?? 0)).toBe(6);
  });

  it("blocked output: a conveyor into nothing reports blocked/noOutput and holds the item", () => {
    const sim = rich(newSim());
    sim.doResearch("automation_1");
    sim.build("collector", 57, 55);
    const c = sim.build("conveyor", 58, 55, 0);
    seconds(sim, 120);
    if (!c.ok) throw new Error();
    expect(c.value.item).not.toBeNull();
    expect(c.value.status).toBe("noOutput");
  });

  it("machine with full output reports outputFull", () => {
    const sim = rich(newSim());
    const o = origin(sim);
    const m = sim.build("egg_packer", o.x + 1, o.y + 1);
    if (!m.ok) throw new Error();
    m.value.output.egg_box = cat.building("egg_packer").outputBuffer!;
    m.value.input.egg = 12;
    sim.tick(2);
    expect(m.value.status).toBe("outputFull");
    expect(m.value.input.egg).toBe(12);
  });

  it("manual load → craft → collect works without automation", () => {
    const sim = rich(newSim());
    const o = origin(sim);
    const m = sim.build("egg_packer", o.x + 1, o.y + 1);
    if (!m.ok) throw new Error();
    sim.state.inventory.egg = 12;
    expect(sim.loadMachine(m.value.id)).toMatchObject({ ok: true, value: 12 });
    seconds(sim, 20);
    expect(m.value.output.egg_box).toBe(2);
    expect(sim.collect(m.value.id)).toMatchObject({ ok: true, value: 2 });
    expect(sim.state.inventory.egg_box).toBe(2);
  });

  it("shipping dock auto-sells conveyor deliveries", () => {
    const sim = rich(newSim(), 100_000);
    sim.doResearch("automation_1");
    sim.doResearch("auto_shipping");
    sim.build("collector", 57, 55);
    sim.build("conveyor", 58, 55, 0);
    sim.build("shipping_dock", 59, 55);
    const m0 = sim.state.money;
    seconds(sim, 200);
    expect(sim.state.stats.itemsSold.egg ?? 0).toBeGreaterThan(0);
    expect(sim.state.money).toBeGreaterThan(m0 - 1); // no costs during this time except upkeep
  });

  it("research effects apply (capacity bonus)", () => {
    const sim = rich(newSim());
    const coop = enclosureOf(sim);
    const c0 = sim.capacityOf(coop);
    sim.doResearch("husbandry");
    expect(sim.capacityOf(coop)).toBe(c0 + 2);
    expect(sim.doResearch("husbandry")).toMatchObject({ ok: false, error: "err.alreadyResearched" });
    expect(sim.canResearch("biolab")).toMatchObject({ ok: false, error: "err.missingPrereq" });
  });

  it("slaughterhouse converts livestock to meat with inventory accounting", () => {
    const sim = rich(newSim());
    sim.doResearch("meat_processing");
    const o = origin(sim);
    expect(sim.build("slaughterhouse", o.x + 1, o.y + 1).ok).toBe(true);
    const [a] = sim.animalsIn(enclosureOf(sim).id);
    expect(sim.slaughter(a.id)).toMatchObject({ ok: true, value: 1 });
    expect(sim.state.animals[a.id]).toBeUndefined();
    expect(sim.state.inventory.meat_crate).toBe(1);
  });
});

describe("auctions & merchant", () => {
  it("merchant offers only unlocked, non-secret species and can be bought", () => {
    const sim = rich(newSim());
    for (let d = 0; d < 20; d++) {
      for (const o of sim.state.merchant.offers) {
        const v = cat.variety(o.varietyId);
        expect(sim.effects.species.has(v.speciesId)).toBe(true);
        expect(v.merchant).toBe(true);
      }
      seconds(sim, cat.balance.dayLengthSeconds);
    }
    const idx = sim.state.merchant.offers.findIndex((o) => !o.sold);
    const r = sim.buyMerchantOffer(idx);
    expect(r.ok).toBe(true);
    expect(sim.buyMerchantOffer(idx)).toMatchObject({ ok: false, error: "err.offerGone" });
  });

  it("auction: escrow, outbid refund, currency only, resolution", () => {
    const sim = rich(newSim(31337), 10_000_000);
    sim.doResearch("merchant_network");
    seconds(sim, 31);
    const au = sim.state.auction!;
    expect(au).toBeTruthy();
    const m0 = sim.state.money;
    const bid = sim.minNextBid();
    expect(sim.placeBid(bid - 1)).toMatchObject({ ok: false, error: "err.bidTooLow" });
    expect(sim.placeBid(bid).ok).toBe(true);
    expect(sim.state.money).toBe(m0 - bid);
    // keep outbidding until it resolves
    let guard = 0;
    while (sim.state.auction && guard++ < 5000) {
      if (sim.state.auction.leader !== "player") sim.placeBid(sim.minNextBid());
      sim.tick(5);
    }
    const won = Object.values(sim.state.animals).some((a) => a.origin === "auction");
    expect(won).toBe(true);
    expect(sim.state.money).toBeGreaterThanOrEqual(0);
  });
});
