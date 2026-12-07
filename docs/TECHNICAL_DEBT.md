# Technical debt and architectural risks

The register of known debt (`TD-###`) and the risks it creates. Bugs (wrong behaviour) are listed in
[DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md#known-bugs), not here. Add an entry whenever a change knowingly
leaves debt behind; close it with the date and the task that paid it off.

Priorities follow the roadmap: **P0** critical foundation · **P1** core gameplay · **P2** important expansion ·
**P3** polish · **P4** long-term.

## Register

| ID | Debt | Where | Impact | Plan | Priority | Status |
| --- | --- | --- | --- | --- | --- | --- |
| TD-001 | **Monolithic `Game` class** (2930 lines). It mixes player control, combat resolution, pickups, traps, arenas, the Aurelheim systems and the defeat sequence, rendering and UI glue | `src/game/game.ts` | Every new system grows it. High risk of regressions and merge pain; hard to test in Node | Extract systems one at a time behind narrow interfaces, behaviour unchanged, each step verified by the tests and the smoke test. Order: player controller → combat resolution → pickups → traps → arena and boss flow → area loader → renderer | P0 | Open (T-006 is the first step) |
| TD-002 | **Gameplay numbers scattered:** `PHYS`, blade and dash timings, relic and blessing effects as inline ternaries, foe HP, damage and drops in constructors, boss thresholds in `aldric.ts` | `game.ts`, `engine/physics.ts`, `combat/foes.ts`, `aurelheim/*.ts` | Breaks R-D3. Tuning means hunting through logic, and modifiers cannot apply consistently | Move them to `src/game/data/` without changing values; tests pin the values | P0 | Open (T-004) |
| TD-003 | **Fragile save:** no version and no backup; a JSON parse failure silently resets to empty and is overwritten on the next write; the whole save is written on **every soul** picked up | `Game.writeSave()`, `Game.updatePickups()`, `scripts/storage.ts` | Can lose players' progress (breaks R-X1). Storage writes inside the frame loop | Save v1 with migrations, a storage adapter, a backup of unreadable saves, debounced writes | P0 | Open (T-003) |
| TD-004 | **Switch-based content:** `spawnFoe()` switches on `FoeKind`; interactions are `if` chains on entity kind; `AreaId` and `FoeKind` are closed unions | `game.ts`, `world/types.ts` | Every enemy, area or interactable means editing the core | A foe registry (T-005), then entity-kind handlers, then area registration through realm modules | P0/P1 | Open |
| TD-005 | **Realm-specific state in the core:** about 15 Aurelheim fields and the `updateAurelheimSystems()`, `blockByBoss()` and defeat-sequence code live in `Game` | `game.ts` | Realm III would add another layer to `Game` | A `RealmModule` interface (D-015) owning its state, update and render hooks | P1 | Open |
| TD-006 | **Tile legend duplicated:** the tests copy the tile-to-cell mapping (`'#BFXG'`, `'=C'`) instead of sharing it with `buildArea()` | `tests/adventure.test.ts`, `game.ts` | A new solid tile can pass the tests and fail in the game, or the other way round | Export one `cellOf(ch, theme)` used by both | P2 | Open |
| TD-007 | **Inline strings:** all dialogue, titles, hints and UI text are literals in TypeScript and template HTML | everywhere | Not ready for localisation (a Steam requirement in the directive) | String tables for new text first, then migrate the existing text | P2 | Open |
| TD-008 | **Portfolio coupling in code:** `PanelRequest` kinds are portfolio sections; `PORTFOLIO_URL`; `content/` is portfolio data; comments mention the portfolio; the HUD kicker reads "Adventure Mode" | `systems/panels.ts`, `world/types.ts`, `lib/url.ts`, `content/` | Blocks the commercial hub (Q-002). Easy to break the kingdom's layout (see SYSTEM_DEPENDENCIES) | Decide Q-002, then replace the panels with game services in M2 | P1 | Waiting for Q-002 |
| TD-009 | **Copied base styles:** `base.css` holds 609 lines excerpted from the portfolio's global stylesheet; not every rule is used | `src/styles/base.css` | Dead CSS and unclear ownership of styles | A usage scan, then prune; move game-only rules into `game.css` | P3 | Open |
| TD-010 | **HTML-string UI:** panels are template strings set with `innerHTML`; no component or focus model beyond `trapFocus()` | `systems/panels.ts`, `systems/ui.ts` | Fine for read-only panels; not enough for an inventory, shops or settings usable with a controller | Small DOM components (list, grid, tabs, focus navigation) built with the pause menu | P1 | Open (T-009) |
| TD-011 | **No version control and mixed line endings:** files copied from the portfolio have CRLF endings, new files have LF; no `.gitattributes` | project root | No history and no undo; noisy diffs once git starts | `git init`, `.gitattributes` with LF normalisation, a baseline commit | P0 | Open (T-001, needs the owner's OK) |
| TD-012 | **No lint, format or editor config** | project root | Style drifts as more people and sessions contribute | Add `.editorconfig` now. A formatter is a new dev dependency, so it needs a decision first | P3 | Open |
| TD-013 | **Test gaps:** 15 Node tests cover combat fairness, physics and geometry. There are no tests for saves, progression, UI, loading or the kingdom area, and no browser test | `tests/` | Refactors and UI work can break the game silently | A browser smoke test (T-002) and save tests (T-003); grow coverage with each system | P0 | Open |
| TD-014 | **Dead portfolio code:** `initAchievementsUI()` and `wireDialog()` in `scripts/achievements.ts`, and `initSoundToggles()` in `scripts/sound.ts`, are never called in this build | `src/scripts/` | Confusing; looks like a working achievements list exists | Remove, or reuse when the achievements screen is built | P3 | Open |
| TD-015 | **Art is repainted on every `dev` and `build`;** the time taken is unmeasured | `package.json` scripts | Start-up slows as the art grows `[VALIDATE]` | Measure; skip the repaint when the painter sources are unchanged | P3 | Open |
| TD-016 | **Relic effects as string checks:** `has('bloodstone') ? 2 : 1`, `has('wanderers-grace')`, `has('phantom-sigil')` inside the logic | `game.ts` | No general modifier system; equipment and blessings cannot stack or compose | An item and effect model where relics become items with modifiers | P1 | Open |
| TD-017 | **Hard-coded map entries:** `openMap()` lists landmarks and rooms with portfolio labels, separately from the areas' `landmarks` | `Game.openMap()` | Two sources for the same places; they drift apart | Build the map from area data | P2 | Open |
| TD-018 | **No seeded randomness:** `Math.random()` drives spawn groups, blessings, relic order, drops and foe phases | `game.ts`, foes | Descents cannot be reproduced, shared or tested deterministically | A seeded RNG injected through the `World` API and the systems (D-014) | P1 | Open |
| TD-019 | **One-screen-tall areas:** 15 rows; the camera's y is fixed per area | `game.ts` (`camY()`, `resize()`) | No vertical exploration (shafts, towers, deep dungeons). This is a level design limit, not a bug | Decide Q-008. If approved, add a vertical camera with dead zones and allow taller areas | P2 | Waiting for Q-008 |
| TD-020 | **World data depends on the build tool:** `areas.ts` imports portfolio content that reads `import.meta.env`, so Node can load the kingdom only with a shim | `world/areas.ts`, `content/journey.ts`, `lib/url.ts` | The kingdom cannot be tested like the crypt | Resolved by Q-002/TD-008. Until then, keep new world data free of build-tool imports | P2 | Open |

## Architectural risks

| Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- |
| A refactor of `game.ts` changes the game's feel without anyone noticing | Medium | High | Extract without changing behaviour. Pin the timing values in tests (T-004). Smoke test plus a playtest checklist before and after each step |
| A save format change wipes progress | Medium | High | T-003 before any new saved state. Migration tests for every version |
| Content volume outgrows code-painted art (painting every sprite in TypeScript is slow) | High | Medium | Q-012: also allow hand-made PNG sheets through the existing PNG decoder, under the same palette rules |
| Canvas 2D performance on the Steam Deck and low-end PCs | Unknown | High | Measure in M1 (`loop.perf`), set budgets, run the desktop spike in M3 |
| The desktop wrapper or Steamworks bridge turns out to be a poor fit late in development | Low–medium | High | Packaging spike in M3. Keep platform code behind adapters (storage, achievements) |
| Portfolio content and trademarks reach a commercial build | Medium | High (legal) | Q-002 before M2. The release checklist blocks on it |
| The code was published under an open licence in the portfolio repository | Unknown | Medium (IP) | Q-014: `[VALIDATE]` whether that repository is public and what its licence covers; give this project an explicit licence |
| Scope creep: too many systems before the loop is proven | High | High | Gate M3+ on M2's playtest results; P2–P4 never delay P0/P1 |
