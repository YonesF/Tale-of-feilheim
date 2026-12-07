# Development status

The live state of the project. Update it at the end of every session that changes something. The dated audit of the
starting point is [PROJECT_AUDIT.md](PROJECT_AUDIT.md).

**Last updated: 2026-12-07**

## Where we are

| Item | State |
| --- | --- |
| Current phase | **Phase 0 delivered.** Phase 1 (M1, Core foundation) is next |
| Last change | `docs/READING_ROADMAP.md`: the order in which to read and follow the docs (2026-12-07). No game code changed |
| Before that | The Phase 0 documentation (`CLAUDE.md` and `docs/`); before it, the game's extraction from the portfolio. Both 2026-12-07; see CHANGELOG.md |
| Version control | **None yet.** T-001 waits for the owner's OK (Q-006) |
| Waiting on the owner | Q-001–Q-015 in [DECISION_LOG.md](DECISION_LOG.md#open-questions). The urgent ones are Q-006, Q-002, Q-003, Q-004, Q-005, and D-016 before T-003. In order: [READING_ROADMAP.md](READING_ROADMAP.md#stage-2-decide-what-unblocks-the-work-now-the-owner) |
| Next task | T-001, then the queue in [CURRENT_TASKS.md](CURRENT_TASKS.md) |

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
| `npm run check` | Clean | 2026-12-07, after the docs were written (see CHANGELOG) |
| `npm test` | 15/15 pass | 2026-12-07, after the docs were written |
| Docs against the code | Links, anchors, paths and cited symbols checked by a script; mismatches fixed | 2026-12-07, after the docs were written |
| `npm run build` | OK (also served from a subfolder) | 2026-12-07, extraction session |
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
