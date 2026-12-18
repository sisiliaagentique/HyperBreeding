# Architecture

## Engine decision

Godot was evaluated first, as the brief suggests. It was **not installed** on the
build machine (Apple M2, macOS) and the whole loop — build, run, test, take
screenshots, measure — had to be driven headlessly by an agent. That tipped the
decision toward the web stack.

| Criterion | Godot 4 (GDScript) | TypeScript + Phaser 3 + Vite | Weight |
|---|---|---|---|
| Available on the machine now | ✗ not installed (download + editor import step) | ✓ Node 26 present, `npm install` only | high |
| Headless automated testing | GUT/gdUnit, needs the editor binary | Vitest on pure TS, 0.4 s for the suite | high |
| Automated screenshots / browser smoke test | possible, more plumbing | Playwright out of the box | high |
| Pixel-perfect 2D, top-down camera, tilemaps | excellent | very good (`pixelArt`, `roundPixels`, nearest filtering) | high |
| Distribution | native exports per OS | any browser, GitHub Pages demo, Electron later if needed | medium |
| Data-driven content (JSON catalogs) | good | native (`resolveJsonModule`, typed) | medium |
| Deterministic simulation separated from rendering | possible | natural: plain TS module, no engine import | high |
| UI-heavy screens (encyclopedia, market, research) | Control nodes | DOM + CSS over the canvas, accessible, localizable | medium |
| Long-term native performance ceiling | higher | sufficient: 1000 animals ≈ 2 ms per simulated second | low |

**Decision: TypeScript + Phaser 3.90 (pinned) + Vite.** The simulation has zero
dependency on Phaser, so a later port of the renderer (Godot, PixiJS, native)
would keep the rules, data, saves and tests unchanged.

## Layers

```
data/*.json  ──►  core/catalog.ts (typed + validated content)
                        │
                        ▼
          simulation/sim.ts  ◄── state.ts (pure JSON GameState)
          (deterministic, no DOM, no Math.random, commands → Result)
             │      ▲                         │
     events  │      │ commands                │ serialize
             ▼      │                         ▼
   render/FarmScene.ts   ui/ui.ts      persistence/save.ts
   (Phaser: map, sprites,  (DOM panels,   (checksum, atomic write,
    camera, input)          HUD, i18n)     backup, migrations)
```

| Module | Responsibility |
|---|---|
| `core/rarity.ts` | The 4 tiers × 5 stars model, `globalRank = tierIndex × 5 + stars`, comparison, validation, (de)serialization. Rarity is a property of a *variety*, never of an individual. |
| `core/rng.ts` | mulberry32 PRNG whose state lives in the save, so a loaded game continues identically. |
| `core/catalog.ts` | Loads every JSON catalog, validates cross references (species, items, recipes, research prerequisites, mutation sources) and refuses invalid rarities. |
| `simulation/sim.ts` | The whole game rule set: time, upkeep, production, breeding + mutations + pity, market, merchant, auctions, research, construction, parcels, collectors, machines, conveyors, tutorial. Every player action is a method returning `{ok, value}` or `{ok:false, error, params}` (an i18n key). |
| `simulation/state.ts` | The serializable state (schema v2). Caches (tile occupancy) are rebuilt on load and never saved. |
| `economy/market.ts` | Bounded dynamic prices: drift × saturation, floor and ceiling. |
| `animals/breeding.ts` | Explicit, documented breeding rules (not real genetics). |
| `world/map.ts` | Seeded map generation (ground types, water outside the start parcel, parcel paths). |
| `persistence/save.ts` | Envelope with FNV-1a checksum, write to tmp → verify → rotate main→backup → commit; load falls back main → tmp → backup; versioned migrations. |
| `render/FarmScene.ts` | Phaser scene: tilemaps, buildings, animals (wandering, 2-frame idle, culled, capped animation count), product bubbles, conveyor item pool, ghost placement, camera pan/zoom. Reads the state; writes only through Sim commands. |
| `ui/*` | DOM UI over the canvas: HUD, toolbar, inspector, panels, toasts, tutorial. An in-place DOM morph keeps elements stable while values refresh, so clicks are never lost. |
| `i18n/*` | All player-facing strings (`fr` complete, `en` partial; English falls back to French keys). |

## Time

10 simulation ticks per second, fixed step, driven from Phaser's `PRE_STEP`.
Catch-up is capped (≤250 ms of real time and ≤60 ticks per frame) so a hidden
tab cannot cause a burst. The game pauses itself when the tab is hidden and saves
first. One in-game day = 120 s.

## Determinism

Same seed + same command sequence ⇒ same state. Verified by tests
(`sim.test.ts` "determinism", `save.test.ts` "identical futures") and by the
balance simulation, which replays the real `Sim` with scripted bots.

## Saves

`localStorage` keys `hyperbreeding.save.main`, `.backup`, `.tmp`. Export/import
as JSON from Settings. `?new&seed=N` starts a new game; `?bench=N` and
`?showcase` load throw-away farms that are never saved.

## Performance

See `PROGRESS.md` → Performance for the measured numbers and method.
Rendering culls off-screen animals and caps the number animated per frame
(setting “max animated”, default 400); conveyor items use a sprite pool.
