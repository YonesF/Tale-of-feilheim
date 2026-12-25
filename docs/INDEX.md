# Documentation index

- [T-107 · Armor](features/T-107-armor.md) covers equipment, stats, appearance and loot.
- [T-155 · Class skill cards](features/T-155-skill-cards.md) covers the class hand, controls and mixed-save behaviour.
- [T-113 · The gate towns](features/T-113-gate-towns.md) covers the four streets, services, T-114 interiors and T-115 keeper animations.
- [T-111 · Stjernheim](features/T-111-stjernheim.md) covers the third realm, its foes, Sorenna, trials and secrets.
- [T-085 · Vesperfen](features/T-085-vesperfen.md) covers the crossing, Maera, the art and verification.

The map of the project's documentation. Each topic has **one** owning document, its single source of truth. Other
documents link to it instead of repeating it. If two documents disagree, the owner below wins and the other one gets
fixed.

Last checked against the repository: **2026-12-07**.

## Where to start

[READING_ROADMAP.md](READING_ROADMAP.md) is the route through these docs: what to read first now, what to follow
during each milestone, and what to look up only when needed. Every session also follows the routine in
[`../CLAUDE.md`](../CLAUDE.md#start-of-every-session).

## Who owns what

### Direction and state

| Document | Single source of truth for |
| --- | --- |
| [PROJECT_VISION.md](PROJECT_VISION.md) | Mission, the identity of the game, design pillars, genre position, target audience |
| [PROJECT_AUDIT.md](PROJECT_AUDIT.md) | The audit of 2026-12-07: what exists, strengths, weaknesses, what to keep and what to change. A dated snapshot, never updated |
| [PLAYER_EXPERIENCE_AUDIT.md](PLAYER_EXPERIENCE_AUDIT.md) | The player-experience audit of 2026-12-12: what holds a player from the first minute to a hundred hours, each finding tested or assumed. A dated snapshot, never updated |
| [CORE_DESIGN_RULES.md](CORE_DESIGN_RULES.md) | Non-negotiable design rules every feature must follow |
| [GAME_DESIGN_DOCUMENT.md](GAME_DESIGN_DOCUMENT.md) | The game as a whole: core loop, structure, how the systems fit together (links to the system docs) |
| [DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md) | Phases, milestones M0–M9, their acceptance criteria and dependencies |
| [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md) | The live state: current milestone, system status, known bugs |
| [CURRENT_TASKS.md](CURRENT_TASKS.md) | The ordered task queue (`T-###`) |
| [DECISION_LOG.md](DECISION_LOG.md) | Decisions (`D-###`) and open questions (`Q-###`) |
| [CHANGELOG.md](CHANGELOG.md) | What changed, by date |
| [READING_ROADMAP.md](READING_ROADMAP.md) | The order in which to read and follow the docs, now and at each milestone |

### Technology

| Document | Single source of truth for |
| --- | --- |
| [TECHNICAL_ARCHITECTURE.md](TECHNICAL_ARCHITECTURE.md) | Stack, module layout, runtime flow, rendering, data model, persistence (save format) |
| [CODING_STANDARDS.md](CODING_STANDARDS.md) | Code conventions, naming, file size, comments, tests |
| [SYSTEM_DEPENDENCIES.md](SYSTEM_DEPENDENCIES.md) | Which module and system depends on which; the build order of planned systems |
| [TECHNICAL_DEBT.md](TECHNICAL_DEBT.md) | Debt register (`TD-###`) and architectural risks |

### Game design ([design/](design/))

| Document | Single source of truth for |
| --- | --- |
| [The Far Road's music](features/T-139-far-road-music.md) | The songs of the five far lands, their bosses and the pause menu, and the pause screen's blur |
| [The East Road rebuilt](features/T-142-east-road-delves.md) | The road's ruins, ordeals, delves and secret levels, the wretches and wardens, and the prices, rests, drops and blows since T-142 |
| [Playing together](features/T-180-playing-together.md) | The story and the Hearthwild with friends: how to open and join, whose is what, what each game decides, how smooth it is, how it is checked |
| [The online test](features/T-143-online-test.md) | What playing together grew from: rooms, codes, how games find each other, who keeps the foes |
| [The Vigil](features/T-167-the-vigil.md) | The main menu: the Guardian's scene, the stone menu, the logo, the one pixel size and how each is made |
| [The bosses' banes](features/T-165-boss-banes.md) | Each boss's own new attack, how to live through it, the rules every bane keeps, and how they are built and tuned |
| [The Colosseum's ledges and ladder](features/T-153-colosseum-ledges-and-ladder.md) | The ledges, the bosses that jump them, and what each bout asks |
| [The Colosseum's death screen](features/T-152-colosseum-death-screen.md) | What a fall shows, and each champion's line |
| [The bosses' arts](features/T-151-boss-arts.md) | What each boss can do, what it leaves on you, how hard each ring presses, and what keeps it fair |
| [Bosses that run](features/T-150-running-bosses.md) | Which bosses run, how fast, and what keeps it fair |
| [The Colosseum's cards](features/T-148-colosseum-cards.md) | What a run gives and takes, the deck, and how the player's own things are kept |
| [Camera zoom](features/T-147-camera-zoom.md) | The zoom setting and what each place shows |
| [The carved world](features/T-170-carved-world.md) | How every environment is painted, lit and drawn, and what it costs |
| [The living](features/T-172-the-living.md) | How every character, foe, boss, townsperson and animal is drawn, and the rules for a new one |
| [The interface, remade](features/T-174-the-reliquary.md) | The kit every screen is built from, the typeface, the states of a button, and how windows grow on large screens |
| [The Hearthwild](features/T-176-the-hearthwild.md) | The sandbox worlds: the idea, the loop, how the code is laid out, what they must never touch, the numbers, what is checked and what is only planned |
| [The first hour of the Hearthwild](features/T-177-the-first-hour.md) | How a newcomer is led without a tutorial: one aim at a time, what appears when, and where each part lives in the code |
| [The Hearthwild, looked at again](features/T-178-the-hearthwild-looked-at-again.md) | What a second, stricter look at the sandbox found beyond level 3, what was simplified and mended, how far a simulated newcomer gets, and honest scores |
| [The story builds nothing](features/T-179-the-story-builds-nothing.md) | Why nothing is dug, built or crafted in the story, what left it, what old saves keep, the equipment screen, and what stays in the code for the Hearthwild |
| [The interface, second pass](features/T-175-the-reliquary-second-pass.md) | A shape for each role, the icon sculptor and its sheets, the timings of motion, the rule for sounds, and how the Colosseum's cards are made |
| [The living, second pass](features/T-173-the-living-second-pass.md) | Materials, in-between frames, the shared brush of the effects, the one warning mark, and what the bosses throw |
| [The Ossuary Colosseum](features/T-146-colosseum.md) | The arena, bouts, ladder, five vermin, crowd favour, Hall of Champions, gladiator ranks and titles |
| [Waystones, and friends on the map](features/T-144-waystones.md) | The East Road's 13 travel stones, and how the map and compass show the other players |
| [The Far Road](features/T-138-far-road.md) | The five lands and bosses past the Hollow Crown, their rites, watchfires and the road's rising boss health |
| [The keeper roads](features/T-137-keeper-roads.md) | Four realm approaches, seals, combat patterns, caches, shortcuts and rewards |
| [WORLD_BUILDING.md](design/WORLD_BUILDING.md) | World structure, how places connect, the atlas of existing areas |
| [EXPLORATION.md](design/EXPLORATION.md) | Exploring the open world: gates and their keys, remembered techniques, rewards, secrets, the map and travel, loops and replay |
| [DIGGING_AND_BUILDING.md](design/DIGGING_AND_BUILDING.md) | Digging and building: materials, tools, the rules, light and darkness, homes and the town's restoration, fairness, what is saved |
| [REALM_DESIGN.md](design/REALM_DESIGN.md) | The reusable realm framework, the realm roster and how complete each realm is |
| [COMBAT_SYSTEM.md](design/COMBAT_SYSTEM.md) | Player combat: moves, timings, damage, hit rules, game feel |
| [PLAYER_PROGRESSION.md](design/PLAYER_PROGRESSION.md) | Relics, levels, attributes, permanent progression, achievements |
| [SKILL_TREE.md](design/SKILL_TREE.md) | Abilities and skill branches |
| [WEAPONS_AND_ARMOR.md](design/WEAPONS_AND_ARMOR.md) | Equipment slots, weapon families, armour |
| [ITEMIZATION_AND_LOOT.md](design/ITEMIZATION_AND_LOOT.md) | Rarity, modifiers, drop sources, loot tables |
| [INVENTORY_SYSTEM.md](design/INVENTORY_SYSTEM.md) | Item storage, inventory UI, item data model |
| [ECONOMY_AND_MERCHANTS.md](design/ECONOMY_AND_MERCHANTS.md) | Currencies (souls), sources and sinks, shops |
| [CRAFTING_AND_UPGRADES.md](design/CRAFTING_AND_UPGRADES.md) | Blacksmith upgrades, materials, enchanting |
| [ENEMY_DESIGN.md](design/ENEMY_DESIGN.md) | Enemy roster and stats, behaviour rules, elites |
| [BOSS_DESIGN.md](design/BOSS_DESIGN.md) | Bosses: the Forgotten Guardian, King Aldric, boss rules |
| [QUEST_SYSTEM.md](design/QUEST_SYSTEM.md) | Quests, dialogue and NPC interaction |
| [STORY_AND_LORE.md](design/STORY_AND_LORE.md) | Canon lore, characters, factions, tone of writing |
| [ROGUELIKE_SYSTEMS.md](design/ROGUELIKE_SYSTEMS.md) | Death and respawn, descents, blessings, randomness |
| [DIFFICULTY_AND_BALANCE.md](design/DIFFICULTY_AND_BALANCE.md) | Formulas, curves, the tuning method, balance config |
| [ENDGAME.md](design/ENDGAME.md) | Post-story content and replayability |

### Production ([production/](production/))

| Document | Single source of truth for |
| --- | --- |
| [ART_DIRECTION.md](production/ART_DIRECTION.md) | Pixel art rules, palettes, proportions, the art pipeline |
| [UI_UX_GUIDELINES.md](production/UI_UX_GUIDELINES.md) | UI style, layout, input prompts, menus, accessibility |
| [AUDIO_DIRECTION.md](production/AUDIO_DIRECTION.md) | Sound effects, music, ambience |
| [PERFORMANCE_STANDARDS.md](production/PERFORMANCE_STANDARDS.md) | Frame budget, memory, load times, how to measure |
| [TESTING_AND_QA.md](production/TESTING_AND_QA.md) | Test strategy, the regression checklist, the playtest harness |
| [BUG_TRACKER.md](production/BUG_TRACKER.md) | Every bug hunt: what was found, fixed, verified and left open (T-166) |
| [ASSET_MANAGEMENT.md](production/ASSET_MANAGEMENT.md) | Where assets live, naming, generation, licensing |
| [STEAM_RELEASE_CHECKLIST.md](production/STEAM_RELEASE_CHECKLIST.md) | Platform and release requirements and when each is scheduled |

### Templates ([templates/](templates/))

[REALM](templates/REALM_TEMPLATE.md) · [ENEMY](templates/ENEMY_TEMPLATE.md) · [BOSS](templates/BOSS_TEMPLATE.md) ·
[ITEM](templates/ITEM_TEMPLATE.md) · [QUEST](templates/QUEST_TEMPLATE.md) · [FEATURE](templates/FEATURE_TEMPLATE.md).
Copy a template for each new piece of content or feature. The filled copy becomes part of the system doc it belongs
to, or a file next to it, such as `design/realms/REALM_03.md` once there is one.

## Conventions

- **Status tags:** `[IMPLEMENTED]`, `[PARTIAL]`, `[APPROVED]`, `[PROPOSED]`, `[OPEN]`, `[LIMITATION]`, `[VALIDATE]`,
  defined in [`../CLAUDE.md`](../CLAUDE.md#status-tags-used-in-every-doc).
- **IDs:** `D-###` decision, `Q-###` open question, `T-###` task, `TD-###` technical debt, `M0`–`M9` milestones.
  IDs are never reused. A closed item keeps its ID and gets a status.
- **Code references** use repository paths, such as `src/game/game.ts`, and exported symbol names. Avoid line
  numbers: they go stale.
- **Names:** the game is *Tale of Feiliheim*; the kingdom in the game is spelled *Feilheim* (see Q-001).
- **Dates** are absolute (YYYY-MM-DD).
