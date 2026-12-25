# Game design document

The game as a whole: its structure, its loops, and how the systems fit together. Each system's details live in its
own doc under [design/](design/); this document links to them instead of repeating them. Identity and pillars:
[PROJECT_VISION.md](PROJECT_VISION.md). Rules: [CORE_DESIGN_RULES.md](CORE_DESIGN_RULES.md).

## High concept

A 2D pixel-art open-world Metroidvania. A wanderer who has lost their memory wakes in the moonlit kingdom of
Feilheim, far larger than today's, and goes down through its layers of history: each stratum is an older era, and
each memory found there returns a piece of who they were. The world opens through remembered techniques and
knowledge. The direction was approved on 2026-12-12 (D-043, D-044); the details below are proposals.

**Since 2026-12-25 nothing is dug, built, gathered or crafted in the story (D-148).** That is the Hearthwild's
([T-176](features/T-176-the-hearthwild.md)). Where a proposal below still leans on digging or building in Feilheim, it is
set aside until it is thought through again without them.

## World structure

| Layer | Today `[IMPLEMENTED]` | Target (D-043, D-044; details `[PROPOSED]`) |
| --- | --- | --- |
| **Hub** | Feilheim, the Awakening Grounds: a town whose buildings open portfolio panels | The buildings become services (D-045); townsfolk found in the world move into homes the player builds and bring more ([design/DIGGING_AND_BUILDING.md](design/DIGGING_AND_BUILDING.md#homes-and-feilheims-restoration-proposed)) |
| **The surface** | One strip, 200 columns by 15 rows | Feilheim far larger: the Ashen Wood, the Awakening Grounds, the town, the Forgotten Road and the Barrow Moor, with the Bell Spire above |
| **The strata** | The Hollow Crypt below the mausoleum | The Undercroft (around the crypt), the Buried Kingdom and the Gate Below. Deeper is older |
| **Memories** | Aurelheim, a golden memory after Sorenna in Stjernheim | Each era as it was, handcrafted and story-led; Aurelheim is the Buried Kingdom before its fall |
| **Descents** | The crypt's random spawn groups and blessing | Seeded descents behind the Gate Below, late in the game ([design/ROGUELIKE_SYSTEMS.md](design/ROGUELIKE_SYSTEMS.md)) |
| **Travel** | The map's fast travel to every Feilheim landmark and room, and to Vesperfen after the Guardian, to Stjernheim after Maera, and the memory portal after Sorenna | Between kindled shrines, and back to the last shrine from anywhere ([design/EXPLORATION.md](design/EXPLORATION.md#the-map-and-travel-proposed)) |

The layout, the regions and the atlas of existing places: [design/WORLD_BUILDING.md](design/WORLD_BUILDING.md).

## Core loops

### Moment to moment `[IMPLEMENTED]`

Read the foe's wind-up, then strike, dash through or step back, then punish the opening. The verbs are run, jump
(with coyote time, a jump buffer and a variable height), strike (a two-swing chain), dash (a short shield, one dash
in the air), the class skill, interact, and rest at shrines. The bloodless "feel" layer (hitstop, shake, slow motion,
particles) makes every hit read. Details: [design/COMBAT_SYSTEM.md](design/COMBAT_SYSTEM.md).

`[PROPOSED]` Remembered techniques add new verbs
([design/EXPLORATION.md](design/EXPLORATION.md#remembered-techniques-proposed)).

### The exploration cycle `[PROPOSED]`

Curiosity → exploration → challenge → discovery → reward → progression → renewed curiosity. Every region is built to
turn it, with more than one key to every lock: a technique or knowledge
([design/EXPLORATION.md](design/EXPLORATION.md)).

### Goals by length `[PROPOSED]`

- **Short** (seconds to minutes): fight, spot a glint, grab an ember, light a torch.
- **Medium** (10–40 minutes): kindle the next shrine, open a shortcut, use a new technique, finish a Guild task, go
  home and spend.
- **Long** (hours): restore Feilheim, recover the techniques and memories, reach the Gate Below, the endings.

### Restoring Feilheim `[PROPOSED]`

Lost embers carried home raise the Bonfire's light through five levels. Townsfolk found in the world move into homes
the player builds and open services. Souls and materials buy goods, upgrades and building pieces. The town is the
visible measure of everything the player has done
([design/DIGGING_AND_BUILDING.md](design/DIGGING_AND_BUILDING.md#homes-and-feilheims-restoration-proposed)).

### The crypt today `[PARTIAL]`

1. Enter the crypt.
2. Full health, no blessing, re-rolled spawn groups.
3. The first shrine grants a random blessing.
4. Fight through the regions, kindling shrines, finding relics and secrets.
5. The Guardian, then the reward.
6. Leave.

Death sends you back to the last shrine you rested at, and the blessing stays. **Target:** the crypt stays a
handcrafted dungeon inside the Undercroft; replayable descents move behind the Gate Below.

## Systems map

| System | Status | Owning doc | Depends on |
| --- | --- | --- | --- |
| Movement and physics | `[IMPLEMENTED]` | [COMBAT_SYSTEM](design/COMBAT_SYSTEM.md) | Engine |
| Player combat | `[IMPLEMENTED]` | [COMBAT_SYSTEM](design/COMBAT_SYSTEM.md) | Movement |
| Classes and class skills | `[IMPLEMENTED]`, 4 | [SKILL_TREE](design/SKILL_TREE.md) | Combat |
| Enemies | `[IMPLEMENTED]`, 6 regular types | [ENEMY_DESIGN](design/ENEMY_DESIGN.md) | Combat, the `World` API |
| Bosses | `[IMPLEMENTED]`, 2 | [BOSS_DESIGN](design/BOSS_DESIGN.md) | Enemies, arenas |
| Shrines, death, respawn | `[IMPLEMENTED]` | [ROGUELIKE_SYSTEMS](design/ROGUELIKE_SYSTEMS.md) | Areas, save |
| Blessings | `[IMPLEMENTED]`, 3 | [ROGUELIKE_SYSTEMS](design/ROGUELIKE_SYSTEMS.md) | Shrines |
| Relics | `[IMPLEMENTED]`, 4 | [PLAYER_PROGRESSION](design/PLAYER_PROGRESSION.md) | Save |
| Souls | `[PARTIAL]`, one sink (capes) | [ECONOMY_AND_MERCHANTS](design/ECONOMY_AND_MERCHANTS.md) | Save |
| Achievements | `[PARTIAL]` | [PLAYER_PROGRESSION](design/PLAYER_PROGRESSION.md) | Storage |
| Dialogue and lore | `[IMPLEMENTED]`, linear | [QUEST_SYSTEM](design/QUEST_SYSTEM.md), [STORY_AND_LORE](design/STORY_AND_LORE.md) | UI |
| Vertical camera, chunked world | `[APPROVED]` (D-044) | [TECHNICAL_ARCHITECTURE](TECHNICAL_ARCHITECTURE.md#open-world-engine-proposed-d-044) | Renderer, area grid |
| Playing together | `[IMPLEMENTED]` in the desktop game, for up to four friends: the story and the Hearthwild (D-149) | [T-180](features/T-180-playing-together.md) | Rooms (`src/game/net/`) |
| Digging and building | `[IMPLEMENTED]` in the Hearthwild alone; none in the story (D-148) | [T-176](features/T-176-the-hearthwild.md) | — |
| Light and darkness | `[PROPOSED]` | [DIGGING_AND_BUILDING](design/DIGGING_AND_BUILDING.md#light-and-darkness-proposed) | Chunked world, lighting |
| Remembered techniques | `[APPROVED]` as the gates (D-043); the set `[PROPOSED]` | [EXPLORATION](design/EXPLORATION.md#remembered-techniques-proposed) | Movement, combat |
| Map and travel | `[PROPOSED]` | [EXPLORATION](design/EXPLORATION.md#the-map-and-travel-proposed) | Save v2 |
| Homes and townsfolk | `[PROPOSED]` | [DIGGING_AND_BUILDING](design/DIGGING_AND_BUILDING.md#homes-and-feilheims-restoration-proposed) | Building, quests |
| Town services | `[APPROVED]` (D-045) | [ECONOMY_AND_MERCHANTS](design/ECONOMY_AND_MERCHANTS.md), [QUEST_SYSTEM](design/QUEST_SYSTEM.md) | Items, inventory, quests |
| Lost embers, heart shards, ember vessels | `[PROPOSED]` | [EXPLORATION](design/EXPLORATION.md#what-rewards-curiosity-proposed) | Save v2 |
| Levels, attributes | `[PROPOSED]`; Q-016 asks to set them aside | [PLAYER_PROGRESSION](design/PLAYER_PROGRESSION.md) | Balance config |
| Abilities and skill tree | `[PROPOSED]` | [SKILL_TREE](design/SKILL_TREE.md) | Combat, progression |
| Equipment | Armour `[IMPLEMENTED]` ([T-107](features/T-107-armor.md)); weapons and trinkets `[PROPOSED]` | [WEAPONS_AND_ARMOR](design/WEAPONS_AND_ARMOR.md) | Items, inventory, modifiers |
| Items and loot | `[PROPOSED]` | [ITEMIZATION_AND_LOOT](design/ITEMIZATION_AND_LOOT.md) | Item data model, seeded RNG *(done, T-011)* |
| Inventory | `[PROPOSED]` | [INVENTORY_SYSTEM](design/INVENTORY_SYSTEM.md) | Item data model, save, UI components |
| Merchants and economy | `[PROPOSED]` | [ECONOMY_AND_MERCHANTS](design/ECONOMY_AND_MERCHANTS.md) | Inventory, souls |
| Crafting and upgrades | Crafting in the Hearthwild alone (D-148); the smiths' works `[IMPLEMENTED]` (T-142) | [CRAFTING_AND_UPGRADES](design/CRAFTING_AND_UPGRADES.md) | Equipment, materials |
| Quests | `[PROPOSED]` | [QUEST_SYSTEM](design/QUEST_SYSTEM.md) | Flags in the save, dialogue |
| Descents (roguelite runs) | `[PARTIAL]`: the crypt's rolls; the rest in M5 | [ROGUELIKE_SYSTEMS](design/ROGUELIKE_SYSTEMS.md) | Seeded RNG *(done, T-011; per-descent stream TD-035)*, chamber assembly |
| Difficulty and balance | `[PARTIAL]`, tuned by hand | [DIFFICULTY_AND_BALANCE](design/DIFFICULTY_AND_BALANCE.md) | Balance config |
| Endgame | `[PROPOSED]` | [ENDGAME](design/ENDGAME.md) | Everything above |

The order to build them in: [DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md) and
[SYSTEM_DEPENDENCIES.md](SYSTEM_DEPENDENCIES.md#build-order-for-planned-systems).

## What persists, what resets

| Thing | Today `[IMPLEMENTED]` | Target |
| --- | --- | --- |
| Relics, souls, opened chests, lore read, bosses beaten, secrets found | Persist (the save) | Persist, plus techniques, tools, heart shards, equipment, quests and the townsfolk at home (`[PROPOSED]`) |
| The terrain | Fixed; nothing to keep | The map they have seen persists. The terrain stays fixed (D-148) |
| Health | Refilled on entering an area, at shrines and on respawn | Same |
| Blessing | Lasts for one crypt descent; it survives death in the crypt and is lost when you leave | Same in the crypt; later, one per descent behind the Gate Below |
| Foes, urns, traps | Reset on every area entry and respawn | Same for foes placed by hand; foes of the dark wake only in unlit places (R-E7); beaten bosses and elites stay beaten (`[PROPOSED]`) |
| Souls on death | Kept | `[PROPOSED]` They fall as an ember where you died, to take back (Q-004) |

## Player flow and UI

- **Today** `[IMPLEMENTED]`:
  - The title screen's main menu (Continue · New game · Settings · Credits, T-047), then "Start your adventure" for a
    new game (T-045), then the game.
  - In the game: the HUD, the minimap, dialogue, title cards, content panels, the map (M / `View`), help (H) and the
    pause menu (Esc / `Menu`).
  - A standard gamepad plays the game and works every menu, and prompts name the device used last (T-010, D-035).
  - Esc closes a panel or opens the pause menu (Resume, Settings, Controls, Return to title). There is a single save
    (New game backs the old one up before replacing it).
- **Target** `[PROPOSED]`:
  - Save slots on the main menu.
  - A build mode with a tile cursor; inventory, character, map and shop screens; all usable with a controller.
  - Details: [production/UI_UX_GUIDELINES.md](production/UI_UX_GUIDELINES.md).

## Onboarding

- **Today** `[IMPLEMENTED]`:
  - A safe opening area with a training dummy.
  - One-time control tips that disappear once a move has been used, and Help (H; or `Menu` → Controls on a gamepad),
    naming the device used last (T-010).
  - Diegetic hints: the crow, the tablets that explain the dash-jump and the Guardian's tells.
- **Target** `[PROPOSED]`: the Awakening Grounds teach the new verbs before the town, each once and inside the world
  (R-X3): the pick (a grave to dig open), a torch (a dark cellar) and a ladder (a wall too high). Later systems are
  taught when they first matter.

## Scope guard

Prove the world engine in one proving ground, then the whole loop in Feilheim above and below with playtesters (both
in M2), before building more of the map. P2–P4 features never hold up P0 and P1 work
([DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md)).
