import { loadDefaultCatalog } from "../src/core/catalog";
import { Sim } from "../src/simulation/sim";

export const cat = loadDefaultCatalog();

export function newSim(seed = 12345) {
  return Sim.newGame(cat, seed);
}

/** Start parcel tile origin. */
export function origin(sim: Sim) {
  const [px, py] = cat.balance.map.startParcel;
  return { x: px * sim.map.parcelSize, y: py * sim.map.parcelSize };
}

export function rich(sim: Sim, money = 1_000_000) {
  sim.state.money = money;
  return sim;
}

export function seconds(sim: Sim, s: number) {
  sim.tick(Math.round(s * sim.tps));
}

export function enclosureOf(sim: Sim, type = "coop") {
  return Object.values(sim.state.buildings).find((b) => b.type === type)!;
}
