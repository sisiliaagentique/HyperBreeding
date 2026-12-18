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
| 0.2 — content & juice | ✓ | +4 species / +20 varieties / +8 items / +5 recipes / down workshop / 2 research nodes, Codex icon batch 2, 4 sprite families; SFX + particles + flying items/coins + money ticker + daily report; collector filter + jam hints; 7 new tests |

## Commands run and observed results — 0.2.0

| Command | Result |
|---|---|
| `npx tsc --noEmit` | no errors |
| `npx vitest run` | **5 files, 61 tests passed** (54 previous + `tests/content.test.ts`: new species/products/recipes catalog checks, ducks in the coop, goat cheese, down workshop gating, lumen gating, secret variety never sold, collector filter) |
| `npx tsx tools/art/build-sprites.ts` | `56 varieties, 13 buildings, 22 icons (22 from Codex batch)` |
| `npm run build` | OK (JS 1.36 MB, 371 KB gzip) |
| `npm run screenshots` | 9 screenshots, UI smoke test passed, **no console errors** |
| `npm run balance -- --days 120 --seeds 4` | `docs/balance-report.md`; 120-day net worth idle 10.6 k / casual 293 k / breeder 70 k / industrial 44 k |
| `npx tsx tools/balance-sim.ts --days 120 --seeds 12 --only breeder` | first red day 31–62, first blue on 6/12 seeds (67–119) — see BALANCING.md iteration 9 |
| `npm run perf` | 100 / 500 / 1000 animals: 0.28 / 1.11 / 2.12 ms per simulated second (p99 2.40), saves 35 / 152 / 297 KiB |

Manual playtest 0.2 (in-app browser, real clicks + accelerated time between
actions): new game → bought a Pékin duck (lands in the coop) → built a pen
(drop + dust) → bought an Alpine goat → clicked the coop bubble (pop, “+11 / +2”,
eggs flying to the stock gauge) → sold all milk (cash sound, coins to the
money counter, “+257 ¢”) → researched automation (float text) → collector with
the new filter set to “Œuf” in the inspector (duck eggs stayed in the coop) →
picked two ducks and bred them (odds shown, duckling born) → daily report toast
→ showcase farm with goats, alpacas and lumen larvae in their enclosures,
encyclopedia lists 12 species / 56 cards. Found and fixed: “undefined” error
toast after silent successes; research float text at the screen corner; the
showcase egg line jammed by duck eggs (→ collector filter + hints); duck/goat
too profitable.

Frame timing at 1000 animals (`?bench=1000`, zoom 1×): “Collect all” costs
≈4–8 ms of script. Occasional ≈0.9 s frames were seen around day changes even
with no collect; the Long Animation Frame API reported **0 ms blocking and no
script** for them, i.e. the delay is outside the page's JS (embedded pane,
with a balance run loading the CPU at the time). Not reproduced in a normal
browser tab — not measured there.

## Commands run and observed results — 0.1.0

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

## Next tasks (after 0.2)

1. Human playtest of the breeding pace (BALANCING iteration 9) and the mid-game
   plateau now visible in the daily report.
2. Belt splitters, a multi-input machine UI, and an industrial bot that runs
   the dairy/textile/down lines.
3. English strings for the 0.2 content, touch controls, Electron build.

## Next tasks (0.1, kept for history)

1. Human playtest and mid-game re-tune (storage upkeep or deeper processed markets).
2. Belt splitters/filters and a multi-input machine UI (neon textile line).
3. Complete English strings; touch controls; Electron desktop build.

## 0.3 — interface redesign (2026-12-18)

Commands run and observed results:

- `npx tsc --noEmit` — clean.
- `npm test` — 5 files, 61 tests passed.
- `npm run build` — OK (JS 1.36 MB / 372 KB gzip; CSS 34 KB; fonts bundled).
- `npm run screenshots` — 9 screenshots, smoke test “pen built through the UI
  (1 → 2 buildings)”, no console errors. The smoke test now checks with
  `elementFromPoint` that its click lands on the canvas, since the HUD plates
  cover more of the screen than before.
- Visual review at 1440×900, 900×640 and 800×666 (HUD, dock, market, animals,
  research, encyclopedia, build tray, inspector, confirm dialog).
- Played with real clicks in the browser pane on a new game: build pen
  through the tray, buy a Prim'Holstein, collect with the round button (items
  fly into the crate, badge clears), sell eggs at the market (+18 ¢ float,
  coins into the credits track). Objective card advanced 1 → 3.

Bugs found while playing and fixed: objective card stayed hidden after
picking a building in the tray; dock icons vanished below 960 px (the label
rule hid them too).

## 0.4 — 15 more species (2026-12-18)

Commands run and observed results:

- `python3 tools/gen-varieties.py` — 115 varieties, all 20 ranks covered.
- `npm run sprites` — 115 varieties, 37 item icons (22 Codex, 15 hand-authored, 0 fallback); review sheets checked by eye.
- `npx tsc --noEmit` — clean. `npm test` — 5 files, 67 tests passed (6 new: catalog, production per habitat, research gates, recipe value, mozzarella, merchant lean).
- `npm run build` — OK (JS 1.40 MB / 380 KB gzip).
- `npm run screenshots` — 10 screenshots (new `10-new-species.png`), UI smoke test passed, no console errors.
- `npm run balance -- --days 120 --seeds 12` — casual 310 k, breeder 66 k (blue on 11/12 seeds), industrial 65 k; see BALANCING.md iterations 10–12.
- Played in the browser pane with real clicks: bought a quail and a turkey at the coop shop, collected 10 quail eggs + feathers after 2 in-game minutes, sold 11 quail eggs (+36 ¢). Showcase farm, research panel (3 new nodes) and encyclopedia (115 entries) checked, no console errors.

## 0.5 — map colours, readable breeding, sell all (2026-12-18)

- `npx tsc --noEmit` clean; `npm test` 68 passed (new: sell all matches its quote); `npm run build` OK; `npm run screenshots` 10 screenshots, smoke test passed, no console errors.
- Played with real clicks: picked two hens in the coop window (couple card, baby odds with a silhouette for the undiscovered mutation), started breeding (parents met under the heart, "en amour" tags, progress bar), saw the birth ("Bébé ! Leghorn" label, chick between the parents with its growth bar). Collected, then Vendre → confirmation "21 ressources … environ 127 ¢" → money 394 → 521 (+127, as quoted), stock 0.
- Checked a building placed on a tree hides it. Map change is visual only: ground buildability and the balance numbers are unchanged.
- Bugs found while playing and fixed: the Vendre button covered the bottom of the inspector (inspector now stops above the round buttons); the 3-step breeding guide showed while only one adult was free.

## 0.6 — 21 more species, sell without confirmation (2026-12-18)

- `python3 tools/gen-varieties.py` → "196 True"; `npm run sprites` → "196 varieties, 13 buildings, 54 icons (22 from Codex batch, 32 hand-authored, 0 fallback)".
- `npx tsc --noEmit` clean; `npm test` 73 passed (5 new 0.6 tests); `npm run build` OK; `npm run screenshots` OK, smoke test passed, no console errors.
- `npm run balance -- --days 120 --seeds 12` (~10 min): see BALANCING iteration 13.
- Played with real clicks (seed 5): merchant offered a Mondain pigeon, bought it (3000 → 2918), it produced feathers and manure; researched Mini-élevage from the Research panel (2902 → 1802), bought a Carnica bee from the merchant, it produced honey and beeswax; Collecter then Vendre sold the whole stock with no dialog (1079 → 1292, stock 0). Collection counter shows /196. No console errors.
- Seen while playing: the starting coop fills to 40/40 in a few in-game days, after which nothing more is produced until you collect (existing behaviour, shown by the red "!" badge).

## 0.6.1 — dock animals settle into a new enclosure (2026-12-18)

- `npm test` 74 passed (new: dock → new pen, wrong-habitat animal stays, capacity respected); `npx tsc --noEmit` clean.
- Played with real clicks (seed 3): bought 2 Prim'Holstein (dock 2/12), Construire → Enclos à bétail → placed it: both cows were in the pen right away, dock 0, message shown, no console errors.

## 0.7 — client orders (2026-12-18)

- `npx tsc --noEmit` clean; `npm test` 80 passed (6 new: arrival on day 2 with producible goods only, delivery pays the fixed reward without saturation, reputation level, expiry/decline/refill, at most one "discover" order, separate RNG stream, save round-trip and schema 2 → 3 migration).
- `npm run balance -- --days 120 --seeds 12` run twice (~10 min each): see BALANCING iteration 14; rewards lowered after the first run.
- Played with real clicks (seed 3): day 2 → 3 orders appeared, Market button showed "3"; Market → Commandes tab; collected eggs (29 in stock), the 23-egg card turned green and the badge showed a green "1"; Livrer → money 394 → 601 (+207, the shown reward), eggs 29 → 6, reputation 1/5, toast "Commande livrée". Seed 8: found a hens-only farm could get 3 orders it could not fill; capped "discover" orders at one and added a test.
- `npm run screenshots`: new `11-orders`, smoke test passed, no console errors.

## 0.8 — tile grids instead of single-column lists (2026-12-18)

- `npx tsc --noEmit` clean; `npm test` 80 passed; `npm run build` OK; `npm run screenshots` OK, smoke test passed, no console errors.
- Checked in the browser pane: Animals co-op (6 tiles, 5 per row at 800 px), arrival dock (Placer by real click moved the cow into the pen, dock 3 → 2), Market (stock tiles + price board), Orders (ready tile in green), Production machines, Rarity guide (20 rank tiles); at 420 px wide the grids drop to 2 columns.
- Found while checking: panels kept the previous panel's scroll position (Market opened half-way down); now reset when the panel or tab changes.

## 0.8.1 — pictures on research cards (2026-12-18)

- 7 hand-drawn UI icons added to `tools/art/ui-icons.ts`; `npm run sprites` → 54 item icons, UI sheet rebuilt.
- `npx tsc --noEmit` clean; `npm test` 80 passed; `npm run build` OK; `npm run screenshots` OK, no console errors.
- Browser pane: Research panel, 24 cards, 0 without a picture, 0 broken images; bought "Rayonnages" by a real click (5000 → 4550), card turned green with a check.

## 0.9 — research tree (2026-12-18)

- `npx tsc --noEmit` clean; `npm test` 80 passed; `npm run build` OK; `npm run screenshots` OK, no console errors.
- Browser pane (showcase farm, never saved): 24 nodes, 0 overlapping, 0 overflowing; links 8 open / 5 done / 1 locked match the research state. Bought "Génétique appliquée II" by a real click (12 480 → 7 480), node and link turned green, header 10/24 → 11/24. At 420 px wide the tree scrolls sideways.
- Found while checking: long descriptions ran under the buy button; clamped to two lines (full text in the tooltip).

## 0.10 — family trees and pure lines (2026-12-18)

- `npx tsc --noEmit` clean; `npm test` 84 passed (4 new: lineage rule, pedigree memory + daily prune, +5 %/gen bonus capped at +25 %, schema 3 → 4 migration); `npm run build` OK; `npm run screenshots` OK, no console errors.
- Browser pane (showcase farm, never saved): bred 4 generations of Leghorn by script with real game rules (lines 2 → 3 → 4, then a Rhode Island Red mutation at line 1); opened "Arbre généalogique" by a real click: 15 nodes over 4 columns, sold ancestors marked "parti", the mutation link purple; clicking Écrou-64 (sold) opened its own tree: "4ᵉ génération de Leghorn d'affilée … +15 %".
- `npm run balance -- --days 120 --seeds 12`: net worth day 120 idle 10,608 / casual 365,176 / industrial 79,066 (unchanged: these bots do not breed); breeder 55,667 (0.7: 61,307), blue on 8/12 seeds (0.7: 9/12). The bonus changes which rolls mutate, so the breeder moves within seed noise; no tuning.

## 0.11 — 20 more species, co-op catalogue, easier selection and moves (2026-12-18)

- `python3 tools/gen-varieties.py` → 270 varieties, ranks 1–20 all present; `npm run sprites` → 270 varieties, 68 icons (22 Codex, 32 hand-authored, 14 recoloured from hand-authored, 0 fallback).
- `npx tsc --noEmit` clean; `npm test` 88 passed (4 new: 0.11 catalogue/sprites/chains, every new species produces in its building, no new species out-earns the best older one of its building per slot, co-op catalogue); `npm run build` OK; `npm run screenshots` OK, smoke test passed, no console errors.
- Profit check per slot and per day before the tests: chinchilla (69 vs best coop 48) and Bactrian camel (71 vs 69) were too strong → slowed to 135 s and 125 s.
- Browser pane, showcase farm (never saved), 1280×800:
  - Map: selected a hen by a real click; "Déplacer" → destination list + green enclosure on the map → clicked the second coop: the hen moved, toast "Margot-7 s'installe dans : Poulailler".
  - Drag-and-drop: dragged a sheep onto the goat pen: it moved (5/6). First try grabbed the sheep on top of the pile instead of the selected one → the selected animal now wins a drag. Dragged a sheep onto the coop: refused ("Cet enclos ne convient pas à cette espèce."), the sheep went back.
  - Co-op catalogue: 38 species listed, filters by building; bought a mute swan by a real click (12 480 → 12 320), it went into the coop.
  - Encyclopedia "Par espèce": shelves checked for the new species (swan, partridge, fallow deer, Bactrian camel, Prismouche, Cristalisse).
  - 420 px wide: enclosure sheet readable once the stock moved to its own row (it was a tall column).
  - Found: after shrinking the window to 420 px and back to 1280 px, the canvas stayed 420 px wide (right of the map black). Fixed with a ResizeObserver on the game container; checked: canvas back to 1280×800.
- `npm run balance -- --days 120 --seeds 12`: net worth day 120 idle 10,616 / casual 324,503 / breeder 61,267 / industrial 99,052 (0.10: 10,608 / 365,176 / 55,667 / 79,066). Breeder reaches blue on 7/12 seeds (0.10: 8/12), first red around day 40 as before. The bots still buy only the six base co-op breeds (not the new catalogue); the changes come from the larger species pool (merchant offers and research). Not tuned further.

## 0.12 — 29 more research nodes (2026-12-18)

- 11 new research effect types wired into the simulation (upkeep, per-building production, enclosure buffer, growth time, breeding rest, machine speed, market sale price, order slots and rewards, shop prices, animal resale).
- `npm run sprites` → 3 new hand-drawn UI icons (vet cross, heart, order scroll); `npx tsc --noEmit` clean; `npm test` 92 passed (4 new: all 53 nodes reachable without cycles, husbandry/genetics bonuses incl. more eggs from a heated coop, sale/shop/resale/order bonuses, machine speed stacking); `npm run build` OK; `npm run screenshots` OK, smoke test passed, no console errors.
- Browser pane, showcase farm (never saved): 53 nodes, 0 overlapping, every card has a picture, 0 broken images. Bought "Bacs de collecte" by a real click (12 480 → 11 280): the coop's buffer went 40 → 60 and "Silos d'enclos" unlocked. Branch tabs checked (Élevage, Commerce); at 420 px the tabs wrap and the tree scrolls sideways.
- Found while checking: 53 nodes stacked into a 5,540 px tall tree → added branch tabs (default: Élevage).
- `npm run balance -- --days 120 --seeds 12` (bots now also buy a few new nodes): net worth day 120 idle 10,616 / casual 423,752 / breeder 59,376 / industrial 353,173 (0.11: 10,616 / 324,503 / 61,267 / 99,052). Industrial money at day 120: 98,366 (0.11: 11,658); the rest of its net worth is an unsold hoard (22–44 k items on 3 seeds checked). Vet care (−15 % upkeep) and +15 % production lift the bot that was eaten by upkeep with ~700 animals; it still earns less cash than the casual bot (155,549). Not tuned further.
