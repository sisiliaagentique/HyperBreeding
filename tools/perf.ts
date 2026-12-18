/**
 * Headless simulation benchmark: cost of one simulated second (10 ticks)
 * with 100 / 500 / 1000 animals. Rendering is measured separately in the
 * browser (see tools/screenshots.ts, ?bench=N).
 *
 *   npm run perf
 */
import { loadDefaultCatalog } from "../src/core/catalog";
import { populatedFarm } from "../src/simulation/scenario";

const cat = loadDefaultCatalog();
const SIM_SECONDS = 600;

for (const n of [100, 500, 1000]) {
  const sim = populatedFarm(cat, n);
  const animals = Object.keys(sim.state.animals).length;
  sim.tick(sim.tps * 30); // warm-up
  const samples: number[] = [];
  for (let s = 0; s < SIM_SECONDS; s++) {
    const t0 = performance.now();
    sim.tick(sim.tps);
    samples.push(performance.now() - t0);
    if (s % 20 === 0) sim.collectAll(); // keep buffers moving like a player
  }
  samples.sort((a, b) => a - b);
  const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
  const p99 = samples[Math.floor(samples.length * 0.99)];
  const json = JSON.stringify(sim.state).length;
  console.log(
    `${String(animals).padStart(5)} animals, ${String(Object.keys(sim.state.buildings).length).padStart(4)} buildings: ` +
      `${mean.toFixed(3)} ms / sim-second (p99 ${p99.toFixed(3)} ms) — ${(mean / 10).toFixed(4)} ms/tick, ` +
      `budget used at 1× speed: ${((mean / 1000) * 100).toFixed(2)} % — save size ${(json / 1024).toFixed(0)} KiB`,
  );
}
