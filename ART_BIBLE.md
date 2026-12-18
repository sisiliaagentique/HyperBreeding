# Art bible

## Direction

Industrial, grimy, slightly dystopian agriculture: concrete yards, rusted
sheet metal, hazard stripes, steel pens, dead grass, mud and water — with
animals as the readable, warm-coloured life in it, and rarity glows as the only
saturated accents.

## Technical rules

- **Tile size 16 × 16**, rendered with nearest-neighbour filtering at integer
  zooms 1×–5× (default 3×). No sub-pixel camera (`roundPixels`).
- **Light from the top-left:** highlight top/left edges, shade bottom/right.
- **1 px dark outline** `#16130f` around objects and animals; no anti-aliasing,
  no gradients (dithering only for ground variation).
- **Max ~6 colours per object**, plus rarity glow for blue/purple fictional
  varieties.
- Animals: 16 × 16, two idle frames (a 1 px bob), one template per visual family
  (`bird_small`, `bovine`, `porcine`, `ovine`, `bird_large`, `rodent`, `bovine_large`,
  `lagomorph`), recoloured and patterned per variety from `varieties.json`
  (`look`: body, shade, light, accent, pattern, extra, glow).

## Palette

| Role | Colours |
|---|---|
| Ink / outline | `#16130f` |
| Steel | `#3c4148` `#5b626b` `#8a929b` `#c3c9cf` |
| Rust | `#5a2e1c` `#8a4a26` `#b8692f` |
| Cardboard / wood | `#8a6a44` `#b08a5a` `#d2b07a` |
| Concrete | `#6b6863` `#8f8b84` |
| Soil / mud | `#3a2a1e` `#5a4230` `#7a5c40` |
| Hazard / signal | `#d9a632` yellow, `#3fb6c8` cyan, `#b33a32` red |
| Rarity tiers | yellow `#E9C34A`, red `#E75C62`, blue `#4D91FF`, purple `#AD72F8` |

UI: near-black panels (`#14110e`), 1 px light bevel, hazard-stripe headers,
monospace numerals, French labels.

## Readability

- Each tier has a **symbol** (● ▲ ◆ ✦) and stars; colour is never alone.
- Non-yellow animals carry a small tier marker above them on the map.
- Product bubbles show the item icon + quantity; full buffers show a red “!”.
- Ghost placement turns red with the reason when a building cannot be placed.

## UI (0.3)

“Riveted agro-steel”: mobile-game furniture made from the farm's materials.

- **Plates**: blued steel gradient `#566679 → #3b4758 → #283241`, 3 px ink
  outline `#0d1117`, 16 px radius, four rivets, hard 5 px drop.
- **Window headers**: hazard stripes (`#f5bb34` / `#1c180e`) around an inset
  steel title plate; close = red disc.
- **Buttons**: candy gradient + bottom lip; green = buy / go, gold = selected,
  red = danger, steel = neutral. Disabled = desaturated, never hidden.
- **Numbers**: Lilita One with a 4 px ink stroke (`paint-order: stroke`) and
  a 2 px drop. Body text: Signika 400–700.
- **Resources**: track (dark well, colour fill showing the cap) + number +
  48 px icon biting the right end + small caption above. Icons bounce when
  items or coins land on them.
- **Icons**: 16×16 flat regions auto-shaded by `tools/art/ui-icons.ts`
  (lit top/left, shaded bottom/right, ink outline), shown at 2–3×.
- Motion only answers the player (button press, panel open, landing items),
  plus three idle cues that ask for action: the breathing *Collecter* button
  when something is ready, the nudging dock alert, the red stock alarm.

## Pipeline & provenance

Every sprite is **generated from code** in `tools/art/` and written to
`public/assets/` by `npm run sprites` (deterministic, byte-identical output):

- `pixel.ts` — canvas, palette helpers, matrix drawing, outline, scaling.
- `animals.ts` — family templates, patterns, glow halo, idle bob.
- `world.ts` — ground tiles (8 types × 4 variants), decor, buildings, belts.
- `codex/items.ts`, `codex/items2.ts` — the 22 item icons (14 + 8), produced by
  **OpenAI Codex CLI** in two batches from a written spec and reviewed before
  import (see `tools/art/codex/PROVENANCE.md`).
- 0.2 added four animal families to `animals.ts`: duck (orange bill and feet),
  caprine (backward horns, beard), camelid (long neck, fleece), larva
  (segmented body for the fictional Lumen; glows like other fictional rarities).
  `tools/art/preview/new-animals.ts` renders a review sheet of those rows.

- 0.4 added 13 animal families (turkey, goose, quail, guinea, donkey,
  equine, buffalo, yak, peafowl, cervid, tortoise, jelly, salamander) and
  `items3.ts`, 15 item icons hand-authored in the same palette + rows format
  as the Codex batch (they are **not** Codex output; the sprite build log
  counts both sources separately). Review sheets: `npx tsx
  tools/art/preview/new-animals.ts out.png <firstSpeciesId>` and
  `tools/art/preview/items.png`.

- 0.6: 9 more animal templates in `animals.ts` (pigeon, pheasant, snail, bee, cricket, camel, zebu, croc, shroom) and `items4.ts`: 17 product icons drawn as 11 hand-made shapes (bottle, jar, egg, skein, wedge, bolt, sack, lump, flower, cocoon, hair) recoloured per product. Not Codex output.
- 0.5: ground palette `G` in `world.ts` (brighter grass, meadow, ponds, tracks), decor kinds 7–10 (flowers, bush, mushrooms, water lily) and `treeSprite()` (oak, pine, apple, birch, 32×40, bottom-anchored; preview `tools/art/preview/trees.png`).

- `ui-icons.ts` — the 18 HUD/dock icons (coin, crate, book, sun, moon, tools…),
  drawn by hand as flat colour regions and shaded by code.

No external image, font sprite or asset pack is used (the two UI fonts are
OFL-licensed web fonts, see README). `screenshots/sprite-sheet.png`
is a 3× preview of the generated sheets.
