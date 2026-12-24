# T-176 The Hearthwild: the sandbox worlds

Decision: [D-145](../DECISION_LOG.md). Code: `src/game/hearth/`. Art: `scripts/art/hearth/`. Tests: `tests/hearth-*.test.ts`.

This is the **persistent development document** of the sandbox expansion: what it is, how it is built, what it must never
touch, how far it has come and what is left. Update it in the same change as the code.

> How a newcomer is led into all this, and when each part appears, is in [T-177](T-177-the-first-hour.md) (2026-12-24).
> Where the two differ, T-177 is newer.

## In one sentence

> **By day you dig up what a forgotten land has lost; by night the lost come to your firelight to buy it back, and whoever
> you help remember stays and builds the town with you.**

## The mechanic: the Remembering

Beyond the last milestone of the East Road lies land that nobody remembers. What nobody remembers has no colour, no birds
and no name. You carry one ember there and set down a **Hearth**.

* **The light remembers.** Inside the Hearth's light, and that of the **waylights** you raise, the land is itself again:
  colour, flowers, animals, crops that grow, ground that yields anew each dawn. Outside, the **Forgetting** eats at the
  ember you carry. That ember is the one thing you must mind out there: it is your time, your light and your magic.
* **What you burn, the land remembers.** One offering a day goes into the Hearth, and it decides what the remembered land
  gives back at dawn: herbs bring growth, ore brings veins, bread brings guests, bones bring a wake of the dead.
* **The lost come at night.** Grey figures without faces walk in from the dark to your stall. They buy what you brought
  home, in **glints**, the small lights they have left. On your shelf one of them sometimes knows a thing that was theirs.
* **You choose the price of a memory.** Sell the keepsake dear, or give it back. Given back, it makes its owner remember
  a name, a face and a trade. After the second keepsake they ask for a room; whoever gets one stays.
* **Rooms are what your house can do.** A closed room with the right things in it becomes a kitchen, a smithy, a library,
  a shop, and each kind of room gives the whole homestead a power. Comfort counts, so furnishing well matters.

### Why this one

Five concepts were worked out and weighed (none is taken from another game):

| Concept | For | Against |
| --- | --- | --- |
| The hearth that shapes the land by what you burn | Daily choice, renews resources | Thin as the only idea |
| Rooms as powers: the house levels up, not you | A reason to build well | Says nothing about exploring |
| The walking base | Striking | Fights with building big; hard on performance |
| Digging through time | Ties digging to story | Heavy authoring, linear |
| The night shop for the dead | The return from an expedition has a point; economy with a face | Needs a world that supplies it |

The chosen one joins the first, second and fifth: they need each other. Exploration supplies the shop, the shop gives
memories, memories bring people, people need rooms, rooms and the Hearth make the next expedition go further.

## What it must never touch (protected)

Story mode, its saves, quests, people and progression; the Colosseum; the starting city; the East Road's own tiles
(`WILDS_VERSION` stays 4); the portfolio content. How that is held:

* The sandbox is its own class (`HearthGame`), loaded with `import()` only when a world is opened. The story's `Game` is
  not running then. It reuses engine parts that have no story in them (loop, input, physics, player movement, foes).
* Its worlds live in **IndexedDB** (`feiliheim-hearthwild`), never in `localStorage` beside `yf:adventure`, so a large
  world can never fill the space a journey needs. It never reads or writes a `yf:adventure` key; a test holds that.
* Its items, recipes, coin (glints) and progress are tables of its own. The story's `ITEMS` and the catalogue's
  `live`/`planned` marks are unchanged; the sandbox only borrows the pictures.

## The loop

Dawn: the land gives back what was burned for. Day: go out with a full ember, dig, chop, fight, find keepsakes. Dusk: home,
stock the shelves, choose the offering. Night: keep the stall, or defend it when the Blank Tide comes, or sleep. Dawn
again, with one more thing possible than yesterday. Twelve minutes to a day.

| Stage | About | What opens |
| --- | --- | --- |
| 1 First ember | minutes 0–5 | Hearth, workbench, first room, first night |
| 2 The stall | day 2–3 | Stall, first keepsake returned, copper, waylight |
| 3 Neighbours | day 4–8 | Rooms, first residents, iron, the Well's first landings |
| 4 The deep trade | day 9–15 | Silver, ember, machines on the brass line, Blank Tides |
| 5 The old quarter | day 16+ | Gatesteel, gates between waylights, keepers of the strata |
| 6 The Quiet | late | Obsidian, the Nameless, the land's true name |

After the Nameless the land gets a name you give it, stays whole, and the Long Nights begin (harder, richer).

## Architecture

| Part | Files | Notes |
| --- | --- | --- |
| Tables | `data/*.ts` | Deep-frozen numbers and content: tiles, items, recipes, objects, biomes, foes, keepsakes, people, rooms, events |
| World | `gen/*.ts`, `world.ts` | Seeded generator (`GEN_VERSION`), typed arrays for tiles and walls, objects with a spatial index |
| Rules | `rules/*.ts` | Pure and Node-tested: inventory, crafting, building, rooms, hearth, trade, crops, lines, weather |
| Saves | `save.ts`, `store.ts` | Several worlds, versioned, a second copy from the last dawn, export and import |
| Play | `game.ts`, `player.ts`, `hands.ts`, `town.ts`, `wild.ts`, `foes.ts`, `events.ts`, `mech.ts`, `herd.ts`, `vaults.ts`, `soundscape.ts` | The running world |
| Picture | `render/*.ts` | Sky, ground, objects, light, weather |
| Interface | `ui/*.ts`, `hearth.css` | Worlds screen, HUD, bag, craft, build, stall, book, map |

**Terrain is saved whole**, not as differences from the seed: a later version of the generator can then never damage a
world somebody lives in. The seed and `GEN_VERSION` are kept for the record and for making the same land again.

## The numbers (counted from the tables, 2026-12-24)

| What | How many |
| --- | --- |
| World | 1,600 × 420 tiles, 8 lands above, 6 strata below, saved whole |
| Items | 805: 312 with pictures drawn for the sandbox, 493 borrowing the pictures of the game's catalogue |
| Rarity | 342 plain, 196 good, 142 fine, 68 rare, 55 storied; derived from worth and source, never typed by hand |
| Recipes | 599, at 11 stations and by hand |
| Things to build with | 366 items: 63 blocks, 22 walls, 281 that stand as an object |
| Kinds of object | 330, those of the wild, its trees and ruins among them |
| Rooms | 19 kinds, each with a power |
| Neighbours | 12, each with a trade, a gift and three keepsakes (36 in all) |
| Creatures | 16 foes, 6 wild animals, 4 kinds to keep, 6 keepers |
| The year | 4 seasons of 7 days, each with a feast; 6 named Tides; 14 happenings; 5 kinds of locked room; 12 echoes of Sunniva |
| Aims | 19 on one line, from the first fire to naming the land, and 18 worth trying (33 in a list before T-177) |
| Pictures | 12 sheets, 1.2 MB; loaded only when a world is opened |

A test walks the recipe graph from an empty bag: every item can be reached, no recipe needs what cannot be found, and no
item is without a use (`tests/hearth-data.test.ts`).

## Status (2026-12-24)

### Finished, and seen working in the running game

- [x] Worlds: new, named, by random or typed seed, three modes, several side by side; copy to a file and back, back to last
  dawn, forget (asked first); a world open in one window cannot be opened in a second
- [x] Generator: 8 lands, 6 strata, ruins, caves, ores by depth, landings with bells, six keepers' halls; the same seed
  gives the same land; checked over several seeds, with nothing hanging in the air and rock near the start for a furnace
- [x] Digging, felling, gathering, fishing, farming, water that flows, twelve minutes to a day, nine weathers
- [x] The Hearth in nine levels, the daily offering and what each kind gives back, waylights, gates, the ember outside
- [x] The stall: shelves, prices, wants, the lost, keepsakes sold or given back; the caravan; the falling star
- [x] Twelve neighbours who move into rooms of their own, work, talk, and make the homestead better
- [x] Building: ghosts, reasons when something cannot stand, drag, areas, turn, take down with everything back, drawings to
  copy and paste, blocks made while building out of what lies in the bag and the stores
- [x] Rooms and comfort, storage used by every workshop, the brass line and its machines
- [x] Foes by land and depth, the Blank Tide with doors that hold as long as their stuff is hard, six keepers, the ending, and the Long Nights after it (four waves, tougher
  foes, double pay)
- [x] Interface for keyboard, mouse, gamepad and touch; wide, 1920×1080, phone upright and on its side

### The four passes after the first build (the owner: "Loop that prompt 4 times", 2026-12-24)

Each pass held the sandbox against the whole brief, mended what fell short and looked at it in the running game.

- [x] **1, the middle days**: a ledger with ranks, a board of notes that ask for things, wages and work for neighbours,
  collectors who pay for what is fine, the procession, a slower and clearer start (the clock waits for a lit Hearth)
- [x] **2, world and events**: four seasons with a feast each, six named Tides, 14 happenings, animals to keep, ribbons that
  tie levers, plates and eyes to doors, lamps, hatches and lifts, ropeways, rooms with locks to think about, echoes
- [x] **3, picture**: the land dressed for its season, snow on roofs, light through windows, smoke, birds and insects, a Hearth
  that grows at levels 3, 6 and 9
- [x] **4, feel, sound and windows**: rarity on every socket, where a thing comes from and what it goes into, comparison with
  what is worn, recipes kept in sight, furniture and chests changed for finer ones where they stand (contents kept), one
  price for a kind on every shelf, shelves filled again by hand or by a neighbour, a soundscape made as it plays (wind,
  rain, water, fire, birds, crickets, drips, thunder), light about rare finds, the bag laid out for phones

Faults found by playing and mended: the pale stag could stick at a ledge and flicker there; a price stayed on a shelf's
place after its thing was gone; an unknown thing on the ground could stop the world; phone sockets were smaller than
their pictures; the title and the first aim lay over each other on a phone.

### What was checked

| Check | Result |
| --- | --- |
| Unit tests (all 99 files) | 1088 of 1088, 62 of them the sandbox's own |
| `npm run smoke` (the story, the Colosseum, the city, saves) | 16 of 16 |
| Type check and build | clean; the sandbox is a file of its own, 696 kB (244 kB packed), not loaded at the title |
| The built version under a sub-path, as on GitHub Pages | opens a new world, no missing file, no error |
| The story's journey before and after a visit to the sandbox | `localStorage` identical to the letter |
| Every item held, used and right-clicked; every object built, touched and taken down | 803 and 328, no error |
| The first hour, played by a script from an empty bag | Hearth, bench, chest, stone, furnace, copper pick; no error |
| The stag followed and the child brought home, over several seeds | both end as they should |
| Farming, a neighbour won back and moved in, the brass line, death and recovery, a Tide, a keeper | played through by script |
| The six keepers (first build), with the armour of their depth and four healing draughts | each beaten by a simple test fighter; it also lost some of its tries |
| Seven more days simulated in one go | no error, memory between 93 and 191 MB, not climbing |
| Speed at 4× CPU slowdown, measured alone | update 0.3–0.8 ms, picture 3.3–6.0 ms on average, slowest frame 29 ms |
| The soundscape, rendered for 20 places and measured | no clipping, peaks 0.03–0.14; seen in a spectrogram, not heard by anybody |

Speed was mended on the last day: the sky painted itself anew every 1.4 s, pixel by pixel (now a strip four pixels wide,
laid out; the picture is the same to the pixel), the light's outline was traced three times a frame, and ground coming
into view is now painted a few rows a frame ahead of time.

### Known limits

* Nobody has played it from the first day to the last by hand. Each part was played in the running game, much of it by
  scripts that set the scene. How the middle days feel is unproven.
* The balance of prices, the ember and the Tide is a first setting, judged by numbers and short tests.
* Nobody has listened to the soundscape or to the effects in place.
* Not tried on a real phone, a real gamepad or in the installed Windows game. The layouts were seen at phone sizes in a
  browser, the pad through a simulated one.
* 493 items share their pictures with the game's catalogue on purpose; they are the same iron sword in both.
* Walking along the light's edge lies on the budget for the average picture (6 ms at 4×), not under it.

### Planned, not built

* Playing the sandbox together; more than one map size; mounts; creatures of the Long Nights' own (today they are the
  Tide's, tougher).
