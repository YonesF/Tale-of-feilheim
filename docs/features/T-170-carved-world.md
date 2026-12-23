# T-170 and T-171: The carved world

## Summary

- **Task:** T-170 · **Priority:** P0 (the owner's request, 2026-12-23) · **Decision:** D-139
- **Status:** done, not yet judged by the owner
- **Owning doc:** this file for the scenery; [ART_DIRECTION.md](../production/ART_DIRECTION.md) for the rules it follows

The owner asked for "the exact same game, but with dramatically better graphics": every environment redone as original,
cohesive, detailed dark fantasy pixel art, with gameplay, level layouts and collision untouched and the speed kept.

## 1. What must not change

Mechanics, numbers, foes, items, level layouts, collision, saves and controls. No file under `src/game/data/` changed.
The renderer only asks what a tile or a thing is and draws it; nothing in the scenery is read back by the game.

## 2. How the art is made

Everything is **carved, then lit**. A `Carving` (`scripts/art/scenery/carve.ts`) holds a height, a material and a tint
for each pixel; stones, arches, limbs and cloth are put into it as relief, and `lit()` shades the whole from the upper
left, with cast shadows and the dark in the corners, down to the nearest colour of each material's short ramp. So a
buttress, a skull and a roof share one light and one pixel size, and nothing is a gradient or a blur.

| Painter in `scripts/art/scenery/` | What it makes |
| --- | --- |
| `carve`, `ramps`, `ornament`, `fit` | The relief, the colours, the shared ornaments (niches, tracery, banners, chains, flames, moss, streaks), the packing |
| `mass`, `veins` | The ground and masonry of every place: 51 blocks of 8 × 8 tiles with their own tops, undersides and ragged sides; natural ground in three paintings, never the same beside itself; ores, forage and built bricks |
| `crypt`, `walls`, `mouths` | The Hollow Crypt's one long wall, 4608 px without a repeat; a wall for each delve, room, ruin and for the Colosseum; the delves' mouths |
| `reliquary`, `vigils` | The Hall of Champions, a bay for each ring; the four vigils' arcades |
| `props`, `houses`, `towns`, `grove` | Everything that stands about, several cuts of each; the home town; the four towns on the road, each front with its town's emblem; trees |
| `air` | Light shafts and mist |
| `starcity` | Stjernheim's far city, crystals and shelves |

`scripts/build-art.ts` paints them in up to six worker threads (`painters.ts`) and writes its sheets,
`public/art/scenery-*.png` (six in T-170, fourteen since T-171), with their frames in `src/generated/scenery.ts`. The same
code gives the same bytes, however many threads there are.

## 3. How the game draws it

- `src/game/world/scenery.ts` lays the ground (`layMass`), the walls, the wicks, the light shafts and the wet floors.
  `massOf()` says which block a tile is cut from. A chunk also lays the tiles just outside it, so chunks meet without a
  seam; a dug tile repaints `REACH` tiles around it, for the dark inside the ground depends on the open air near it.
- `src/game/world/fixtures.ts` picks the picture for a thing by its kind, its sprite and its place. Things of a kind
  take turns between their cuts from west to east (`takeTurns()`), so no two alike stand side by side; the far ruins do
  the same (`sceneAt()`). A new prop wants at least two cuts.
- `src/game/world/road-scenes.ts` builds the ruins in the East Road's distance: abbeys, broken viaducts, a seated king,
  swords, mills, cloisters, a hand. `road-backdrop.ts` lights them in each land's colours.
- The vigils' arcades slip by between the city and the road (`vigil-art.ts`). In the Hall of Champions the trophies
  are drawn at the hall's own pixel instead of twice as coarse (`likeness()` in `champion-art.ts`).
- Each place has its own night (`ambience()`): the colour of its dark, what drifts in its air, how much mist.
- Without the sheets (the mock images of the tests) every place draws as it did before.
- Reduced motion holds flames, runes, water and drifting dust still; the ground fog and the lights' soft flicker stay as
  they were.

## 4. Verification

| Check | Result, 2026-12-23 |
| --- | --- |
| Type check | Clean |
| `npm test` (new: `tests/scenery.test.ts`, 10) | 1016/1016 |
| Build, `scripts/smoke.ts` | Built; 16/16 |
| Looked at, in the running game | Every area, at 1280 × 720; the town, the crypt, the Wildlands and a vigil also at 1920 × 1080 |
| `npm run measure` | Not run: it already failed before this work (its baseline is from 2026-12-17) |

**Speed** (`scripts/perf.ts`, 5 s a scene, CPU throttled 4×; ms on average, worst frame in brackets):

| Scene | Render before | Render after |
| --- | --- | --- |
| Kingdom: the town | 2.33 (8.0) | 2.35 (6.7) |
| Crypt: the Broken Cloister | 4.43 (14.8) | 4.49 (11.9) |
| Crypt: the Guardian's phase two | 3.92 (18.1) | 4.11 (13.9) |
| Aurelheim: the Silent Kingdom | 2.56 (9.7) | 2.24 (7.7) |

Against the budgets (update 3 ms, render 6 ms, worst 33 ms) every scene stays inside, with one dropped frame at each
speed, in the Silent Kingdom. A second probe walked through places the benchmark does not visit, at 4×, with the sheets
and then without them in the same browser (so "without" is the old ground and walls, not the whole old game). Render stays under 6 ms and no frame reaches 33 ms;
the game's own step on the East Road takes about 3 ms at 4× with or without them, the edge of its budget as before:

| Place | Without: render, p99 | With: render, p99 | Worst with |
| --- | --- | --- | --- |
| The Foundry | 3.49, 6.7 | 4.45, 6.7 | 7.1 |
| Stjernheim | 3.96, 9.0 | 4.12, 12.7 | 23.0 |
| Hartgate | 2.48, 4.0 | 2.49, 3.7 | 3.7 |
| The Hollow Crypt | 3.78, 7.1 | 3.96, 7.2 | 8.6 |
| The Charnel vigil | 2.83, 4.1 | 3.02, 5.9 | 6.1 |
| The Hall of Champions | 1.60, 3.6 | 1.67, 4.2 | 4.3 |
| The East Road, column 200 | 3.62, 7.1 | 3.81, 7.8 | 8.3 |
| The East Road, column 2100 | 3.80, 12.8 | 3.46, 18.0 | 23.8 |

The dark inside the ground was the one thing that cost: it asked some 320 distances for every tile painted, which made
a freshly painted chunk stutter (55 ms at 4×). It now looks the answer up from the nearest tile out, and paints the
same pixels.

**Weight:** `public/art` is 2,748 KiB (1,177 KiB before), 1,502 KiB of it the six sheets; the art build takes about 10 s.

## 5. The second pass (T-171, D-140)

The same day the owner asked for it all to be judged again, ruthlessly: "Do not be satisfied with the current visual quality
simply because improvements have already been made." Every place was photographed in the running game, the weakest were
drawn anew, and photographed again. Levels, numbers, foes and collision are untouched.

| What | Where |
| --- | --- |
| **Places drawn anew.** Vesperfen (a drowned nave, willows, a mourner, bronze bells); Aurelheim (houses, statues, fountain, palace, paving); the sixteen shops, a room for each trade in each town; every delve's far wall round a landmark of its own; Stjernheim's gatehouse, tower and the armillary sphere; the Colosseum's rim, moon, ledges and sand | `scenery/fen`, `sun`, `shops`, `delves`, `orrery`, `walls`; `fen-art.ts`, `room-art.ts`, `star-art.ts`, `colosseum-art.ts` |
| **Each land of the East Road its own growth**: trees, rocks and a verge, the ground between the road and the far country, for all thirteen; new crowns on the far trees; ruins with broken tops | `scenery/lands`, `verge-art.ts`, `road-backdrop.ts` |
| **Four cities beyond the four vigils**: chimneys and a bone-house, drowned belfries, observatories, the basilica of the black sun. Before, they were one skyline in four colours | `scenery/cities`, `vigil-art.ts` |
| **Light that falls on things.** Every flame, window and stone of power warms or cools the wall round it; whoever stands has a shadow at the feet | `firelight.ts`, `castLight()` in `render.ts` |
| **Small life.** What hangs from a ceiling swings a little; mist lies on floors, water drips, grass bends in the wind and before whoever walks through, leaves and petals fall | `scenery/life`, `life.ts` |
| **Joints.** Where two grounds meet they interlock: earth wanders into earth, built stone is toothed in | `joint()` in `scenery.ts` |

The small life is found once per place from its tiles (`survey()`) and is a function of the clock alone: nothing is stored
and the game never reads it. Nothing hangs where a thing of the game stands under it. With reduced motion it holds still.

**A far tile of the East Road is now painted a slice to a frame** while nobody waits for it (`stepTile()` in
`road-backdrop.ts`). The richer painting took three to five times as long as the old and could stop a slow machine for
70 ms. The next land's sky is painted ahead the same way; it used to be painted whole on the border between two lands, a
hitch of 22 to 38 ms at column 7021 that was there before this work and is now 13 to 19 ms.

### Checked

| Check | Result, 2026-12-23 |
| --- | --- |
| Type check, build | Clean, built |
| Unit tests (15 now in `tests/scenery.test.ts`) | 1021/1021 |
| `scripts/smoke.ts` | 16/16 |
| Reduced motion | Hung things, grass, leaves, drips and mist stand still; what can hurt still moves |
| Looked at, in the running game | Every area, at 1280 × 720 |

`tests/road-backdrop.test.ts` gives the neighbours 120 frames instead of 10 before it expects a still camera to build
nothing, for they now come a slice at a time.

**Speed**, CPU throttled 4× (`scripts/perf.ts`, 5 s a scene), every scene within budget:

| Scene | Render, worst frame |
| --- | --- |
| Kingdom: the town | 2.96 (8.9) |
| Crypt: the Broken Cloister | 4.87 (12.7) |
| Crypt: the Guardian's phase two | 4.45 (15.4) |
| Aurelheim: the Silent Kingdom | 2.61 (9.1) |
| Aurelheim: Aldric's Phase II | 2.39 (8.4) |

A walk through places the benchmark does not visit, at 4×: the Foundry 5.1 to 5.7 ms, the Rootvault 4.2 to 6.3, Vesperfen 3.6 to
6.2, the East Road 3.7 to 5.6 (worst 19 at column 7000, the busiest place measured), Stjernheim 4.2 to 5.1 (worst 30). The Rootvault and Vesperfen are the nearest to the 6 ms
budget and went over it in one run of three, by 0.3 ms. The game's own step takes 2.5 to 3.5 ms on the East Road, now over and
now under its 3 ms budget, with the new scenery or without it, as before T-170.

**Weight:** `public/art` is 3,823 KiB, 2,351 KiB of it the fourteen `scenery-*.png` sheets; the art build takes about 14 s.

## 6. Not checked

The installed Windows game, a real phone, a gamepad in hand, Firefox and Safari. No person has played through it.

## 7. Next logical task

The owner's look at each place. Characters and foes were drawn anew in [T-172](T-172-the-living.md). Effects keep their earlier art; so do the towns' far skylines, which
are plain silhouettes. They are the next to draw if more is wanted.
