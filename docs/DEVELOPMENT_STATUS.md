# Development status

The live state of the project. Update it at the end of every session that changes something. The dated audit of the
starting point is [PROJECT_AUDIT.md](PROJECT_AUDIT.md).

**Last updated: 2026-12-07**

## Where we are

| Item | State |
| --- | --- |
| Current phase | **Phase 1 (M1, Core foundation) in progress.** T-001 and T-015 done; T-002 is next |
| Last change | T-001 & T-015: local git repository on `main`, `.gitattributes`, `.editorconfig`, `LICENSE`, and baseline commit (2026-12-07; D-023, D-024). No game code, art or tests changed |
| Before that | `docs/READING_ROADMAP.md`, the Phase 0 documentation (`CLAUDE.md` and `docs/`), and the extraction from the portfolio (all 2026-12-07; see CHANGELOG.md) |
| Version control | **Local git repository on `main`** (D-023; no remote). `.gitattributes` enforces LF in the index and marks binary files; baseline commit verified clean |
| Waiting on the owner | Q-001–Q-005, Q-007–Q-013, Q-015 in [DECISION_LOG.md](DECISION_LOG.md#open-questions) (Q-006 and Q-014 answered). Urgent: D-016 before T-003, and Q-002–Q-005 before M2. In order: [READING_ROADMAP.md](READING_ROADMAP.md#stage-2-decide-what-unblocks-the-work-now-the-owner) |
| Next task | T-002 (browser smoke test), then the queue in [CURRENT_TASKS.md](CURRENT_TASKS.md) |

## System status

| System | Status | Changes in |
| --- | --- | --- |
| Engine (loop, input, renderer, physics, feel, light, particles) | `[IMPLEMENTED]` | M1: input sources, seeded RNG |
| Player combat and movement | `[IMPLEMENTED]` | M1: values move to data; M3: abilities |
| Enemies (6 types) and bosses (2) | `[IMPLEMENTED]` | M1: registry; M2: elites, mini-boss |
| Areas: kingdom, 3 interiors, crypt, Aurelheim | `[IMPLEMENTED]` | M2: hub services, descent chambers |
| Shrines, death, respawn, blessings | `[IMPLEMENTED]` | M2: D-009 rules, blessing choice |
| Relics | `[IMPLEMENTED]` | M2: become items |
| Souls | `[PARTIAL]`, no sink | M2: economy |
| Saving | `[PARTIAL]`, unversioned | M1: T-003 |
| Achievements | `[PARTIAL]`, toasts hidden, 3 unreachable | M1: T-008; M9: Steam |
| UI: HUD, dialogue, panels, map, help, touch | `[IMPLEMENTED]` | M1: pause, settings, components |
| Audio: effects, wind, Aurelheim music | `[PARTIAL]` | M1: volumes; M2: Feilheim music |
| Gamepad, pause menu, settings, main menu | Missing | M1, M2 |
| Items, inventory, merchants, upgrades, quests, levels | Missing | M2 |
| Skills, attributes, crafting | Missing | M3 |

## Last verification

| Check | Result | When |
| --- | --- | --- |
| `npm run check` | Clean | 2026-12-07, T-001 (after baseline commit) |
| `npm test` | 15/15 pass (277 ms) | 2026-12-07, T-001 (after baseline commit) |
| `npm run build` | OK (art 135.9 KiB in 642 ms; Vite 230 ms; `git status` stayed clean) | 2026-12-07, T-001 (after baseline commit) |
| `git ls-files --eol` | 123 text files `i/lf` (66 `w/lf`, 57 portfolio-copied `w/crlf`); 35 binary files `i/-text w/-text` | 2026-12-07, T-001 |
| Docs against the code | Links and anchors across `CLAUDE.md` and `docs/` (46 files, 370 local links) checked by script; all resolve | 2026-12-07, T-001 |
| Browser playtest | Title, movement, combat, panels, exits, Aurelheim chunk | 2026-12-07, extraction session ([PROJECT_AUDIT.md](PROJECT_AUDIT.md#scope-and-method)) |
| Performance baseline | **Not measured** | T-012 |
| Full playthrough (crypt, Guardian, Aurelheim, Aldric) in this build | **Not done** | Part of T-002 and T-012 |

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
