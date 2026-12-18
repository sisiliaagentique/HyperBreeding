# Changelog

## 0.12.0 — 2026-12-18

### Added
- 29 new research nodes (53 in all), each with a real effect in the game:
  - Husbandry: collection troughs and enclosure silos (+20 / +40 goods before
    an enclosure is full), larger enclosures II and modular enclosures (+2 / +3
    slots), vet care and vet clinic (upkeep −15 % each), precision nutrition
    and precision husbandry (+15 % production each), and one +20 % production
    bonus per building (heated coop, rotational grazing, exotic climate
    control, lab incubators).
  - Genetics: nursery and heated incubators (babies grow 40 % then 30 %
    faster), fertility tracking (rest between breedings −40 %), genomics and
    gene editing (mutation odds ×1.3 each, the second also shortens breeding).
  - Processing: fast motors and lean lines (machines +25 % each), quality
    label and protected origin (every market sale +5 % each).
  - Logistics: vertical warehouse and automated silo (+300 / +600 storage),
    magnetic belts (conveyors +50 %).
  - Trade (new branch): order desk and loyalty contracts (more client orders
    open at once, +15 % order rewards), haggling (co-op and merchant −10 %),
    animal broker (+25 % when selling animals), caravans (+2 merchant offers).
- Branch tabs above the research tree (with done/total and a green dot where
  something can be bought now), so a branch fits on screen.
- Three hand-drawn UI icons for research cards: vet cross, heart, order scroll.

### Changed
- The "Logistique et commerce" branch is split into "Logistique" and
  "Commerce".
- Balance bots also buy a few of the new nodes.

## 0.11.0 — 2026-12-18

### Added
- 20 new species (68 in all, 270 varieties): swan, partridge, dove,
  chinchilla, mealworm and blue morpho butterfly (coop); fallow deer, Bactrian
  camel, gayal, collared peccary (livestock pen); eland, guanaco, cassowary,
  green iguana and paca (exotic enclosure); and five fictional lab species
  (Prismouche, Cristalisse, Orageon, Pyrolapin, Lunacerf). Each has a chained
  line of 3 to 5 varieties ending in a blue (or secret purple) one.
- 14 new products. Their icons reuse the pixel rows of existing hand-drawn
  icons with new palettes (eggs, fibres, milk, jars, antlers, feathers).
- Species catalogue in the co-op: the starting breed of every unlocked
  species is always for sale (×1.6 of its value, dearer than the merchant),
  with filters by building. A species you just researched can now be bought
  right away.
- Moving animals: drag an animal on the map onto another enclosure; or press
  "Déplacer" on its sheet (or ↔ on its tile) to see every enclosure that fits
  it, with free slots, as buttons and highlighted on the map (green: room,
  red: full). Esc cancels.
- Encyclopedia "By species" view (now the default): one shelf per species,
  common to rare, with its own progress bar and a "complete" mark.

### Changed
- Animal selection on the map: the animal is picked under the pointer when the
  button goes down (a walking animal is no longer missed), by its sprite
  outline, topmost first; clicking again on a pile cycles through it; the
  selected animal stops walking and gets a pointer above it; hovering shows a
  ring and a hand cursor.
- Animal sheet: actions (Move, Tree, Sell, Process) sit at the top as big
  buttons; closing the sheet goes back to its enclosure.
- Enclosure sheet: slots, output and stock as compact counters with Collect
  under them; animals as a grid of tiles (♡ to pair, ↔ to move); the breeding
  guide is one line; the description is cut to two lines.
- Panels and sheets open scrolled to the top when the selection changes.
- Only blue and purple animals wear a rarity marker on the map (red ones were
  common enough to clutter it).

### Fixed
- After the window was resized (phone rotation, devtools…), part of the map
  could stay black: the canvas now follows its container.
- Chinchilla and Bactrian camel were slowed so they do not out-earn every
  older species of their building.

## 0.10.0 — 2026-12-18

### Added
- Family trees: every animal sheet has a "Family tree" button that opens
  its pedigree over four generations (animal, parents, grandparents,
  great-grandparents). Links show a pure line (same variety, gold), a cross
  (grey) or a mutation (purple, dashed); bought founders end the tree.
  Clicking an ancestor opens its own tree, even after it left the farm.
- Lineage: each animal counts how many generations of its variety came in a
  row (bought animals and mutations start a new line at 1). Two partners of
  the same line get +5 % mutation chance per shared generation, up to +25 %;
  from generation 5 the sheet shows "Pure line".
- The farm remembers ancestors that were sold for as long as a living animal
  descends from them (3 generations); the rest is forgotten each morning, so
  saves stay small.

### Changed
- Save format 4: existing saves rebuild lineages from the parents still on
  the farm.

## 0.9.0 — 2026-12-18

### Changed
- Research is now a tree instead of a flat grid: five branches (Husbandry,
  Genetics and lab, Fauna, Processing, Logistics and trade), read left to
  right by prerequisite depth, with curved links between each research and
  what it unlocks. Links are grey and dotted while locked, gold when the
  next step is available, green once bought. Each branch shows how much of
  it is done, and the panel header shows the total (for example 11/24).

## 0.8.1 — 2026-12-18

### Changed
- Every research card has a picture: the building it unlocks, the animals
  it brings, or a new pixel icon for bonuses (shelves, fence, DNA, boost
  arrow, fast conveyor, auction gavel, hourglass). Bought research glows
  green with a check mark; locked research is greyed out.

## 0.8.0 — 2026-12-18

### Changed
- Lists became game-style tile grids (several columns, two on phones):
  - Animals (co-op, merchant, auction, arrival dock): each animal is a tile
    with its sprite on a rarity-lit pedestal, its rarity, where it will
    live, and a big price button;
  - Market: one tile per stocked good (quantity, price and trend,
    sparkline, 1 / 10 / All buttons), then a compact price board for the
    rest instead of a 54-row table;
  - Orders: one tile per order with the client on top;
  - Production: machines as tiles with their picture, rate and status;
  - Rarity guide: one tile per rank with discovered animals as sprites and
    the others as silhouettes.
- Opening another panel or tab starts it at the top.

### Fixed
- Order cards reused the `.ocard` class of the breeding outcome cards; they
  now use their own tile styles.

## 0.7.0 — 2026-12-18

### Added
- Client orders, in a new "Commandes" tab of the Market:
  - up to 3 open orders from 12 fictional clients (bakery, cheese shop,
    hotel, fashion house, lab…), each asking for a quantity of one product;
  - fixed reward above the market (×1.3 raw goods, ×1.6 processed
    goods) and no market saturation, so they are the way out of crashed
    prices;
  - 3 in-game days to deliver from the warehouse; expired or declined
    orders are replaced the next morning;
  - first orders on day 2, only for goods the farm already makes; from day 3
    at most one order at a time asks for something you don't make yet;
  - reputation: every 5 delivered orders raise rewards by 3 % (up to +30 %).
- The Market button shows how many orders are open, in green with a pulse
  when one can be delivered now; delivering plays a bigger coin burst.
- Balance bots (except the AFK one) deliver the orders they can.

### Technical
- Save schema 3: `orders`, `orderRng` (separate RNG stream, so orders never
  change the rest of the simulation) and `stats.ordersDone`; schema-2 saves
  migrate automatically.

## 0.6.1 — 2026-12-18

### Changed
- Building an enclosure moves the animals waiting on the arrival dock that
  live in that habitat into it (oldest first, up to its capacity), with a
  message saying how many moved.

## 0.6.0 — 2026-12-18

### Added
- 21 species (48 in all, 196 varieties). Each has a line of 3–5 varieties
  where every one is bred from the one before, up to a fictional blue (and,
  for the lab, a secret purple).
  - Coop: pigeon, pheasant, guinea pig (free); snail, silkworm, honey bee,
    cricket (new research "Mini-élevage", 1100 ¢).
  - Pen: llama, zebu, red deer, wild boar (finds truffles), mouflon (free);
    dromedary ("Andes et déserts"), musk ox ("Faune des toundras").
  - Exotic: moose ("Faune des toundras"), rhea and vicuña ("Andes et
    déserts"), Nile crocodile ("Faune tropicale").
  - Lab: Lumicorne, Nuagelle, Mycélien ("Bio-ingénierie II", 9000 ¢).
- 17 products (honey, beeswax, truffle, qiviut, vicuña fibre, camel and moose
  milk, snail slime, silk cocoons, cricket flour…) and 6 recipes (silk
  reeling, qiviut spinning, vicuña and cloud weaving, camel and moose cheese).
- 9 new animal sprite shapes and 17 product icons.

### Changed
- "Vendre" sells the whole stock at once, without a confirmation.

## 0.5.0 — 2026-12-18

### Changed
- Map: brighter countryside around the yards — green grass with flowers,
  golden meadows, warm farm tracks, blue ponds with water lilies, less bare
  dirt; new decor (flower patches, berry bushes, mushrooms).
- Breeding is now readable on the farm and in the enclosure window:
  - the two parents walk to each other and wait side by side under a beating
    heart with a pink progress bar;
  - the baby appears between its parents with a "Bébé !" (or "Mutation !")
    label in its rarity colour, and carries a green growth bar until adult;
  - the enclosure window shows the couple as two cards joined by a heart,
    then the babies it can give (inherited variety and every mutation, with
    odds, undiscovered ones as silhouettes); a 3-step guide when two adults
    are free; tags on each animal (in love, Baby + growth, Resting).

### Added
- Trees (oak, pine, apple tree, birch) in groves; purely decorative, a
  building placed on one clears it with a puff of leaves.
- "Vendre" round button above "Collecter" (shortcut V): sells every stored
  resource at the market after a confirmation showing the estimated total;
  its badge shows that estimate.

## 0.4.0 — 2026-12-18

### Added
- 15 species, 59 varieties (115 in total, all 20 ranks still covered):
  - coop: turkey, goose, quail, guineafowl, rabbit;
  - livestock pen: donkey, horse, water buffalo, yak;
  - exotic pen: emu, peafowl, reindeer;
  - bio-lab (fictional): Voltortue, Méduson, Salamandre braise.
- 13 products: goose, quail and emu eggs, angora, donkey and buffalo milk,
  horsehair, yak down, peacock feathers, shed antlers, biocells, star jelly,
  ember scales; 2 processed goods: buffalo mozzarella and donkey-milk soap.
- 5 recipes on existing machines: quail eggs → egg carton (packer),
  mozzarella and soap (dairy), angora and yak down → premium textile (mill).
- 3 research nodes: Volières exotiques (emu, peafowl), Faune des toundras
  (yak, reindeer), Bio-ingénierie (the three lab species).
- 13 new animal sprite families and 15 new item icons (hand-authored).
- The showcase farm (`?showcase`) shows the new species.

### Changed
- Travelling merchant: half of the offers (`merchant.ownedSpeciesBias`) are
  drawn from species already on the farm, so the rarer breeds of what you
  raise still turn up now that 20 species are unlocked at the start. The
  other half is drawn from every unlocked species, which is how the new farm
  species show up from day 1. The coop shop keeps its six staple breeds
  (adding the new ones there made the balance bots worse; see BALANCING.md).
- Goose tuned so it does not out-earn the hen in the coop (egg cycle
  50 → 55 s, down 120 → 150 s).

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
