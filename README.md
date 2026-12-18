# HyperBreeding

**An industrial pixel-art farming tycoon and creature-collection game.**
Build pens on concrete, breed rare livestock on a strict 20-rank rarity ladder,
then turn the farm into a factory with collectors, conveyor belts and
processing machines. Mouse-driven, playable in the browser, interface in French.

![Farm overview](screenshots/02-farm.png)

| | |
|---|---|
| ![Industry line](screenshots/03-industry-line.png) | ![Encyclopedia](screenshots/05-encyclopedia-detail.png) |
| ![0.4 species: turkeys, geese, horses, buffalo, yak, peafowl, emu, reindeer, lab species](screenshots/10-new-species.png) | ![Research](screenshots/09-research.png) |
| ![Client orders](screenshots/11-orders.png) | |
| ![Rarity guide](screenshots/06-rarity-guide.png) | ![Production](screenshots/08-production.png) |

*Screenshots are captured automatically by `npm run screenshots` from a staged
demo farm (`?showcase`) and a fresh game.*

## Play

- **Web demo:** https://sisiliaagentique.github.io/HyperBreeding/ (deployed by GitHub Actions from `main`)
- **Locally** (Node 20+):

```bash
npm install
npm run dev        # http://localhost:5178
```

## Features

- **20-rank rarity system** — Jaune ● / Rouge ▲ / Bleu ◆ / Violet ✦ × 1–5 stars.
  One star of a higher tier always outranks five stars of the tier below.
  Colour is never the only signal (symbol + stars + “Rang n/20”).
- **270 varieties of 68 species** — real breeds with factual descriptions
  (Marans, Ayam Cemani, Highland, Mangalica, Nez noir du Valais, canard de
  Rouen, chèvre col noir du Valais, alpaga Suri, bison des bois, dinde noire
  de Sologne, oie de Sébastopol, baudet du Poitou, Comtois, Frison,
  Akhal-Teké, buffle Murrah, Angora français, yak blanc de Tianzhu…) and
  clearly labelled fictional ones (Poule Néon, Vache Aurore, Néolapin, larves
  Lumen, Voltortue, Méduson, Salamandre braise…), eight of them secret.
- **Species by habitat** — coop: hen, duck, turkey, goose, quail, guineafowl,
  rabbit, pigeon, pheasant, guinea pig, swan, partridge, dove, chinchilla and
  small livestock (snail, silkworm, bee, cricket, mealworm, morpho butterfly);
  livestock pen: cow, pig, sheep, goat, bison, donkey, horse, water buffalo,
  yak, llama, dromedary, Bactrian camel, zebu, gayal, red and fallow deer, boar,
  peccary, mouflon, musk ox; exotic pen: ostrich, capybara, alpaca, emu,
  peafowl, reindeer, moose, rhea, vicuña, guanaco, crocodile, eland,
  cassowary, iguana, paca; bio-lab: 13 fictional species. Every unlocked
  species can be bought from the co-op catalogue.
- **Hands-on animals** — click an animal on the map (or cycle through a pile),
  drag it onto another enclosure, or press "Déplacer" to see every enclosure
  it fits highlighted on the map.
- **Breeding with visible odds** — pick a couple, see every baby it can give
  with its odds, watch the parents meet under a heart, and the baby appear
  between them and grow up (growth bar); pity counter, cooldowns, research
  multipliers.
- **Family trees and pure lines** — open any animal's pedigree over four
  generations (sold ancestors are remembered); breeding the same variety
  generation after generation raises mutation odds by up to +25 %.
- **Client orders** — bakeries, hotels and labs order your goods at a fixed
  premium that ignores market saturation; deliver in time to build reputation
  and raise every future reward.
- **One-tap economy** — round “Collecter” (C) and “Vendre” (V) buttons: collect
  every building, then sell the whole stock with the estimated total shown.
- **Economy** — dynamic market with saturation and drift, coop shop, daily
  merchant, timed auctions with NPC bidders (in-game currency only), daily
  upkeep, sell-back of animals, parcel purchases.
- **Industry that really moves goods** — collectors, belts (items travel tile by
  tile), collector item filter, egg packer, dairy, textile mill, down
  workshop, biogas digester, non-graphic processing unit, warehouse, shipping
  dock. Machines explain why they stop and how to unblock them.
- **Juice** — synthesised sounds (combo-pitched pops on harvest, cash
  register scaled to the amount, belt deliveries, machine thunks, births,
  research, parcels), particle bursts, items and coins flying to the HUD, a
  rolling money counter, buildings that drop in with dust, animals that hop
  when collected, a mutation flash, and a daily income/upkeep report. All
  motion respects the *reduced motion* setting.
- **Mobile-game interface** — resource tracks top right (credits with
  yesterday's net, stock with its cap, collection), a bottom dock of pixel
  icons, a big round *Collecter* button with a badge, stroked numbers, candy
  buttons, a build tray, objective card.
- **53 research nodes in a tree** (six branches with tabs, prerequisite links; upkeep, growth, machine speed, sale price, order and per-building bonuses), 7-step skippable tutorial, encyclopedia with
  silhouettes, filters, hints and collection progress, production dashboard
  with bottlenecks.
- **Saves** — autosave every 60 s, checksum, atomic write with backup rotation,
  automatic recovery from a corrupt save, versioned migrations, JSON
  export/import.
- **Deterministic simulation** — seeded PRNG stored in the save; the game rules
  run headless for tests and balance bots.

## Controls

| Action | Mouse | Keys |
|---|---|---|
| Select / inspect | left click | |
| Pan | left drag (selection tool), right or middle drag | WASD / ZQSD / arrows |
| Zoom | wheel | `+` `−` |
| Build | dock *Construire* → click; belts: click-drag a line | `B`, `R` / right click rotates |
| Collect a product | click its bubble, or the round *Collecter* button | `C` |
| Market / Encyclopedia | dock | `M` / `E` |
| Speed | HUD buttons | `Space` pause, `1` `2` `3` |
| Close / cancel | | `Esc` |

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Dev server on port 5178 |
| `npm run build` | Regenerates sprites, type-checks, builds `dist/` |
| `npm test` | Vitest suite (rarity, simulation, saves, perf budget) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run sprites` | Regenerates all pixel art into `public/assets/` |
| `npm run balance` | 120-day bot simulation → `docs/balance-report.md` |
| `npm run perf` | Headless benchmark with 100 / 500 / 1000 animals |
| `npm run screenshots` | Playwright: README screenshots + UI smoke test (`npx playwright install chromium` once) |

URL options: `?new&seed=42` new game · `?showcase` staged demo farm ·
`?bench=1000` performance farm (neither of the last two is ever saved).

## Project layout

```
data/        JSON catalogs: species, varieties, items, buildings, recipes, research, balance
src/core     rarity model, PRNG, catalog loading + validation
src/simulation  deterministic game rules (Sim), state, scenarios
src/economy  market pricing      src/animals  breeding rules
src/persistence  saves            src/render   Phaser scene
src/ui       DOM interface        src/i18n     French (complete), English (partial)
tools/       sprite generator, balance bots, perf, screenshots
tests/       Vitest
```

Docs: [GAME_DESIGN](GAME_DESIGN.md) · [ARCHITECTURE](ARCHITECTURE.md) ·
[ART_BIBLE](ART_BIBLE.md) · [BALANCING](BALANCING.md) · [PROGRESS](PROGRESS.md) ·
[CHANGELOG](CHANGELOG.md)

## Known limitations

- English localisation is partial (French is complete).
- No sound assets: effects are synthesised with WebAudio.
- Balance is tuned from bot simulations, not from human playtests yet; see
  [BALANCING.md](BALANCING.md) for the known imbalances.
- Desktop browser only (no touch controls).

## Roadmap

1. Human playtest pass and re-tune mid-game (processing vs. raw-goods scaling).
2. Splitters / filters for belts and multi-input machines in the UI.
3. Seasonal events, contracts, and an Electron desktop build.

## Credits & licence

Code and all art are original. Sprites are generated by code in `tools/art/`;
the 22 item icons were produced with OpenAI Codex CLI (two batches) from a
written spec and reviewed before import. The 18 UI icons are drawn in
`tools/art/ui-icons.ts`. Fonts: [Lilita One](https://fonts.google.com/specimen/Lilita+One)
and [Signika](https://fonts.google.com/specimen/Signika) (SIL Open Font
Licence, via Fontsource). Built with [Phaser](https://phaser.io) (MIT) and Vite.
Released under the [MIT licence](LICENSE).
