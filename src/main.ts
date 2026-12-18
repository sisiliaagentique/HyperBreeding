/**
 * Entry point: loads content, restores (or creates) a game, wires the
 * fixed-timestep simulation into Phaser's loop, autosaves.
 */
import Phaser from "phaser";
import "@fontsource/lilita-one/400.css";
import "@fontsource/signika/400.css";
import "@fontsource/signika/600.css";
import "@fontsource/signika/700.css";
import "./ui/style.css";
import { loadDefaultCatalog } from "./core/catalog";
import { Sim } from "./simulation/sim";
import { FarmScene } from "./render/FarmScene";
import { UI } from "./ui/ui";
import { store } from "./ui/store";
import { t } from "./i18n/i18n";
import { populatedFarm, showcaseFarm } from "./simulation/scenario";
import { SaveError, deserialize, readSave, serialize, writeSave, type KVStorage } from "./persistence/save";

const cat = loadDefaultCatalog();
const storage: KVStorage = window.localStorage;
const MAX_TICKS_PER_FRAME = 60;

const params = new URLSearchParams(location.search);
/** ?bench=N loads a throw-away farm with N animals (perf measurement); it is never saved. */
const showcase = params.has("showcase");
const bench = Number(params.get("bench")) || (showcase ? -1 : 0);

function boot(): { sim: Sim; notice?: string } {
  if (showcase) return { sim: showcaseFarm(cat) };
  if (bench > 0) return { sim: populatedFarm(cat, bench) };
  if (params.has("new")) return { sim: Sim.newGame(cat, Number(params.get("seed")) || (Date.now() & 0x7fffffff)) };
  try {
    const r = readSave(storage, cat);
    if (r) return { sim: new Sim(cat, r.state), notice: r.recovered ? t("set.recovered") : undefined };
  } catch (e) {
    console.error(e);
    return { sim: Sim.newGame(cat, Date.now() & 0x7fffffff), notice: t("set.loadError", { err: (e as Error).message }) };
  }
  return { sim: Sim.newGame(cat, Number(params.get("seed")) || (Date.now() & 0x7fffffff)) };
}

const { sim, notice } = boot();
if (sim.state.speed === 0) sim.state.speed = 1; // never resume a session frozen
let scene: FarmScene;

function save() {
  if (bench !== 0) return;
  try {
    writeSave(storage, sim.state, cat);
  } catch (e) {
    store.toast(t("set.loadError", { err: (e as Error).message }), "error");
  }
}

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  backgroundColor: "#0d0c0b",
  pixelArt: true,
  roundPixels: true,
  antialias: false,
  scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
  fps: { target: 60 },
  disableContextMenu: true,
  banner: false,
});
scene = new FarmScene();
game.scene.add("farm", scene, true, { sim });

// keep the canvas the size of its container: some resizes (phone rotation, devtools, embedded
// views) do not reach Phaser's own window listener and left part of the map unpainted
const host = document.getElementById("game");
if (host && "ResizeObserver" in window) {
  new ResizeObserver(() => {
    const w = host.clientWidth || window.innerWidth;
    const h = host.clientHeight || window.innerHeight;
    if (w > 0 && h > 0 && (w !== game.scale.width || h !== game.scale.height)) game.scale.resize(w, h);
  }).observe(host);
}

// fixed-timestep simulation driven by the render loop; catch-up is capped so a
// backgrounded tab or a hitch never causes a runaway simulation burst
let acc = 0;
game.events.on(Phaser.Core.Events.PRE_STEP, (_time: number, delta: number) => {
  const speed = sim.state.speed;
  if (speed <= 0) return;
  acc += (Math.min(delta, 250) / 1000) * speed;
  const dtTick = 1 / sim.tps;
  let n = Math.floor(acc / dtTick);
  if (n > MAX_TICKS_PER_FRAME) {
    n = MAX_TICKS_PER_FRAME;
    acc = 0;
  } else acc -= n * dtTick;
  if (n > 0) sim.tick(n);
});

const ui = new UI(sim, {
  save,
  reload: () => location.reload(),
  reset: () => {
    save(); // current game becomes the backup on next write
    const fresh = Sim.newGame(cat, Date.now() & 0x7fffffff);
    writeSave(storage, fresh.state, cat);
    location.reload();
  },
  exportSave: () => serialize(sim.state),
  importSave: (text) => {
    try {
      const state = deserialize(text, cat);
      writeSave(storage, state, cat);
      location.reload();
    } catch (e) {
      store.toast(t("set.loadError", { err: e instanceof SaveError ? e.message : String(e) }), "error");
    }
  },
  zoom: (step) => scene.zoomBy(step),
  ghostInfo: () => scene.ghostInfo,
});
if (notice) ui.toast(notice, "error");

// autosave + safe focus handling
setInterval(save, cat.balance.autosaveSeconds * 1000);
let speedBeforeHide = 1;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    save();
    speedBeforeHide = sim.state.speed;
    sim.state.speed = 0;
  } else if (sim.state.speed === 0) sim.state.speed = speedBeforeHide;
});
window.addEventListener("beforeunload", save);

// debugging / automated smoke-test hooks
(window as unknown as Record<string, unknown>).hb = { sim, scene, save, game, cat, store };
(window as unknown as Record<string, unknown>).hbSelect = (id: string) => store.select({ kind: "building", id });
