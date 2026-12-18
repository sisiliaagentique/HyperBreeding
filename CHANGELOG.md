# Changelog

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
