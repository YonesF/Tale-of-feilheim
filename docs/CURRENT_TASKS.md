# Current tasks

The ordered task queue. Work from the top: the first open, approved task whose dependencies are met. Close a task
by marking it done with the date and moving it to the bottom section. Never delete an entry, and never reuse an ID.

**Milestone: M1, Core foundation** ([DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md#m1-core-foundation-phase-1)).
Updated 2026-12-08.

## Waiting on the owner

These decisions shape later work. Their details and recommendations are in
[DECISION_LOG.md](DECISION_LOG.md#open-questions).

| Question | Needed before |
| --- | --- |
| **Q-002** Portfolio content: what happens to the CV, portrait, logos and portfolio panels? | M2 hub work |
| **Q-003** Genre position (D-008) · **Q-004** death model (D-009) · **Q-005** number scale (D-010) | M2 design |
| Q-001, Q-007–Q-013, Q-015 | Listed per milestone in the decision log |

## The next tasks

| # | ID | Task | Priority | Depends on |
| ---: | --- | --- | --- | --- |
| 1 | T-007 | Fix BUG-001 (panel overflow) | P1 | — |
| 2 | T-008 | Fix BUG-002 (hidden toasts) | P1 | — |
| 3 | T-009 | Pause menu, settings, UI components | P1 | T-003 (done) |
| 4 | T-010 | Gamepad support | P1 | T-009 (focus navigation) |

### T-007 Fix BUG-001 (panel overflow)

- Make `.g-panel-body` scroll inside the frame. Keep the action buttons visible, sticky or outside the scroll area.
- Verify at 768, 700 and 600 px tall and on a narrow portrait viewport.
- **Done when** no panel cuts off its buttons at any of those sizes.

### T-008 Fix BUG-002 (hidden toasts)

- Put the toast host above the game overlay, or inside it, without stealing focus or input.
- Verify by unlocking an achievement during play (for example `treasure`).
- **Done when** the toast is visible over the game and disappears on its own.

### T-009 Pause menu, settings, UI components

- Esc during play opens a pause menu: resume, settings, controls, return to title. Esc still closes an open panel
  first.
- Settings:
  - volume sliders for master, music, effects and ambience (buses in `sound.ts`);
  - a screen shake toggle;
  - a reduced motion override.
- Settings are saved through the adapter.
- Build the small components (list, slider, tabs, focus navigation) that inventory and shops will reuse (TD-010).
- **Done when** the menu works with keyboard and mouse, the settings persist across reloads, and the regression
  checklist passes.

### T-010 Gamepad support

- Read the standard mapping through the Gamepad API into the existing actions (11), with a dead zone on the sticks.
- Menus can be navigated with a gamepad. Prompts show gamepad glyphs when a gamepad was used last.
- **Done when** the whole regression checklist can be played with a gamepad alone.

## Backlog (M1, after the ten above)

| ID | Task | Priority | Notes |
| --- | --- | --- | --- |
| T-011 | Seeded RNG (`createRng(seed)`) passed through the `World` API and the systems; `Math.random()` kept only for cosmetics | P1 | D-014, TD-018 |
| T-012 | Performance baseline: five scenes, `loop.perf`, recorded in DEVELOPMENT_STATUS | P1 | PERFORMANCE_STANDARDS |
| T-013 | Fix BUG-003: correct the header comment of `aldric.ts` | P3 | Trivial |
| T-014 | Resolve BUG-004: remove, hide or reimplement the 3 portfolio achievements | P3 | Q-013 |
| T-016 | Switch `tests/adventure.test.ts` to share `cellOfTile()` from `src/game/systems/area.ts` (already extracted in T-027 for `AreaGrid.build()`) | P2 | TD-006 |
| T-017 | Remove the dead portfolio code (`initAchievementsUI`, `wireDialog`, `initSoundToggles`) or keep it for the achievements screen | P3 | TD-014 |
| T-018 | Draw the "Wake up." echo in the game's font instead of Georgia | P3 | ART_DIRECTION |
| T-019 | Confirm BUG-005; if real, save the relic as granted when the chest opens, or keep the chest closed until the relic is taken | P2 | R-X1 |
| T-020 | Record the font licences and sources; add a `licenses/` folder | P2 | ASSET_MANAGEMENT |

## Next up at the start of M2

| ID | Task | Priority |
| --- | --- | --- |
| T-021 | Design the item and effect model (relics, gear, blessings and skills on one modifier system), with a feature doc | P1 |
| T-022 | Realm module interface; move Aurelheim's state and systems behind it | P1 |

## Done

| ID | Task | Completed | Notes |
| --- | --- | --- | --- |
| T-001 | Version control | 2026-12-07 | Local git repo on `main` (D-023), `.gitattributes` enforcing LF in the index (`i/lf`, overriding system `core.autocrlf=true`) and explicit binary rules (57 portfolio-copied files had CRLF on disk and were left untouched in the working tree), `.editorconfig`, `LICENSE` (D-024), baseline commit. `check`, `test` (15/15), `build`, clean `git status` after build, and `git ls-files --eol` verified. Pays off TD-011 |
| T-015 | `.editorconfig` | 2026-12-07 | Delivered with T-001: UTF-8, LF, 2-space indent, final newline, trailing-whitespace trimming (off for `*.md`). Partially addresses TD-012 |
| T-002 | Browser smoke test | 2026-12-07 | `scripts/smoke.ts` + `npm run smoke`, zero new dependencies (Vite `createServer` + headless Chrome/Edge over CDP via Node 24's built-in `WebSocket`/`fetch`). Verified 5/5 pass in ~1.0 s on Chrome and 1.35 s on Edge, plus intentional-failure test exiting 1. Partially addresses TD-013 |
| T-003 | Save v1 | 2026-12-07 | `src/game/systems/save.ts` (version 1, `migrate()`, `SaveStore`, `SaveManager`), `.g-notice` in `GameUI`/`game.css`, wired in `Game` with debounced writes (1000 ms + flush on area change, exit, `visibilitychange`, `pagehide`), v0 backup with retry on failure, timestamped corrupted backup with fresh v1 recovery (read-only only if backup fails), and newer-version read-only protection. Verified by 9 Node tests (`tests/save.test.ts`), 4 browser harness scenarios (plus `390×844`/`844×390`/`1280×720` layout checks), `check`, `test` (24/24), `build`, and `smoke`. Pays off TD-003; implements D-016 |
| T-004 | Balance data tables | 2026-12-08 | Added `scripts/measure.ts` (`npm run measure`, reusing shared `scripts/lib/cdp.ts`) + `tests/balance-baseline.json`, then extracted all documented gameplay balance numbers unchanged into typed, deep-frozen, unit-commented tables in `src/game/data/` (`freeze.ts`, `player.ts`, `relics.ts`, `drops.ts`, `feilheim.ts`, and lazy-loaded `aurelheim.ts` via `AurelheimBundle`). Kept `PHYS` and `ALDRIC_*` re-exports so existing tests pass untouched; pinned every table in `tests/balance.test.ts`. Verified by `check`, `test` (28/28), `build` (separate `aurelheim` chunk preserved), `smoke` (5/5) and exact `measure` baseline match. Pays off TD-002; implements R-D3 ([design/DIFFICULTY_AND_BALANCE.md](design/DIFFICULTY_AND_BALANCE.md#configuration-implemented)) |
| T-005 | Foe registry | 2026-12-08 | Extended `scripts/measure.ts` + `tests/balance-baseline.json` with deterministic area-spawn snapshots and Node attack cycles for Cursed Crow and Aurelheim knights, added stateless `FoeRegistry` in `src/game/combat/registry.ts`, `FEILHEIM_FOES` in `combat/foes.ts`, and `AURELHEIM_FOES` in `aurelheim/foes.ts` (exposed on `AurelheimBundle`, dropping the 5 unused foe classes), switched `Game.spawnFoe()` to the registry with `attachAurelheim()` and kind-keyed `wireBoss()`, widened `FoeKind` to open `string`, and added 5 Node tests in `tests/foe-registry.test.ts`. Verified by `check`, `test` (33/33), `build` (separate `aurelheim` chunk, 0 Aurelheim foe strings in main chunk), `smoke` (5/5) and exact `measure` match. Implements D-025; partially pays off TD-004 |
| T-006 | Split `game.ts`, step 1: player controller | 2026-12-08 | Added `pc` alias and a 10-segment seeded player trace (`759` frames) to `scripts/measure.ts` + `tests/balance-baseline.json` on untouched code first, then extracted player movement, jump/coyote/buffer, dash/afterimages, swing state/`bladeBox()`, animation selection and player drawing into Node-safe `PlayerController` in `src/game/systems/player.ts` (326 lines) behind `PlayerHost`/`PlayerInput`, shrinking `src/game/game.ts` from 2,925 to 2,761 lines (−164) with the shared `g.player` `Body` intact and zero per-frame allocations. Added 8 Node tests in `tests/player.test.ts` pinned against `tests/balance-baseline.json` and wrote up T-023–T-025. Verified by `check`, `test` (41/41), `build` (separate `aurelheim` chunk preserved), `smoke` (5/5), exact `measure` match (baseline byte-identical from step 1b to HEAD) and live CDP regression steps 3, 6 and 7. Implements D-026; partially pays off TD-001 |
| T-023 | Split `game.ts`, step 2: combat resolution | 2026-12-08 | Added `cb` alias and a 6-segment seeded combat trace (`669` frames) to `scripts/measure.ts` + `tests/balance-baseline.json` on untouched code first and verified all 10 intentional breaks (11 variants) failed `measure`, then extracted health/ward/inv/stun/flash/dying state, timers, `vulnerable`, `hurtBox()`, `hurtPlayer()`, `shove()`, `die()`, `resolveBlade()` (against foes) and `impact()` into Node-safe `PlayerCombat` in `src/game/systems/combat.ts` (163 lines) behind `CombatHost` (with non-foe breakables kept in `Game.strikeBreakables()`, proposed under TD-023), shrinking `src/game/game.ts` from 2,761 to 2,678 lines (−83). Added 9 Node tests in `tests/combat.test.ts` pinned against `tests/balance-baseline.json`. Verified by `check`, `test` (50/50), `build` (separate `aurelheim` chunk preserved), `smoke` (5/5), exact `measure` match (baseline byte-identical from step 1b `3389084` to HEAD) and live CDP regression steps 3, 7, 8, 9 and 11. Implements D-027; partially pays off TD-001 |
| T-024 | Split `game.ts`, step 3: pickups and economy | 2026-12-08 | Added `lt` alias and a 5-segment seeded loot trace (`369` frames) to `scripts/measure.ts` + `tests/balance-baseline.json` on untouched code first and verified all 12 intentional breaks failed `measure` (after tuning the urn segment seed to `0x10a5` in `1d82156`), then extracted pickups, `soulSfxT`, `drop()`, `relicFrom()`, `grant()`, `updatePickups()`, pickup drawing/glows/crypt lights and breakable urns (`strikeUrns()`) into Node-safe `Loot` in `src/game/systems/pickups.ts` (233 lines) behind `LootHost`, shrinking `src/game/game.ts` from 2,678 to 2,555 lines (−123; −370 total since before T-006) while keeping BUG-005 intact for T-019. Added 8 Node tests in `tests/pickups.test.ts` pinned against `tests/balance-baseline.json` and logged TD-025 proposal. Verified by `check`, `test` (58/58), `build` (separate `aurelheim` chunk preserved), `smoke` (5/5), exact `measure` match (baseline byte-identical from `1d82156` to HEAD) and live CDP regression steps 8, 9 and 12 (with 7 screenshots). Implements D-028; partially pays off TD-001 and TD-023 |
| T-025 | Split `game.ts`, step 4: traps | 2026-12-08 | Added `tp` alias and a 5-segment seeded trap trace (`533` frames) to `scripts/measure.ts` + `tests/balance-baseline.json` on untouched code first and verified all 12 intentional breaks failed `measure`, then extracted crumbling slabs, spike pits, timed spikes, pendulum helpers (`bladeHead()`), `pitReturn()`, safe-footing capture and slab/crypt-rim drawing into Node-safe `Traps` in `src/game/systems/traps.ts` (236 lines) behind `TrapsHost` (keeping the hollow wall, arena gates, Aurelheim obstacles, `STONE` and `RIM` in `Game` without duplication), shrinking `src/game/game.ts` from 2,555 to 2,444 lines (−111; −481 total since before T-006). Added 9 Node tests in `tests/traps.test.ts` against `PLAYER_HEALTH.hazards` and `tests/balance-baseline.json`, logged TD-026 proposal and proposed T-026 (arena and boss flow). Verified by `check`, `test` (67/67), `build` (separate `aurelheim` chunk preserved), `smoke` (5/5), exact `measure` match (baseline byte-identical from `a8ebef3` to HEAD) and live CDP regression steps 6–7 + Trial of Steps crossing (with 8 screenshots). Implements D-029; partially pays off TD-001 |
| T-026 | Split `game.ts`, step 5: arena and boss flow | 2026-12-08 | Completed T-025 follow-ups (TD-026 slab drop wording, D-029 `CombatHost` owner, and tightened spike-box edge, hazard-gate `inv > 0` and unblocked `t = 3` slab tests in `tests/traps.test.ts`), added `ar` alias and a 4-segment seeded arena trace (`280` frames) to `scripts/measure.ts` + `tests/balance-baseline.json` on untouched code first (`dda10ba`) and proved all 13 intentional breaks failed `measure`, then extracted shared arena phase/gates (`arena`, `gates`, `setGate()`, `updateGates()`, `drawGates()`) and the Forgotten Guardian boss flow (`boss`, `shocks`, `attachGuardian()`, `spawnShock()`, `updateGuardian()`, `blockByBoss()`, `updateShocks()`, `winBoss()`, `drawShocks()`, `addShockLights()`) into Node-safe `BossArena` in `src/game/systems/arena.ts` (261 lines) behind `ArenaHost` (keeping King Aldric's court half, defeat sequence, `wireBoss()` dispatch, `spawnCryptPortal()`, `clampCam()`, `STONE` and hollow wall in `Game`), shrinking `src/game/game.ts` from 2,444 to 2,355 lines (−89; −570 total since before T-006). Added 7 Node tests in `tests/arena.test.ts`, logged TD-027 proposal and proposed T-027 (area loader). Verified by `check`, `test` (74/74), `build` (separate `aurelheim` chunk preserved), `smoke` (5/5), exact `measure` match (baseline byte-identical from `dda10ba` to HEAD) and live CDP regression steps 9, 11 and 12 (with 6 screenshots). Implements D-030; partially pays off TD-001, TD-004 and TD-005 |
| T-027 | Split `game.ts`, step 6: area grid and dynamic tiles | 2026-12-08 | Completed T-026 follow-ups (`f60e9e3`, `8c02ad3`: tightened shock box edges, 9.5 px knockback offset, `blockByBoss()` player-centre side, and overlapping wall-stop/expiry tests in `tests/arena.test.ts`, plus aligned `TESTING_AND_QA.md`), added `gr` alias (`e9a1fa6`) and a seeded area trace (`browser.areaTrace`: 7 area builds + `hollowWall` 176 frames + `illusoryWall` 30 frames) to `scripts/measure.ts` + `tests/balance-baseline.json` on untouched code first (`5274b5d`) and proved all 15 intentional breaks failed `measure`, then extracted `cells`, `map`, `dyn`, `cracked`, `rims`, `illusoryFound`, pure `cellOfTile()` legend, tile scan, crypt rims, random entity groups, ground queries (`groundBelow()`, `solidAt()`, `groundAt()`), hollow wall (`strikeHollowWall()`, `hitWall()`, `tickWallShake()`, `emitHollowWallDust()`, `addWallLight()`), illusory wall (`checkIllusoryWall()`) and dynamic-tile/rim drawing (`drawDynamicTiles()`, `drawRims()`) into Node-safe `AreaGrid` in `src/game/systems/area.ts` (304 lines) behind `AreaHost` (keeping `buildArea()` order of calls, `enter()`, `ents`/`foes`, `spawnCryptPortal()`/`portalAppearT`, DOM canvas caches, Aurelheim barricades/timed gate, `tileHash()`, `RIM` and `STONE` in `Game`), shrinking `src/game/game.ts` from 2,355 to 2,217 lines (−138; −708 total since before T-006). Added 9 Node tests in `tests/area.test.ts`, logged TD-028 proposal and proposed T-028 (renderer, caches and backdrops). Verified by `check`, `test` (83/83), `build` (separate `aurelheim` chunk preserved), `smoke` (5/5), exact `measure` match (baseline byte-identical from `5274b5d` to HEAD) and live CDP regression steps 2, 4 (illusory wall), 5, 6 (hollow wall), 8, 10 and 12 (with 8 screenshots). Implements D-031; partially pays off TD-001, TD-006 and TD-023 |
| T-028 | Split `game.ts`, step 7: world renderer (caches, backdrops, entities, light and overlays) | 2026-12-08 | Completed T-027 follow-ups (`2ea64ad`, `6406097`, `4cd39c2`: pinned `g.player.grounded = true` in `areaTrace`'s `runBuild()` verified over 20 consecutive exact `measure` runs, tightened hollow-wall strike box and random-group order tests in `tests/area.test.ts`, documented follow-ups and untested paths), added `vw` alias and seeded render trace (`browser.renderTrace`: `7` builds + `75` frames + `5` canvas pixel hashes) to `scripts/measure.ts` + `tests/balance-baseline.json` on untouched code first (`cb7c5e9`) and proved all 20 intentional breaks failed `measure`, then extracted offscreen caches (`tileCache`, `backCache`, `buildCaches()`, `blitCache()`, `tileHash()`, `dropCaches()`), backdrops (`drawOutdoorBackdrop()`, `drawSky()`, `drawCryptBackdrop()`, `drawInteriorBackdrop()`, `groundScreenY()`, `SKY_TOP`, `ceilGrad`/`ceilGradY`, `dropCeilingGradient()`), entity drawing (`drawEnt()`, `ANIMATED`, exported pure `frameKey()`), crypt darkness (`drawDarkness()`, `lights`, `RIM`), dynamic-tile dispatch (`drawDynamicTiles()`), and frame composition/overlays (`render()`, glows, fog, prompt, lazy `vignette`/`hurtVignette`/`makeVignette()`/`dropVignettes()`, wound sting, defeat haze + Aldric eyes, overwhelm flash, fade, echo text and `Images`) into Node-safe `WorldRenderer` in `src/game/systems/render.ts` (850 lines) behind `WorldRendererHost` + `WorldRendererDeps`, keeping `Game.render(alpha = 1)` as a one-line delegate (`this.view.render(alpha);`) and shrinking `src/game/game.ts` from 2,217 to **1,672 lines** (−545; −1,253 total since 2,925 before T-006, meeting M1 criterion 5). Added 9 Node tests in `tests/render.test.ts` and logged TD-029 proposal. Follow-up (`0c249a6`, `66710a0`, `2cafd03`, `515becc`, `9cc4dce`): corrected TD-029's portal strength, torch radius and fog-drift numbers; fixed `renderTrace`'s touch override via `Object.defineProperty` on `g.ui.isTouch` (re-recording only `browser.renderTrace.promptAndVignettes[2]` and proving the `prompt.1` break fails `measure`); added 7 visual threshold/gating tests to `tests/render.test.ts` (92 → 99 tests, every break proved); aligned `TESTING_AND_QA.md` and TD-013 with what `render.test.ts` pins vs trace-only coverage; and confirmed in the browser and logged the Aurelheim `glow.sun`/`glow.crimson` atlas key mismatch as TD-030 (with `src/` untouched since `ab3ce71`). No further `game.ts` splits: remaining `Game` code is tracked by TD-004, TD-005 and T-022. Verified by `check`, `test` (99/99), `build` (separate `aurelheim` chunk preserved), `smoke` (5/5), exact `measure` match, pre/post `loop.perf` render spot-checks well under the 6 ms budget, and live CDP regression steps 2, 4, 5, 6, 7, 10, 11, 13 plus window resize (8 screenshots inspected). Implements D-032; **pays off TD-001** |
