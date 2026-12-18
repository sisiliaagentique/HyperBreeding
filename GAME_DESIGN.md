# Game design — HyperBreeding

An original 2D top-down pixel-art farming tycoon with a creature-collection
layer, in a grimy industrial / dystopian agricultural setting. Mouse first.
Player-facing language: French (localization-ready).

## Pillars

1. **A farm that becomes a factory.** Start with a hand-fed coop; end with
   collectors, belts, packers and a shipping dock that sell while you breed.
2. **Collection with a readable rarity ladder.** 36 varieties on a strict
   20-rank ladder; the encyclopedia shows what you have, what exists, and hints.
3. **Every rule is explicit.** Odds are shown before a breeding; prices explain
   their saturation; machines tell you why they stopped.

## Core loop

```
buy animals → they produce into the enclosure buffer → collect (click bubble,
"Tout collecter", or a collector + belts) → sell at the market (saturation) or
process in machines → money → enclosures, parcels, research, rarer animals
                          ↘ breed pairs → chance of a rarer variety (mutation)
```

## Rarity (mandatory model)

Rarity belongs to the **variety**. Tiers, from common to rarest:

| Tier | Colour | Symbol | Ranks |
|---|---|---|---|
| Jaune (yellow) | `#E9C34A` | ● | 1–5 |
| Rouge (red) | `#E75C62` | ▲ | 6–10 |
| Bleu (blue) | `#4D91FF` | ◆ | 11–15 |
| Violet (purple) | `#AD72F8` | ✦ | 16–20 |

`globalRank = tierIndex × 5 + stars`. One star of a higher tier is always rarer
than five stars of the tier below (tested exhaustively, 20 × 20 pairs). Colour
is never the only signal: every badge shows symbol, stars and “Rang n/20”.
Base value rises strictly with rank across the whole catalogue (tested).

## Content

- **Species (12):** poule, canard, vache, chèvre, cochon, mouton (conventional,
  coop/pens); autruche, capybara, alpaga, bison (exotic enclosure, research
  “Faune exotique”); Néolapin (fictional, Biolab) and Lumen (fictional silk
  larva, research “Sériciculture lumen” after Biolab). Real breeds keep factual descriptions; every
  fictional variety is labelled as such in data and UI.
- **Varieties (56):** every one of the 20 ranks is represented. Four purple
  varieties are *secret* (hidden name until discovered).
- **Items (22):** raw (œuf, œuf de cane, duvet, lait, lait de chèvre, laine,
  lisier, œuf d'autruche, plumes, duvet de bison, fibre d'alpaga, fibre néon,
  soie lumen) and processed (boîte d'œufs, produits laitiers, fromage de
  chèvre, textile, textile premium, couette, tissu lumen, engrais, caisse de
  viande).
- **Chains added in 0.2:** duck eggs → egg packer; goat milk → dairy (fromage
  de chèvre); alpaca fibre → textile mill (premium); down + textile → down
  workshop (couette); lumen silk → textile mill (tissu lumen, the most
  valuable good).
- **Buildings (14, belt included):** poulailler, enclos, enclos exotique, clapier-labo,
  entrepôt, emballeuse, laiterie, filature, atelier de duvet, méthaniseur,
  unité de transformation, station de collecte, convoyeur, quai d'expédition.
- **Research (17 nodes)** unlocking machines, species, capacity, storage,
  production, mutation multipliers, merchant offers + auctions, belt speed.

## Breeding

Two adults of the same species, in the same enclosure, with a free slot, not on
cooldown, and the fee paid. After `breedSeconds` one baby is born:

1. One uniform roll against the cumulative mutation chances of every variety
   that lists this exact pair as a source (rarest first).
2. Otherwise the baby inherits one parent's variety (50/50).
3. Effective chance = base × research multiplier × pity, capped at 50 %.
   Pity: +4 % per failed breeding of that species that *could* have mutated,
   capped ×3, reset by a mutation.

The inspector shows the exact odds for the selected pair before confirming.
Babies grow before producing. A mutation triggers a banner, a log entry and an
encyclopedia discovery.

## Economy

- **Market:** sell only. Price = ref × clamp(drift × max(floor, 1 − saturation)).
  Saturation grows with each unit sold (1/marketDepth) and halves every 90 s;
  drift is a bounded, mean-reverting walk. No buy/sell loop on goods.
- **Coop shop:** 4 basic breeds at +20 %. **Merchant:** 3 (+2 with research)
  random offers per day, mostly yellow/red, rarely blue, never purple, +35 %.
- **Auctions** (after “Réseau marchand”): every 2 days, one red/blue/rarely
  purple lot, in-game currency only, NPC bidders with hidden ceilings,
  anti-snipe extension, escrow refunded when outbid. **No real money anywhere.**
- **Upkeep** each dawn per animal (babies half). Unpaid upkeep halves production
  that day. Anti-soft-lock aid if you have no animals, no goods and no money.
- **Animals** sell back at 60 % of base value (30 % for babies).
- **Parcels:** 8 × 8 map of 16 × 16 tiles; buy adjacent parcels, price grows
  ×1.45 per parcel owned plus distance.
- **Processing** (“unité de transformation”): non-graphic, an animal becomes
  meat crates; no blood, no gore, a confirmation dialog.

## Automation

Collector (1 tile, must touch an enclosure) pulls from it every 2 s into a
20-unit buffer and pushes onto any adjacent belt pointing away. An optional
**filter** makes it take a single product (mixed coops: hens' eggs go down the
belt, duck eggs and down wait in the coop for a manual harvest); a machine or
belt jammed by a refused product says so and points to the filter. Belts move
one item per tile at 2 tiles/s (×2 with research). Machines accept only their
recipe's inputs, show *waiting input / output full / no recipe / working*, and
push output onto outgoing belts. Belts can end in a machine, a warehouse
(→ global stock), or a shipping dock (sells automatically, 8 % fee). Items are
conserved (tested: 40 eggs in, 40 eggs accounted for).

## Feedback (“juice”)

Every gain is seen and heard, so the loop feels rewarding without reading
numbers: harvest = bubble pop + sparkle ring + floating “+N” + icons flying to
the stock gauge, with a pentatonic pitch that climbs for quick successive
harvests; market sales = cash-register sound scaled to the amount + coins
flying into a rolling money counter; belt deliveries to the shipping dock are
aggregated per dock (one sound + “+X ¢” per ~0.7 s, never a flood); machines
puff and squash on each craft; buildings drop in with dust and a tiny camera
shake; births sparkle in the tier colour, mutations add a flash and a burst;
a new parcel glows gold. A daily toast reports sales vs upkeep, which is where
market saturation becomes visible. Effects are culled off-screen, capped
(90 DOM effects), and reduced-motion turns them off (sounds stay).

## Tutorial (7 objectives, skippable, rewarded)

Build an enclosure → acquire an animal → collect → sell → breed → research
automation → buy a parcel.

## Non-goals / constraints

No real-money transactions or loot boxes. No copied assets or UI from any
existing game; the camera angle is the only borrowed convention.
