# Reading roadmap

Which docs to read and follow, and in what order: now, and at each milestone. [INDEX.md](INDEX.md) is the map of
which doc owns which topic; this file is the route through them. It follows
[DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md): when the milestones change, change this route to match.

**You are here (2026-12-12):** M0 is delivered, Q-006, Q-014, D-014, D-016 and D-025–D-035 are decided (D-023, D-024,
D-014, D-016, D-025–D-035), and M1 is underway. T-001 (version control), T-015 (`.editorconfig`), T-002 (browser smoke
test), T-003 (Save v1), T-004 (balance data tables), T-005 (foe registry), T-006 (Split `game.ts`, step 1: player
controller), T-023 (Split `game.ts`, step 2: combat resolution), T-024 (Split `game.ts`, step 3: pickups and economy),
T-025 (Split `game.ts`, step 4: traps), T-026 (Split `game.ts`, step 5: arena and boss flow), T-027 (Split `game.ts`,
step 6: area grid and dynamic tiles), T-028 (Split `game.ts`, step 7: world renderer; TD-001 paid), T-007 (BUG-001
panel overflow fix, D-033), T-008 (BUG-002 hidden toasts), T-009 (pause menu, settings, UI components; D-034), T-010
(gamepad support; D-035), T-011 (seeded gameplay randomness; D-014, TD-018 paid), T-012 (performance baseline), T-016
(shared tile legend in the tests; TD-006 paid), T-019 (BUG-005, a relic lost in flight), T-020 (font licences), T-013
(BUG-003), T-018 (the echo's font), T-029 (the knight barks' font; TD-036 paid), T-030 (one-way platform tests),
T-031 (King Aldric's `bossPhase`; TD-021 paid), T-032 (the Aurelheim obstacle trace), T-033 (the interaction
trace), T-034 (the hurt pose on the hit frame; TD-022 paid), T-035 (tests for `drawEnt()`'s animation), T-036
(tests for the entity glows), T-037 (a test that reduced motion reaches every system that draws), T-038 (tests
for the crypt moon and the interior backdrop), T-039 (tests for the tiles `buildCaches()` picks), T-040 (tests
for the crypt's back wall), T-041 (tests for Aurelheim's tiles, posts and shading), T-042 (the art build's time,
measured), T-043 (Aurelheim's sky, mountains, soil and walls repainted), T-044 (classes and the wanderer's look), T-045
(the "Start your adventure" screen), T-047 (the main menu), T-046 (capes bought with souls), T-048 (a skill for
each class), T-049 (Aurelheim's characters, effects and props repainted), T-050 (Aurelheim's backdrops repainted), T-051 ("Start your adventure" redrawn in pixels) and T-052 (the open-world direction recorded; D-043–D-045) are done, so M1's acceptance criteria are met and its P2 clean-ups are finished.
**Stage 4 has begun: T-053, the vertical camera (D-046), T-054, the chunked tile world (D-047), T-055, digging and placing in the Old Well (D-048), T-056, Save v2 (D-049), T-063, crafting v2, and T-059, the world painter and the Undercroft (D-051, D-052), are done. Next: T-057, light and darkness.** Q-004, Q-005 and Q-016 in Stage 2 come before M2's second
stage; T-014 and T-017 in Stage 3 wait on Q-013 and TD-014.
Update this line when a stage or a milestone is done.

```mermaid
flowchart LR
  S1["1 · Get your bearings<br/>CLAUDE.md, status,<br/>vision, audit"] --> S2["2 · Decide<br/>Q-004, Q-005, Q-016<br/>before the slice"]
  S2 --> S3["3 · Build M1<br/>the clean-ups next,<br/>and each task's docs"]
  S3 --> S4["4 · Build M2<br/>the world engine,<br/>then the slice"]
  S4 --> S5["5 · Later<br/>one set of docs<br/>per milestone"]
  style S2 stroke-width:3px
  style S4 stroke-width:3px
```

## Stage 1: Get your bearings (now)

Four docs, in this order. Together they give the rules, the state, the goal and the starting point.

| # | Doc | Read it for |
| ---: | --- | --- |
| 1 | [CLAUDE.md](../CLAUDE.md) | The rules every session follows, the status tags used in every doc, the Definition of Done |
| 2 | [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md) | One page on where things stand: what works, what is missing, the known bugs |
| 3 | [PROJECT_VISION.md](PROJECT_VISION.md) | What the game should become: the design philosophies, the identity to keep, the open-world genre position (D-043) |
| 4 | [PROJECT_AUDIT.md](PROJECT_AUDIT.md) | The game as it is today: strengths, weaknesses, and what to keep, improve or change |

## Stage 2: Decide what unblocks the work (now, the owner)

The answers are the owner's. Each question in [DECISION_LOG.md](DECISION_LOG.md#open-questions) has a
recommendation; the docs beside it give the background.

**Before any code changes:**

| Decision | Read first | Unblocks |
| --- | --- | --- |
| Q-006 *(answered, D-023)* Version control: local git on `main`, English imperative commits, no remote | [CURRENT_TASKS.md](CURRENT_TASKS.md#done), [CODING_STANDARDS.md](CODING_STANDARDS.md#commits-implemented-d-023) | Unblocked T-001 and M1 |
| Q-014 *(answered, D-024)* Proprietary `LICENSE` ("All rights reserved", Yones Feili) | [ASSET_MANAGEMENT.md](production/ASSET_MANAGEMENT.md#licences-and-provenance) | Unblocked T-001; portfolio repo provenance still `[VALIDATE]` |
| D-016 *(approved & implemented, T-003)* The new save format (save v1) | [TECHNICAL_ARCHITECTURE.md](TECHNICAL_ARCHITECTURE.md#save-v1-implemented-d-016-t-003) | Unblocked T-003 |

**During M1, because M2's slice cannot start without them:**

| Decision | Read first | Unblocks |
| --- | --- | --- |
| Q-002 *(answered, D-045)* The portfolio content: the buildings become stores, the Guild's tasks and other services | [DECISION_LOG.md](DECISION_LOG.md#d-045-the-towns-buildings-become-services-t-052), [ASSET_MANAGEMENT.md](production/ASSET_MANAGEMENT.md#licences-and-provenance) | M2's town services; the release |
| Q-003 *(answered, D-043)* The genre position: one open world first, descents later | [PROJECT_VISION.md](PROJECT_VISION.md#genre-position-approved-d-043-d-044), [EXPLORATION.md](design/EXPLORATION.md) | Unblocked M2 |
| Q-004 Death in the open world (D-009) | [ROGUELIKE_SYSTEMS.md](design/ROGUELIKE_SYSTEMS.md#death-in-the-open-world-proposed-q-004) | M2's slice and economy |
| Q-005 The number scale (D-010) | [DIFFICULTY_AND_BALANCE.md](design/DIFFICULTY_AND_BALANCE.md#proposed-curves), [COMBAT_SYSTEM.md](design/COMBAT_SYSTEM.md) | M2 balance |
| Q-016 *(answered, D-058)* Growth by XP and levels, with a skill tree | [SKILL_TREE.md](design/SKILL_TREE.md#the-tree-final-spec-embers-of-craft-d-058), [PLAYER_PROGRESSION.md](design/PLAYER_PROGRESSION.md#xp-and-levels-implemented-d-058-t-075) | Step A done (T-075); T-076, T-077 |
| Q-017 Rewrite the Old Wanderer's first lines now (D-045) | [PLAYER_EXPERIENCE_AUDIT.md](PLAYER_EXPERIENCE_AUDIT.md#proposals-for-the-owner) | The first minute; T-062 goes with Q-013 |
| Q-012 How art and audio are made | [ART_DIRECTION.md](production/ART_DIRECTION.md), [AUDIO_DIRECTION.md](production/AUDIO_DIRECTION.md) | M2 art throughput |
| Q-010 Keep the browser and touch builds? | [DECISION_LOG.md](DECISION_LOG.md#open-questions) | What M1's tests cover |
| Q-001 The name, Q-009 languages, Q-007 Aurelheim's role | [STORY_AND_LORE.md](design/STORY_AND_LORE.md), [BOSS_DESIGN.md](design/BOSS_DESIGN.md) | M2 string tables; Aurelheim's keepsake |
| The other proposals: D-007, D-011, D-015, D-020 to D-022 | [DECISION_LOG.md](DECISION_LOG.md#decisions) | M2's scope and design |

**Later, each before its milestone:** Q-011 the scope of 1.0 (after the M2 playtests), Q-013 the portfolio
achievements (T-014), Q-015 assists (M8), D-013 the desktop wrapper (the M3 spike). Q-008, taller areas, is answered
(D-044).

## Stage 3: Build M1, the core foundation (after Q-006)

M1 makes the code safe to grow without changing how the game plays
([DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md#m1-core-foundation-phase-1)).

**Keep these open all through M1:**

- [CURRENT_TASKS.md](CURRENT_TASKS.md): the queue. Work from the top; each task says when it is done.
- [TECHNICAL_ARCHITECTURE.md](TECHNICAL_ARCHITECTURE.md): how the code is laid out, and where it is going.
- [CODING_STANDARDS.md](CODING_STANDARDS.md): how new code is written.
- [TESTING_AND_QA.md](production/TESTING_AND_QA.md): the tests, the regression checklist, the playtest harness, and
  what "verified" means.
- [TECHNICAL_DEBT.md](TECHNICAL_DEBT.md): the debt each task pays off.

**Add each task's docs when it starts:**

| Task | Follow |
| --- | --- |
| T-001 Version control *(done 2026-12-07)* | [CODING_STANDARDS.md](CODING_STANDARDS.md#commits-implemented-d-023); TD-011 and TD-012 in [TECHNICAL_DEBT.md](TECHNICAL_DEBT.md#register) |
| T-002 Browser smoke test *(done 2026-12-07)* | [TESTING_AND_QA.md](production/TESTING_AND_QA.md#browser-smoke-test-implemented) and its [playtest harness](production/TESTING_AND_QA.md#playtest-harness) |
| T-003 Save v1 *(done 2026-12-07)* | [TECHNICAL_ARCHITECTURE.md](TECHNICAL_ARCHITECTURE.md#persistence); D-016 |
| T-004 Balance data tables *(done 2026-12-08)* | [DIFFICULTY_AND_BALANCE.md](design/DIFFICULTY_AND_BALANCE.md#configuration-implemented), [COMBAT_SYSTEM.md](design/COMBAT_SYSTEM.md#player-kit-implemented), [ENEMY_DESIGN.md](design/ENEMY_DESIGN.md#roster-implemented) |
| T-005 Foe registry *(done 2026-12-08)* | [ENEMY_DESIGN.md](design/ENEMY_DESIGN.md#enemy-data-and-registry-m1) |
| T-006, T-023–T-028 Split `game.ts`, steps 1–7 *(done 2026-12-08; TD-001 paid)* | [SYSTEM_DEPENDENCIES.md](SYSTEM_DEPENDENCIES.md), [TECHNICAL_ARCHITECTURE.md](TECHNICAL_ARCHITECTURE.md#target-architecture-proposed), the [regression checklist](production/TESTING_AND_QA.md#regression-checklist-proposed) |
| T-007 Panel overflow *(done 2026-12-09; BUG-001 fixed, D-033)* | [UI_UX_GUIDELINES.md](production/UI_UX_GUIDELINES.md#known-problems); BUG-001 in [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md#known-bugs) |
| T-008 Hidden toasts *(done 2026-12-09; BUG-002 fixed)* | [UI_UX_GUIDELINES.md](production/UI_UX_GUIDELINES.md#known-problems); BUG-002 in [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md#known-bugs) |
| T-009 Pause menu and settings *(done 2026-12-09; D-034)* | [UI_UX_GUIDELINES.md](production/UI_UX_GUIDELINES.md#screens-to-build-proposed), [AUDIO_DIRECTION.md](production/AUDIO_DIRECTION.md#settings-to-build) |
| T-010 Gamepad *(done 2026-12-10; D-035)* | [UI_UX_GUIDELINES.md](production/UI_UX_GUIDELINES.md#principles-proposed); the input budget in [COMBAT_SYSTEM.md](design/COMBAT_SYSTEM.md#proposed-expansions-proposed) |
| T-011 Seeded RNG *(done 2026-12-10; D-014, TD-018 paid)* | [CODING_STANDARDS.md](CODING_STANDARDS.md#randomness-implemented-d-014), [ROGUELIKE_SYSTEMS.md](design/ROGUELIKE_SYSTEMS.md#seeds-d-014) |
| T-012 Performance baseline *(done 2026-12-10)* | [PERFORMANCE_STANDARDS.md](production/PERFORMANCE_STANDARDS.md#how-to-measure) |
| T-013 to T-020 Clean-ups | The doc named in each task's notes in [CURRENT_TASKS.md](CURRENT_TASKS.md#backlog-m1-after-the-ten-above) |

## Stage 4: Build M2, the world engine, then the slice

M2 first gives the engine what a world to dig into and build on needs (T-053–T-060), then proves the open-world loop
in Feilheim above and below ([DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md#m2-vertical-slice-feilheim-complete-phase-2)).
Read the docs about the whole game first, then the system docs, roughly in the order the systems get built
([SYSTEM_DEPENDENCIES.md](SYSTEM_DEPENDENCIES.md#build-order-for-planned-systems)).

**The world engine (T-053–T-060):**

| # | Docs | Read them for |
| ---: | --- | --- |
| 1 | [PROJECT_VISION.md](PROJECT_VISION.md), [GAME_DESIGN_DOCUMENT.md](GAME_DESIGN_DOCUMENT.md) | The open-world direction (D-043, D-044), how the systems fit together, and what persists or resets |
| 2 | [CORE_DESIGN_RULES.md](CORE_DESIGN_RULES.md) | The rules every new feature has to pass, the open world's R-E1–R-E7 among them |
| 3 | [TECHNICAL_ARCHITECTURE.md](TECHNICAL_ARCHITECTURE.md#open-world-engine-proposed-d-044) | The camera, the chunks, light and Save v2, with their budgets |
| 4 | [DIGGING_AND_BUILDING.md](design/DIGGING_AND_BUILDING.md), [EXPLORATION.md](design/EXPLORATION.md) | What the engine has to carry: materials, edits, light, the map and travel |
| 5 | [WORLD_BUILDING.md](design/WORLD_BUILDING.md) | Feilheim far larger: the strata, the regions, the proving ground |

**The slice (after the proving ground):**

| # | Docs | Read them for |
| ---: | --- | --- |
| 6 | [ITEMIZATION_AND_LOOT.md](design/ITEMIZATION_AND_LOOT.md), [INVENTORY_SYSTEM.md](design/INVENTORY_SYSTEM.md), [WEAPONS_AND_ARMOR.md](design/WEAPONS_AND_ARMOR.md) | The item and effect model (T-021), the inventory and the equipment |
| 7 | [ECONOMY_AND_MERCHANTS.md](design/ECONOMY_AND_MERCHANTS.md), [CRAFTING_AND_UPGRADES.md](design/CRAFTING_AND_UPGRADES.md), [PLAYER_PROGRESSION.md](design/PLAYER_PROGRESSION.md) | The town's services (D-045), pick tiers and upgrades, what souls are spent on, and growth (Q-016) |
| 8 | [QUEST_SYSTEM.md](design/QUEST_SYSTEM.md), [STORY_AND_LORE.md](design/STORY_AND_LORE.md) | The Guild's tasks, the first main-story step, the writing rules |
| 9 | [REALM_DESIGN.md](design/REALM_DESIGN.md) | The realm module interface (T-022) |
| 10 | [ENEMY_DESIGN.md](design/ENEMY_DESIGN.md), [BOSS_DESIGN.md](design/BOSS_DESIGN.md) | Foes of the dark, elites and the mini-boss |
| 11 | [DIFFICULTY_AND_BALANCE.md](design/DIFFICULTY_AND_BALANCE.md) | The targets and the tuning method for the playtest round |
| 12 | [ART_DIRECTION.md](production/ART_DIRECTION.md), [AUDIO_DIRECTION.md](production/AUDIO_DIRECTION.md), [UI_UX_GUIDELINES.md](production/UI_UX_GUIDELINES.md) | Tiles and their edges, Feilheim's music, the build mode, the inventory and shop screens |

To add a piece of content, copy its template from [templates/](templates/): enemy, boss, item, quest or feature.

## Stage 5: Later, one set per milestone

| Milestone | Read before it starts |
| --- | --- |
| [M3](DEVELOPMENT_ROADMAP.md#m3-rpg-progression-depth-phase-3) RPG progression depth | [SKILL_TREE.md](design/SKILL_TREE.md); the ember arts in [COMBAT_SYSTEM.md](design/COMBAT_SYSTEM.md#proposed-expansions-proposed); the attributes in [PLAYER_PROGRESSION.md](design/PLAYER_PROGRESSION.md#attributes-four-one-per-verb-d-022); the new families in [WEAPONS_AND_ARMOR.md](design/WEAPONS_AND_ARMOR.md); [CRAFTING_AND_UPGRADES.md](design/CRAFTING_AND_UPGRADES.md). For the desktop spike: D-013, [PERFORMANCE_STANDARDS.md](production/PERFORMANCE_STANDARDS.md), [STEAM_RELEASE_CHECKLIST.md](production/STEAM_RELEASE_CHECKLIST.md) |
| [M4](DEVELOPMENT_ROADMAP.md#m4-world-expansion-phase-4) World expansion | [REALM_DESIGN.md](design/REALM_DESIGN.md) with the [realm template](templates/REALM_TEMPLATE.md); [WORLD_BUILDING.md](design/WORLD_BUILDING.md); [ART_DIRECTION.md](production/ART_DIRECTION.md) |
| [M5](DEVELOPMENT_ROADMAP.md#m5-roguelite-depth-and-replayability-phase-5) Roguelite depth | [ROGUELIKE_SYSTEMS.md](design/ROGUELIKE_SYSTEMS.md#run-modifiers): run modifiers, meta-progression, seeds |
| [M6](DEVELOPMENT_ROADMAP.md#m6-narrative-and-content-phase-6) Narrative and content | [STORY_AND_LORE.md](design/STORY_AND_LORE.md), [QUEST_SYSTEM.md](design/QUEST_SYSTEM.md) |
| [M7](DEVELOPMENT_ROADMAP.md#m7-endgame-phase-7) Endgame | [ENDGAME.md](design/ENDGAME.md) |
| [M8](DEVELOPMENT_ROADMAP.md#m8-polish-and-optimisation-phase-8) Polish and optimisation | [PERFORMANCE_STANDARDS.md](production/PERFORMANCE_STANDARDS.md); the accessibility rules in [UI_UX_GUIDELINES.md](production/UI_UX_GUIDELINES.md); the mix in [AUDIO_DIRECTION.md](production/AUDIO_DIRECTION.md); the licence audit in [ASSET_MANAGEMENT.md](production/ASSET_MANAGEMENT.md#licences-and-provenance) |
| [M9](DEVELOPMENT_ROADMAP.md#m9-steam-release-preparation-phase-9) Steam release | [STEAM_RELEASE_CHECKLIST.md](production/STEAM_RELEASE_CHECKLIST.md) |

## Every session

Every development session starts with the routine in [CLAUDE.md](../CLAUDE.md#start-of-every-session): the status,
the task queue and the milestone, then the docs the task touches. It ends by updating the docs listed under
[documentation updates](../CLAUDE.md#documentation-updates-part-of-every-change).

## Look these up when needed

| Doc | Open it when |
| --- | --- |
| [INDEX.md](INDEX.md) | You need the doc that owns a topic |
| [SYSTEM_DEPENDENCIES.md](SYSTEM_DEPENDENCIES.md) | You start a system: what it needs, and what needs it |
| [TECHNICAL_DEBT.md](TECHNICAL_DEBT.md) | You touch an area: its known debt |
| [DECISION_LOG.md](DECISION_LOG.md) | You wonder why something is the way it is |
| [CHANGELOG.md](CHANGELOG.md) | You want to know what changed, and when |
| [templates/](templates/) | You add a realm, an enemy, a boss, an item, a quest or a feature |
