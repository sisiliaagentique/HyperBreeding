# Changelog

## 0.3.0 — 2026-12-18

### Changed
- Whole interface redesigned in a chunky mobile-game style (“riveted
  agro-steel”): blued steel plates with rivets, hazard-striped window headers,
  3D candy buttons (green = buy/go, gold = selected, red = danger), round
  close buttons, stroked display numbers.
- Resources shown like strategy/tycoon mobile games, top right: capped tracks
  with a fill gauge, a big stroked number and a large icon overlapping the end
  — credits (with yesterday's net result), global stock (“Max : N”, turns
  orange near full and flashes red when full) and collection progress.
- Clock plate with sun/moon and a day-progress strip; speed buttons as a
  segmented plate; save and settings as round buttons.
- Bottom dock with pixel icons for every tool and window; a large round
  “Collecter” button with a red badge counting buildings to empty.
- Build menu is now a sideways-scrolling tray above the dock with price tags.
- Objective card with step dots and coin reward; toasts in the top centre;
  breeding odds shown above the animal list; panels open with a short pop.
- Fonts: Lilita One (display) and Signika (text), bundled with the build.

### Added
- 18 shaded 16×16 UI icons drawn as flat regions and auto-shaded by
  `tools/art/ui-icons.ts` (sheet `public/assets/ui/icons.png`).

### Fixed
- Screenshot smoke test now clicks a tile that is not covered by UI plates;
  `window.hbSelect` debug hook exists again, so screenshot 03 shows an
  inspector.

## 0.2.0 — 2026-12-18

### Added
- 4 species, 20 varieties: canard (Pékin, Coureur indien, Rouen, Cayuga,
  fictional Mercure), chèvre (Alpine, Saanen, Anglo-nubienne, Angora, Col noir
  du Valais, fictional Basalte and secret Éclipse), alpaga (Huacaya, Suri, gris
  rosé, fictional Givre), and the fictional Lumen silk larva (ambré, azur,
  nacré, Diadème). 56 varieties / 12 species in total, all 20 ranks covered.
- 8 items (œuf de cane, duvet, lait de chèvre, fromage de chèvre, fibre
  d'alpaga, soie lumen, tissu lumen, couette) with Codex-made icons (batch 2,
  reviewed), 5 recipes, the down workshop, research “Plumasserie” and
  “Sériciculture lumen”; alpacas join “Faune exotique”. Ducks and goats are
  sold by the coop.
- Four new procedural sprite families (duck, caprine, camelid, larva).
- Collector item filter (inspector menu) for mixed enclosures; jam hints on
  machines and belts that refuse a product.
- Feedback: synthesised SFX (combo pops, cash register, dock deliveries,
  machine thunks, births, research, parcels, demolition), particles, items and
  coins flying to the HUD, rolling money counter, build drop + dust, animal
  hops, mutation flash, parcel glow, daily sales/upkeep report.
- Tests for the new content and the collector filter (61 tests).

### Changed
- Duck and goat products priced so a common hen still pays back fastest
  (duck egg 9, down 26, goat milk 16; duck cycle 40 s / 150 s).
- Balance bots: skip animals whose output no longer pays its upkeep; the
  industrial bot filters its line collectors and builds storage first;
  `--coop` and `--diag` flags for experiments.

### Fixed
- “Recherche terminée” float appeared at the screen corner (button re-rendered
  before its position was read).
- A successful action with no sound showed an “undefined” error toast.

## 0.1.0 — 2026-12-18

First public version.

### Added
- Deterministic simulation core with seeded PRNG, 10 ticks/s, 120 s days.
- 20-rank rarity model (4 tiers × 5 stars) with exhaustive tests.
- 8 species, 36 varieties (real and labelled fictional), 14 items, 13 buildings
  + belts, 6 recipes, 15 research nodes, all in JSON.
- Farm map with 64 parcels, construction with placement ghost and reasons.
- Breeding with visible odds, mutations, pity, cooldowns, growth.
- Market with saturation and drift, coop shop, daily merchant, auctions with
  NPC bidders (in-game currency only), upkeep, anti-soft-lock aid.
- Collectors, moving conveyor items, machines with statuses, warehouse,
  shipping dock, non-graphic processing unit, production dashboard.
- Encyclopedia with silhouettes, filters, hints and collection progress;
  rarity guide; 7-step tutorial; settings (volume, UI scale, language,
  reduced motion, grid, animation cap).
- Saves: autosave, checksum, atomic write + backup, recovery, migrations v1→v2,
  JSON export/import.
- Procedural pixel-art pipeline; item icons generated with Codex CLI (reviewed).
- Tools: balance bots, perf benchmark, Playwright screenshots + smoke test.
- CI (type-check + tests) and GitHub Pages deployment.

### Balance
- Mutation odds raised (yellow targets ×1.25, red ×1.95, blue ×1.5) and
  breeding cooldowns −35 % after bot simulations; price floor kept at 45 %.
