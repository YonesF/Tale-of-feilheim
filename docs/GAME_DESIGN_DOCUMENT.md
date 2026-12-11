# Game design document

The game as a whole: its structure, its loops, and how the systems fit together. Each system's details live in its
own doc under [design/](design/); this document links to them instead of repeating them. Identity and pillars:
[PROJECT_VISION.md](PROJECT_VISION.md). Rules: [CORE_DESIGN_RULES.md](CORE_DESIGN_RULES.md).

## High concept

A 2D pixel-art action-platformer RPG. A wanderer who has lost their memory rebuilds it in the ember-lit kingdom of
Feilheim and in the realms reached from it. Each realm is a handcrafted destination with a settlement, people, a
story and a boss, and its depths are roguelite descents that change on every run. The approach is still waiting for
approval: D-008.

## World structure

| Layer | Today `[IMPLEMENTED]` | Target `[PROPOSED]` |
| --- | --- | --- |
| **Hub** | Feilheim, the Awakening Grounds: a town whose buildings open portfolio panels | Feilheim becomes a working hub: a merchant, the Blacksmith, a quest board, a shrine of rekindling, storage. It grows as realms are restored (D-012, Q-002) |
| **Realms** | Realm I: Feilheim with the Hollow Crypt below it. Realm II: Aurelheim, reached as a golden memory | A chain of realms, each with its own settlement, wilds, dungeon, elites, a mini-boss and a boss ([design/REALM_DESIGN.md](design/REALM_DESIGN.md)) |
| **Dungeons and descents** | The Hollow Crypt: handcrafted, with random spawn groups and a random blessing per descent | Every realm has a descent built from handcrafted chambers, with run modifiers and risk-versus-reward choices ([design/ROGUELIKE_SYSTEMS.md](design/ROGUELIKE_SYSTEMS.md)) |
| **Travel** | The map's fast travel to every Feilheim landmark and room, and to the memory portal after the Guardian | Travel between realm hubs; each realm unlocks after its first full crossing (R-W4) |

The atlas of existing places and how they connect is in [design/WORLD_BUILDING.md](design/WORLD_BUILDING.md).

## Core loops

### Moment to moment `[IMPLEMENTED]`

Read the foe's wind-up, then strike, dash through or step back, then punish the opening. The verbs are run, jump
(with coyote time, a jump buffer and a variable height), strike (a two-swing chain), dash (a short shield, one dash
in the air), interact, and rest at shrines. The bloodless "feel" layer (hitstop, shake, slow motion, particles) makes
every hit read. Details: [design/COMBAT_SYSTEM.md](design/COMBAT_SYSTEM.md).

### A descent `[PARTIAL]`

1. Enter the crypt.
2. A fresh descent begins: full health, no blessing, re-rolled spawn groups.
3. The first shrine grants a random blessing.
4. Fight through the regions, kindling shrines, finding relics and secrets.
5. The boss arena.
6. The reward.
7. Leave.

Death sends you back to the last shrine you rested at, and the blessing stays.

- **What is missing:** choices (the blessing is random, not picked), a real cost to dying, rewards that feed
  progression, and layouts that vary.
- **Target:** [design/ROGUELIKE_SYSTEMS.md](design/ROGUELIKE_SYSTEMS.md).

### A realm `[PROPOSED]`

The directive's framework, adapted:

1. Arrive.
2. Find the settlement.
3. Meet its people and its trouble.
4. Equip and upgrade.
5. Explore the wilds.
6. Take on quests.
7. Find the dungeon and secrets.
8. Beat elites and the mini-boss.
9. Grow your build.
10. Face the realm boss.
11. The story moves on.
12. The way to the next realm opens.

Each realm varies this order. Details: [design/REALM_DESIGN.md](design/REALM_DESIGN.md).

### Meta `[PROPOSED]`

Between descents and realms, spend souls and materials in Feilheim on equipment, upgrades and skills. Restore the hub,
which unlocks services and shortcuts, and follow the main story of memory and false light.

## Systems map

| System | Status | Owning doc | Depends on |
| --- | --- | --- | --- |
| Movement and physics | `[IMPLEMENTED]` | [COMBAT_SYSTEM](design/COMBAT_SYSTEM.md) | Engine |
| Player combat | `[IMPLEMENTED]` | [COMBAT_SYSTEM](design/COMBAT_SYSTEM.md) | Movement |
| Enemies | `[IMPLEMENTED]`, 6 regular types | [ENEMY_DESIGN](design/ENEMY_DESIGN.md) | Combat, the `World` API |
| Bosses | `[IMPLEMENTED]`, 2 | [BOSS_DESIGN](design/BOSS_DESIGN.md) | Enemies, arenas |
| Shrines, death, respawn | `[IMPLEMENTED]` | [ROGUELIKE_SYSTEMS](design/ROGUELIKE_SYSTEMS.md) | Areas, save |
| Blessings | `[IMPLEMENTED]`, 3 | [ROGUELIKE_SYSTEMS](design/ROGUELIKE_SYSTEMS.md) | Shrines |
| Relics | `[IMPLEMENTED]`, 4 | [PLAYER_PROGRESSION](design/PLAYER_PROGRESSION.md) | Save |
| Souls | `[PARTIAL]`, nothing to spend them on | [ECONOMY_AND_MERCHANTS](design/ECONOMY_AND_MERCHANTS.md) | Save |
| Achievements | `[PARTIAL]` | [PLAYER_PROGRESSION](design/PLAYER_PROGRESSION.md) | Storage |
| Dialogue and lore | `[IMPLEMENTED]`, linear | [QUEST_SYSTEM](design/QUEST_SYSTEM.md), [STORY_AND_LORE](design/STORY_AND_LORE.md) | UI |
| Levels, attributes | `[PROPOSED]` | [PLAYER_PROGRESSION](design/PLAYER_PROGRESSION.md) | Balance config, save v1 |
| Abilities and skill tree | `[PROPOSED]` | [SKILL_TREE](design/SKILL_TREE.md) | Combat, progression |
| Equipment | `[PROPOSED]` | [WEAPONS_AND_ARMOR](design/WEAPONS_AND_ARMOR.md) | Items, inventory, modifiers |
| Items and loot | `[PROPOSED]` | [ITEMIZATION_AND_LOOT](design/ITEMIZATION_AND_LOOT.md) | Item data model, seeded RNG *(done, T-011)* |
| Inventory | `[PROPOSED]` | [INVENTORY_SYSTEM](design/INVENTORY_SYSTEM.md) | Item data model, save v1, UI components |
| Merchants and economy | `[PROPOSED]` | [ECONOMY_AND_MERCHANTS](design/ECONOMY_AND_MERCHANTS.md) | Inventory, souls |
| Crafting and upgrades | `[PROPOSED]` | [CRAFTING_AND_UPGRADES](design/CRAFTING_AND_UPGRADES.md) | Equipment, materials |
| Quests | `[PROPOSED]` | [QUEST_SYSTEM](design/QUEST_SYSTEM.md) | Flags in the save, dialogue |
| Descents (roguelite runs) | `[PARTIAL]` | [ROGUELIKE_SYSTEMS](design/ROGUELIKE_SYSTEMS.md) | Seeded RNG *(done, T-011; per-descent stream TD-035)*, chamber assembly |
| Difficulty and balance | `[PARTIAL]`, tuned by hand | [DIFFICULTY_AND_BALANCE](design/DIFFICULTY_AND_BALANCE.md) | Balance config |
| Endgame | `[PROPOSED]` | [ENDGAME](design/ENDGAME.md) | Everything above |

The order to build them in, with reasons: [SYSTEM_DEPENDENCIES.md](SYSTEM_DEPENDENCIES.md#build-order-for-planned-systems).

## What persists, what resets

| Thing | Today `[IMPLEMENTED]` | Target |
| --- | --- | --- |
| Relics, souls, opened chests, lore read, bosses beaten, secrets found | Persist (the save) | Persist, plus character level, equipment, skills, quests and hub progress (`[PROPOSED]`) |
| Health | Refilled on entering an area, at shrines and on respawn | Same |
| Blessing | Lasts for one crypt descent; it survives death in the crypt and is lost when you leave | Lost when a descent ends ([design/ROGUELIKE_SYSTEMS.md](design/ROGUELIKE_SYSTEMS.md), D-009) |
| Foes, urns, traps | Reset on every area entry and respawn | Same in descents; the persistent world's elites and bosses stay beaten (`[PROPOSED]`) |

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
  - Inventory and character screens, and shop screens, all usable with a controller.
  - Details: [production/UI_UX_GUIDELINES.md](production/UI_UX_GUIDELINES.md).

## Onboarding

- **Today** `[IMPLEMENTED]`:
  - A safe opening area with a training dummy.
  - One-time control tips that disappear once a move has been used, and Help (H; or `Menu` → Controls on a gamepad),
    naming the device used last (T-010).
  - Diegetic hints: the crow, the tablets that explain the dash-jump and the Guardian's tells.
- **Target** `[PROPOSED]`: keep teaching inside the world, and add a short first descent that introduces each new
  system (items, upgrades, quests) at the moment it first matters.

## Scope guard

Build one complete realm (the M2 vertical slice) and prove the whole loop with playtesters before making more realms.
P2–P4 features never hold up P0 and P1 work ([DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md)).
