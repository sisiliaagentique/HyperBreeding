import { describe, expect, it } from "vitest";
import { cat } from "./helpers";
import { populatedFarm } from "../src/simulation/scenario";

describe("performance budget (headless simulation)", () => {
  it("1000 animals: one simulated second stays far below a frame", () => {
    const sim = populatedFarm(cat, 1000);
    expect(Object.keys(sim.state.animals).length).toBe(1000);
    sim.tick(sim.tps * 5);
    const t0 = performance.now();
    sim.tick(sim.tps * 60);
    const perSimSecond = (performance.now() - t0) / 60;
    // measured ≈2 ms on an M2; 25 ms leaves room for slow CI machines
    expect(perSimSecond).toBeLessThan(25);
  });
});
