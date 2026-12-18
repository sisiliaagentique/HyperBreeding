# Progress log

Machine: Apple M2, macOS, Node 26.8.1, npm. Engine: TypeScript + Phaser 3.90.0
(see ARCHITECTURE.md for why not Godot: not installed, headless test loop).

## Milestones

| Milestone | Status | Content |
|---|---|---|
| M0 — foundations | ✓ | Vite + TS strict, rarity model, PRNG, JSON catalogs with validation, deterministic `Sim`, saves |
| M1 — playable farm | ✓ | Map, parcels, enclosures, animals, products, collection, market, coop shop, tutorial, HUD/inspector/panels |
| M2 — breeding & collection | ✓ | Breeding with odds/pity/cooldowns, mutations, encyclopedia, rarity guide, merchant, auctions |
| M3 — industry | ✓ | Research tree, collectors, belts moving items, machines with statuses, warehouse, shipping dock, processing unit, production dashboard |
| M4 — polish & proof | ✓ | Codex item icons, balance bots (120 days × 4 strategies × 4 seeds), perf benchmark, Playwright screenshots + smoke test, docs, CI, Pages |

## Commands run and observed results (latest)

| Command | Result |
|---|---|
| `npx tsc --noEmit` | no errors |
| `npm test` (`vitest run`) | **4 files, 54 tests passed** (rarity 20×20 ordering, catalog coverage of all 20 ranks, determinism, economy, breeding, mutation statistics, pity, construction, parcels, item conservation on belts, machines, shipping, research, slaughterhouse, merchant, auctions, save round-trip/backup/corruption/migration, perf budget) |
| `npm run build` | sprites regenerated, `dist/` built (JS 1.33 MB, 363 KB gzip — mostly Phaser) |
| `npm run sprites` | `36 varieties, 12 buildings, 14 icons (14 from Codex batch)` |
| `npm run balance -- --days 120 --seeds 4` | report in `docs/balance-report.md`; summary in BALANCING.md |
| `npm run perf` | see below |
| `npm run screenshots` | 9 screenshots written, UI smoke test “pen built through the UI (1 → 2 buildings)”, **no console errors** |

Manual playtest (in-app browser, real clicks): built a pen, bought a Holstein,
collected eggs from the bubble, sold at the market, started a breeding from the
inspector (odds shown, birth observed), researched automation, laid collector →
belts → egg packer (status “En marche”), bought a parcel through the confirm
dialog. Bugs found and fixed during that pass: bubbles not clickable, game
starting at midnight, diagonal artefact on concrete tiles, reload resuming
paused, panel re-render swallowing clicks (now an in-place DOM morph).

## Performance

Headless simulation (`npm run perf`, M2, 600 simulated seconds each):

| Animals | Buildings | ms per simulated second | p99 | Save size |
|---:|---:|---:|---:|---:|
| 100 | 23 | 0.26 | 0.35 | 34 KiB |
| 500 | 112 | 1.09 | 1.27 | 150 KiB |
| 1000 | 223 | 2.08 | 2.34 | 295 KiB |

In-browser (`?bench=N`, Claude's in-app browser pane, 1024×768 @2×), main-thread
CPU per frame measured between Phaser `prestep` and `postrender`:

| Animals | Zoom 3× (default) | Zoom 1× (whole farm) | Zoom 1× at speed ×4 |
|---:|---:|---:|---:|
| 100 | 0.25 ms | 0.68 ms | — |
| 500 | 0.33 ms | 0.87 ms (max 2.5) | — |
| 1000 | 0.47 ms | 1.09 ms (max 3.1) | 2.02 ms (max 5.6) |

The pane itself delivered ~30 fps for every case, including 100 animals, i.e.
the cap comes from the embedded pane, not the game; GPU time was not measured.
A regular browser tab was not benchmarked.

## Blockers / notes

- Godot not installed → web stack (documented).
- Codex CLI's first run waited on stdin; rerun with stdin closed produced the
  icon file, reviewed and imported.
- Balance targets not met: first red ~15 days late; raw goods outscale
  processing (BALANCING.md → Known imbalances).

## Next tasks

1. Human playtest and mid-game re-tune (storage upkeep or deeper processed markets).
2. Belt splitters/filters and a multi-input machine UI (neon textile line).
3. Complete English strings; touch controls; Electron desktop build.
