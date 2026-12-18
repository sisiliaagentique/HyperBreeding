import { describe, expect, it } from "vitest";
import { cat, enclosureOf, newSim, rich, seconds } from "./helpers";
import {
  MemoryStorage,
  SLOT_BACKUP,
  SLOT_MAIN,
  SLOT_TMP,
  SaveError,
  deserialize,
  migrate,
  readSave,
  serialize,
  writeSave,
} from "../src/persistence/save";
import { Sim } from "../src/simulation/sim";
import { SCHEMA_VERSION } from "../src/simulation/state";

function playedSim() {
  const sim = rich(newSim(4242), 50_000);
  sim.doResearch("automation_1");
  sim.doResearch("merchant_network");
  sim.build("collector", 57, 55);
  sim.build("conveyor", 58, 55, 0);
  sim.build("egg_packer", 59, 55);
  const [a, b] = sim.animalsIn(enclosureOf(sim).id);
  sim.startBreeding(a.id, b.id);
  sim.buyParcel(4, 3);
  seconds(sim, 300);
  return sim;
}

describe("save / load", () => {
  it("round-trips every critical field exactly", () => {
    const sim = playedSim();
    const text = serialize(sim.state);
    const loaded = deserialize(text, cat);
    expect(loaded).toEqual(sim.state);
    const sim2 = new Sim(cat, loaded);
    // continuing both simulations yields identical futures (RNG state saved)
    sim.tick(2000);
    sim2.tick(2000);
    expect(JSON.stringify(sim2.state)).toBe(JSON.stringify(sim.state));
  });

  it("restores derived caches (occupancy, research effects) after load", () => {
    const sim = playedSim();
    const sim2 = new Sim(cat, deserialize(serialize(sim.state), cat));
    expect(sim2.buildingAt(58, 55)?.type).toBe("conveyor");
    expect(sim2.isBuildingUnlocked("conveyor")).toBe(true);
    expect(sim2.effects.auctions).toBe(true);
  });

  it("writes atomically with a rotating backup", () => {
    const st = new MemoryStorage();
    const sim = playedSim();
    writeSave(st, sim.state, cat);
    expect(st.getItem(SLOT_MAIN)).toBeTruthy();
    expect(st.getItem(SLOT_TMP)).toBeNull();
    const firstMoney = sim.state.money;
    sim.state.money += 1;
    writeSave(st, sim.state, cat);
    expect(deserialize(st.getItem(SLOT_BACKUP)!, cat).money).toBe(firstMoney);
    expect(deserialize(st.getItem(SLOT_MAIN)!, cat).money).toBe(firstMoney + 1);
  });

  it("recovers from a corrupted main save using the backup", () => {
    const st = new MemoryStorage();
    const sim = playedSim();
    writeSave(st, sim.state, cat);
    writeSave(st, sim.state, cat);
    st.setItem(SLOT_MAIN, st.getItem(SLOT_MAIN)!.slice(0, 200)); // truncated write
    const r = readSave(st, cat)!;
    expect(r.slot).toBe(SLOT_BACKUP);
    expect(r.recovered).toBe(true);
    expect(r.errors.length).toBe(1);
  });

  it("detects tampering via checksum", () => {
    const text = serialize(newSim().state);
    const env = JSON.parse(text);
    env.payload = env.payload.replace('"money":400', '"money":999999');
    expect(() => deserialize(JSON.stringify(env), cat)).toThrow(/Checksum/);
  });

  it("rejects saves referencing unknown content and fully corrupted storage", () => {
    const sim = newSim();
    const bad = structuredClone(sim.state);
    const anyAnimal = Object.values(bad.animals)[0];
    anyAnimal.varietyId = "dragon";
    expect(() => deserialize(serialize(bad), cat)).toThrow(SaveError);
    const st = new MemoryStorage();
    st.setItem(SLOT_MAIN, "garbage");
    expect(() => readSave(st, cat)).toThrow(SaveError);
    expect(readSave(new MemoryStorage(), cat)).toBeNull();
  });

  it("migrates a schema v1 save to the current schema", () => {
    const sim = newSim();
    const v1: Record<string, any> = structuredClone(sim.state);
    v1.schemaVersion = 1;
    delete v1.pity;
    delete v1.stats.aidCount;
    const m = migrate(v1);
    expect(m.schemaVersion).toBe(SCHEMA_VERSION);
    expect(m.pity).toEqual({});
    expect(m.stats.aidCount).toBe(0);
    expect(() => migrate({ ...v1, schemaVersion: 99 })).toThrow(/newer/);
  });
});
