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
                                    │ golden memory (after the Guardian)
                                    ▼
                         Aurelheim, Realm II (300 cols, a memory)
                         I→II→III→IV→V (King Aldric) ──► scripted defeat ──► wake at Awakening
```

- **The Awakening Grounds** (`kingdom`) is the moonlit home area, read west to east:
  - the illusory wall (column 4) hides the `secret` chest;
  - the wanderer wakes at column 12, where a crow hints at the wall;
  - the mausoleum door leads down to the crypt;
  - the `hill` chest sits on a rise;
  - the town of Feilheim starts at column 48: the Hall of Memories, the Ancient Library, the Guild Hall and the
    Blacksmith;
  - the Forgotten Road starts at column 101, with 9 milestones (columns 106–162);
  - the Bonfire stands at column 185;
  - a signpost at column 190 says this is the end of the road "for now".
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

- **Travel:**
  - Doors connect areas.
  - The map (M) fast-travels to any Feilheim landmark or room, and to the memory portal once the Guardian is beaten.
  - Losing to Aldric always ends the memory: you wake at the Awakening Grounds.

## World rules

| ID | Rule | Status |
| --- | --- | --- |
| W-1 | Each realm is a unique destination (R-W1). Aurelheim shows the standard: its own palette, tiles, foes, music, traversal pieces and boss | `[APPROVED]` |
| W-2 | Every area is 15 tiles tall and is read horizontally (TD-019) | `[LIMITATION]`. Q-008 asks whether to lift it |
| W-3 | Secrets are hinted from inside the world: the crow points at the illusory wall; a cracked wall glints | `[IMPLEMENTED]` |
| W-4 | Shrines are the realm's rest points: they heal, set the respawn and anchor descents | `[IMPLEMENTED]` |
| W-5 | The world is handcrafted; randomness lives in descents (R-R2) | `[PROPOSED]` |

## Target world structure `[PROPOSED]` (D-008; waits for Q-003 and Q-007)

The existing content suggests two kinds of journey. The proposal makes both explicit:

1. **The present: roads and depths.**
   - Feilheim is the hub.
   - Present-day realms lie along the Forgotten Road (its signpost already promises more road) and beneath the
     crypt (the "gate below" that the Ember Order swore to hold).
   - These realms are persistent: a settlement, wilds and a dungeon with roguelite descents.
2. **The past: memories.**
   - Golden memories appear where something remembers the wanderer, as the portal did after the Guardian.
   - Each memory is a fallen kingdom as it was before its fall. It is handcrafted, story-led and ends in a
     revelation, as Aurelheim does today.
   - Each memory changes something in the present: an NPC, a service, a road, a new piece of the main story.

```text
                    Memories (the past: handcrafted, story)
          Aurelheim ◄────── golden memory ──────┐
                                                │
 Present:  Feilheim (hub) ── Forgotten Road ──► Realm III … (settlement, wilds, dungeon)
               │
               └── Hollow Crypt ── the gate below ──► the depths (descents)
```

- **Interconnection:**
  - Realms trade with Feilheim: merchants and materials.
  - Each realm boss unlocks a road or a memory.
  - Earlier realms keep reasons to return: bounties, secrets reachable only with later abilities, and descents that
    scale through optional modifiers, not through level scaling (R-D2).
- **Travel:** shrine-to-shrine fast travel inside a realm after kindling, and hub-to-realm travel from Feilheim.
  Today's "nothing is locked" map becomes "everything you have reached" (R-W4).

## Atlas maintenance

When an area is added or changed, update the tables above: name, size, regions, connections. Keep the region column
ranges in step with the `*_REGIONS` arrays in code.
