# World building

Single source of truth for the world's structure, how places connect, and the atlas of existing areas. The reusable
realm framework is in [REALM_DESIGN.md](REALM_DESIGN.md); lore and characters in [STORY_AND_LORE.md](STORY_AND_LORE.md).

## The world today `[IMPLEMENTED]`

```text
            ┌──────────── The Awakening Grounds (kingdom, 200 cols, outdoor) ────────────┐
 secret ◄─ illusory   Awakening ─ Mausoleum ─ hill ─ Feilheim town ─────── Forgotten Road ─── Bonfire ─ end
 chest     wall c4     start c12   door c22   chest   Hall c56 Library c66   milestones        c185    of road
                                    │                 Guild c76 Smith c88    c106–c162                c190
                                    ▼                   │      │      │
                         The Hollow Crypt (160 cols)    ▼      ▼      ▼
                         A→B→C→D→E→F (Guardian)→G       interiors (29, 30, 26 cols)
                                    │ bell ferry (after the Guardian)
                         Vesperfen, Realm II (120 cols)
                                    │ the way up (after Maera)
                                    ▼
                         Stjernheim, Realm III (380 × 66)
                                    │ golden memory (after Sorenna)
                                    ▼
                         Aurelheim, Realm IV (300 cols, a memory)
                         I→II→III→IV→V (King Aldric) ──► scripted defeat ──► wake at Awakening
```

- **The Awakening Grounds** (`kingdom`) is the moonlit home area, read west to east:
  - the illusory wall (column 4) hides the `secret` chest;
  - the wanderer wakes at column 12, where a crow hints at the wall;
  - the mausoleum door leads down to the crypt;
  - the `hill` chest sits on a rise;
  - the town of Feilheim starts at column 48: the Hall of Memories, the Ancient Library, the Guild Hall and the
    Blacksmith;
  - the gate to the East Road stands at column 102, beside the Cloakwright's stall (T-140; it was at column 197);
  - the Forgotten Road starts at column 101, with 9 milestones (columns 106–162);
  - the Bonfire stands at column 185;
  - a signpost at column 190 says the road ends here and points back to the gate.
- **Interiors:** the Hall of Memories (29 columns), the Ancient Library (30) and the Guild Hall (26), one door each.
- **The Hollow Crypt** (`crypt`) has seven regions in a row ([`CRYPT_REGIONS`](../../src/game/world/crypt.ts)):

  | Region | Columns | Subtitle | Content |
  | --- | --- | --- | --- |
  | A | 0–18 | Sanctuary of the First Flame, "Rest" | A shrine, lore, the way back up |
  | B | 19–46 | The Bone Corridor, "The dead are restless" | Skeletons, urns |
  | C | 47–74 | The Trial of Steps, "Do not linger" | A spike pit, crumbling slabs, a pendulum, a dash gap |
  | D | 75–102 | The Broken Cloister, "Under the moon" | A shrine, crows, the hollow wall to the ossuary |
  | E | 103–117 | The Last Sanctuary, "Rest before the gate" | A shrine, an ember flask |
  | F | 118–145 | The Guardian's Chamber | The boss arena |
  | G | 146–159 | The Reliquary, "The reward" | A relic chest, the stair up |

- **Aurelheim** (`aurelheim`) has five regions ([`AURELHEIM_REGIONS`](../../src/game/aurelheim/world.ts)):

  | Region | Columns | Name | Content |
  | --- | --- | --- | --- |
  | I | 0–55 | The Sunlit Crossing | A meadow, a bridge, a peaceful start, then an unprovoked knight |
  | II | 56–115 | The Royal Gardens | Fountains, blossoms, a breakable barricade with an alcove, a Sentinel |
  | III | 116–182 | The Silent Kingdom | A shuttered town, decrees, the portrait with crimson eyes, archers |
  | IV | 183–242 | The Crown's Approach | Stairs, statues, the pressure-plate gate, the Gilded Champion, the last shrine |
  | V | 243–299 | The Sunlit Court | The throne courtyard, King Aldric |

- **The Undercroft** (`well`, since T-059, D-051, D-052; [feature doc](../features/T-059-world-painter.md)) lies under
  the kingdom, reached down the well in the town square (column 50). It is 512 × 192 tiles, its columns offset by 156
  from the kingdom's, painted from a fixed seed by the world painter (`src/game/world/paint.ts`, `undercroft.ts`):
  soil to about row 40, a blend to about 56, then rock; caves and tunnels; ore by depth. Its handmade places: the Old
  Well's landing and root cave, the Old Mine with the Shrine of the Old Mine (columns about 104–150, down to row ~100),
  the Smithy's cellar (columns 244–262), the Hollow Crypt's ward shell, the Ember Order's chamber (columns 300–314,
  rows 120–128) and the Seal at the bottom. Ward stone frames it; only the shaft opens at the top. It is the first
  area that can be dug and built in (D-048).
- **Travel:**
  - Doors connect areas.
  - The map (M) is a parchment world map with the places found as markers on it (T-091, D-068); its card fast-travels to any Feilheim landmark or room, and to the bell ferry after the Guardian, Stjernheim after Maera and the memory portal after Sorenna.
  - Losing to Aldric always ends the memory: you wake at the Awakening Grounds.

## World rules

| ID | Rule | Status |
| --- | --- | --- |
| W-1 | Each realm is a unique destination (R-W1). Aurelheim shows the standard: its own palette, tiles, foes, music, traversal pieces and boss | `[APPROVED]` |
| W-2 | Every area is 15 tiles tall and is read horizontally (TD-019) | `[PARTIAL]`: the engine scrolls taller areas since T-053 (D-046; TD-019 paid), but every area built so far is 15 tiles tall; the first tall ones come with the proving ground (T-060) |
| W-3 | Secrets are hinted from inside the world: the crow points at the illusory wall; a cracked wall glints | `[IMPLEMENTED]` |
| W-4 | Shrines are the realm's rest points: they heal, set the respawn and anchor descents | `[IMPLEMENTED]` |
| W-5 | The world is handcrafted and the same in every game; randomness lives in descents, loot and events (R-R2) | `[APPROVED]` (D-043) |

## Target world: Feilheim, far larger `[APPROVED]` direction (D-043, D-044), details `[PROPOSED]`

The owner chose one world: Feilheim, far larger, that the player can dig into and build on. How it opens up is in
[EXPLORATION.md](EXPLORATION.md); how it is changed is in [DIGGING_AND_BUILDING.md](DIGGING_AND_BUILDING.md).

### Deeper is older

The world reads in two directions. Across the surface lies Feilheim as it is now. Down through the earth lie the
eras before it, each stratum older than the one above. Digging down is remembering.

```text
 The Heights   · the Bell Spire and the crags (climb or build up)
 ───────────────────────────────────────────────────────────────────────────────────────────
 The surface   · Ashen Wood · Awakening Grounds · Feilheim (hub) · Forgotten Road · Barrow Moor
 (now)                          │ the mausoleum stair, wells, mine heads, sinkholes
 ───────────────────────────────────────────────────────────────────────────────────────────
 Stratum I     · The Undercroft: cellars, wells, old mines, and the Hollow Crypt within them
 Stratum II    · The Buried Kingdom: Aurelheim's streets and Sun Cathedral, fallen and buried
 Stratum III   · The Gate Below: the gate the Ember Order held, with the descents behind it
 ───────────────────────────────────────────────────────────────────────────────────────────
 Memories      · each era as it was: Aurelheim today; later the Ember Order's last stand and
                 Feilheim's founding
```

| Layer | Region | Identity | Its own mechanic |
| --- | --- | --- | --- |
| The Heights | The Bell Spire | A ruined bell tower on the crags above the town; wind; bells that never ring | Wind gusts; bells rung in an order learned elsewhere |
| Surface | The Ashen Wood (west, past the illusory wall) | A burned forest; timber; the first lost townsfolk | Fallen trunks to climb and cut |
| Surface | The Awakening Grounds, Feilheim, the Forgotten Road | Today's kingdom, kept as it is and grown at both ends | The town the player restores |
| Surface | The Barrow Moor (east, past "the end of the road — for now") | Fog, standing stones, the graves of old kings | Barrows to dig into, some of them warded |
| Stratum I: Feilheim's founding and the Ember Order | The Undercroft | Wells, cellars and the mines under the town, with the Hollow Crypt kept as it is | The first ores; darkness |
| Stratum II: Aurelheim's fall | The Buried Kingdom | Aurelheim's gilded streets in the rock, veined with crimson | False light: crimson light that wounds |
| Stratum III: before the kingdoms | The Gate Below | Basalt and red light; the source of the crimson radiance | The deepest dark wounds; the descents begin |

- **Size** `[VALIDATE]` (Q-011): about 1,024 columns by 384 rows, some 38 screens across and 25 down, cut into chunks
  of 32 × 32 tiles. M2 builds the first part and measures how long content takes before the rest is planned.
- **Painted by code, the same for everyone.** A deterministic world painter lays the strata, caves and ore veins
  around handcrafted set pieces (the town, shrines, arenas, story rooms), as the art painters make the art. The world
  is the same in every game (R-R2); the save keeps only what the player changed.
- **The existing areas stay as they are.** The kingdom strip becomes the heart of the surface, the crypt keeps its
  rooms (its walls are ward stone), and the interiors and Aurelheim keep their doors. New land grows around them:
  first as new areas joined by doors and edges, then as one map once the chunked world is proven (decided in M2).
- **Connections:** the mausoleum stair, wells, mine heads and sinkholes join the surface to the strata; lifts the
  player repairs become shortcuts; and the player digs their own ways down, except through ward stone.
- **Memories:** a golden memory opens where something remembers the wanderer. Each shows a stratum's era as it was;
  each is handcrafted and story-led, and teaches something that opens the present (Memory Sight, decrees, hidden
  ways). Aurelheim is the first: the Buried Kingdom before its fall.
- **Travel:** between kindled shrines, and back to the last shrine from anywhere
  ([EXPLORATION.md](EXPLORATION.md#the-map-and-travel-proposed)).

## Atlas maintenance

When an area is added or changed, update the tables above: name, size, regions, connections. Keep the region column
ranges in step with the `*_REGIONS` arrays in code.
