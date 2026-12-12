# Development status

The live state of the project. Update it at the end of every session that changes something. The dated audit of the
starting point is [PROJECT_AUDIT.md](PROJECT_AUDIT.md).

**Last updated: 2026-12-12**

## Where we are

| Item | State |
| --- | --- |
| Current phase | **Phase 1 (M1, Core foundation) in progress.** T-001, T-015, T-002–T-012, T-013, T-016, T-018, T-019, T-020 and T-023–T-053 done (TD-001/TD-006/TD-018/TD-019/TD-021/TD-022/TD-031/TD-036 paid, BUG-001, BUG-002, BUG-003 and BUG-005 fixed, D-014, D-034, D-035 and D-036 implemented), and all nine M1 acceptance criteria are met; M1's P2 clean-ups are done, and the two P3 tasks left (T-014, T-017) wait on the owner. The open-world direction is approved (D-043–D-045), and M2's first stage has begun: T-053, the vertical camera, is done |
| Last change | T-053: the vertical camera. Areas taller than the view now scroll: the camera frames the floor the wanderer stands on, holds still through jumps and follows falls, while the existing areas keep their fixed height and `measure` matches exactly (D-046, [feature doc](features/T-053-vertical-camera.md)); TD-019 paid |
| Before that | T-052: the open-world direction recorded: one far larger Feilheim to explore, dig into and build on, opened by abilities and knowledge, with descents later behind the Gate Below; the town's buildings become services; the roadmap re-planned (D-043–D-045, [design/EXPLORATION.md](design/EXPLORATION.md), [design/DIGGING_AND_BUILDING.md](design/DIGGING_AND_BUILDING.md)). Docs only |
| Version control | **Local git repository on `main`** (D-023; no remote). `.gitattributes` enforces LF in the index and marks binary files |
| Waiting on the owner | Q-001, Q-004, Q-005, Q-007, Q-009–Q-013, Q-015 and Q-016 in [DECISION_LOG.md](DECISION_LOG.md#open-questions) (Q-002, Q-003, Q-006, Q-008, Q-014, D-014, D-016 and D-025–D-035 resolved). Urgent: Q-004, Q-005 and Q-016 before M2's second stage. In order: [READING_ROADMAP.md](READING_ROADMAP.md#stage-2-decide-what-unblocks-the-work-now-the-owner) |
| Next task | T-054, the chunked tile world (D-044), then T-055–T-060, the rest of M2's first stage, in [CURRENT_TASKS.md](CURRENT_TASKS.md). T-014 waits on Q-013 and T-017 on the owner's choice (TD-014) |

## System status

| System | Status | Changes in |
| --- | --- | --- |
| Engine (loop, input, gamepad, rng, renderer, physics, feel, light, particles) | `[IMPLEMENTED]`, keyboard, touch and standard gamepad input sources (T-010, D-035) and seeded gameplay RNG (`engine/rng.ts`, T-011, D-014) done; the vertical camera for areas taller than the view (`systems/camera.ts`, T-053, D-046) done | M2: chunked world, light grid (T-054, T-057); M5: per-descent RNG stream (TD-035); M8: rebinding |
| Player combat and movement | `[IMPLEMENTED]`, data in `src/game/data/` (T-004), `PlayerController` in `systems/player.ts` (T-006, D-026), `PlayerCombat` in `systems/combat.ts` (T-023, D-027), `Traps` in `systems/traps.ts` (T-025, D-029), `BossArena` in `systems/arena.ts` (T-026, D-030), class skills in `systems/skills.ts` (T-048, D-039) | M3: abilities |
| Enemies (6 types) and bosses (2) | `[IMPLEMENTED]`, `FoeRegistry` in `combat/registry.ts` (T-005, D-025), Guardian flow in `BossArena` (`systems/arena.ts`, T-026, D-030) | M2: elites, mini-boss, realm modules (Aldric & `wireBoss`) |
| Areas: kingdom, 3 interiors, crypt, Aurelheim | `[IMPLEMENTED]`, grid and dynamic tiles in `AreaGrid` (`systems/area.ts`, T-027, D-031), world rendering and caches in `WorldRenderer` (`systems/render.ts`, T-028, D-032) | M2: the first areas taller than the view, digging and building, the proving ground (T-054–T-060), town services (D-045); M5: descent chambers |
| Shrines, death, respawn, blessings | `[IMPLEMENTED]` | M2: travel between kindled shrines (T-058), death per Q-004; M5: blessing choice |
| Relics | `[IMPLEMENTED]`, `Loot` in `systems/pickups.ts` (T-024, D-028) | M2: become items |
| Souls | `[PARTIAL]`, `Loot` in `systems/pickups.ts` (T-024, D-028); first sink: capes at the Cloakwright's stall (`systems/wardrobe.ts`, T-046, D-038) | M2: economy |
| Saving | `[IMPLEMENTED]`, Save v1 (`systems/save.ts`, D-016) | M2: Save v2 for terrain edits (T-056); later: version bump & migration for new fields |
| Achievements | `[PARTIAL]`, 3 unreachable | M9: Steam |
| UI: HUD, dialogue, panels, map, help, pause menu, settings, components, touch, prompts | `[IMPLEMENTED]` (pause menu & settings in `systems/pause.ts`, components in `systems/widgets.ts`, device-aware prompts in `systems/prompts.ts`; gamepad drives every panel and menu via `GameUI.padNav()`; T-009, T-010, D-034, D-035) | M2: inventory grid & main menu; M8: Steam Input glyphs & TD-034 |
| Audio: effects, wind, Aurelheim music, 4 volume buses | `[PARTIAL]`, four volume sliders (`master`, `music`, `effects`, `ambience`) in `sound.ts` / `settings.ts` (T-009; listening `[VALIDATE]`) | M2: Feilheim music |
| Pause menu and settings | `[IMPLEMENTED]` (`systems/pause.ts`, `scripts/settings.ts`; T-009, D-034) | M8: text size & rebinding |
| Gamepad | `[IMPLEMENTED]` (`engine/gamepad.ts`, `systems/prompts.ts`, `GameUI.padNav()`; T-010, D-035; real controller `[VALIDATE]`) | M8: Steam Input glyphs, Steam Deck verification & rebinding |
| Main menu | `[IMPLEMENTED]` (`index.html`, `src/main.ts`, `systems/title.ts`; T-047, D-037) | M2: save slots |
| Items, inventory, merchants, upgrades, quests, levels | Missing | M2's second stage (levels: Q-016) |
| Skills, attributes, crafting | `[PARTIAL]`: one signature skill per class (`data/skills.ts`, `systems/skills.ts`, T-048, D-039); no tree, attributes or crafting | M3 |

## Last verification

| Check | Result | When |
| --- | --- | --- |
| `npm run check` | Clean | 2026-12-12, T-053 |
| `npm test` | 224/224 pass (includes 8 camera tests (T-053), 7 creator tests (T-051), 7 Aurelheim backdrop tests (T-050), 6 Aurelheim art tests (T-049), 12 class-skill tests (T-048), 8 cape tests (T-046), 10 main menu tests (T-047), 8 look tests and 2 class-lean tests (T-044), 26 `WorldRenderer` tests, 2 font-licence tests, 5 `rng.ts` tests, 3 crypt/Aldric/spawn determinism tests, 9 `gamepad.ts` tests, 4 `prompts.ts` tests, 11 `settings.ts`/`sound.ts` tests, 18 `WorldRenderer` tests, 10 `AreaGrid` tests, 7 `BossArena` tests, 9 `Traps` tests, 9 `Loot` tests, 9 `PlayerCombat` tests, 8 `PlayerController` tests, 5+1 foe-registry tests, 4 balance pin tests, 1 Aldric-header test, 4 knight-bark tests, 6 one-way platform tests and 9 Save v1 tests) | 2026-12-12, T-053 |
| `npm run build` | OK (art 11 images, 196.5 KiB, atlas 512 × 620 with the Cloakwright's stall in its own row (T-046) and the class skills' effects below it (T-048), with the look layers in `public/art/hero-look.png`; production bundle `dist/bundle/index-*.js` passes `seed:void 0` with no `location.search`; separate `dist/bundle/aurelheim-*.js` lazy chunk preserved; `dist/licenses/` equals `public/licenses/`) | 2026-12-12, T-053 |
| `npm run smoke` | 13/13 pass in ~23 s (Chrome: title load, every class casting its skill with the HUD chip, touch pad and phone fit (T-048), the Cloakwright's stall buying, wearing and keeping a cape through a New game (T-046), the main menu with a backed-up new game (T-047), the creator by mouse, keyboard and gamepad with a saved Bulwark's six hearts (T-045), fitting 1280×720 with a whole-pixel altar at three sizes (T-051), existing saves skipping it, injected walk, Map panel M/Esc, Esc pause → Return to title → second Begin, 68 desktop + 72 touch panel/pause/tap checks across `1280×600` & `360×640`, achievement toasts over loot panel & touch pads, pause menu/settings keyboard/mouse/touch/arrow-switch-radio/slider-M/TD-031/motion/shake/reload, and full gamepad play/menus/focus-rings/prompts/map-travel/right-stick-scroll/disconnect/Return-to-title) | 2026-12-12, T-053 |
| `npm run measure` | Exact match against `tests/balance-baseline.json` in ~8 s (T-018 re-recorded the two echo frames of `browser.renderTrace.overlaysAndBlink`, indices 15 and 16: the same 87 operations with the new font; no trace draws a knight bark, so T-029 left it unchanged; T-031 re-recorded `browser.spawns.aurelheim[12].phase`, King Aldric's rolled idle offset in place of his fight phase; T-032 added `browser.obstacleTrace` and T-033 `browser.interactionTrace`, changing no earlier value; T-034 re-recorded 75 hit and hitstop frames in `browser.trace.inFrameHit` and four `browser.combatTrace` segments, where the hero now draws `hero.hurt.0`; T-043 re-recorded `browser.renderTrace.builds.aurelheim`'s tile-cache hash and the `aurelheimApproach` and `defeatHaze` pixel hashes for the repainted Aurelheim art; T-046 re-recorded `browser.areaTrace.builds.kingdom` and `browser.renderTrace` `entitiesAndCulling` 3–4 and `overlaysAndBlink` 0–1 for the stall and the moved signpost; T-048 re-recorded `overlaysAndBlink` 0–1 again, where the hurt-tinted atlas copy is named 512 × 620; T-049 re-recorded the `aurelheimApproach` and `defeatHaze` pixel hashes for the repainted characters and props, and T-050 again for the repainted backdrops; T-053 added `browser.cameraTrace`, changing no earlier value) | 2026-12-12, T-053 |
| `npm run perf` | Exit 0 in ~6 min: the five benchmark scenes at 1× and 4× CPU, every one within the proposed budgets ([below](#performance-baseline)); breaks `L1`–`L4`, `S1`–`S8`, `G1`, `A1` and `A2` failed it, and `B1` was reported over budget with exit 0 | 2026-12-10, T-012 |
| T-010 visual & regression check (steps 1–4, 6, 13–16) | Scripted over CDP against live Vite dev server (`localStorage['yf:sound'] = 'off'`, normal motion): 4 screenshots inspected (`1280×720` Old Wanderer with Y button + hint, pause list with Resume ring after mouse click + pad press, Settings → Display with Screen shake On ring, Controls with 8 gamepad rows); verified idle no-pad polling, Begin by click/Enter/Space/A/Menu, keyboard walk/short+full jump/ground+air dash, Old Wanderer & Warning tablet & crypt fight tip keyboard wording, Help rows, keyboard chosen-control focus rings, resize at `640×400` while paused, Return to title twice, and full stand-in gamepad walkthrough (step 16); 0 console/network errors (steps 5 and 7–12 skipped; real physical controller `[VALIDATE]`) | 2026-12-10, T-010 |
| T-009 visual & regression check (steps 1–4, 7, 10–15 + edge cases) | Scripted over CDP against live Vite dev server (`localStorage['yf:sound'] = 'off'`, normal motion): 5 screenshots inspected (`1280×720` HUD/pause/Settings Sound focused slider; `360×640` touch Display/Controls); walk/jump/dash/dummy hitstop+sparks+trauma/shake, Old Wanderer/signpost/M & H/Esc/illusory wall, Menu over dialogue + Esc during door fade + Esc while dying freezing respawn, Aurelheim mood switches/shrine/barricade/timed gate + transitioning block, Aldric defeat blocking Esc/Menu → `"The memory fades."`, save + settings reload, Return to title via pause menu & map twice in a row, open-pause resize (`640×400`); 0 console/network errors (steps 5, 6, 8, 9 skipped; live slider listening `[VALIDATE]`) | 2026-12-09, T-009 |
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
| `git ls-files --eol` | Every changed file `i/lf` and `w/lf` (no `w/mixed`); `game.ts` untouched and still `w/crlf` | 2026-12-11, T-044 |
| Docs against the code | Links and anchors across `CLAUDE.md` and `docs/` checked by script; all resolve | 2026-12-11, T-044 |
| Browser playtest | Title, movement, combat, panels, exits, Aurelheim chunk | 2026-12-07, extraction session ([PROJECT_AUDIT.md](PROJECT_AUDIT.md#scope-and-method)) |
| Performance baseline | Recorded: every benchmark scene within the proposed budgets at 1× and 4× CPU ([below](#performance-baseline)) | 2026-12-10, T-012 |
| Full playthrough (crypt, Guardian, Aurelheim, Aldric) in this build | **Not done** | Regression checklist |

## Known bugs

| ID | Severity | Bug | Where | Task |
| --- | --- | --- | --- | --- |
| BUG-001 | Major | ~~A panel's content overflows its frame on short viewports~~ (also `[data-quest]` links scrolled `.g-root` and touch pads covered open panel buttons). Fixed with `grid-template-rows: minmax(0, 1fr) auto`, fixed `.g-panel-foot`, `.g-viewport` `overflow: hidden`, and hidden `.g-touch` while open (cancelling held pads and suppressing `touchend` tap-through clicks) | `src/game/game.css`, `src/game/systems/ui.ts` | **Fixed** (2026-12-09, T-007, D-033) |
| BUG-002 | Minor | ~~Achievement toasts (z-index 90) render under the game overlay (z-index 100), so unlocks are invisible during play.~~ Fixed by raising `--z-toast` to `150` and removing `pointer-events: auto` from `.toast` so taps pass through | `src/styles/tokens.css`, `src/styles/base.css` | **Fixed** (2026-12-09, T-008) |
| BUG-003 | Cosmetic (docs) | ~~The header comment of `aldric.ts` gives the phase thresholds as 16 and 5; the constants are 27 and 9~~ (fixed in T-013; `tests/balance.test.ts` checks the header) | `src/game/aurelheim/aldric.ts` | Fixed 2026-12-10 |
| BUG-004 | Minor | `cartographer`, `eclipse` and `old-words` cannot be earned in this build (their triggers lived on the portfolio website) | `src/content/achievements.ts` | T-014 (needs Q-013) |
| BUG-005 | Minor | ~~A relic chest is saved as opened before its relic is collected (the relic flies to you after 0.9 s). Leaving the area in that window may lose the relic~~ (confirmed: walking from the last crypt chest out of the door took 0.80 s, and a reload in the rise, or one after the Guardian's defeat, lost the relic too). Fixed by saving the relic as it appears, in the same write as the chest or the Guardian (`Loot.claim()`); reaching you only shows it (`Loot.reveal()`) | `src/game/systems/pickups.ts` | **Fixed** (2026-12-10, T-019, `5ff6b47`) |

## Performance baseline

Recorded on 2026-12-10 by T-012 with `npm run perf`, at commit `b748842`, on the development PC (reference machine 1):
Intel Core i5-10400 (6 cores, 12 threads), 32 GB, NVIDIA GeForce GTX 1660 Ti (Direct3D 11 through ANGLE, hardware
accelerated), Windows 11 Home, Chrome 159 headless. `1280×720` (`426×240` logical), seed `20261212`, 3 s of warm-up and
30 s of scripted play per scene, first at full speed (1×), then with the CPU throttled 4× (the low-end proxy: a fixed
workload took 4.60× as long). Method:
[production/PERFORMANCE_STANDARDS.md](production/PERFORMANCE_STANDARDS.md#how-to-measure).

| Scene | CPU | fps (clock) | Update, ms per step (p99) | Render, ms (p99) | Worst frame, ms | Dropped |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Kingdom: the town | 1× | 60.0 (59.0) | 0.07 (0.20) | 0.15 (0.30) | 0.80 | 0 |
| Crypt: the Broken Cloister | 1× | 60.0 (58.5) | 0.09 (0.20) | 0.33 (0.60) | 1.20 | 0 |
| Crypt: the Guardian's phase two | 1× | 60.0 (60.0) | 0.10 (0.20) | 0.26 (0.50) | 1.00 | 0 |
| Aurelheim: the Silent Kingdom | 1× | 60.0 (59.5) | 0.10 (0.30) | 0.19 (0.40) | 0.90 | 2 |
| Aurelheim: Aldric's Phase II | 1× | 60.0 (60.0) | 0.10 (0.30) | 0.20 (0.40) | 0.90 | 0 |
| Kingdom: the town | 4× | 60.0 (60.0) | 0.77 (1.60) | 1.99 (3.20) | 6.20 | 0 |
| Crypt: the Broken Cloister | 4× | 60.0 (60.0) | 0.64 (1.60) | 3.39 (5.80) | 8.90 | 0 |
| Crypt: the Guardian's phase two | 4× | 60.0 (60.0) | 0.98 (2.00) | 2.91 (4.40) | 6.80 | 0 |
| Aurelheim: the Silent Kingdom | 4× | 60.0 (60.0) | 1.02 (2.30) | 2.23 (3.50) | 7.90 | 0 |
| Aurelheim: Aldric's Phase II | 4× | 60.0 (60.0) | 0.74 (1.80) | 2.19 (3.80) | 9.10 | 0 |

Save write (`SaveManager.flush()`, 200 writes of a 255-character save), against a 2 ms budget: 0.01 ms on average (0.20
ms worst) at 1×, 0.07 ms (0.90 ms) at 4×.

- Every scene is within every proposed budget at both speeds. The heaviest at 4× are the Broken Cloister, with 3.39 ms
  of render (budget 6 ms), and Aldric's Phase II, whose worst frame took 9.1 ms (budget 33 ms).
- fps is the frames the game drew per second; the clock is the browser's own frame rate with the game stopped, the
  slower of its rates before and after the scene. Update is per fixed step. The p99s are the 99th percentile: of
  one-step frames for update, of all frames for render.
- Times at full speed vary up to 2× between runs on this PC, so measure a change before and after it rather than
  against this table.
- Not measured: memory, the time from Begin to playing, real low-end PCs and the Steam Deck
  ([production/PERFORMANCE_STANDARDS.md](production/PERFORMANCE_STANDARDS.md)).
