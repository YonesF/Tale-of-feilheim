# Digging and building

> **Not in the story any more (D-148, T-179, 2026-12-25).** Nothing below is in Feilheim, on the East Road or under the Well
> since then: digging and building belong to the Hearthwild alone, which has rules and tables of its own
> ([T-176](../features/T-176-the-hearthwild.md)). This page is kept as the record of what was built and planned. The
> modules it names (`hand.ts`, `dig.ts`, `edits.ts`, `craft.ts`, `bag-ui.ts`, `undercroft.ts`, `well.ts`) are in git at
> `5f033a3`.

Single source of truth for changing the world's terrain (digging and building), materials and tools, light and
darkness, and the homes of the townsfolk who restore Feilheim. The direction is D-044
([../DECISION_LOG.md](../DECISION_LOG.md)). The engine work it needs is in
[../TECHNICAL_ARCHITECTURE.md](../TECHNICAL_ARCHITECTURE.md#open-world-engine-proposed-d-044); how the world opens is in
[EXPLORATION.md](EXPLORATION.md).

## Today `[IMPLEMENTED]`

- **Since T-068 (D-053) forage is set into the ground:** twigs (`q`) and half-sunk stones (`b`) are open tiles standing
  on the floor, broken by any hand (hardness 0) into a stick or a stone that falls and rests; they come away when the
  ground under them is dug, and the root cave's first-pick forage grows back while there is no pick (`AreaDef.regrow`).
- Terrain is fixed. The only tiles that change are dynamic ones: crumbling slabs, the hollow wall, and Aurelheim's
  barricades and gate (`AreaGrid`, `src/game/systems/area.ts`).
- Since T-053 the camera follows the wanderer up and down in areas taller than the view (D-046). Since T-054 the tiles
  are painted in chunks of 32 × 32 tiles as they near the view (D-047).
- **Since T-055 the wanderer digs and builds in the Old Well** (D-048, [feature doc](../features/T-055-dig-and-place.md)),
  a pocket of soil and rock reached through a well in Feilheim's square (`src/game/world/well.ts`). Sticks and stones
  lie on its floors; the bag crafts a stone pick from 3 of each, and 2 planks from a stick. The held item is used at a
  cursor within reach: the pick breaks soil in 0.3 s and rock in 0.6 s, dropping it, and a block is placed where it
  may lean on a neighbour. Ward stone frames the shaft, the landing and a sealed Ember Order chamber and never breaks;
  every other area stays unchangeable. An edit re-paints only the tiles it touched (`WorldRenderer.repaintTiles()`).
- **Since T-056 the edits, the bag and the forage taken are saved** (Save v2, D-049,
  [feature doc](../features/T-056-save-v2.md)): the edits per chunk against the area as built, with a hash so edits on
  ground a later world repaints are skipped. The Old Well's landing, its shaft and the first passage east are **warded
  air** (`:`): open, but no block goes there, so the way out cannot be walled off before there is a pick (R-E2).
- **Since T-065 the items come from the item catalogue** (D-050, `src/game/data/catalogue.ts`,
  [feature doc](../features/T-065-item-catalogue.md)): 530 items with 16 × 16 icons, of which the Old Well's five are
  live and the rest planned. Only a pick digs, and only ground no harder than its power: the stone pick (id
  `stone-pick`, was `pick`) has power 2, and soil, rock and planks are hardness 1 (`DIGGABLE`'s `hard`). Blocks stack
  to 999.
- **Since T-063 there are stations, ores and bricks** (crafting v2, D-052,
  [feature doc](../features/T-063-crafting-v2.md)). A workbench (by hand, 10 sticks), a stone furnace (10 stones) and a
  copper anvil (10 copper bars) are set down as tiles; near one, the bag makes its recipes. The ground today:

  | Tile | Drops | Hardness |
  | --- | --- | ---: |
  | Soil `d`, rock `r`, plank `p`, roots `o` (sticks) | soil, stone, plank, stick | 1 |
  | Bone `k`, copper ore `u` | raw bone, raw copper | 2 |
  | Iron ore `i` | raw iron | 4 |
  | Silver ore `v` | raw silver | 5 |
  | Emberstone `e` | raw ember | 6 |
  | Built: a timber block, bricks of stone, bone, copper, iron, silver and ember, the three stations | itself | 1 |

  Pick power: stone 2, bone 3, copper 4, iron 5, silver 6, emberforged 7, so bone and copper yield to the stone pick,
  iron to copper, silver to iron and emberstone to silver. A stronger pick digs a quarter faster per step. Blocks and
  bricks are solid ground; a station is open, stands only on ground and takes no block on top. Everything built comes
  back to any pick (R-E2).
- **Since T-059 the Old Well is the top of the Undercroft** (D-051, D-052,
  [feature doc](../features/T-059-world-painter.md)): 512 × 192 tiles under the kingdom, painted from a fixed seed by
  the world painter (`src/game/world/paint.ts`, `undercroft.ts`) around handmade places, framed in ward stone. Its veins
  lie by depth: copper rows 34–120, iron 80–170, silver 125–184, emberstone 160–185, and bone round the crypt's shell.
- The crypt is dark, cut by the lantern and by dithered discs of light (`Lighting`, `src/game/engine/light.ts`).

## Principles `[PROPOSED]`

- **Digging is a way through, not a chore.** A block breaks in one to three strikes with the right pick, with dust,
  chips, a sound and a touch of hitstop.
- **Building serves exploring and home.** Out in the world: ladders, platforms, bridges and torches. In Feilheim:
  homes and their furnishings.
- **The story's places are warded** (R-E3). Nothing is dug or built into them.
- **Light is the only pressure.** There is no hunger, no thirst and no tool wear.

## Materials `[PROPOSED]`

Few materials, each with a use (R-P1). The strata are in [WORLD_BUILDING.md](WORLD_BUILDING.md).

| Material | Where | Pick tier | Used for |
| --- | --- | --- | --- |
| Soil | The surface, the Undercroft | 1 | Blocks, filling |
| Timber | Dead trees, old beams | 1 | Platforms, ladders, doors, furniture |
| Stone | The Undercroft, the Buried Kingdom | 1 | Blocks, walls, homes |
| Iron ore | The Undercroft | 1 | Tools, chains, lifts, upgrades |
| Emberstone | The Undercroft's deep veins, the Buried Kingdom | 2 | Torches that never go out; the lantern's growth |
| Gilded stone | The Buried Kingdom | 2 | Fine blocks, relic work |
| Crimson crystal | The Buried Kingdom, the Gate Below | 3 | Strong upgrades with a drawback; breaking it spills false light |
| Basalt | The Gate Below | 3 | Late building |
| Ward stone | Around the story's places | Never | — |

*(T-065, D-050: the item catalogue builds its twelve material tiers on these nouns, in order (tier = position): Timber,
Stone, Bone, Copper, Iron, Silver, Emberforged, Gilded, Crimson, Basalt, Obsidian, Gate-steel. Timber and stone are
the surface's; bone, copper, iron and silver the Undercroft's; emberforged, gilded and crimson the Buried Kingdom's;
basalt, obsidian and gate-steel the Gate Below's. Each tier has a pick, `planned` except the stone pick, whose power
is its tier (the stone pick 2). These are Claude's calls for the owner to confirm. The pick tiers in the table above
stay proposals: no vein has a hardness yet (T-059, T-060).)*
*(T-063 and T-059, D-052: the Undercroft's ores now have a hardness and veins; see "Today" above. Its pick order
differs from this table, as Claude's call for the owner to confirm.)*

## Tools and controls

*(Superseded in part by D-048: the pick is crafted from gathered sticks and stones, not found; the held item is used
at a cursor within reach from a hotbar, by the mouse, F, or LT and the right stick, not by the strike or a building
mode. The tiers and blast powder below stay proposals. What T-055 built is in "Today" above.)*

- **The pick** is found in the Awakening Grounds in the first minutes. The Smithy raises its tier (iron, emberforged,
  gate-steel) with ore and souls; each tier cuts harder rock. Blast powder, sold by the Miner, clears a small area of
  any rock but ward stone.
- **Digging uses the strike.** A strike that meets a tile ahead or above (up + strike) digs it, and down + strike digs
  the tile underfoot. A swing digs only when it hits no foe. Once learned, the Plunge is down + strike in the air.
- **Building has its own mode,** held on one button. A cursor snaps to the tile grid within 4 tiles of the wanderer:
  the mouse aims it anywhere in reach, and the keys, the D-pad or the right stick move it a tile at a time. The last
  four pieces used are one press away. It works from the keyboard, the mouse and a gamepad (R-V5), and the game keeps
  running.

## Digging rules `[PROPOSED]`

- Natural terrain and everything the player built can be dug.
- **Ward stone cannot.** It surrounds shrines and the ground they stand on, boss arenas, doors and their frames,
  memories, the old town's buildings, and the set pieces the story needs. The Ember Order laid it to hold the gate; it
  reads as carved stone with a faint ember rune.
- A dug tile drops its material, which is pulled in as souls are.
- Blocks do not fall and loose soil does not flow: there is no falling-sand simulation.
- Digging out the ground under a foe or the wanderer lets them fall. Nothing is ever left inside a tile (R-C6).

## Building `[PROPOSED]`

| Piece | Made from | Does |
| --- | --- | --- |
| Block | Any material | Solid ground and walls |
| Platform | Timber | One-way ground, like `Cell.OneWay` today |
| Ladder | Timber | Climbable |
| Torch | Timber and emberstone | Lasting light (below) |
| Door | Timber | Opens for the wanderer and the townsfolk; keeps foes out |
| Chest | Timber | Stores materials |
| Furniture: bed, table, hearth | Timber, stone, iron | Makes a room a home |
| Lift | Iron and timber | A shortcut between two stops |

- A piece needs a neighbour: terrain, a block or a ladder. Nothing floats in mid-air.
- A piece is never placed into a body, a door's swing, a shrine's space or a warded place (R-C6, R-E3).

## Light and darkness `[PROPOSED]`

- **The surface is moonlit; the strata are dark,** darker the deeper they go.
- **Light lasts where it is placed.** The lantern lights a circle around the wanderer that grows with lost embers.
  Torches and emberstone light their place until they are dug up. Light is held as a grid of tile light levels and
  drawn in the game's dithered style.
- **Foes of the dark wake only in the dark** (R-E7). A lit tunnel stays safe, so lighting the world is how the
  wanderer claims it. Foes placed by hand in set pieces stay where they are.
- **The deepest dark wounds.** In the Gate Below, total darkness away from any placed light wounds the wanderer every
  few seconds. The way through is preparation, not a bigger number: a brighter lantern and a trail of torches.

## Homes and Feilheim's restoration `[PROPOSED]`

The long goal the player sees every time they come home.

- **The Bonfire's light.** Lost embers carried home raise it through five levels. Each level spreads its light
  further over the town, lights windows, brings people out of doors, adds to the music and opens new building plots.
- **Townsfolk.** People are lost all over the world: a miner trapped below a well, a map-maker on the Bell Spire, a
  mason in the Buried Kingdom. Found and helped, each walks home to Feilheim once a home is ready.
- **A home** is a closed room with a door, a light and a bed, checked with a flood fill. Each townsperson wishes for
  one thing more, such as a window or a hearth; granting it brings a small bonus, such as a better price.
- **Services.** The old buildings become the town's first services (D-045,
  [ECONOMY_AND_MERCHANTS.md](ECONOMY_AND_MERCHANTS.md#merchants-and-services-approved-d-045-details-proposed)), and the
  townsfolk bring the rest: the Trader, the Map-maker, the Miner, the Mason and more.

## Fairness and safety `[PROPOSED]`

- **No self-trap** (R-E2): the wanderer can always dig or build out, and can always return to the last shrine from
  the pause menu.
- **Shrines stand on ward stone,** so R-C5 holds however the land around them changes.
- **Boss arenas are warded:** no wall is built against a boss and no tunnel leads into its room.
- Walling off ordinary foes is allowed. It is the player's freedom.

## Persistence `[PARTIAL]`

- The world is painted the same for every player ([WORLD_BUILDING.md](WORLD_BUILDING.md)). The save keeps only what
  the player changed: dug and placed tiles per chunk, placed light, homes, townsfolk and the map seen.
- `[IMPLEMENTED]` Save v2 (T-056, D-049) keeps the dug and placed tiles per chunk, the bag, the forage taken and the
  items left lying, with a tested migration from v1 (rule 5 in `CLAUDE.md`). A chunk whose ground was repainted is
  skipped, its edits kept in the save; every saved edit is checked against the dig rules, so ward stone never opens
  ([../TECHNICAL_ARCHITECTURE.md](../TECHNICAL_ARCHITECTURE.md#save-v2-implemented-d-049-t-056)).
- `[PROPOSED]` Placed light (T-057), the map seen (T-058), homes and townsfolk, each a later version of the save.
- Size: the worst case tested, one of the Old Well's chunks (32 × 16 tiles) dug to a checkerboard, is under 5,000
  characters; the whole 64 × 48 Old Well at worst is estimated at about 16 KB; browser storage is about 5 MB, so the
  Undercroft (D-051, built in T-059, 512 × 192) needs its size measured in the proving ground (T-060) `[VALIDATE]`.

## Open questions

- Q-011: the world's size for 1.0.
- The build mode's gamepad layout, to settle with [../production/UI_UX_GUIDELINES.md](../production/UI_UX_GUIDELINES.md).
- Whether any foe ever digs.
