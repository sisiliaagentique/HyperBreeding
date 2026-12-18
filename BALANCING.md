# Balancing

All numbers live in `data/` (no balance constant is hard-coded in the rules).
Evidence comes from `npm run balance`: the real `Sim` played by scripted bots
for 120 in-game days (1 day = 120 s) on 4 seeds. The latest full output is in
[`docs/balance-report.md`](docs/balance-report.md) (+ `.json`).

## Bots

| Bot | Behaviour |
|---|---|
| idle | Collects and sells once per day; never buys anything. Checks the passive floor and that nothing soft-locks. |
| casual | Collects/sells every minute, buys the best income-per-price animal, builds enclosures and warehouses, buys parcels, researches capacity/storage/productivity. |
| breeder | Casual + keeps a 2-slot nursery, breeds the pair with the best `chance × value`, culls duplicates, buys non-yellow merchant offers, researches genetics/exotics/biolab. |
| industrial | Researches automation then shipping; lays a fixed line coop → collector → belt → egg packer → belt → warehouse (later shipping dock); collects every 90 s. |

The bots are deliberately simple and only use the public commands the UI calls.

## Targets

| Metric | Target | Final result (4 seeds) | Verdict |
|---|---|---|---|
| First animal pays for itself | 2–3 days | hen 60 ¢, nets ≈34 ¢/day before saturation | ✓ |
| First parcel | day 15–25 for an active player | casual 21–23, industrial 17–20, breeder 17–22 | ✓ |
| Idle never soft-locks, earns a floor | > 0, no aid needed | ≈90 ¢/day, 0 aid | ✓ |
| First red variety (active breeder) | day 25–35 | day 36–56 | ✗ slightly slow |
| First blue variety (active breeder) | day 60–110 | day 99–104 on 4/4 seeds | ✓ |
| First purple | not within 120 days by breeding (endgame / auction) | none | ✓ by design |
| Automation worth building | industrial ≥ casual by day 120 | 175 k vs 238 k net worth | ✗ raw-goods spam still wins |

## Iterations (evidence → change)

| # | Observation | Change |
|---|---|---|
| 1 | Breeder bot stalled at 4–6 animals: it bought hens and then culled them. | Bot fix (coop-stock producers are never culled). |
| 2 | Breedings blocked because every enclosure was full; ~1.5 breedings/day. | Bot keeps a 2-slot nursery and sells the least valuable adult when an enclosure is full → 1 000+ breedings / 120 days. |
| 3 | Casual net worth plateaued at ≈28 k from day 75: enclosure buffers were full because the 150–300 stock filled up — storage, not production, was the wall. | Bot builds warehouses when stock > 80 %. Kept as a real game lesson (the production dashboard flags full buffers). |
| 4 | Breeder: first red day 48–81, no blue in 120 days. | Red- and blue-target mutation chances ×1.5, then red ×1.3 more; yellow-target chances ×1.25; breeding cooldowns −35 % (chicken 120 → 80 s…). |
| 5 | Tried a lower price floor (`minFactor` 0.45 → 0.30) to weaken raw-goods dumping. | It hurt the industrial line more than the casual spam (industrial 175 k → 52 k, casual 238 k → 196 k), so it was **reverted** to 0.45. |

## Rarity odds (current catalog)

Expected number of breedings of a given pair until the first success, with
pity (+4 % per fail, cap ×3), before research multipliers (genetics I ×1.25,
genetics II ×1.5). Full table: `docs/balance-report.md`.

| Step | Example pair | Base chance | Expected breedings |
|---|---|---:|---:|
| yellow → yellow★★ | Leghorn × Leghorn → Rhode Island | 7.5 % | ≈10 |
| yellow → red | Kunekune × Kunekune → Mangalica | 3.9 % | ≈17 |
| red → blue | Ayam Cemani × Ayam Cemani → Poule Néon | 0.6 % | ≈70 |
| blue → purple | Poule Néon × Poule Néon → Poule Prismatique | 0.08 % | ≈430 |

## Known imbalances / next tuning

1. **Raw goods + warehouses scale too well.** Selling at the 45 % floor is still
   profitable for every species, so “more animals, more sheds” beats
   processing. Candidate fixes: storage upkeep, per-species saturation of the
   upkeep, or processed goods with deeper markets.
2. **First red is ~15 days late** for the breeder bot. The bot pairs poorly
   (it mixes species in one coop); a human should be faster, but a human
   playtest is needed before touching the odds again.
3. **Parcel price growth (×1.45)** becomes the main money sink after 10 parcels
   (≈25 k each); fine as a sink, but late parcels feel punitive.
4. Industrial bot only uses the egg line; dairy/textile/biogas chains are covered
   by unit tests, not by the balance bots.
