import { describe, expect, it } from "vitest";
import { cat, enclosureOf, newSim, origin, rich, seconds } from "./helpers";

/** Content added in 0.2.0: ducks, goats, alpacas, lumen larvae and their chains. */
describe("content 0.2", () => {
  it("catalog: every new species has varieties, a sprite family and sellable products", () => {
    for (const sp of ["duck", "goat", "alpaca", "lumen"]) {
      const s = cat.species.get(sp)!;
      const vs = [...cat.varieties.values()].filter((v) => v.speciesId === sp);
      expect(vs.length).toBeGreaterThanOrEqual(4);
      for (const p of s.products) expect(cat.items.get(p.itemId)!.refPrice).toBeGreaterThan(0);
    }
    // every recipe input/output exists
    for (const r of cat.recipes.values()) for (const io of [...r.inputs, ...r.outputs]) expect(cat.items.get(io.itemId)).toBeDefined();
  });

  it("ducks share the coop with hens and lay duck eggs + down", () => {
    const sim = rich(newSim());
    const r = sim.buyFromCoop("pekin");
    expect(r.ok).toBe(true);
    const coop = enclosureOf(sim);
    const duck = Object.values(sim.state.animals).find((a) => a.varietyId === "pekin")!;
    expect(duck.enclosureId).toBe(coop.id);
    seconds(sim, 160);
    expect(coop.buffer.duck_egg ?? 0).toBeGreaterThan(0);
    expect(coop.buffer.down ?? 0).toBeGreaterThan(0);
  });

  it("goat milk → goat cheese in the dairy", () => {
    const sim = rich(newSim());
    sim.doResearch("dairy_processing");
    const o = origin(sim);
    const m = sim.build("dairy", o.x + 1, o.y + 4);
    if (!m.ok) throw new Error(m.error);
    expect(sim.setRecipe(m.value.id, "goat_cheese").ok).toBe(true);
    sim.state.inventory.goat_milk = 6;
    expect(sim.loadMachine(m.value.id)).toMatchObject({ ok: true });
    seconds(sim, 40);
    expect(m.value.output.goat_cheese ?? 0).toBe(2);
  });

  it("down workshop: down + textile → quilt, gated by research", () => {
    const sim = rich(newSim());
    const o = origin(sim);
    expect(sim.build("down_workshop", o.x + 1, o.y + 4)).toMatchObject({ ok: false });
    sim.doResearch("textile");
    sim.doResearch("down_processing");
    const m = sim.build("down_workshop", o.x + 1, o.y + 4);
    if (!m.ok) throw new Error(m.error);
    sim.state.inventory.down = 4;
    sim.state.inventory.textile = 1;
    sim.loadMachine(m.value.id);
    seconds(sim, 20);
    expect(m.value.output.quilt).toBe(1);
    expect(cat.items.get("quilt")!.refPrice).toBeGreaterThan(4 * cat.items.get("down")!.refPrice + cat.items.get("textile")!.refPrice);
  });

  it("lumen larvae are locked until sericulture is researched", () => {
    const sim = rich(newSim());
    expect(sim.effects.species.has("lumen")).toBe(false);
    const done = (id: string): void => {
      if (sim.state.research.includes(id)) return;
      for (const pre of cat.research.get(id)!.prerequisites) done(pre);
      expect(sim.doResearch(id).ok).toBe(true);
    };
    done("sericulture");
    expect(sim.effects.species.has("lumen")).toBe(true);
    expect(sim.effects.species.has("alpaca")).toBe(true);
  });

  it("secret variety chevre_eclipse is never offered by the merchant", () => {
    const sim = rich(newSim());
    for (let i = 0; i < 30; i++) {
      seconds(sim, 120);
      for (const o of sim.state.merchant.offers) expect(cat.varieties.get(o.varietyId)!.secret).toBe(false);
    }
  });

  it("collector filter: only the chosen product goes down the belt, the rest stays in the coop", () => {
    const sim = rich(newSim());
    sim.doResearch("automation_1");
    sim.buyFromCoop("pekin");
    sim.buyFromCoop("pekin");
    const col = sim.build("collector", 57, 55);
    if (!col.ok) throw new Error(col.error);
    expect(sim.collectorSources(col.value)).toEqual(expect.arrayContaining(["egg", "duck_egg", "down"]));
    expect(sim.setFilter(col.value.id, "egg").ok).toBe(true);
    expect(sim.setFilter(col.value.id, "nope").ok).toBe(false);
    seconds(sim, 200);
    const coop = enclosureOf(sim);
    expect(col.value.buffer.duck_egg ?? 0).toBe(0);
    expect(col.value.buffer.down ?? 0).toBe(0);
    expect(col.value.buffer.egg ?? 0).toBeGreaterThan(0);
    expect((coop.buffer.duck_egg ?? 0) + (coop.buffer.down ?? 0)).toBeGreaterThan(0);
  });
});

/** Content added in 0.4.0: 15 more species, their products and processing. */
describe("content 0.4", () => {
  const NEW = ["turkey", "goose", "quail", "guineafowl", "rabbit", "donkey", "horse", "buffalo", "yak", "emu", "peafowl", "reindeer", "voltortue", "meduson", "salamandre"];
  const HABITAT_BUILDING: Record<string, string> = { coop: "coop", pen: "pen", exotic: "exotic", lab: "lab" };

  const researchAll = (sim: ReturnType<typeof newSim>, id: string): void => {
    if (sim.state.research.includes(id)) return;
    for (const pre of cat.research.get(id)!.prerequisites) researchAll(sim, pre);
    expect(sim.doResearch(id).ok).toBe(true);
  };

  it("catalog: each 0.4 species with a sprite template, an entry variety and priced products", async () => {
    const { TEMPLATES } = await import("../tools/art/animals");
    expect(cat.species.size).toBeGreaterThanOrEqual(27);
    for (const sp of NEW) {
      const s = cat.species.get(sp)!;
      expect(s, sp).toBeDefined();
      expect(TEMPLATES[s.visualFamily], s.visualFamily).toBeDefined();
      const vs = [...cat.varieties.values()].filter((v) => v.speciesId === sp);
      expect(vs.length).toBeGreaterThanOrEqual(3);
      // at least one variety the merchant can sell, so the species is obtainable
      expect(vs.some((v) => v.merchant && !v.secret)).toBe(true);
      for (const p of s.products) expect(cat.items.get(p.itemId)!.refPrice).toBeGreaterThan(0);
    }
  });

  it("every new species produces its products in its own habitat", () => {
    const sim = rich(newSim());
    for (const r of ["exotic_fauna", "aviary", "tundra", "bioengineering"]) researchAll(sim, r);
    const o = origin(sim);
    const spots: Record<string, [number, number]> = { pen: [o.x + 1, o.y + 1], exotic: [o.x + 8, o.y + 1], lab: [o.x + 1, o.y + 8] };
    const encl: Record<string, string> = { coop: enclosureOf(sim).id };
    for (const [hab, [x, y]] of Object.entries(spots)) {
      const b = sim.build(HABITAT_BUILDING[hab], x, y);
      if (!b.ok) throw new Error(`${hab}: ${b.error}`);
      encl[hab] = b.value.id;
    }
    for (const sp of NEW) {
      const s = cat.species.get(sp)!;
      const v = [...cat.varieties.values()].find((x) => x.speciesId === sp && x.merchant)!;
      const b = sim.state.buildings[encl[s.habitat]];
      for (const k of Object.keys(b.buffer)) delete b.buffer[k];
      for (const a of Object.values(sim.state.animals)) if (a.enclosureId === b.id) delete sim.state.animals[a.id];
      (sim as unknown as { addAnimal: (...a: unknown[]) => unknown }).addAnimal(v.id, b.id, "coop", null, true);
      seconds(sim, Math.max(...s.products.map((p) => p.seconds)) * 2 + 5);
      for (const p of s.products) expect(b.buffer[p.itemId] ?? 0, `${sp} → ${p.itemId}`).toBeGreaterThan(0);
    }
  });

  it("research gates: farm species are free, exotic and lab ones need research", () => {
    const sim = rich(newSim());
    for (const sp of ["turkey", "goose", "quail", "guineafowl", "rabbit", "donkey", "horse", "buffalo"]) expect(sim.effects.species.has(sp), sp).toBe(true);
    for (const sp of ["yak", "emu", "peafowl", "reindeer", "voltortue", "meduson", "salamandre"]) expect(sim.effects.species.has(sp), sp).toBe(false);
    researchAll(sim, "aviary");
    expect(sim.effects.species.has("emu") && sim.effects.species.has("peafowl")).toBe(true);
    researchAll(sim, "tundra");
    expect(sim.effects.species.has("yak") && sim.effects.species.has("reindeer")).toBe(true);
    researchAll(sim, "bioengineering");
    for (const sp of ["voltortue", "meduson", "salamandre"]) expect(sim.effects.species.has(sp)).toBe(true);
  });

  it("new recipes add value over selling their inputs raw", () => {
    for (const id of ["pack_quail_eggs", "mozzarella", "donkey_soap", "spin_angora", "spin_yak"]) {
      const r = cat.recipes.get(id)!;
      const value = (io: { itemId: string; qty: number }[]) => io.reduce((s, x) => s + cat.items.get(x.itemId)!.refPrice * x.qty, 0);
      expect(value(r.outputs), id).toBeGreaterThan(value(r.inputs));
      expect([...cat.buildings.values()].some((b) => b.recipes?.includes(id)), `${id} has a machine`).toBe(true);
    }
  });

  it("buffalo milk → mozzarella in the dairy", () => {
    const sim = rich(newSim());
    sim.doResearch("dairy_processing");
    const o = origin(sim);
    const m = sim.build("dairy", o.x + 1, o.y + 4);
    if (!m.ok) throw new Error(m.error);
    expect(sim.setRecipe(m.value.id, "mozzarella").ok).toBe(true);
    sim.state.inventory.buffalo_milk = 6;
    sim.loadMachine(m.value.id);
    seconds(sim, 40);
    expect(m.value.output.mozzarella ?? 0).toBe(2);
  });

  it("merchant leans towards species already on the farm", () => {
    const sim = rich(newSim(7));
    // start farm = hens only; 20 farm species are unlocked
    expect(sim.ownedSpecies()).toEqual(new Set(["chicken"]));
    let chicken = 0;
    let total = 0;
    for (let i = 0; i < 200; i++) {
      sim.refreshMerchant();
      for (const o of sim.state.merchant.offers) {
        total++;
        if (cat.speciesOf(o.varietyId).id === "chicken") chicken++;
      }
    }
    // uniform pick would give ≈1/20 hens; the 50 % lean gives well over a third
    expect(chicken / total).toBeGreaterThan(0.35);
    expect(chicken / total).toBeLessThan(0.8);
  });
});

describe("sell all (0.5)", () => {
  it("sells every stored resource and matches the quote", () => {
    const sim = newSim();
    sim.state.inventory.egg = 30;
    sim.state.inventory.wool = 4;
    const q = sim.sellAllQuote();
    expect(q.items).toBe(34);
    const before = sim.state.money;
    const r = sim.sellAll();
    if (!r.ok) throw new Error(r.error);
    expect(r.value.items).toBe(34);
    expect(r.value.revenue).toBeGreaterThan(0);
    expect(Math.abs(r.value.revenue - q.revenue)).toBeLessThanOrEqual(2);
    expect(sim.state.money - before).toBe(r.value.revenue);
    expect(Object.keys(sim.state.inventory).length).toBe(0);
    expect(sim.sellAll().ok).toBe(false);
  });
});

describe("content 0.6", () => {
  const NEW = ["pigeon", "pheasant", "guineapig", "snail", "silkworm", "bee", "cricket", "llama", "dromedary", "zebu", "reddeer", "boar", "mouflon", "muskox", "moose", "rhea", "vicuna", "crocodile", "lumicorne", "nuagelle", "mycelien"];
  const researchAll = (sim: ReturnType<typeof newSim>, id: string): void => {
    if (sim.state.research.includes(id)) return;
    for (const pre of cat.research.get(id)!.prerequisites) researchAll(sim, pre);
    expect(sim.doResearch(id).ok).toBe(true);
  };

  it("catalog: 48+ species; each new one has a sprite, a chained variety line and priced products with an icon", async () => {
    const { TEMPLATES } = await import("../tools/art/animals");
    const { ITEM_ICONS_4 } = await import("../tools/art/items4");
    expect(cat.species.size).toBeGreaterThanOrEqual(48);
    for (const sp of NEW) {
      const s = cat.species.get(sp)!;
      expect(s, sp).toBeDefined();
      expect(TEMPLATES[s.visualFamily], s.visualFamily).toBeDefined();
      const vs = [...cat.varieties.values()].filter((v) => v.speciesId === sp);
      expect(vs.length).toBeGreaterThanOrEqual(3);
      expect(vs.some((v) => v.merchant && !v.secret)).toBe(true);
      // every variety but the entry one can be bred from the previous one
      expect(vs.filter((v) => v.mutationSources.length > 0).length).toBe(vs.length - 1);
      expect(vs.some((v) => v.tier === "blue")).toBe(true);
      for (const p of s.products) expect(cat.items.get(p.itemId)!.refPrice).toBeGreaterThan(0);
    }
    for (const id of Object.keys(ITEM_ICONS_4)) expect(cat.items.get(id), id).toBeDefined();
  });

  it("every new species produces its products in its own habitat", () => {
    const sim = rich(newSim());
    for (const r of ["exotic_fauna", "biolab", "microlivestock", "andes", "tropics", "tundra", "bioengineering_2"]) researchAll(sim, r);
    const o = origin(sim);
    const spots: Record<string, [number, number]> = { pen: [o.x + 1, o.y + 1], exotic: [o.x + 8, o.y + 1], lab: [o.x + 1, o.y + 8] };
    const encl: Record<string, string> = { coop: enclosureOf(sim).id };
    for (const [hab, [x, y]] of Object.entries(spots)) {
      const b = sim.build(hab, x, y);
      if (!b.ok) throw new Error(`${hab}: ${b.error}`);
      encl[hab] = b.value.id;
    }
    for (const sp of NEW) {
      const s = cat.species.get(sp)!;
      expect(sim.effects.species.has(sp), `${sp} unlocked`).toBe(true);
      const v = [...cat.varieties.values()].find((x) => x.speciesId === sp && x.merchant)!;
      const b = sim.state.buildings[encl[s.habitat]];
      for (const k of Object.keys(b.buffer)) delete b.buffer[k];
      for (const a of Object.values(sim.state.animals)) if (a.enclosureId === b.id) delete sim.state.animals[a.id];
      (sim as unknown as { addAnimal: (...a: unknown[]) => unknown }).addAnimal(v.id, b.id, "coop", null, true);
      seconds(sim, Math.max(...s.products.map((p) => p.seconds)) * 2 + 5);
      for (const p of s.products) expect(b.buffer[p.itemId] ?? 0, `${sp} → ${p.itemId}`).toBeGreaterThan(0);
    }
  });

  it("research gates the exotic and lab species, farm ones are free", () => {
    const sim = rich(newSim());
    for (const sp of ["pigeon", "pheasant", "guineapig", "llama", "zebu", "reddeer", "boar", "mouflon"]) expect(sim.effects.species.has(sp), sp).toBe(true);
    for (const sp of ["snail", "bee", "dromedary", "muskox", "moose", "vicuna", "crocodile", "lumicorne"]) expect(sim.effects.species.has(sp), sp).toBe(false);
  });

  it("new recipes add value and have a machine", () => {
    for (const id of ["reel_silk", "spin_qiviut", "weave_vicuna", "weave_cloud", "camel_cheese", "moose_cheese"]) {
      const r = cat.recipes.get(id)!;
      const value = (io: { itemId: string; qty: number }[]) => io.reduce((s, x) => s + cat.items.get(x.itemId)!.refPrice * x.qty, 0);
      expect(value(r.outputs), id).toBeGreaterThan(value(r.inputs));
      expect([...cat.buildings.values()].some((b) => b.recipes?.includes(id)), `${id} has a machine`).toBe(true);
    }
  });

  it("no new coop species out-earns the best existing coop animal per slot", () => {
    const perSlot = (id: string) => cat.species.get(id)!.products.reduce((s, p) => s + cat.items.get(p.itemId)!.refPrice / p.seconds, 0);
    const best = Math.max(...["chicken", "duck", "goose", "guineafowl", "turkey", "quail", "rabbit"].map(perSlot));
    for (const sp of NEW.filter((s) => cat.species.get(s)!.habitat === "coop")) expect(perSlot(sp), sp).toBeLessThanOrEqual(best * 1.05);
  });
});

describe("arrival dock (0.6.1)", () => {
  it("a new enclosure takes the waiting dock animals of its habitat, up to its capacity", () => {
    const sim = rich(newSim());
    const add = (v: string) => (sim as unknown as { addAnimal: (...a: unknown[]) => unknown }).addAnimal(v, null, "coop", null, true);
    for (let i = 0; i < 9; i++) add("holstein");
    add("leghorn"); // coop species: must stay on the dock
    expect(sim.dockAnimals().length).toBe(10);
    const o = origin(sim);
    const b = sim.build("pen", o.x + 1, o.y + 1);
    if (!b.ok) throw new Error(b.error);
    const cap = sim.capacityOf(b.value);
    expect(sim.animalsIn(b.value.id).length).toBe(Math.min(9, cap));
    expect(sim.animalsIn(b.value.id).every((a) => cat.speciesOf(a.varietyId).habitat === "pen")).toBe(true);
    expect(sim.dockAnimals().length).toBe(10 - Math.min(9, cap));
    expect(sim.dockAnimals().some((a) => a.varietyId === "leghorn")).toBe(true);
  });
});

describe("client orders (0.7)", () => {
  const day = (sim: ReturnType<typeof newSim>, n: number) => sim.tick(sim.ticksPerDay * n);

  it("first orders arrive on day 2, only for goods the farm already makes, then top up every morning", () => {
    const sim = newSim(3);
    expect(sim.state.orders.length).toBe(0);
    day(sim, 1);
    const can = sim.producibleItems();
    expect(sim.state.orders.length).toBe(Math.min(3, can.size));
    for (const o of sim.state.orders) {
      expect(can.has(o.itemId), o.itemId).toBe(true);
      expect(o.reward).toBeGreaterThan(o.qty * cat.item(o.itemId).refPrice);
    }
    expect(new Set(sim.state.orders.map((o) => o.itemId)).size).toBe(sim.state.orders.length);
  });

  it("delivering takes the goods, pays the fixed reward without touching market saturation, and builds reputation", () => {
    const sim = newSim(3);
    day(sim, 1);
    const o = sim.state.orders[0];
    expect(sim.deliverOrder(o.id).ok).toBe(false);
    sim.state.inventory[o.itemId] = o.qty + 2;
    const sat = sim.state.market[o.itemId].saturation;
    const money = sim.state.money;
    const r = sim.deliverOrder(o.id);
    expect(r.ok).toBe(true);
    expect(sim.state.money - money).toBe(o.reward);
    expect(sim.state.inventory[o.itemId]).toBe(2);
    expect(sim.state.market[o.itemId].saturation).toBe(sat);
    expect(sim.state.orders.some((x) => x.id === o.id)).toBe(false);
    expect(sim.state.stats.ordersDone).toBe(1);
    sim.state.stats.ordersDone = cat.balance.orders.repPerLevel * 2;
    expect(sim.reputationLevel()).toBe(2);
  });

  it("orders expire after their deadline and are replaced; declining frees a slot", () => {
    const sim = newSim(3);
    day(sim, 1);
    const first = sim.state.orders.map((o) => o.id);
    expect(sim.dismissOrder(first[0]).ok).toBe(true);
    expect(sim.state.orders.length).toBe(first.length - 1);
    day(sim, cat.balance.orders.durationDays);
    for (const id of first) expect(sim.state.orders.some((o) => o.id === id)).toBe(false);
    // refilled: every good the farm makes (plus at most one it doesn't), up to the open count
    expect(sim.state.orders.length).toBe(Math.min(cat.balance.orders.open, sim.producibleItems().size + 1));
  });

  it("never more than one open order for goods the farm cannot make yet", () => {
    const sim = newSim(8);
    for (let d = 0; d < 12; d++) {
      sim.tick(sim.ticksPerDay);
      const can = sim.producibleItems();
      expect(sim.state.orders.filter((o) => !can.has(o.itemId)).length).toBeLessThanOrEqual(1);
    }
  });

  it("orders use their own RNG stream: the main simulation RNG is unchanged", () => {
    const a = newSim(11);
    const b = newSim(11);
    b.state.orderRng = { s: 12345 } as typeof b.state.orderRng;
    day(a, 4);
    day(b, 4);
    expect(a.state.rng).toEqual(b.state.rng);
    expect(a.state.money).toBe(b.state.money);
  });
});

describe("orders in saves (schema 3)", () => {
  it("orders round-trip, and a schema-2 save gets an empty order list and its own order RNG", async () => {
    const { serialize, deserialize, migrate, validateState } = await import("../src/persistence/save");
    const sim = newSim(3);
    sim.tick(sim.ticksPerDay * 2);
    const back = deserialize(serialize(sim.state), cat);
    expect(back.orders).toEqual(sim.state.orders);
    expect(back.orderRng).toEqual(sim.state.orderRng);
    const v2 = JSON.parse(JSON.stringify(sim.state));
    delete v2.orders;
    delete v2.orderRng;
    delete v2.stats.ordersDone;
    v2.schemaVersion = 2;
    const up = validateState(migrate(v2), cat);
    expect(up.schemaVersion).toBe(4);
    expect(up.orders).toEqual([]);
    expect(up.stats.ordersDone).toBe(0);
    expect(Number.isInteger(up.orderRng.s)).toBe(true);
  });
});

/** 0.10: family trees and pure lines. */
describe("lineage and family trees (0.10)", () => {
  const adultsIn = (sim: ReturnType<typeof newSim>, enc: string) => Object.values(sim.state.animals).filter((a) => a.enclosureId === enc && sim.isAdult(a));
  const breedOnce = (sim: ReturnType<typeof newSim>, aId: string, bId: string) => {
    const r = sim.startBreeding(aId, bId);
    expect(r.ok).toBe(true);
    const before = new Set(Object.keys(sim.state.animals));
    seconds(sim, (r as { value: number }).value / sim.tps + 1);
    const baby = Object.values(sim.state.animals).find((a) => !before.has(a.id))!;
    expect(baby).toBeDefined();
    return baby;
  };

  it("a baby of two parents of its own variety continues their line; bought animals start at 1", () => {
    const sim = rich(newSim(4));
    const coop = enclosureOf(sim);
    const [a, b] = adultsIn(sim, coop.id);
    expect(a.lineage).toBe(1);
    const baby = breedOnce(sim, a.id, b.id);
    expect(baby.lineage).toBe(baby.varietyId === a.varietyId && a.varietyId === b.varietyId ? 2 : 1);
    // force a 3rd generation: grow the baby, breed it with a same-variety line-2 partner
    sim.state.animals[a.id].lineage = 2;
    sim.state.animals[baby.id].adultAtTick = sim.state.tick;
    sim.state.animals[baby.id].varietyId = a.varietyId;
    sim.state.animals[baby.id].lineage = 2;
    sim.state.animals[a.id].breedCooldownUntil = 0;
    const g3 = breedOnce(sim, a.id, baby.id);
    expect(g3.lineage).toBe(g3.varietyId === a.varietyId ? 3 : 1);
  });

  it("sold parents are remembered while a descendant lives, then forgotten", () => {
    const sim = rich(newSim(4));
    const coop = enclosureOf(sim);
    const [a, b] = adultsIn(sim, coop.id);
    const baby = breedOnce(sim, a.id, b.id);
    for (const id of [a.id, b.id]) expect(sim.sellAnimal(id).ok).toBe(true);
    const mum = sim.ancestor(a.id)!;
    expect(mum.alive).toBe(false);
    expect(mum.name).toBe(a.name);
    sim.tick(sim.ticksPerDay); // daily prune keeps them: the baby descends from them
    expect(sim.state.pedigree[a.id]).toBeDefined();
    expect(sim.sellAnimal(baby.id).ok).toBe(true);
    sim.tick(sim.ticksPerDay);
    expect(sim.state.pedigree[a.id]).toBeUndefined();
    expect(sim.state.pedigree[baby.id]).toBeUndefined();
  });

  it("pure lines raise mutation odds: +5 % per generation, capped at +25 %", () => {
    const sim = rich(newSim(4));
    const [a, b] = adultsIn(sim, enclosureOf(sim).id);
    const base = sim.breedingOdds(a.id, b.id);
    expect(sim.lineageBonus(a.id, b.id)).toBe(1);
    a.lineage = 3;
    b.lineage = 4;
    expect(sim.lineageBonus(a.id, b.id)).toBeCloseTo(1.1);
    a.lineage = b.lineage = 40;
    expect(sim.lineageBonus(a.id, b.id)).toBeCloseTo(1.25);
    const boosted = sim.breedingOdds(a.id, b.id);
    for (let i = 0; i < base.length; i++) expect(boosted[i].chance).toBeCloseTo(Math.min(1, base[i].chance * 1.25), 6);
  });

  it("a schema-3 save gets lineages rebuilt from living parents and an empty pedigree", async () => {
    const { migrate, validateState } = await import("../src/persistence/save");
    const sim = rich(newSim(4));
    const [a, b] = adultsIn(sim, enclosureOf(sim).id);
    const baby = breedOnce(sim, a.id, b.id);
    const v3 = JSON.parse(JSON.stringify(sim.state));
    for (const x of Object.values<any>(v3.animals)) delete x.lineage;
    delete v3.pedigree;
    v3.schemaVersion = 3;
    const up = validateState(migrate(v3), cat);
    expect(up.schemaVersion).toBe(4);
    expect(up.pedigree).toEqual({});
    expect(up.animals[a.id].lineage).toBe(1);
    expect(up.animals[baby.id].lineage).toBe(baby.lineage);
  });
});

describe("content 0.11", () => {
  const NEW = ["swan", "partridge", "dove", "chinchilla", "mealworm", "butterfly", "fallowdeer", "bactrian", "mithun", "peccary", "eland", "guanaco", "cassowary", "iguana", "paca", "prismouche", "cristalisse", "orageon", "pyrolapin", "lunacerf"];
  const researchAll = (sim: ReturnType<typeof newSim>, id: string): void => {
    if (sim.state.research.includes(id)) return;
    for (const pre of cat.research.get(id)!.prerequisites) researchAll(sim, pre);
    expect(sim.doResearch(id).ok).toBe(true);
  };
  const perDay = (id: string) => cat.species.get(id)!.products.reduce((s, p) => s + (cat.items.get(p.itemId)!.refPrice * p.qty * 120) / p.seconds, 0) - cat.species.get(id)!.baseUpkeep;

  it("catalog: 68 species; every new one has a sprite, a chained line, a blue variety and priced products with an icon", async () => {
    const { TEMPLATES } = await import("../tools/art/animals");
    const { ITEM_ICONS_5 } = await import("../tools/art/items5");
    expect(cat.species.size).toBe(68);
    for (const sp of NEW) {
      const s = cat.species.get(sp)!;
      expect(s, sp).toBeDefined();
      expect(TEMPLATES[s.visualFamily], s.visualFamily).toBeDefined();
      const vs = [...cat.varieties.values()].filter((v) => v.speciesId === sp);
      expect(vs.length).toBeGreaterThanOrEqual(3);
      expect(vs.some((v) => v.merchant && !v.secret)).toBe(true);
      expect(vs.filter((v) => v.mutationSources.length > 0).length).toBe(vs.length - 1);
      expect(vs.some((v) => v.tier === "blue")).toBe(true);
      for (const p of s.products) expect(cat.items.get(p.itemId)!.refPrice).toBeGreaterThan(0);
    }
    for (const id of Object.keys(ITEM_ICONS_5)) expect(cat.items.get(id), id).toBeDefined();
  });

  it("every new species is unlockable and produces in its own habitat", () => {
    const sim = rich(newSim());
    for (const r of ["exotic_fauna", "biolab", "microlivestock", "andes", "tropics", "bioengineering", "bioengineering_2"]) researchAll(sim, r);
    const o = origin(sim);
    const spots: Record<string, [number, number]> = { pen: [o.x + 1, o.y + 1], exotic: [o.x + 8, o.y + 1], lab: [o.x + 1, o.y + 8] };
    const encl: Record<string, string> = { coop: enclosureOf(sim).id };
    for (const [hab, [x, y]] of Object.entries(spots)) {
      const b = sim.build(hab, x, y);
      if (!b.ok) throw new Error(`${hab}: ${b.error}`);
      encl[hab] = b.value.id;
    }
    for (const sp of NEW) {
      const s = cat.species.get(sp)!;
      expect(sim.effects.species.has(sp), `${sp} unlocked`).toBe(true);
      const v = [...cat.varieties.values()].find((x) => x.speciesId === sp && x.merchant)!;
      const b = sim.state.buildings[encl[s.habitat]];
      for (const k of Object.keys(b.buffer)) delete b.buffer[k];
      for (const a of Object.values(sim.state.animals)) if (a.enclosureId === b.id) delete sim.state.animals[a.id];
      (sim as unknown as { addAnimal: (...a: unknown[]) => unknown }).addAnimal(v.id, b.id, "coop", null, true);
      seconds(sim, Math.max(...s.products.map((p) => p.seconds)) * 2 + 5);
      for (const p of s.products) expect(b.buffer[p.itemId] ?? 0, `${sp} → ${p.itemId}`).toBeGreaterThan(0);
    }
  });

  it("no new species out-earns the best older species of its habitat per slot", () => {
    const old = [...cat.species.values()].filter((s) => !NEW.includes(s.id));
    for (const sp of NEW) {
      const hab = cat.species.get(sp)!.habitat;
      const best = Math.max(...old.filter((s) => s.habitat === hab).map((s) => perDay(s.id)));
      expect(perDay(sp), sp).toBeLessThanOrEqual(best * 1.0);
    }
  });
});

describe("co-op catalogue (0.11)", () => {
  it("sells the entry breed of every unlocked species, at the catalogue markup", () => {
    const sim = rich(newSim());
    const before = sim.coopCatalog();
    expect(before.some((id) => cat.variety(id).speciesId === "vicuna")).toBe(false);
    for (const r of ["exotic_fauna", "andes"]) expect(sim.doResearch(r).ok).toBe(true);
    const cat2 = sim.coopCatalog();
    const vic = cat2.find((id) => cat.variety(id).speciesId === "vicuna")!;
    expect(vic).toBe("vigogne");
    for (const id of cat2) {
      const v = cat.variety(id);
      expect(v.secret).toBe(false);
      expect(v.mutationSources.length).toBe(0);
    }
    // base breeds keep their own price; catalogue breeds cost more
    expect(sim.coopPrice("leghorn")).toBe(Math.round(cat.variety("leghorn").baseValue * cat.balance.coop.markup));
    expect(sim.coopPrice(vic)).toBe(Math.round(cat.variety(vic).baseValue * cat.balance.coop.catalogMarkup));
    // species with a base breed (chicken, cow…) are not listed twice
    expect(cat2.some((id) => cat.variety(id).speciesId === "chicken")).toBe(false);
    const o = origin(sim);
    expect(sim.build("exotic", o.x + 8, o.y + 1).ok).toBe(true);
    const money = sim.state.money;
    const r = sim.buyFromCoop(vic);
    expect(r.ok).toBe(true);
    expect(sim.state.money).toBe(money - sim.coopPrice(vic));
    // a variety that is not in stock is refused
    expect(sim.buyFromCoop("vigogne_soleil").ok).toBe(false);
  });
});

describe("research content (0.12)", () => {
  const researchAll = (sim: ReturnType<typeof newSim>, id: string): void => {
    if (sim.state.research.includes(id)) return;
    for (const pre of cat.research.get(id)!.prerequisites) researchAll(sim, pre);
    expect(sim.doResearch(id).ok, id).toBe(true);
  };

  it("53 research nodes, all reachable, none circular", () => {
    expect(cat.research.size).toBe(53);
    const sim = rich(newSim());
    sim.state.money = 1e9;
    for (const id of cat.research.keys()) researchAll(sim, id);
    expect(sim.state.research.length).toBe(53);
  });

  it("upkeep, buffer, growth, cooldown and per-building production bonuses apply", () => {
    const sim = rich(newSim());
    const enc = enclosureOf(sim);
    const capBefore = sim.bufferCap(enc);
    const growBefore = sim.growSeconds("chicken");
    researchAll(sim, "troughs");
    researchAll(sim, "nursery");
    researchAll(sim, "vet_care");
    researchAll(sim, "fertility");
    researchAll(sim, "coop_heating");
    expect(sim.bufferCap(enc)).toBe(capBefore + 20);
    expect(sim.growSeconds("chicken")).toBeCloseTo(growBefore * 0.6);
    expect(sim.effects.upkeepMult).toBeCloseTo(0.85);
    expect(sim.effects.breedCooldownMult).toBeCloseTo(0.6);
    expect(sim.effects.habitatProduction.coop).toBeCloseTo(1.2);
    expect(sim.effects.habitatProduction.pen).toBeUndefined();
    // coop production really is faster: count eggs over the same time
    const eggs = (s: ReturnType<typeof newSim>) => {
      const b = enclosureOf(s);
      for (const k of Object.keys(b.buffer)) delete b.buffer[k];
      seconds(s, 200);
      return b.buffer.egg ?? 0;
    };
    const plain = rich(newSim());
    expect(eggs(sim)).toBeGreaterThan(eggs(plain));
  });

  it("sale, order, shop and animal-resale bonuses apply", () => {
    const a = rich(newSim());
    const b = rich(newSim());
    researchAll(b, "quality_label");
    researchAll(b, "haggling");
    researchAll(b, "animal_broker");
    researchAll(b, "loyalty");
    expect(b.quote("egg", 10)).toBeGreaterThan(a.quote("egg", 10));
    expect(b.coopPrice("leghorn")).toBeLessThan(a.coopPrice("leghorn"));
    const hen = Object.values(b.state.animals)[0];
    const henA = Object.values(a.state.animals)[0];
    expect(b.animalSellPrice(hen)).toBeGreaterThan(a.animalSellPrice(henA));
    expect(b.effects.orderSlots).toBe(2);
    // order slots fill up on the next day
    seconds(b, 120 * 3);
    expect(b.state.orders.length).toBeLessThanOrEqual(cat.balance.orders.open + 2);
  });

  it("machine speed research stacks", () => {
    expect(rich(newSim()).effects.machineSpeedMult).toBe(1);
    const sim = rich(newSim());
    researchAll(sim, "lean_lines");
    expect(sim.effects.machineSpeedMult).toBeCloseTo(1.5625);
  });
});
