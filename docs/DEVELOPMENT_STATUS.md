# Development status

The live state of the project. Update it at the end of every session that changes something. The dated audit of the
starting point is [PROJECT_AUDIT.md](PROJECT_AUDIT.md).

**Last updated: 2026-12-09**

## Where we are

| Item | State |
| --- | --- |
| Current phase | **Phase 1 (M1, Core foundation) in progress.** T-001, T-015, T-002–T-008 and T-023–T-028 done (TD-001 paid, BUG-001 and BUG-002 fixed); T-009 (pause menu, settings, UI components) is next |
| Last change | T-008: Fixed BUG-002 (hidden achievement toasts) in `src/styles/tokens.css` (`--z-toast: 150`, keeping `w/crlf`) and `src/styles/base.css` (deleted `pointer-events: auto` from `.toast` so taps pass through); added step 7 to `scripts/smoke.ts` checking toast layering, opacity, pass-through input, non-focusability and auto-dismissal over the loot panel and touch pads (proved against pre-fix CSS and breaks B1–B6); verified real-motion animations and recorded TD-032 and TD-033 (2026-12-09; BUG-002 fixed) |
| Before that | T-007 (+ follow-up): Fixed BUG-001 (panel overflow, `[data-quest]` `.g-root` scroll, touch-pad overlap and Act-tap click-through, D-033); T-028 (+ follow-up): `WorldRenderer` extraction (`src/game/systems/render.ts`, D-032, **TD-001 Paid**, TD-029/TD-030); T-027: `AreaGrid` extraction (`src/game/systems/area.ts`, D-031); T-026: `BossArena` extraction (`src/game/systems/arena.ts`, D-030); T-025: `Traps` extraction (`src/game/systems/traps.ts`, D-029); T-024: `Loot` extraction (`src/game/systems/pickups.ts`, D-028); T-023: `PlayerCombat` extraction (`src/game/systems/combat.ts`, D-027); T-006: `PlayerController` extraction (`src/game/systems/player.ts`, D-026); T-005: Foe registry (`src/game/combat/registry.ts`, D-025); T-004: Balance data tables (`src/game/data/`, `scripts/measure.ts`, TD-002); T-003: Save v1 (`src/game/systems/save.ts`, D-016, TD-003); T-002: browser smoke test; T-001 & T-015: git repo, `.gitattributes`, `.editorconfig`, `LICENSE` (see CHANGELOG.md) |
| Version control | **Local git repository on `main`** (D-023; no remote). `.gitattributes` enforces LF in the index and marks binary files |
| Waiting on the owner | Q-001–Q-005, Q-007–Q-013, Q-015 in [DECISION_LOG.md](DECISION_LOG.md#open-questions) (Q-006, Q-014, D-016 and D-025–D-033 resolved). Urgent: Q-002–Q-005 before M2. In order: [READING_ROADMAP.md](READING_ROADMAP.md#stage-2-decide-what-unblocks-the-work-now-the-owner) |
| Next task | T-009 (Pause menu, settings, UI components) in [CURRENT_TASKS.md](CURRENT_TASKS.md) |

## System status

| System | Status | Changes in |
| --- | --- | --- |
| Engine (loop, input, renderer, physics, feel, light, particles) | `[IMPLEMENTED]` | M1: input sources, seeded RNG |
| Player combat and movement | `[IMPLEMENTED]`, data in `src/game/data/` (T-004), `PlayerController` in `systems/player.ts` (T-006, D-026), `PlayerCombat` in `systems/combat.ts` (T-023, D-027), `Traps` in `systems/traps.ts` (T-025, D-029), `BossArena` in `systems/arena.ts` (T-026, D-030) | M3: abilities |
| Enemies (6 types) and bosses (2) | `[IMPLEMENTED]`, `FoeRegistry` in `combat/registry.ts` (T-005, D-025), Guardian flow in `BossArena` (`systems/arena.ts`, T-026, D-030) | M2: elites, mini-boss, realm modules (Aldric & `wireBoss`) |
| Areas: kingdom, 3 interiors, crypt, Aurelheim | `[IMPLEMENTED]`, grid and dynamic tiles in `AreaGrid` (`systems/area.ts`, T-027, D-031), world rendering and caches in `WorldRenderer` (`systems/render.ts`, T-028, D-032) | M2: hub services, descent chambers |
| Shrines, death, respawn, blessings | `[IMPLEMENTED]` | M2: D-009 rules, blessing choice |
| Relics | `[IMPLEMENTED]`, `Loot` in `systems/pickups.ts` (T-024, D-028) | M2: become items |
| Souls | `[PARTIAL]`, `Loot` in `systems/pickups.ts` (T-024, D-028), no sink | M2: economy |
| Saving | `[IMPLEMENTED]`, Save v1 (`systems/save.ts`, D-016) | M2+: version bump & migration for new fields |
| Achievements | `[PARTIAL]`, 3 unreachable | M9: Steam |
| UI: HUD, dialogue, panels, map, help, touch | `[IMPLEMENTED]` | M1: pause, settings, components |
| Audio: effects, wind, Aurelheim music | `[PARTIAL]` | M1: volumes; M2: Feilheim music |
| Gamepad, pause menu, settings, main menu | Missing | M1, M2 |
| Items, inventory, merchants, upgrades, quests, levels | Missing | M2 |
| Skills, attributes, crafting | Missing | M3 |

## Last verification

| Check | Result | When |
| --- | --- | --- |
| `npm run check` | Clean | 2026-12-09, T-008 |
| `npm test` | 99/99 pass (includes 16 `WorldRenderer` tests, 9 `AreaGrid` tests, 7 `BossArena` tests, 9 `Traps` tests, 8 `Loot` tests, 9 `PlayerCombat` tests, 8 `PlayerController` tests, 5 foe-registry tests, 4 balance pin tests and 9 Save v1 tests) | 2026-12-09, T-008 |
| `npm run build` | OK (art 135.9 KiB; separate `dist/bundle/aurelheim-*.js` lazy chunk preserved) | 2026-12-09, T-008 |
| `npm run smoke` | 7/7 pass in ~9.4 s (Chrome; adds step 7 checking achievement toasts over the loot panel and touch pads at `360×640`: on top, opaque, inside viewport, non-focusable, pass-through input and auto-dismissal within 6 s) | 2026-12-09, T-008 |
| `npm run measure` | Exact match against `tests/balance-baseline.json` (unchanged by T-008) | 2026-12-09, T-008 |
| Live toast animation check (real motion) | Scripted over CDP against live Vite dev server (`localStorage['yf:sound'] = 'off'`, normal motion): unlocked `The Awakening` and `Treasure Hunter` at `1280×720` (over loot panel; slide-ins settled in `909 ms` / `451 ms`, gone at `4.5 s`) and `390×844` with touch (over pads; settled in `456 ms` / `464 ms`, gone at `4.5 s`); 2 screenshots visually verified; 0 console/network errors | 2026-12-09, T-008 |
| Panel audit & regression (steps 4, 5, 13 + T-007 behaviours) | Scripted over CDP against live Vite dev server (`localStorage['yf:sound'] = 'off'`): all 30 panels verified across 7 sizes (`1920×1080`, `1366×768`, `1280×700`, `1280×600`; touch `390×844`, `360×640`, `844×390`) with 0 cut/covered buttons and 0 `.g-root` scrolls; Esc/close/backdrop, M/H toggle, Arsenal slot inspect, tome `[data-quest]` scroll, Tab wrap + `:focus-visible` + keyboard scroll (`ArrowDown`/`PageDown`/`End`/`Home`), resize while open, held touch-pad release on panel open, map footer exit and regression steps 4, 5, 13 all passed (4 screenshots visually verified; 0 console/network errors) | 2026-12-09, T-007 |
| Regression checklist (steps 2, 4, 5, 6, 7, 10, 11, 13 + window resize) | Scripted over CDP against live Vite dev server (`localStorage['yf:sound'] = 'off'`): title → Begin, Feilheim outdoors (fog, parallax, lantern), Old Wanderer/signpost/M & H panels/illusory wall, fast travel via map to Hall of Memories (window beams) and back, crypt darkness/torches/lit rims/shrine/Trial of Steps slab/Broken Cloister moonlit vault/hollow wall shatter, low-health crimson hurt sting + lethal respawn at shrine with full health, Aurelheim sunlit realm + shrine/barricade/timed gate, King Aldric Phase II + defeat haze with glowing crimson eyes → wake in Feilheim with `"The memory fades."`, window resize (`1280×720` → `860×520`, `426×240` → `430×240` logical, vignettes rebuilt), and Exit → Begin twice in a row; 8 screenshots visually verified; 0 console/network errors | 2026-12-08, T-028 |
| Render spot-check (`loop.perf`) | Live `Loop` at `1280×720` (`426×240` logical, `localStorage['yf:sound'] = 'off'`, 1.5 s warm-up + 4 s live): Crypt Broken Cloister `0.41 ms` before → `0.48 ms` after; Aurelheim Silent Kingdom `0.26 ms` before → `0.39 ms` after (both well under the `6 ms` render budget; full 5-scene baseline remains T-012) | 2026-12-08, T-028 |
| Regression checklist (steps 2, 4 illusory wall, 5, 6 hollow wall, 8, 10, 12) | Scripted over CDP against live Vite dev server (`localStorage['yf:sound'] = 'off'`): title → Begin, kingdom illusory wall faded revealing `secret` chest (`illusory` unlocked), fast travel via map (`M`) to Hall of Memories and back (`illusoryFound` preserved), crypt lit rims in the dark, urn broken / soul collected / flask heal `2 → 4`, hollow wall cracked on hit 1 and shattered on hit 3 into ossuary (`flags.ossuary`, `ossuary` unlocked) and still open with soul persisted after full reload, Aurelheim garden barricade broken (`col 83`) and Crown's Approach pressure-plate gate open (`col 204 → 213`); 0 console/network errors | 2026-12-08, T-027 |
| Regression checklist (steps 9, 11, 12) | Scripted over CDP against live Vite dev server (`localStorage['yf:sound'] = 'off'`): Guardian lock-in with entrance gate down and boss rising, Phase 2 roar + live Phase 2 slam shockwaves travelling, victory with both gates up and Wanderer's Grace relic, golden portal after beat with boss bar hidden, Aurelheim Sunlit Court closed during Aldric intro, Phase II dialogue → defeat sequence → waking in Feilheim with `"The memory fades."`, and 30 souls / relic / `guardian` / `aurelheimEntered` / `aurelheimCompleted` persisted across reload; 0 console/network errors | 2026-12-08, T-026 |
| Regression checklist (steps 6–7 & Trial of Steps) | Scripted over CDP against live Vite dev server (`localStorage['yf:sound'] = 'off'`): crypt entry title card, combat tip, Shrine of the First Flame blessing, Trial of Steps crossing (slabs cracking/falling/returning, pendulum hit, dash gap, bared timed spikes bouncing to −230 px/s, pit return mid-fade & back on safe footing), invulnerability blink, lethal pit spike without return, and respawn at shrine with full health; 0 console/network errors | 2026-12-08, T-025 |
| Regression checklist (steps 8, 9, 12) | Scripted over CDP against live Vite dev server (`localStorage['yf:sound'] = 'off'`): urn smashed with 3 souls magnetised and collected, placed flask healed 2 → 4 hearts, `trial` relic chest granted Phantom Sigil with title card, Guardian defeated through Phase 2 roar with gates opening, Wanderer's Grace rising and portal spawning, and 33 souls / 2 relics / chest / Guardian flag persisted in HUD after 1.35 s debounce wait and reload; 0 console/network errors | 2026-12-08, T-024 |
| Regression checklist (steps 3, 7, 8, 9, 11) | Scripted over CDP against live Vite dev server (`localStorage['yf:sound'] = 'off'`): walk, short/full jump, ground/air dash, dummy + live Skeleton hit sparks, invulnerability blink and death → shrine respawn, urn shatter + soul collection + flask heal, Guardian gates close / Phase 2 roar / victory gates open + relic + portal, Aldric Phase II dialogue / defeat sequence / wake in Feilheim; 0 console/network errors | 2026-12-08, T-023 |
| Browser harness (Save v1) | 4/4 scenarios pass: full v0 migration + backup, corrupted timestamped backup + fresh v1 recovery + `.g-notice` checked at `390×844`, `844×390`, `1280×720`, newer version untouched/read-only, soul debounce (0 writes during 15-soul burst → 1 write after 1.25 s; immediate flush on area change, `pagehide`, exit) | 2026-12-07, T-003 |
| `git ls-files --eol` | Every new and changed file `i/lf` (no `w/mixed`); portfolio-copied files (`tokens.css`, `ui.ts`, `game.css`, `game.ts`) retain `w/crlf` on disk | 2026-12-09, T-008 |
| Docs against the code | Links and anchors across `CLAUDE.md` and `docs/` checked by script; all resolve | 2026-12-09, T-008 |
| Browser playtest | Title, movement, combat, panels, exits, Aurelheim chunk | 2026-12-07, extraction session ([PROJECT_AUDIT.md](PROJECT_AUDIT.md#scope-and-method)) |
| Performance baseline | **Not measured** | T-012 |
| Full playthrough (crypt, Guardian, Aurelheim, Aldric) in this build | **Not done** | Regression checklist / T-012 |

## Known bugs

| ID | Severity | Bug | Where | Task |
| --- | --- | --- | --- | --- |
| BUG-001 | Major | ~~A panel's content overflows its frame on short viewports~~ (also `[data-quest]` links scrolled `.g-root` and touch pads covered open panel buttons). Fixed with `grid-template-rows: minmax(0, 1fr) auto`, fixed `.g-panel-foot`, `.g-viewport` `overflow: hidden`, and hidden `.g-touch` while open (cancelling held pads and suppressing `touchend` tap-through clicks) | `src/game/game.css`, `src/game/systems/ui.ts` | **Fixed** (2026-12-09, T-007, D-033) |
| BUG-002 | Minor | ~~Achievement toasts (z-index 90) render under the game overlay (z-index 100), so unlocks are invisible during play.~~ Fixed by raising `--z-toast` to `150` and removing `pointer-events: auto` from `.toast` so taps pass through | `src/styles/tokens.css`, `src/styles/base.css` | **Fixed** (2026-12-09, T-008) |
| BUG-003 | Cosmetic (docs) | The header comment of `aldric.ts` gives the phase thresholds as 16 and 5; the constants are 27 and 9 | `src/game/aurelheim/aldric.ts` | T-013 |
| BUG-004 | Minor | `cartographer`, `eclipse` and `old-words` cannot be earned in this build (their triggers lived on the portfolio website) | `src/content/achievements.ts` | T-014 (needs Q-013) |
| BUG-005 | Minor `[VALIDATE]` | A relic chest is saved as opened before its relic is collected (the relic flies to you after 0.9 s). Leaving the area in that window may lose the relic | `Game.interact()`, `Loot.relicFrom()`, `Loot.clearForArea()` | T-019 |

## Performance baseline

Not measured yet. T-012 records it here: the machine, the five benchmark scenes, and the `loop.perf` values.
