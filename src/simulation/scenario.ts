/**
 * Deterministic test scenarios (benchmarks, screenshots). Not used by normal play.
 */
import type { Catalog } from "../core/catalog";
import { Sim } from "./sim";

/**
 * A farm with ~n adult animals spread over coops and pens on several parcels.
 * Uses only public commands with plenty of money, then restores a sane balance.
 */
export function populatedFarm(cat: Catalog, n: number, seed = 4242): Sim {
  const sim = Sim.newGame(cat, seed);
  sim.skipTutorial();
  sim.state.money = 1e12;
  const ps = sim.map.parcelSize;
  const [sx, sy] = cat.balance.map.startParcel;
  const varieties = ["leghorn", "holstein", "large_white", "merinos"];
  // buy parcels in a ring around the start until there is room
  const ring: [number, number][] = [];
  for (let r = 1; r <= 3; r++)
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r) ring.push([sx + dx, sy + dy]);
  let count = Object.keys(sim.state.animals).length;
  let vi = 0;
  const fill = () => {
    for (const key of sim.state.ownedParcels) {
      const [px, py] = key.split(",").map(Number);
      for (let y = py * ps; y < (py + 1) * ps && count < n; y++) {
        for (let x = px * ps; x < (px + 1) * ps && count < n; x++) {
          const v = varieties[vi % varieties.length];
          const type = v === "leghorn" ? "coop" : "pen";
          if (!sim.canPlace(type, x, y).ok) continue;
          const b = sim.build(type, x, y);
          if (!b.ok) continue;
          vi++;
          while (count < n && sim.buyFromCoop(v, b.value.id).ok) count++;
        }
      }
    }
  };
  fill();
  for (const [px, py] of ring) {
    if (count >= n) break;
    if (sim.buyParcel(px, py).ok) fill();
  }
  sim.state.money = 50_000;
  return sim;
}

/**
 * A staged, hand-laid farm used for README screenshots (?showcase).
 * Rare animals are injected directly: this is a demo, not a reachable save.
 */
export function showcaseFarm(cat: Catalog, seed = 7): Sim {
  const sim = Sim.newGame(cat, seed);
  sim.skipTutorial();
  sim.state.money = 1e9;
  for (const r of ["automation_1", "husbandry", "genetics_1", "exotic_fauna", "biolab", "merchant_network", "dairy_processing", "aviary", "tundra", "bioengineering"]) sim.doResearch(r);
  const coop = Object.values(sim.state.buildings).find((b) => b.type === "coop")!;
  const place = (type: string, x: number, y: number, dir: 0 | 1 | 2 | 3 = 0) => {
    const r = sim.build(type, x, y, dir);
    if (!r.ok) throw new Error(`showcase: ${type} @${x},${y}: ${r.error}`);
    return r.value;
  };
  // egg line: coop → collector → belt → packer → belt → warehouse
  const col = place("collector", 53, 55);
  sim.setFilter(col.id, "egg"); // ducks share this coop: keep their eggs/down off the egg line
  place("conveyor", 52, 55, 2);
  place("egg_packer", 50, 55);
  place("conveyor", 50, 57, 1);
  place("warehouse", 49, 58);
  const cows = place("pen", 58, 49);
  const sheep = place("pen", 58, 54);
  const pigs = place("pen", 53, 59);
  sim.buyParcel(4, 3);
  const exotic = place("exotic", 66, 51);
  const lab = place("lab", 66, 57);
  const add = (v: string, enc: string, n = 1) => {
    // private on purpose; staging only
    for (let i = 0; i < n; i++) (sim as unknown as { addAnimal: (...a: unknown[]) => unknown }).addAnimal(v, enc, "breeding", null, true);
  };
  add("leghorn", coop.id, 3);
  add("ayam_cemani", coop.id);
  add("poule_neon", coop.id);
  add("holstein", cows.id, 3);
  add("highland", cows.id);
  add("white_park", cows.id);
  add("merinos", sheep.id, 2);
  add("ouessant", sheep.id, 2);
  add("valais_blacknose", sheep.id);
  add("large_white", pigs.id, 2);
  add("kunekune", pigs.id);
  add("mangalica", pigs.id);
  add("capybara", exotic.id, 2);
  add("capybara_dore", exotic.id);
  add("autruche_noire", exotic.id);
  add("neolapin_cendre", lab.id, 2);
  add("neolapin_cyan", lab.id);
  add("mouton_stellaire", sheep.id);
  // 0.2 content: ducks with the hens, goats next to the pigs, alpacas and lumen larvae
  add("pekin", coop.id);
  add("cayuga", coop.id);
  const goats = place("pen", 58, 59);
  add("alpine", goats.id, 2);
  add("saanen", goats.id);
  add("valais_col_noir", goats.id);
  add("huacaya", exotic.id);
  add("alpaga_givre", exotic.id);
  add("lumen_ambre", lab.id);
  add("lumen_azur", lab.id);
  // 0.4 content: a second coop, a horse/buffalo pen, tundra + aviary pen and a bio-engineering lab
  const coop2 = place("coop", 71, 49);
  add("dinde_bronze", coop2.id);
  add("oie_sebastopol", coop2.id);
  add("caille_japon", coop2.id, 2);
  add("pintade_constellation", coop2.id);
  add("lapin_opale", coop2.id);
  const horses = place("pen", 71, 53);
  add("comtois", horses.id);
  add("akhal_teke", horses.id);
  add("baudet_poitou", horses.id);
  add("murrah", horses.id);
  add("yak_glacier", horses.id);
  const aviary = place("exotic", 75, 53);
  add("paon_bleu", aviary.id);
  add("emeu", aviary.id);
  add("renne_boreal", aviary.id);
  const lab2 = place("lab", 71, 58);
  add("voltortue_ion", lab2.id);
  add("meduson_corail", lab2.id);
  add("salamandre_magma", lab2.id);
  sim.tick(sim.tps * 150);
  sim.state.money = 12_480;
  return sim;
}
