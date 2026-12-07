# Development status

The live state of the project. Update it at the end of every session that changes something. The dated audit of the
starting point is [PROJECT_AUDIT.md](PROJECT_AUDIT.md).

**Last updated: 2026-12-08**

## Where we are

| Item | State |
| --- | --- |
| Current phase | **Phase 1 (M1, Core foundation) in progress.** T-001, T-015, T-002, T-003 and T-004 done; T-005 is next |
| Last change | T-004: Balance measurement script (`scripts/measure.ts`, `npm run measure`, `tests/balance-baseline.json`) and deep-frozen balance tables in `src/game/data/` (`freeze.ts`, `player.ts`, `relics.ts`, `drops.ts`, `feilheim.ts`, lazy-loaded `aurelheim.ts`), pinned in `tests/balance.test.ts` with zero value changes (2026-12-08; TD-002, R-D3) |
| Before that | T-003: Save v1 (`src/game/systems/save.ts`, D-016, TD-003); T-002: browser smoke test (`scripts/smoke.ts`); T-001 & T-015: local git repository, `.gitattributes`, `.editorconfig`, `LICENSE` (all 2026-12-07; see CHANGELOG.md) |
| Version control | **Local git repository on `main`** (D-023; no remote). `.gitattributes` enforces LF in the index and marks binary files |
| Waiting on the owner | Q-001–Q-005, Q-007–Q-013, Q-015 in [DECISION_LOG.md](DECISION_LOG.md#open-questions) (Q-006, Q-014 and D-016 resolved). Urgent: Q-002–Q-005 before M2. In order: [READING_ROADMAP.md](READING_ROADMAP.md#stage-2-decide-what-unblocks-the-work-now-the-owner) |
| Next task | T-005 (Foe registry), then the queue in [CURRENT_TASKS.md](CURRENT_TASKS.md) |

## System status

| System | Status | Changes in |
| --- | --- | --- |
| Engine (loop, input, renderer, physics, feel, light, particles) | `[IMPLEMENTED]` | M1: input sources, seeded RNG |
| Player combat and movement | `[IMPLEMENTED]`, data in `src/game/data/` (T-004) | M1: player controller split (T-006); M3: abilities |
| Enemies (6 types) and bosses (2) | `[IMPLEMENTED]` | M1: registry; M2: elites, mini-boss |
| Areas: kingdom, 3 interiors, crypt, Aurelheim | `[IMPLEMENTED]` | M2: hub services, descent chambers |
| Shrines, death, respawn, blessings | `[IMPLEMENTED]` | M2: D-009 rules, blessing choice |
| Relics | `[IMPLEMENTED]` | M2: become items |
| Souls | `[PARTIAL]`, no sink | M2: economy |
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
| `npm run check` | Clean | 2026-12-08, T-004 |
| `npm test` | 28/28 pass (includes 4 balance table pin tests and 9 Save v1 tests) | 2026-12-08, T-004 |
| `npm run build` | OK (art 135.9 KiB; separate `dist/bundle/aurelheim-*.js` lazy chunk preserved) | 2026-12-08, T-004 |
| `npm run smoke` | 5/5 pass (Chrome) | 2026-12-08, T-004 |
| `npm run measure` | Exact match against `tests/balance-baseline.json` (Node foes/bosses + browser `window.__game` movement/blade/dash/health/drops) | 2026-12-08, T-004 |
| Browser harness (Save v1) | 4/4 scenarios pass: full v0 migration + backup, corrupted timestamped backup + fresh v1 recovery + `.g-notice` checked at `390×844`, `844×390`, `1280×720`, newer version untouched/read-only, soul debounce (0 writes during 15-soul burst → 1 write after 1.25 s; immediate flush on area change, `pagehide`, exit) | 2026-12-07, T-003 |
| `git ls-files --eol` | 123 text files `i/lf` (66 `w/lf`, 57 portfolio-copied `w/crlf`); 35 binary files `i/-text w/-text` | 2026-12-07, T-001 |
| Docs against the code | Links and anchors across `CLAUDE.md` and `docs/` checked by script; all resolve | 2026-12-08, T-004 |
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
| BUG-005 | Minor `[VALIDATE]` | A relic chest is saved as opened before its relic is collected (the relic flies to you after 0.9 s). Leaving the area in that window may lose the relic | `Game.interact()`, `Game.relicFrom()` | T-019 |

## Performance baseline

Not measured yet. T-012 records it here: the machine, the five benchmark scenes, and the `loop.perf` values.
