# Development roadmap

Single source of truth for the phases, the milestones (M0–M9), their acceptance criteria and their dependencies. The
live state is in [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md); the task queue in [CURRENT_TASKS.md](CURRENT_TASKS.md).
Why the systems come in this order: [SYSTEM_DEPENDENCIES.md](SYSTEM_DEPENDENCIES.md#build-order-for-planned-systems).

**Priorities:** **P0** critical foundation · **P1** core gameplay · **P2** important expansion · **P3** polish and
optional · **P4** long-term ambitions. Optional work never delays an open P0 or P1 item in the current milestone.

## Overview

| Phase | Milestone | Goal | Priority | Status | Starts after |
| --- | --- | --- | --- | --- | --- |
| 0 | **M0** Audit and documentation | Know the game; set the rules and the plan | P0 | **Delivered 2026-12-07**; the owner's review is pending | — |
| 1 | **M1** Core foundation | Make the code safe to grow, without changing the feel | P0/P1 | **In progress** (T-001, T-015, T-002–T-011, T-023–T-028 done) | M0, the owner's OK for T-001 |
| 2 | **M2** Vertical slice: Feilheim complete | Build the world engine, then prove the open-world loop in Feilheim above and below | P1 | Not started | M1; D-043 and D-044 |
| 3 | **M3** RPG progression depth | Builds and new ways to move: relic slots, ember arts, techniques, gear, crafting | P1/P2 | Not started | M2 playtest results |
| 4 | **M4** World expansion | The rest of the map: the Buried Kingdom, the Heights, the Wood and the Moor | P2 | Not started | M3 |
| 5 | **M5** Roguelite depth | The Gate Below's seeded descents: chambers, modifiers, meta-progression | P2 | Not started | M4 (in part) |
| 6 | **M6** Narrative and content | The main story through the strata and their memories, the townsfolk, lore | P2 | Not started | M4 |
| 7 | **M7** Endgame | Endless Gate, New Game Plus, trials | P3 | Not started | M6 and a validated core loop |
| 8 | **M8** Polish and optimisation | Accessibility, performance, audio, UX, balance | P1 (release-critical) / P3 | Not started | M6 |
| 9 | **M9** Steam release | Desktop builds, Steamworks, store, release QA | P0 at that point | Not started | M8 |

## How the phases were adapted

- **The open-world re-plan (D-043, approved 2026-12-12).** M2 first builds what a tall, chunked world that can be
  dug and built on needs from the engine, and proves it in one proving ground; then it proves the whole loop in
  Feilheim above and below. M3 deepens builds and adds techniques, M4 builds the rest of the map, and M5 turns the
  Gate Below into the seeded descents. This replaces D-018's plan, which put descents and every RPG system in M2.
- **Nothing that works is rebuilt to fit a phase** (kept from D-018). The combat feel, the Hollow Crypt, Aurelheim
  (as a memory realm) and both bosses are kept as they are and built on.
- **The desktop packaging spike stays early, in M3,** to retire the platform risk (kept from D-018). The Steam
  integration itself stays in M9.

---

## M0: Audit and documentation (Phase 0)

| Field | Content |
| --- | --- |
| Objectives | Understand the game as it is; establish the rules, the documentation and the roadmap that every later session follows |
| Deliverables | `CLAUDE.md`; `docs/` (index, vision, audit, design rules, design document, roadmap, status, tasks, architecture, coding standards, dependencies, decision log, technical debt, changelog); 17 design docs, 7 production docs, 6 templates |
| Dependencies | None |
| Priority | P0 |
| Acceptance criteria | Every listed doc exists with project-specific content. Every claim about the code is tagged and checked: every file path and symbol cited exists (checked by script). Open questions are listed with recommendations. **The owner has reviewed the open questions** |
| Testing | Path and link verification across all docs; `check` and `test` re-run to confirm the code is untouched |
| Risks | The docs drift from the code. Countered by CLAUDE.md's rule that docs change with the code |
| Status | **Delivered 2026-12-07.** Waiting for the owner's review of Q-001–Q-015 |
| Next tasks | The owner answers Q-006 (version control), Q-002 (portfolio content), and Q-003, Q-004, Q-005 (genre, death, number scale) |

## M1: Core foundation (Phase 1)

| Field | Content |
| --- | --- |
| Objectives | Make the codebase safe to expand without changing how the game plays. Fix the visible bugs. Lay the platform-neutral foundations: saves, input, settings |
| Deliverables | T-001 version control (P0) · T-002 browser smoke test (P0) · T-003 save v1 with adapter, migration, backup and debounced writes (P0) · T-004 balance data tables (P0) · T-005 foe registry (P0) · T-006 and its follow-ups (T-023–T-028): `game.ts` split, core systems (P0) · T-007 BUG-001 panel overflow (P1) · T-008 BUG-002 hidden toasts (P1) · T-009 pause menu, settings and UI components (P1) · T-010 gamepad support (P1) · T-011 seeded RNG (P1) · T-012 performance baseline (P1) · T-013–T-020 P2/P3 clean-ups |
| Dependencies | M0. The owner's OK and conventions for T-001 (Q-006), and the owner's approval of the save format (D-016) for T-003 |
| Priority | P0 (foundation), P1 (bugs, pause, gamepad) |
| Testing | New unit tests: save migration (with v0 fixtures and a corrupted save), values pinned in the balance tables, registry, RNG determinism. The smoke test. The full regression checklist after every extraction. Harness measurements of movement before and after |

**Acceptance criteria:**

1. The project is a git repository with a baseline commit and LF-normalised line endings.
2. `check`, `test`, `build` and the smoke test all pass.
3. A version 0 save (today's shape) loads into v1 with every field kept. An unreadable save is backed up, not
   overwritten. Both are tested.
4. Balance values are unchanged: tests pin them, and harness measurements (run distance, jump height, swing timing)
   match the values recorded before the change.
5. `game.ts` is down to about 2,100 lines or less, with no change in behaviour *(met 2026-12-08: 1,672 lines after T-028, TD-001 paid)*.
6. Pause menu: resume, settings (four volume sliders, a screen shake toggle) and return to title. It works with
   keyboard, mouse and gamepad *(met 2026-12-09/10 in T-009 and T-010; real controller `[VALIDATE]`)*.
7. The whole game can be played with a standard gamepad *(met 2026-12-10 in T-010 by design and smoke step 9; real
   controller `[VALIDATE]`)*.
8. BUG-001 and BUG-002 are fixed and verified *(met 2026-12-09: BUG-001 in T-007, BUG-002 in T-008)*.
9. A performance baseline is recorded for the five benchmark scenes *(met 2026-12-10 in T-012:
   [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md#performance-baseline))*.

**Risks:**

- A refactor changes the feel. Contained by pinned values, the harness measurements and small steps.
- The owner's decisions arrive late. M1 needs only two of them: Q-006 for T-001 and D-016 for T-003.
- Scope grows. Only the listed tasks belong to M1.

| Field | Content |
| --- | --- |
| Status | **In progress** (T-001, T-015, T-002–T-013, T-016, T-018–T-020, T-023–T-051 done; M1 criteria 1–9 met, with real controller `[VALIDATE]` on 6–7) |
| Next tasks | M2 has started: T-053, T-054, T-055 and T-056 are done and T-057 is next (D-043, D-044, D-048, D-049), in [CURRENT_TASKS.md](CURRENT_TASKS.md); T-014 waits on Q-013 and T-017 on the owner (TD-014) |

## M2: Vertical slice, Feilheim complete (Phase 2)

> **Changed by D-148 (2026-12-25):** digging, building, gathering and crafting left the story for the Hearthwild. T-060,
> T-064 and T-066 are set aside, and so are the deliverables and criteria below that rest on digging, building, picks,
> materials or homes. The owner has not yet re-planned this milestone.

| Field | Content |
| --- | --- |
| Objectives | First, give the engine what a world that can be dug and built on needs, and prove it in one proving ground. Then prove the whole open-world loop in Feilheim above and below: curiosity, exploration, challenge, discovery, reward and progression ([design/EXPLORATION.md](design/EXPLORATION.md)) |
| Dependencies | M1 done; D-043 and D-044 (approved 2026-12-12). For the slice, also Q-004 (death), Q-005/D-010 (number scale), D-011 (currencies), D-021 (slots) and Q-016 (growth) |
| Priority | P1 |
| Testing | Unit tests for chunk storage, terrain edits and their save, autotiling, light, the world painter's chunk hashes, the v1 → v2 migration, items, the inventory, tasks and homes. Smoke steps for digging, building and lighting. Perf scenes in the proving ground at 1× and 4× CPU. `measure` exact on every existing area. Regression checklist. Structured external playtests with metrics ([design/EXPLORATION.md](design/EXPLORATION.md#how-we-will-know-it-works-validate)) |

**Deliverables, first stage: the world engine** ([TECHNICAL_ARCHITECTURE.md](TECHNICAL_ARCHITECTURE.md#open-world-engine-proposed-d-044)):

- T-053 a vertical camera and areas taller than 15 rows (Q-008, TD-019). **Done** 2026-12-12 (D-046).
- T-054 a chunked tile world, with render caches per chunk. **Done** 2026-12-12 (D-047; the cells stay one array
  per area).
- T-055 digging and placing v1: ward stone, autotiled edges, a materials bag. **Done** 2026-12-12 (D-048: crafting
  from gathered materials and a hotbar with a cursor, in the Old Well under Feilheim).
- T-056 Save v2: the player's terrain edits, with a migration from v1. **Done** 2026-12-12 (D-049: the edits per
  chunk against the area as built, the bag, the forage taken and the items lying; warded air in the Old Well).
- T-057 light and darkness: a light grid, torches, foes that wake only in the dark.
- T-058 the explored map, travel between kindled shrines, and the return to the last shrine.
- T-059 the world painter: deterministic strata, caves and veins around set pieces, with chunk hashes pinned. It grows
  the Old Well into the Undercroft, about 512 × 192 tiles (D-051, approved 2026-12-12). **Done** 2026-12-12 (D-052:
  512 × 192 tiles under the kingdom, around handmade places; crafting v2, T-063, gave it stations and ores).
- T-060 the proving ground: the Undercroft's first cut beneath Feilheim.

**Deliverables, second stage: the slice:**

- The item and effect model (T-021), with the relics migrated to it (TD-016), and an inventory for materials.
- The town's services v1 (D-045): the Guild's tasks, the Smithy's pick tiers, a store; the portfolio panels go.
- The pick and two tiers, 5–6 materials, and building v1: blocks, platforms, ladders, torches and doors.
- The lantern's growth, lost embers and the Bonfire's first light levels.
- Homes and the first 3 townsfolk.
- Wall Leap and Plunge.
- Heart shards; the Ember Remnant, if Q-004 agrees.
- Quests v1 (3–5 Guild tasks and one main-story step) and dialogue with conditions.
- The Undercroft's foes of the dark, 2–3 elite modifiers and a mini-boss.
- The surface grown west and east; the Undercroft around the crypt.
- Save slots on the main menu (the menu itself is T-047, done in M1).
- Music for Feilheim and the Undercroft.
- String tables for all new text.
- A playtest round with 5–10 people outside the project.

**Acceptance criteria:**

1. Existing areas play as before: `measure` matches exactly and the smoke test passes.
2. In the proving ground a player digs, builds and lights at 60 fps, and every perf scene stays within budget at 1×
   and 4× CPU.
3. Terrain edits, placed light and the map seen survive a reload and an update. A v1 save migrates with every field
   kept. Both are tested.
4. No softlock: a test digs a pit and walls the wanderer in, and a way out still exists (R-E2).
5. A new player arrives, digs, builds, learns two techniques, brings three townsfolk home and beats the Guardian, and
   feels stronger by the end of a 2–4 hour session `[VALIDATE]`.
6. In the playtest round, most testers leave the main path by choice, at least 70% want to keep playing without being
   asked, and at least 80% call their deaths fair.
7. There are no critical bugs. The targets in DIFFICULTY_AND_BALANCE are met (median values).
8. Adding an enemy takes only data, a class and a registry entry. Adding a material, a building piece, a task or a
   townsperson takes only data.

| Field | Content |
| --- | --- |
| Risks | Canvas 2D cost of re-painting chunks on edits (a full chunk is over budget at 4× CPU, measured in T-054: TD-040); the save's size in browser storage; edits that break the fairness rules (R-C5, R-C6); scope (hold the slice to the town, its surface and one stratum); art throughput for tiles and their edges (Q-012); the economy of souls and materials |
| Status | In progress: T-053, T-054, T-055 and T-056 done 2026-12-12 |
| Next tasks | T-057–T-060, then T-063 and T-064, in [CURRENT_TASKS.md](CURRENT_TASKS.md); the slice's tasks are defined once the proving ground stands |

## M3: RPG progression depth (Phase 3)

| Field | Content |
| --- | --- |
| Objectives | Deep, varied builds and new ways to move, on top of the proven loop |
| Deliverables | Relic slots (D-021) and more relics; the ember resource with 4–6 ember arts (D-020) and ember vessels; Ember Leap, Chain Hook and Memory Sight; class skills as exploration tools; the daggers and staff families, possibly the spear; the Smithy's upgrades; rarity tiers and property pools; enchanting; crafting (consumables, a set); a skill tree if Q-016 keeps levels. **The desktop packaging spike (D-013):** the game in a desktop wrapper with file saves, fullscreen and gamepad, its performance measured, and a go/no-go report |
| Dependencies | M2 and its playtest results |
| Priority | P1 (techniques, relics, ember arts), P2 (crafting, extra families) |
| Acceptance criteria | At least 3 clearly different builds are viable in playtests, with clear rates within 20% of one another on the slice. No build dominates (R-P3). Every technique has a use in moving and in fighting (R-P5). The spike report is recorded in DECISION_LOG.md |
| Testing | Unit tests (effect stacking, techniques, recipes); balance simulations; playtests per build |
| Risks | Complexity outgrowing readability; techniques that make the map trivial; controller UI for slots and arts; balance time |
| Status | Not started |
| Next tasks | Defined at the end of M2 |

## M4: World expansion (Phase 4)

| Field | Content |
| --- | --- |
| Objectives | Build the rest of the map through the proven pipeline |
| Deliverables | The Buried Kingdom (Aurelheim in the present, Q-007) with its foe family, mini-boss and boss; the Bell Spire; the Ashen Wood and the Barrow Moor; the Gate Below's approach; their materials, townsfolk, secrets and memories; Ember Glide ([design/WORLD_BUILDING.md](design/WORLD_BUILDING.md)) |
| Dependencies | M3 stable; Q-007, Q-011 and Q-012 (art method) decided |
| Priority | P2 |
| Acceptance criteria | A new region needs no edits to the core beyond data, registries and its own module. It passes the region checklist (REALM_TEMPLATE, adapted) and a playtest round |
| Testing | World data validation, the painter's chunk hashes, foe and boss tests, regression checklist, playtests |
| Risks | Content throughput; the art pipeline; the world's size against the save |
| Status | Not started |
| Next tasks | — |

## M5: Roguelite depth and replayability (Phase 5)

| Field | Content |
| --- | --- |
| Objectives | Make the Gate Below's descents the optional, replayable layer beneath the world (D-043) |
| Deliverables | Seeded descents behind the Gate Below, assembled from handcrafted chambers; about 15 blessings; curses, events and oaths; meta-progression through the Guild's bounties; seeds you can replay ([design/ROGUELIKE_SYSTEMS.md](design/ROGUELIKE_SYSTEMS.md)) |
| Dependencies | The Gate Below's approach from M4 |
| Priority | P2 |
| Acceptance criteria | 10,000-seed fairness tests pass. Playtesters replay descents by choice and report variety |
| Testing | Seed sweeps, unit tests, playtests |
| Risks | Randomness weakening the handcrafted feel. Countered by chambers only (R-R3) |
| Status | Not started |
| Next tasks | — |

## M6: Narrative and content (Phase 6)

| Field | Content |
| --- | --- |
| Objectives | A complete main story told through the strata and their memories (Acts I–III, [design/STORY_AND_LORE.md](design/STORY_AND_LORE.md)) and a living world |
| Deliverables | The main quest line, side quests (3 or more per region), the townsfolk's arcs, lore and memory fragments, world events, the remaining portfolio heritage lines replaced |
| Dependencies | M4 regions; the quest system |
| Priority | P2 |
| Acceptance criteria | The game can be finished from start to end. All text is in string tables. Every region has its side quests |
| Testing | Quest-state tests, full playthroughs |
| Risks | The writing tone drifting. Countered by R-T1–R-T5 and reviews |
| Status | Not started |
| Next tasks | — |

## M7: Endgame (Phase 7)

| Field | Content |
| --- | --- |
| Objectives | Long-term replay built on the finished core ([design/ENDGAME.md](design/ENDGAME.md)) |
| Deliverables | The Endless Gate, Rekindled (New Game Plus), memory trials, oaths |
| Dependencies | M6 and a validated core loop (the directive's entry criteria) |
| Priority | P3 |
| Acceptance criteria | Each system adds variation, not grinding (R-P4), and passes the fairness tests |
| Status | Not started |
| Next tasks | — |

## M8: Polish and optimisation (Phase 8)

| Field | Content |
| --- | --- |
| Objectives | Commercial quality |
| Deliverables | Complete settings: graphics, rebinding, text size, assists (Q-015). An accessibility review. Steam Deck performance. The audio mix. Animation and effects polish. Credits and a licence audit. The localisation migration. Crash logging |
| Dependencies | M6 content complete |
| Priority | P1 for release-critical items (accessibility, performance, stability, licences), P3 for the rest |
| Acceptance criteria | Budgets met on every reference machine. The accessibility checklist passes. No critical or major bugs open. Every asset has its provenance recorded |
| Status | Not started |
| Next tasks | — |

## M9: Steam release preparation (Phase 9)

| Field | Content |
| --- | --- |
| Objectives | Ship on Steam |
| Deliverables | The desktop build pipeline; Steamworks achievements and Steam Cloud; the store page and its assets; release testing; an optional demo ([production/STEAM_RELEASE_CHECKLIST.md](production/STEAM_RELEASE_CHECKLIST.md)) |
| Dependencies | M8; D-013 confirmed by the M3 spike |
| Priority | P0 at that point |
| Acceptance criteria | Every row of the release checklist is done and verified on the target platforms |
| Status | Not started |
| Next tasks | — |
