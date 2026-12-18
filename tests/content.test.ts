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
