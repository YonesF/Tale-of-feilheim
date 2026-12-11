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
| 2 | **M2** Vertical slice: Feilheim complete | Prove the whole loop in one realm | P1 | Not started | M1; decisions Q-002–Q-005 |
| 3 | **M3** RPG progression depth | Builds: skills, attributes, families, rarity, crafting | P1/P2 | Not started | M2 playtest results |
| 4 | **M4** World expansion | More realms through the proven pipeline | P2 | Not started | M3 |
| 5 | **M5** Roguelite depth | Descents everywhere, modifiers, meta-progression | P2 | Not started | M4 (in part) |
| 6 | **M6** Narrative and content | The main story, side quests, NPCs, lore | P2 | Not started | M4 |
| 7 | **M7** Endgame | Endless Gate, New Game Plus, trials | P3 | Not started | M6 and a validated core loop |
| 8 | **M8** Polish and optimisation | Accessibility, performance, audio, UX, balance | P1 (release-critical) / P3 | Not started | M6 |
| 9 | **M9** Steam release | Desktop builds, Steamworks, store, release QA | P0 at that point | Not started | M8 |

## How the phases were adapted (D-018, `[PROPOSED]`)

- **Nothing that works is rebuilt to fit a phase.** The combat feel, the Hollow Crypt, Aurelheim (as a memory realm)
  and both bosses are kept as they are and built on.
- **Phase 2 builds version 1 of every RPG system the loop needs:** items, inventory, merchants, upgrades, quests and
  levels. A vertical slice cannot prove the loop without them. **Phase 3 deepens them** once playtests have proven
  the loop.
- **The desktop packaging spike moves early, to M3,** to retire the platform risk. The Steam integration itself stays
  in M9.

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
| Status | **In progress** (T-001, T-015, T-002–T-013, T-016, T-018–T-020, T-023–T-045 and T-047 done; M1 criteria 1–9 met, with real controller `[VALIDATE]` on 6–7) |
| Next tasks | None queued: T-014 waits on Q-013 and T-017 on the owner (TD-014), in [CURRENT_TASKS.md](CURRENT_TASKS.md); M2 waits on Q-002–Q-005 |

## M2: Vertical slice, Feilheim complete (Phase 2)

| Field | Content |
| --- | --- |
| Objectives | One complete, representative realm that proves the whole loop: settlement and services, wilds, a dungeon with descents, enemies with elites and a mini-boss, the boss, quests, gear progression and an economy with sinks |
| Dependencies | M1 done. Decisions: Q-002 (portfolio content), Q-003/D-008 (genre), Q-004/D-009 (death), Q-005/D-010 (number scale), D-011 (currencies), D-012 (hub services), D-021 (slots), D-022 (souls as experience) |
| Priority | P1 |
| Testing | Unit tests for items, inventory operations, loot tables, quests, and descent assembly over 10,000 seeds. Smoke test. Regression checklist. Structured external playtests with metrics (deaths and causes, time per region, souls in and out) |

**Deliverables:**

- The item and effect model, with the relics migrated to it (TD-016).
- Inventory v1 and equipment v1: the Sword as an item, a greatsword family, 3–4 armours and trinkets.
- Blacksmith upgrades +0 to +3, salvage, a merchant, and soul sinks (Kindling, if D-022 is approved).
- Quests v1 (3–5 side quests and one main-story step) and dialogue with conditions.
- 1–2 new crypt enemies, 2–3 elite modifiers and a mini-boss.
- Descent v1: the crypt as a chamber set with seeded assembly, a choice of 3 blessings, and the death rules of D-009.
- The realm module interface, with Aurelheim moved behind it (TD-005).
- Save slots on the main menu (the menu itself is T-047, done in M1).
- Music for Feilheim and the crypt.
- String tables for all new text.
- A playtest round with 5–10 people outside the project.

**Acceptance criteria:**

1. A new player can arrive, take a quest, buy and upgrade gear with souls, run descents, and beat elites, the
   mini-boss and the Guardian. They feel stronger by the end of a 2–4 hour session `[VALIDATE]`.
2. In the playtest round, at least 70% of testers start another descent without being asked, and at least 80% call
   their deaths fair.
3. There are no critical bugs. The targets in DIFFICULTY_AND_BALANCE are met (median values).
4. Adding an enemy takes only data, a class and a registry entry. Adding a quest or an item takes only data.
5. The performance budgets hold in every benchmark scene, and the save migrations are tested.

| Field | Content |
| --- | --- |
| Risks | Scope (hold it to one realm); art throughput (Q-012); economy balance; the hub conversion reshaping the kingdom's layout (SYSTEM_DEPENDENCIES) |
| Status | Not started |
| Next tasks (at the start) | T-021 item and effect model design; T-022 realm module interface; the hub conversion design once Q-002 is answered |

## M3: RPG progression depth (Phase 3)

| Field | Content |
| --- | --- |
| Objectives | Deep, varied builds on top of the proven loop |
| Deliverables | The ember resource with 4–6 ember arts; a skill tree of about 26 nodes in four branches; attributes (D-022); the daggers and staff families, possibly the spear; rarity tiers and property pools; enchanting; crafting (consumables, a realm set); respec. **The desktop packaging spike (D-013):** the game in a desktop wrapper with file saves, fullscreen and gamepad, its performance measured, and a go/no-go report |
| Dependencies | M2 and its playtest results |
| Priority | P1 (skills, abilities), P2 (crafting, extra families) |
| Acceptance criteria | At least 3 clearly different builds are viable in playtests, with clear rates within 20% of one another on the slice. No build dominates (R-P3). The spike report is recorded in DECISION_LOG.md |
| Testing | Unit tests (effect stacking, the tree's prerequisites, recipes); balance simulations; playtests per build |
| Risks | Complexity outgrowing readability; controller UI for the tree; balance time |
| Status | Not started |
| Next tasks | Defined at the end of M2 |

## M4: World expansion (Phase 4)

| Field | Content |
| --- | --- |
| Objectives | Grow the world with realms built on the validated pipeline |
| Deliverables | Realm III as a full realm (REALM_TEMPLATE), one new memory realm, travel between realms, realm materials and sets, a new enemy family and boss; Aurelheim's future role (Q-007) |
| Dependencies | M3 stable; the realm interface; Q-008 (taller areas) and Q-012 (art method) decided |
| Priority | P2 |
| Acceptance criteria | The new realm needs no edits to the core beyond registries and its realm module. It passes the REALM_TEMPLATE acceptance list and a playtest round |
| Testing | Realm data validation, foe and boss tests, regression checklist, playtests |
| Risks | Content throughput; the art pipeline; the vertical limit |
| Status | Not started |
| Next tasks | — |

## M5: Roguelite depth and replayability (Phase 5)

| Field | Content |
| --- | --- |
| Objectives | Make descents the replayable heart of every realm |
| Deliverables | Descents in every realm; about 15 blessings; curses, events and oaths; meta-progression through bounties; seeds you can replay |
| Dependencies | The descent assembly from M2; realms from M4 |
| Priority | P2 |
| Acceptance criteria | 10,000-seed fairness tests pass in every realm. Playtesters replay descents by choice and report variety |
| Testing | Seed sweeps, unit tests, playtests |
| Risks | Randomness weakening the handcrafted feel. Countered by chambers only (R-R3) |
| Status | Not started |
| Next tasks | — |

## M6: Narrative and content (Phase 6)

| Field | Content |
| --- | --- |
| Objectives | A complete main story (Acts I–III, [design/STORY_AND_LORE.md](design/STORY_AND_LORE.md)) and a living world |
| Deliverables | The main quest line, side quests (3 or more per realm), NPC arcs, lore, world events, the portfolio heritage lines replaced |
| Dependencies | M4 realms; the quest system |
| Priority | P2 |
| Acceptance criteria | The game can be finished from start to end. All text is in string tables. Every realm has its side quests |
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
