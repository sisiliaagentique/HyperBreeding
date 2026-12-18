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
| industrial | Researches automation then shipping; lays a fixed line coop → collector (filtered to hen eggs) → belt → egg packer → belt → warehouse (later shipping dock); builds storage first when the shed is > 80 % full; collects every 90 s. |

Since 0.2 every buying bot skips an animal whose output no longer pays its
upkeep at today's (saturated) price. Experiment flags: `--only breeder`,
`--seeds 12`, `--coop leghorn,holstein,…` (override the coop stock), `--diag`
(dump end-state buildings/animals/sales to stderr).

The bots are deliberately simple and only use the public commands the UI calls.

## Targets

| Metric | Target | Final result (4 seeds) | Verdict |
|---|---|---|---|
| First animal pays for itself | 2–3 days | hen 60 ¢, nets ≈34 ¢/day before saturation | ✓ |
| First parcel | day 15–25 for an active player | casual 21–23, industrial 17–20, breeder 17–22 | ✓ |
| Idle never soft-locks, earns a floor | > 0, no aid needed | ≈90 ¢/day, 0 aid | ✓ |
| First red variety (active breeder) | day 25–35 | 0.4: day 31–52 (median ≈40, 12 seeds) | ~ still a little slow |
| First blue variety (active breeder) | day 60–110 | 0.4: day 76–118 on 11/12 seeds (median ≈93) | ✓ mostly (0.2: 6/12) |
| First purple | not within 120 days by breeding (endgame / auction) | none | ✓ by design |
| Automation worth building | industrial ≥ casual by day 120 | 0.4: 65 k vs 310 k net worth | ✗ raw-goods spam still wins |

## Iterations (evidence → change)

| # | Observation | Change |
|---|---|---|
| 1 | Breeder bot stalled at 4–6 animals: it bought hens and then culled them. | Bot fix (coop-stock producers are never culled). |
| 2 | Breedings blocked because every enclosure was full; ~1.5 breedings/day. | Bot keeps a 2-slot nursery and sells the least valuable adult when an enclosure is full → 1 000+ breedings / 120 days. |
| 3 | Casual net worth plateaued at ≈28 k from day 75: enclosure buffers were full because the 150–300 stock filled up — storage, not production, was the wall. | Bot builds warehouses when stock > 80 %. Kept as a real game lesson (the production dashboard flags full buffers). |
| 4 | Breeder: first red day 48–81, no blue in 120 days. | Red- and blue-target mutation chances ×1.5, then red ×1.3 more; yellow-target chances ×1.25; breeding cooldowns −35 % (chicken 120 → 80 s…). |
| 5 | Tried a lower price floor (`minFactor` 0.45 → 0.30) to weaken raw-goods dumping. | It hurt the industrial line more than the casual spam (industrial 175 k → 52 k, casual 238 k → 196 k), so it was **reverted** to 0.45. |

### 0.2.0 — new species (12 species, 56 varieties)

| # | Observation | Change |
|---|---|---|
| 6 | Ducks (Pékin) and goats (Alpine) paid back in ≈1.6 days vs 1.8 for the hen: the coop's new stock would have replaced hens. | Duck egg 11 → 9, down 34 → 26, cycles 30/95 s → 40/150 s, upkeep 3 → 5; goat milk 19 → 16. Hen stays the fastest payback (≈1.8 d), duck/goat ≈1.9 d. |
| 7 | Industrial net worth fell from 175 k to 41 k. `--diag` showed ducks bought into line coops: the collector put duck eggs and down on the egg belt and the packer refused them (belt jammed). A human hits the same wall. | Game: collector **item filter** + jam hints in the inspector. Bot: filters line collectors to hen eggs. |
| 8 | Comparing with 0.1 via `--diag`: the 0.1 industrial “175 k” was mostly 2 000+ eggs/wool/milk hoarded in 27 warehouses, valued in net worth (it had 19.7 k cash). In 0.2 the bot sells across more markets and holds little stock; at ≈645 animals upkeep (≈3–4 k/day) eats what saturated markets pay. | No rule change; documented. The game now shows a **daily sales vs upkeep toast** so a player sees this plateau. Bot rules (skip unprofitable animals, storage first) produced identical numbers on these seeds — the plateau is market saturation, not bot waste. |
| 9 | Breeder bot, 12 seeds: first red ≈ day 45, first blue on 6/12 seeds by day 120 (0.1 had 4/4 at day 99–104 on 4 seeds). With the 0.1 coop stock (no ducks/goats) the 4-seed run reached blue on 2/4 — part dilution over more species, part seed noise. | Tried red → blue ×1.2, then yellow → red ×1.25 + red → blue ×1.5, on the same 12 seeds: no measurable gain (still ≈6/12 blue; ×1.2 was byte-identical). **Reverted** to the 0.1 odds: the bot's pairing, not the odds, is the bottleneck. Needs a human playtest. |

### 0.4.0 — 15 more species (27 species, 115 varieties)

| # | Observation | Change |
|---|---|---|
| 10 | Payback check of every entry variety (price ÷ net income per day at reference prices): the Toulouse goose paid back in 1.67 days at the merchant vs 1.99 for the Leghorn, so it would replace hens in the coop. All other new farm species land between 2.3 and 4.4 days; exotic and lab species between 12.7 and 38.5 days, like the 0.1–0.2 ones. | Goose egg cycle 50 → 55 s, down 120 → 150 s → 2.06 days. |
| 11 | With 20 farm species unlocked from the start, a uniform merchant pick almost never shows the next rarity of the species the player breeds (the 0.2 breeding-pace problem, iteration 9, gets worse). | Merchant **leans to owned species**: each offer has a 50 % chance (`merchant.ownedSpeciesBias`) of being drawn only from species already on the farm. Breeder, 12 seeds: first blue on **11/12** seeds (day 76–118) vs 6/12 in 0.2; first red median ≈40 vs ≈45. Casual 310 k, industrial 65 k (0.2: 293 k, 44 k). |
| 12 | Tried adding five new breeds (quail, turkey, goose, rabbit, donkey) to the always-available coop shop. Breeder: blue on 9/12 seeds. Casual collapsed to 43 k: `--diag` showed it buying every species whose output still sold above upkeep (214 goats, 137 pigs, 60 donkeys, no warehouses), so upkeep ate the margin and it stopped buying parcels (7 vs 14). | **Reverted**: the coop shop keeps its six staple breeds. The new farm species reach the player through the merchant's other half (uniform over all unlocked species). |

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
4. Industrial bot only uses the egg line; dairy/textile/biogas/down/lumen chains
   are covered by unit tests, not by the balance bots.
5. **Breeding pace** was fixed by the merchant lean (iteration 11). First red
   is still ≈5 days later than the target.
6. **Wide-catalog over-buying** (iteration 12): a player who buys every
   species that still pays its upkeep ends up with hundreds of low-margin
   animals. The daily sales vs upkeep toast shows it, but nothing stops it;
   candidate fix: upkeep that grows with herd size per species.

## Iteration 13 — 0.6: 21 more species (2026-12-18)

`npm run balance -- --days 120 --seeds 12`, net worth on day 120 (0.5 → 0.6):
idle 10,588 → 10,608; casual 310,425 → 273,104; breeder 66,179 → 61,365;
industrial 64,681 → 60,664. Breeder reaches blue on 9/12 seeds (was 11/12);
first red median ≈ 38 days (was ≈ 40).

- Before the run, per-slot income of the new species was checked against the
  old ones (income per 600 s vs upkeep). Bee (323/600 s), silkworm (240) and
  vicuña (640) out-earned everything in their building; slowed to honey 70 s,
  beeswax 200 s, cocoon 65 s, vicuña fibre 190 s. A test now fails if a new
  coop species out-earns the best existing one per slot.
- The small drop comes from spread: 28 species are now free, so the half of
  merchant offers that does not lean on owned species is spread thinner, and
  the casual bot also buys pen animals that earn a little less (zebu, red
  deer). Not tuned further; if blue feels late in real play, raise
  `merchant.ownedSpeciesBias` (0.5) first.

## Iteration 14 — 0.7: client orders (2026-12-18)

Bots other than "idle" now deliver every order they can at each collect round.
Orders use their own RNG stream, so they only change a run through the money
and stock they move. `npm run balance -- --days 120 --seeds 12`, net worth on
day 120:

| | 0.6 (no orders) | orders ×1.5 / ×1.9, rep +5 %/level | orders ×1.3 / ×1.6, rep +3 %/level (kept) |
|---|---:|---:|---:|
| idle | 10,608 | 10,608 | 10,608 |
| casual | 273,104 | 411,819 (+51 %) | 365,176 (+34 %) |
| breeder | 61,365 | 59,972 | 61,307 |
| industrial | 60,664 | 108,508 (+79 %) | 79,066 (+30 %) |

Orders delivered by day 120 (kept settings): casual 185, industrial 40,
breeder 6. Breeder blue on 9/12 seeds (same as 0.6). The first settings made
orders worth more than the farm itself for an attentive player; the kept ones
reward engagement by about a third and give the industrial strategy a way
around saturated markets, which was the goal.
