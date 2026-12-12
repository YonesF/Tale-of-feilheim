# T-063: Crafting v2

**Status:** Done 2026-12-12. **Decisions:** D-048 (crafting v2 approved: a workbench and stations), D-052 (the
details, Claude's calls for the owner to confirm). **Code:** `b7a553c`.

## What the player gets

The bag grows from two hand recipes into a ladder of stations, ores and picks:

1. **A workbench,** made by hand from 10 sticks and set down like a block. Standing near it, the bag makes a stone
   furnace (10 stones), stone bricks (2 stones), a timber block (1 stick) the bricks of every material and the bone pick (3 raw bone, 2 sticks).
2. **A stone furnace,** which smelts 2 ore into a bar: copper, iron, silver and ember.
3. **A copper anvil,** made from 10 copper bars at a workbench, which makes the metal picks (copper to emberforged) from 3 bars and 2 sticks.
4. **Ores and a pick order.** Roots in the soil give sticks; bone and copper ore yield to the stone pick, iron to
   copper, silver to iron, emberstone to silver. A stronger pick digs faster.
5. **Building with bricks.** A timber block and bricks of stone, bone, copper, iron, silver and ember. Everything
   built, stations included, comes back to any pick.
6. **Any item in hand.** Each item in the bag has a "To slot N" button, so a new pick can be held even when all nine
   hotbar slots are full. *(Replaced in T-067 by the bag screen, where the hotbar is the bag's first row; D-053.)*

Away from a station, its recipes still show, greyed, with how to get that station. The veins themselves came with the
Undercroft (T-059); in the T-063 commit alone, the ores had no source.

## The owner's choices

D-048 approved crafting v2: "There should be a whole build function, so you need to find sticks and stones etc and
build an pickaxe, take huge insparation from Minecraft, Corekeeper and especially terarria". The catalogue's tiers,
families and recipes are D-050 (T-065).

**Claude's calls, made without the owner and reversible** (D-052 lists them for the owner to confirm): stations are
tiles, the workbench is made by hand, the furnace from stone and the anvil from copper; the hardness of each ore and
the pick order; dig speed by power; bricks for six materials and a timber block; and the "To slot N" button.

## How it is built

| Part | Where |
| --- | --- |
| `ALL_RECIPES`: the catalogue's recipes whose output and inputs are live (21 today); `RECIPES`: the hand ones (`pick`, `plank`, `timber-station`); `recipesAt(near)`; `CraftAt`; `Bag.hold()` | `src/game/systems/craft.ts` |
| The new ground in `DIGGABLE` (roots `o`, bone `k`, copper `u`, iron `i`, silver `v`, emberstone `e`) and what is built (`h`, `s`, `j`, `c`, `x`, `y`, `z`, and the stations `n`, `f`, `a`); `STATIONS`; `stationsNear()`; `digTime()`; `GROUND`; a station's footing in `canPlace()` | `src/game/systems/dig.ts` |
| The pick's power and pace; a pick swapped mid-strike starts again; a station falls when the ground under it is dug | `src/game/systems/hand.ts` |
| The bag lists recipes by station, greys a station's recipes when none is near, and shows "To slot N" | `src/game/systems/bag-ui.ts`, `src/game/game.css` |
| A craft click checks the stations near again | `src/game/game.ts` |
| Stations are open (Air); blocks and bricks are solid | `src/game/systems/area.ts` (`cellOfTile`) |
| Stations are drawn from the item's icon | `src/game/systems/render.ts` |
| The live items, their tiles and powers | `src/game/data/catalogue.ts` |
| Tile art for the roots, bone, ores, bricks and the timber block, added after every older frame | `scripts/art/dig.ts` → `public/art/dig.png`, `src/generated/dig.ts` |

### The ground and the picks

| Tile | Drops | Hardness | Base time |
| --- | --- | ---: | ---: |
| `o` roots | stick | 1 | 0.35 s |
| `k` bone | raw bone | 2 | 0.7 s |
| `u` copper ore | raw copper | 2 | 0.8 s |
| `i` iron ore | raw iron | 4 | 1.0 s |
| `v` silver ore | raw silver | 5 | 1.2 s |
| `e` emberstone | raw ember | 6 | 1.4 s |
| Built: `h`, `s`, `j`, `c`, `x`, `y`, `z`, `n`, `f`, `a` | the block, brick or station | 1 | 0.3–1.0 s |

Pick power: stone 2, bone 3, copper 4, iron 5, silver 6, emberforged 7. A pick breaks ground no harder than its
power, and `digTime()` divides the base time by 1 + 0.25 per step of power above `max(2, hardness)` (a quarter faster
a step), so the stone pick keeps T-055's times. The base time is with a pick of power `max(2, hardness)`.

### Stations

A station is an open tile (Air), drawn from its item's icon. It stands only on solid ground or a plank, takes no block on top, and falls into the bag's reach when the ground under it is dug.
`stationsNear()` finds the stations within the hand's reach (5 columns, 4 rows) of the wanderer's middle.

### Live items

29 of the catalogue's 530 are live (was 5): stick, stone, soil, plank, the stone pick; the workbench, stone furnace and
copper anvil; the bone, copper, iron, silver and emberforged picks; raw bone, copper, iron, silver and ember; bars of
copper, iron, silver and ember; the timber block and six bricks. The other 501 stay `planned`.

## Verification

| Check | Result |
| --- | --- |
| `npm run check` | Clean |
| `npm test` | 279 at the commit (was 270): `tests/crafting-v2.test.ts` (6) new: every live item can be had from the ground, forage and recipes; each ore needs the pick before it; a stronger pick digs faster and the stone pick keeps its times; what is built comes back to any pick, blocks are solid and stations open; a station stands only on ground; a station's recipes only beside one. 3 new hand tests for the review fixes; craft and catalogue tests updated to the new live set |
| `npm run build` | OK |
| `npm run measure` | Exact: the new dig frames come after the old ones |
| `npm run smoke` | 13/13 |
| `npm run perf` | Not run |
| Playtest, headless | A workbench, then a furnace, 13 copper bars, an anvil, a copper pick and bricks; a furnace dug back up; the save kept the edits |
| Review | Two reviewers and two verifiers found 4 real issues, all fixed: a new item stranded when the hotbar is full (now "To slot N"), ore items with no source (the veins came with T-059), a pick swapped mid-strike kept the old pace, and a floating station or a block on a station. One was refuted: walling oneself in before the pick, which the map's fast travel escapes |

## Known gaps

- **Ladders, platforms, doors and torches** as crafted pieces are not built; torches wait for light (T-057).
- **Touch has no hand yet** (TD-041, T-064).
- **The 12 × 12 item frames** stay unused on the dig sheet (TD-042).
- The comment at the top of `src/game/data/catalogue.ts` still says only the Old Well's five items are live.
