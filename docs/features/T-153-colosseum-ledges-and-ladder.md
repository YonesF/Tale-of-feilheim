# The Colosseum's ledges, and a ladder that climbs

- **Task:** T-153 · **Decision:** D-130 · **Status:** `[IMPLEMENTED]` 2026-12-18 · `[VALIDATE]` the difficulty: no person has played the new ladder. Every number below came from the code and from bots

The owner: the bosses were too easy or too hard, the abilities could not be dodged, the first ten felt alike and the
eleventh one-tapped you; it should scale boss by boss and be worth playing again; add platforms to jump up and down, and
let a few bosses jump them too.

## What was wrong (measured)

- A touch's cost was set per ring: 1 for five bouts, then at least 2 from bout 11 and at least 3 from bout 21, against five hearts.
- How hard a boss pressed with its arts (`wrath`) also stepped once per ring, and staying power asked for about 12 s of blows in each of the first ten bouts.
- The pit threw on its own clock, on top of whatever the champion had in the air.
- Thirteen arts made contact 0.47–0.70 s after their warning.

## The ledges

`COLOSSEUM.ledges`: four one-way ledges, mirrored. A jump clears two tiles (42.6 px), so:

| Ledge | Row | Columns | Reached |
| --- | ---: | --- | --- |
| Low, left and right | 16 (32 px up) | 10–13, 30–33 | One jump from the sand |
| High, left and right | 14 (64 px up) | 15–17, 26–28 | One jump from the low one beside it |

- Jump up through them. **Down + Jump** (S or ↓ with Space; stick down with A) drops you through; the hint bar says so while you stand on one. Touch players walk off the end. It works on every one-way ledge in the game, and is in the Controls list.
- The gate, the gong, both starting places and the middle stay clear. They are painted as stone slabs on corbels into the ring's plate in `world/colosseum-art.ts` (`paintLedges`, redrawn in T-154), since the tile layer is not drawn here.
- No ledge is a shelter: wardens strike whatever level you stand on, a jump from the top one no longer puts a boss to sleep, and the pit's spears and geysers reach both tiers.

## Bosses that change level

| Boss | Bout | How |
| --- | ---: | --- |
| The Cellar Ghoul, the Headsman | 1, 6 | Walk under your ledge, crouch 0.45 s (dust at the feet), jump straight up through it; let themselves down again |
| The Knife Behind You | 3 | Steps out of the dark on the ledge you stand on |
| The Screaming Cricket | 20 | Its leap lands on whatever you stand on; the mark is there for the whole leap, which now takes 0.95 s (was 0.62) |
| King Aldric | 25 | As the wardens, between his blows |

The jump harms nobody. They heed after you have stood on another level for 1.2 s and wait 2.5 s between changes
(`LEAP` in `data/gaits.ts`; helpers in `combat/sprint.ts`: `follow`, `edge`, `vault`, `sink`). Only in the ring.

## The ladder

Every bout is a notch harder than the one before, and no bout raises two things at once.

- **Staying power** (`vigor`): about 14 s of blows at bout 1 and 1.5 s more at each, against the damage a hand of cards has by then; King Aldric 65 s. It was flat near 12 s for the first ten.
- **Pressure** (`wrathOf(bout)` = 1 + bout / 6, read through `pressOf()` in `data/arts.ts`): warnings run from 1.25 times an art's own at bout 1 down to 0.82 at bout 25, never under 0.5 s (was 0.42); arts chain 1, then 2 from bout 4, 3 from bout 10, 4 from bout 22.
- **A touch**: 1 heart in bouts 1–2; 1–2 in 3–13; 1–3 in 14–20; 2–3 in 21–23; 2–4 in 24–25. A graze costs one heart until the last ring. Every hurt in a bout now goes through this, Aldric's beams and the pit's throws too.
- **The pit** deepens at bouts 6, 9, 12, 16, 19 and 23, and waits its turn: it does not throw while the champion's art is in the air, though never longer than 2.5 of its own pauses.
- **Slowed**: the stalker's needles (300 → 170 px/s), the Devoured God's mouths (warning 0.75 → 1 s, narrower), the Widow's reel (0.55 → 0.85 s), the Lord of Flies' spit (0.5 → 0.75 s) and his people (fewer, slower). The first two also meet you on the road.

| Bout | Champion | Vigor (was) | Pit (was) | A touch |
| ---: | --- | --- | --- | --- |
| 1 | The Cellar Ghoul | 21 (18) | 0 (0) | 1 |
| 2 | The Hollow Hart | 38 (26) | 0 (0) | 1 |
| 3 | The Knife Behind You | 57 (35) | 0 (0) | 1–2 |
| 4 | The Ninth King’s Lantern | 79 (45) | 0 (0) | 1–2 |
| 5 | The Moor King | 104 (56) | 0 (0) | 1–2 |
| 6 | The Headsman | 132 (68) | 1 (1) | 1–2 |
| 7 | The Widow of Rime | 162 (82) | 1 (1) | 1–2 |
| 8 | The Forgotten Guardian | 195 (97) | 1 (1) | 1–2 |
| 9 | The Bone Colossus | 231 (113) | 2 (1) | 1–2 |
| 10 | The Briar Maw | 269 (130) | 2 (1) | 1–2 |
| 11 | The Cinder Wyrm | 311 (150) | 2 (2) | 1–2 |
| 12 | Maera, Last Cantor | 355 (172) | 3 (2) | 1–2 |
| 13 | The Eyeless Sun | 401 (195) | 3 (2) | 1–2 |
| 14 | The Drowned Bride | 451 (219) | 3 (3) | 1–3 |
| 15 | The Gallows King | 503 (245) | 3 (3) | 1–3 |
| 16 | Sorenna, Keeper of the Sky | 558 (272) | 4 (3) | 1–3 |
| 17 | The Choir of Glass | 616 (300) | 4 (3) | 1–3 |
| 18 | The Marrow Queen | 677 (330) | 4 (4) | 1–3 |
| 19 | The Devoured God | 740 (362) | 5 (4) | 1–3 |
| 20 | The Screaming Cricket | 806 (395) | 5 (4) | 1–3 |
| 21 | The Widow of Hooks | 875 (430) | 5 (4) | 2–3 |
| 22 | The Maggot Bishop | 947 (470) | 5 (5) | 2–3 |
| 23 | The Lord of Flies | 1021 (520) | 6 (5) | 2–3 |
| 24 | The Thousand-Legged King | 1098 (620) | 6 (6) | 2–4 |
| 25 | King Aldric | 1532 (900) | 6 (6) | 2–4 |

## Checks

- `npm test`: 901 pass. New in `tests/colosseum.test.ts`: the ladder climbs bout by bout and raises one thing at a time; the ledges mirror and keep the gate and gong clear; each ledge is within a real jump and Down + Jump goes through; the five bosses reach the low ledge, the high one and the sand again; the pit holds its arm and cannot be silenced. `tests/arts.test.ts` (every art can be escaped) passes with the new warnings and speeds.
- `npm run smoke` 16/16, `npm run measure` exact, `npm run online-smoke` 12/12.
- In the running game, headless and silent: up to both tiers and down by the keys; the Ghoul, the Headsman and Aldric on the top ledge within 2–6 s.

- An independent review of the change found, and these were mended and are now tested: a boss that never climbed to a wanderer at a ledge's very end (King Aldric stopped attacking there); the cricket landing on the sand when you were in the air or half off a ledge; a warden idle between its reach and its run; the stalker stepping out under a short ledge. Also mended: the pad's stick aiming the dig hand, a diagonal run dropping you, the drop working while held fast.

Not checked: a person playing it. How well the pit keeps out of the champion's arts is tested only for the pit alone, not measured in whole bouts. The ladder's shape rests on a model of the cards' damage; `vigor`'s scale is the one number to retune after a played run. Not done, and proposed: a bot that plays whole bouts in the tests; arts that aim at the level you stand on; the best bout reached shown on the death screen.
