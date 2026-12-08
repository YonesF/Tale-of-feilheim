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
| 1 | T-024 | Split `game.ts`, step 3: pickups and economy | P0 | T-006 (done), T-023 (done); needs owner approval (rule 2) |
| 2 | T-025 | Split `game.ts`, step 4: traps | P0 | T-006 (done), T-023 (done); needs owner approval (rule 2) |
| 3 | T-007 | Fix BUG-001 (panel overflow) | P1 | — |
| 4 | T-008 | Fix BUG-002 (hidden toasts) | P1 | — |
| 5 | T-009 | Pause menu, settings, UI components | P1 | T-003 (done) |
| 6 | T-010 | Gamepad support | P1 | T-009 (focus navigation) |

### T-024 Split `game.ts`, step 3: pickups and economy

- Extract pickup state (`pickups`) and logic (`drop()`, `relicFrom()`, `updatePickups()`, `drawPickups()`, including
  the 40-soul cap, Blessing of Souls multiplier, flask healing via `PlayerCombat.hp` and `PlayerCombat.hurtBox()`, and
  relic pickup collection) out of `Game` into `src/game/systems/pickups.ts`, behind a narrow Node-safe host interface,
  preserving the `SaveManager.markDirty()` debounced write path and the exact `Math.random()` call order.
- **Breakables proposal (TD-023):** urn breaking in `Game.strikeBreakables()` only emits clay debris, sets `e.done`
  and calls `drop()`, so it is the cleanest candidate to move alongside pickups (or a small destructible-props helper)
  while keeping the hollow wall (`hitWall()`) for dynamic area tiles and Aurelheim barricades for `RealmModule`
  (T-022, D-015).
- Add Node unit tests covering soul drop cap, Blessing of Souls multiplier, flask drop chance and heal amount, urn
  drops and relic collection (leaving BUG-005 tracked under T-019 unless separately approved).
- **Done when** `game.ts` has shrunk by the extracted pickup code, `check`, `test`, `build`, `smoke` and `measure` pass
  with an unchanged `tests/balance-baseline.json`, and regression checklist steps 8 and 12 pass.

### T-025 Split `game.ts`, step 4: traps

- Extract trap state (`spikes`, `crumbles`, `safe`, `returning`, `cracked` shake) and logic (`spikePhase()`,
  `updateTraps()`, `bladeHead()`, `pitReturn()`, plus safe-footing capture and trap drawing) out of `Game` into
  `src/game/systems/traps.ts`, behind a narrow Node-safe host interface calling `PlayerCombat` (`vulnerable`,
  `hurtBox()`, `hurtPlayer()`, `hp`, `inv`), with no behaviour change.
- **Breakables proposal (TD-023):** `cracked` / `hitWall()` (hollow wall dynamic tiles, `save.progress.flags.ossuary`
  and `ossuary` unlock) sits next to `cracked.shake` in `updateTraps()` and can either move with dynamic area tiles
  here / in the area-loader extraction, while urns move with pickups (T-024) and Aurelheim barricades move into
  `RealmModule` (T-022, D-015), all reached from `PlayerCombat.resolveBlade()` via `CombatHost.strikeBreakables()`.
- Add Node unit tests covering timed-spike phases, pit-spike safe-footing return (including while invulnerable),
  crumbling-slab collapse and regeneration (including two-tile pairs and player-blocking check) and pendulum blade head
  sweep and hit radius.
- **Done when** `game.ts` has shrunk by the extracted trap code, `check`, `test`, `build`, `smoke` and `measure` pass
  with an unchanged `tests/balance-baseline.json`, and crypt trap traversal (regression checklist steps 6–7) passes.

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
| T-016 | One shared tile-to-cell mapping, used by `buildArea()` and the tests | P2 | TD-006 |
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
