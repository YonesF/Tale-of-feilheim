# Development status

The live state of the project. Update it at the end of every session that changes something. The dated audit of the
starting point is [PROJECT_AUDIT.md](PROJECT_AUDIT.md).

**Last updated: 2026-12-08**

## Where we are

| Item | State |
| --- | --- |
| Current phase | **Phase 1 (M1, Core foundation) in progress.** T-001, T-015, T-002, T-003, T-004, T-005, T-006, T-023 and T-024 done; T-025 (next `game.ts` split, needs approval) or T-007 is next |
| Last change | T-024: Split `game.ts`, step 3 — extracted `Loot` (pickups, drops, relic grants, pickup rendering/lights and breakable urns) into `src/game/systems/pickups.ts` (233 lines) behind Node-safe `LootHost`, shrinking `src/game/game.ts` from 2,678 to 2,555 lines (−123); added 5-segment seeded loot trace (`369` frames, proved against all 12 breaks) to `scripts/measure.ts` and 8 Node tests in `tests/pickups.test.ts` (2026-12-08; D-028, TD-001/TD-023 partial) |
| Before that | T-023: `PlayerCombat` extraction (`src/game/systems/combat.ts`, D-027, TD-001 partial); T-006: `PlayerController` extraction (`src/game/systems/player.ts`, D-026, TD-001 partial); T-005: Foe registry (`src/game/combat/registry.ts`, D-025, TD-004 partial); T-004: Balance data tables (`src/game/data/`, `tests/balance.test.ts`, `scripts/measure.ts`, TD-002); T-003: Save v1 (`src/game/systems/save.ts`, D-016, TD-003); T-002: browser smoke test; T-001 & T-015: git repo, `.gitattributes`, `.editorconfig`, `LICENSE` (see CHANGELOG.md) |
| Version control | **Local git repository on `main`** (D-023; no remote). `.gitattributes` enforces LF in the index and marks binary files |
| Waiting on the owner | Q-001–Q-005, Q-007–Q-013, Q-015 in [DECISION_LOG.md](DECISION_LOG.md#open-questions) (Q-006, Q-014, D-016, D-025, D-026, D-027 and D-028 resolved). Urgent: Q-002–Q-005 before M2. In order: [READING_ROADMAP.md](READING_ROADMAP.md#stage-2-decide-what-unblocks-the-work-now-the-owner) |
| Next task | T-025 (Split `game.ts`, step 4: traps; needs approval) or T-007 (Fix BUG-001) in [CURRENT_TASKS.md](CURRENT_TASKS.md) |

## System status

| System | Status | Changes in |
| --- | --- | --- |
| Engine (loop, input, renderer, physics, feel, light, particles) | `[IMPLEMENTED]` | M1: input sources, seeded RNG |
| Player combat and movement | `[IMPLEMENTED]`, data in `src/game/data/` (T-004), `PlayerController` in `systems/player.ts` (T-006, D-026), `PlayerCombat` in `systems/combat.ts` (T-023, D-027) | M1: traps split (T-025); M3: abilities |
| Enemies (6 types) and bosses (2) | `[IMPLEMENTED]`, `FoeRegistry` in `combat/registry.ts` (T-005, D-025) | M2: elites, mini-boss, realm modules (boss wiring) |
| Areas: kingdom, 3 interiors, crypt, Aurelheim | `[IMPLEMENTED]` | M2: hub services, descent chambers |
| Shrines, death, respawn, blessings | `[IMPLEMENTED]` | M2: D-009 rules, blessing choice |
| Relics | `[IMPLEMENTED]`, `Loot` in `systems/pickups.ts` (T-024, D-028) | M2: become items |
| Souls | `[PARTIAL]`, `Loot` in `systems/pickups.ts` (T-024, D-028), no sink | M2: economy |
| Saving | `[IMPLEMENTED]`, Save v1 (`systems/save.ts`, D-016) | M2+: version bump & migration for new fields |
| Achievements | `[PARTIAL]`, toasts hidden, 3 unreachable | M1: T-008; M9: Steam |
| UI: HUD, dialogue, panels, map, help, touch | `[IMPLEMENTED]` | M1: pause, settings, components |
| Audio: effects, wind, Aurelheim music | `[PARTIAL]` | M1: volumes; M2: Feilheim music |
| Gamepad, pause menu, settings, main menu | Missing | M1, M2 |
| Items, inventory, merchants, upgrades, quests, levels | Missing | M2 |
| Skills, attributes, crafting | Missing | M3 |

## Last verification

| Check | Result | When |
| --- | --- | --- |
| `npm run check` | Clean | 2026-12-08, T-024 |
| `npm test` | 58/58 pass (includes 8 `Loot` tests, 9 `PlayerCombat` tests, 8 `PlayerController` tests, 5 foe-registry tests, 4 balance pin tests and 9 Save v1 tests) | 2026-12-08, T-024 |
| `npm run build` | OK (art 135.9 KiB; separate `dist/bundle/aurelheim-*.js` lazy chunk preserved; 0 Aurelheim bundle/foe/render/audio code in `index-*.js`) | 2026-12-08, T-024 |
| `npm run smoke` | 5/5 pass (Chrome) | 2026-12-08, T-024 |
| `npm run measure` | Exact match against `tests/balance-baseline.json` (Node foes/bosses + attack cycles; browser balance values, seeded area-spawn snapshots, 10-segment seeded player trace / `759` frames, 6-segment seeded combat trace / `669` frames, and 5-segment seeded loot trace / `369` frames) | 2026-12-08, T-024 |
| Regression checklist (steps 8, 9, 12) | Scripted over CDP against live Vite dev server (`localStorage['yf:sound'] = 'off'`): urn smashed with 3 souls magnetised and collected, placed flask healed 2 → 4 hearts, `trial` relic chest granted Phantom Sigil with title card, Guardian defeated through Phase 2 roar with gates opening, Wanderer's Grace rising and portal spawning, and 33 souls / 2 relics / chest / Guardian flag persisted in HUD after 1.35 s debounce wait and reload; 0 console/network errors | 2026-12-08, T-024 |
| Regression checklist (steps 3, 7, 8, 9, 11) | Scripted over CDP against live Vite dev server (`localStorage['yf:sound'] = 'off'`): walk, short/full jump, ground/air dash, dummy + live Skeleton hit sparks, invulnerability blink and death → shrine respawn, urn shatter + soul collection + flask heal, Guardian gates close / Phase 2 roar / victory gates open + relic + portal, Aldric Phase II dialogue / defeat sequence / wake in Feilheim; 0 console/network errors | 2026-12-08, T-023 |
| Browser harness (Save v1) | 4/4 scenarios pass: full v0 migration + backup, corrupted timestamped backup + fresh v1 recovery + `.g-notice` checked at `390×844`, `844×390`, `1280×720`, newer version untouched/read-only, soul debounce (0 writes during 15-soul burst → 1 write after 1.25 s; immediate flush on area change, `pagehide`, exit) | 2026-12-07, T-003 |
| `git ls-files --eol` | Every new and changed file `i/lf` (no `w/mixed`); portfolio-copied files retain `w/crlf` on disk | 2026-12-08, T-024 |
| Docs against the code | Links and anchors across `CLAUDE.md` and `docs/` checked by script; all resolve | 2026-12-08, T-024 |
| Browser playtest | Title, movement, combat, panels, exits, Aurelheim chunk | 2026-12-07, extraction session ([PROJECT_AUDIT.md](PROJECT_AUDIT.md#scope-and-method)) |
| Performance baseline | **Not measured** | T-012 |
| Full playthrough (crypt, Guardian, Aurelheim, Aldric) in this build | **Not done** | Regression checklist / T-012 |

## Known bugs

| ID | Severity | Bug | Where | Task |
| --- | --- | --- | --- | --- |
| BUG-001 | Major | A panel's content overflows its frame on short viewports. At 768 px tall, the About panel's buttons are cut off. `.g-panel-frame` is a grid with an auto row, and the body grows past the frame's max height | `src/game/game.css` | T-007 |
| BUG-002 | Minor | Achievement toasts (z-index 90) render under the game overlay (z-index 100), so unlocks are invisible during play | `src/styles/base.css`, `src/game/game.css` | T-008 |
| BUG-003 | Cosmetic (docs) | The header comment of `aldric.ts` gives the phase thresholds as 16 and 5; the constants are 27 and 9 | `src/game/aurelheim/aldric.ts` | T-013 |
| BUG-004 | Minor | `cartographer`, `eclipse` and `old-words` cannot be earned in this build (their triggers lived on the portfolio website) | `src/content/achievements.ts` | T-014 (needs Q-013) |
| BUG-005 | Minor `[VALIDATE]` | A relic chest is saved as opened before its relic is collected (the relic flies to you after 0.9 s). Leaving the area in that window may lose the relic | `Game.interact()`, `Loot.relicFrom()`, `Loot.clearForArea()` | T-019 |

## Performance baseline

Not measured yet. T-012 records it here: the machine, the five benchmark scenes, and the `loop.perf` values.
