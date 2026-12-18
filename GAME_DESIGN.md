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

- **Species (8):** poule, vache, cochon, mouton (conventional, pens/coop);
  autruche, capybara, bison (exotic enclosure, research “Faune exotique”);
  Néolapin (fictional, Biolab). Real breeds keep factual descriptions; every
  fictional variety is labelled as such in data and UI.
- **Varieties (36):** every one of the 20 ranks is represented. Three purple
  varieties are *secret* (hidden name until discovered).
- **Items (14):** raw (œuf, lait, laine, lisier, œuf d'autruche, plumes, duvet de
  bison, fibre néon) and processed (boîte d'œufs, produits laitiers, textile,
  textile premium, engrais, caisse de viande).
- **Buildings (13 + belt):** poulailler, enclos, enclos exotique, clapier-labo,
  entrepôt, emballeuse, laiterie, filature, méthaniseur, unité de transformation,
  station de collecte, convoyeur, quai d'expédition.
- **Research (15 nodes)** unlocking machines, species, capacity, storage,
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
20-unit buffer and pushes onto any adjacent belt pointing away. Belts move
one item per tile at 2 tiles/s (×2 with research). Machines accept only their
recipe's inputs, show *waiting input / output full / no recipe / working*, and
push output onto outgoing belts. Belts can end in a machine, a warehouse
(→ global stock), or a shipping dock (sells automatically, 8 % fee). Items are
conserved (tested: 40 eggs in, 40 eggs accounted for).

## Tutorial (7 objectives, skippable, rewarded)

Build an enclosure → acquire an animal → collect → sell → breed → research
automation → buy a parcel.

## Non-goals / constraints

No real-money transactions or loot boxes. No copied assets or UI from any
existing game; the camera angle is the only borrowed convention.
