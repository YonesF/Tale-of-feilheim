# CLAUDE.md — Tale of Feiliheim

Permanent instructions for every AI development session on this project. Read this file first, every session.
It holds the rules and points to the single source of truth for each topic; the details live in `docs/`.

## Mission

Grow **Tale of Feiliheim**, a 2D pixel-art action-platformer adventure, into a commercial open-world adventure for
Steam: one far larger Feilheim to explore (D-043), and beside it the Hearthwild, sandbox worlds to dig into and build on
(D-145). **Nothing is dug, built, gathered or crafted in the story:** all of that belongs to the Hearthwild alone (D-148).
The existing game is the foundation. Its feel, art direction, ember-and-memory lore and code are kept and extended,
not replaced. Vision and pillars: [docs/PROJECT_VISION.md](docs/PROJECT_VISION.md).

## Where things stand

- **Phase 0 (audit and documentation) was delivered on 2026-12-07. Phase 1 (M1, Core foundation) is underway:**
  T-001 (version control), T-015 (`.editorconfig`), T-002 (browser smoke test), T-003 (Save v1, D-016), T-004 (balance
  data tables, TD-002), T-005 (foe registry, D-025), T-006 (player controller extraction, D-026), T-023 (combat
  resolution extraction, D-027), T-024 (pickups, drops and urns extraction, D-028), T-025 (traps extraction, D-029),
  T-026 (arena and boss flow extraction, D-030), T-027 (area grid and dynamic tiles extraction, D-031), T-028
  (world renderer extraction, D-032; TD-001 paid), T-007 (BUG-001 panel overflow fix, D-033), T-008 (BUG-002 hidden
  toasts), T-009 (pause menu, settings, volume buses and menu components, D-034; TD-031 paid), T-010 (gamepad support,
  D-035), T-011 (seeded gameplay randomness, D-014; TD-018 paid), T-012 (performance baseline, `npm run perf`), T-016
  (shared tile legend in the tests, TD-006 paid), T-019 (BUG-005 fixed: a relic is saved as it appears), T-020 (font
  licences in `public/licenses/`), T-013 (BUG-003 fixed), T-018 (the echo in the pixel font), T-029 (the knight
  barks in the pixel font, TD-036 paid), T-030 (one-way platform tests), T-031 (`KingAldric.bossPhase`, TD-021
  paid), T-032 (the Aurelheim obstacle trace), T-033 (the interaction trace), T-034 (the hurt pose on the hit
  frame, TD-022 paid), T-035 (tests for `drawEnt()`'s animation), T-036 (tests for the entity glows), T-037
  (a test that reduced motion reaches every system that draws), T-038 (tests for the crypt moon and the interior
  backdrop), T-039 (tests for the tiles `buildCaches()` picks), T-040 (tests for the crypt's back wall), T-041
  (tests for Aurelheim's tiles, posts and shading), T-042 (the art build's time, measured), T-043 (Aurelheim's sky,
  mountains, soil and walls repainted), T-044 (classes and the wanderer's look, D-036), T-045 (the
  "Start your adventure" screen), T-047 (the main menu, D-037), T-046 (capes bought with souls, D-038), T-048
  (a skill for each class, D-039), T-049 (Aurelheim's characters, effects and props repainted, D-040), T-050 (Aurelheim's backdrops repainted, D-041), T-051 ("Start your adventure" redrawn in pixels, D-042), T-052 (the open-world direction recorded, D-043–D-045), T-053 (the vertical camera and taller areas, D-046; TD-019 paid), T-061 (a player-experience audit) and T-054 (the tile world painted in chunks, D-047), T-055 (digging, placing and crafting in the Old Well, D-048) T-056 (Save v2: the terrain, the bag and the forage kept, D-049) T-065 (the item catalogue: 530 items with 16 × 16 icons painted by code, 5 of them live, D-050), T-063 (crafting v2: a workbench, a furnace and an anvil set down as tiles, ores by pick power, bars and bricks; 29 items live) and T-059 (the world painter: the Old Well grown into the 512 × 192 Undercroft, D-051; the calls made in T-063 and T-059 are D-052, for the owner to confirm) and T-075 (XP, levels and Save v3: step A of the skill tree, D-058) are done; remaining open questions in
  [docs/DECISION_LOG.md](docs/DECISION_LOG.md) are waiting for the owner's answers.
- Live status: [docs/DEVELOPMENT_STATUS.md](docs/DEVELOPMENT_STATUS.md). What to do next: [docs/CURRENT_TASKS.md](docs/CURRENT_TASKS.md).
- **Version control is active (D-023):** local git repository on `main` (no remote yet), `.gitattributes` enforcing LF
  in the index and marking binary files. Follow [docs/CODING_STANDARDS.md](docs/CODING_STANDARDS.md#commits-implemented-d-023)
  and rule 10 below.

## Start of every session

1. Read this file, then [docs/INDEX.md](docs/INDEX.md).
2. Read [docs/DEVELOPMENT_STATUS.md](docs/DEVELOPMENT_STATUS.md) and [docs/CURRENT_TASKS.md](docs/CURRENT_TASKS.md).
3. Check the current milestone in [docs/DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md).
4. Load the system docs the task touches; INDEX.md says which doc owns which system.
5. Read the affected source before changing it. List dependencies and risks
   ([docs/SYSTEM_DEPENDENCIES.md](docs/SYSTEM_DEPENDENCIES.md)).
6. Continue from the highest-priority **approved** task unless the owner says otherwise. Do not re-plan the project
   from scratch. Change the plan only through DECISION_LOG.md.

## Non-negotiable rules

1. **Preserve what works.** Do not remove, replace or rebuild a working system, asset or piece of content without a
   recorded reason. Never delete assets.
2. **Ask before big changes.** Get the owner's approval before changing the game's identity, core gameplay,
   architecture, save compatibility, technology stack or design direction. Record the decision as a `D-###` entry in
   DECISION_LOG.md. Smaller decisions within the documented rules need no approval; record the notable ones anyway.
3. **Never present plans as facts.** Every doc marks its claims with the status tags below. Never call a feature
   done, tested or verified unless that was actually done; say what was run.
4. **Keep changes narrow.** Change what the task names. Write other improvements you notice into
   CURRENT_TASKS.md or TECHNICAL_DEBT.md as proposals instead of doing them on the side.
5. **Keep saves working.** A player's progress must survive every update. The adventure save is versioned (`SaveV3` in
   `src/game/systems/save.ts`, D-016, D-049, D-058). Any change to the save shape needs a version bump, a migration step in
   `migrate()` and tests ([docs/TECHNICAL_ARCHITECTURE.md](docs/TECHNICAL_ARCHITECTURE.md#persistence)).
6. **Data-driven gameplay.** Gameplay balance numbers live in typed, deep-frozen, unit-commented tables under
   `src/game/data/` (T-004, R-D3), never as inline literals in logic. Keep `src/game/data/aurelheim.ts` imported only
   from `src/game/aurelheim/*` so Aurelheim stays lazy-loaded.
7. **No new runtime dependency** without a DECISION_LOG entry. The game has none today; the dev tools are
   TypeScript, Vite and @types/node.
8. **Generated files are outputs.** `public/art/*.png` and `src/generated/*.ts` come from `npm run art`. To change
   them, edit the painters in `scripts/art/`.
9. **Platform work waits for its milestone.** Steamworks, the desktop wrapper and store work belong to Phase 9 (the
   packaging spike to M3). See [docs/production/STEAM_RELEASE_CHECKLIST.md](docs/production/STEAM_RELEASE_CHECKLIST.md).
10. **Commit and push only when the owner asks.**
11. **Silence in shared previews.** Before playtesting in a browser pane the owner can hear, set
    `localStorage['yf:sound'] = 'off'`. It stops new sounds at once (`soundEnabled()`), but wind that is already
    playing goes on until the next area change, so set it before Begin. On the next load it becomes master volume `0`
    in `yf:settings` (D-034).

## Status tags (used in every doc)

| Tag | Meaning |
| --- | --- |
| `[IMPLEMENTED]` | In the code today and checked against it |
| `[PARTIAL]` | Exists but incomplete; the gap is stated |
| `[APPROVED]` | Decided by the owner, not built yet |
| `[PROPOSED]` | A recommendation waiting for the owner's approval |
| `[OPEN]` | An unresolved question (`Q-###` in DECISION_LOG.md) |
| `[LIMITATION]` | A known constraint of the current code or platform |
| `[VALIDATE]` | An assumption to check by test, profiling or playtest |

The owner's directive (the Steam goal, the design pillars, the phase structure, P0–P4, the Definition of Done) counts
as approved. The design proposals in these docs do not, until the owner approves them.

## Architecture at a glance

TypeScript on a plain Canvas 2D, built by Vite. The game has no runtime dependencies; the art is painted by scripts
and the sound is synthesised with WebAudio. Full picture: [docs/TECHNICAL_ARCHITECTURE.md](docs/TECHNICAL_ARCHITECTURE.md).

| Path | What it is |
| --- | --- |
| `index.html`, `src/main.ts` | Title screen, the stage the game mounts into, achievement toasts |
| `src/game/index.ts` | `startAdventure()`: loads the art, creates the `Game`, returns its teardown |
| `src/game/game.ts` | `Game`: loop, simulation orchestration, camera, `buildArea()`/`enter()`, Aldric/Aurelheim glue, UI/gamepad glue (1,789 lines; TD-001 paid) |
| `src/game/engine/` | Fixed-step loop, input, renderer, particles (`core.ts`); gamepad reading (`gamepad.ts`); seeded gameplay randomness (`rng.ts`); tile physics (`physics.ts`); hitstop and shake (`feel.ts`); lighting (`light.ts`); the view's scale and zoom (`view.ts`, T-147); the keyboard layout (`keybinds.ts`) |
| `src/game/data/` | Typed, deep-frozen balance tables: `player.ts`, `relics.ts`, `drops.ts`, `feilheim.ts`, `aurelheim.ts` (lazy-loaded), `freeze.ts`; the item catalogue `catalogue.ts` with `items-rare.ts` and `items-misc.ts` (T-065); armour and sets (`armor.ts`, `set-boons.ts`), the later abilities (`casts.ts`) and the realms (`vesper.ts`, `stjernheim.ts`) |
| `src/game/world/` | Areas as data: `areas.ts` (kingdom and interiors), `crypt.ts` (the Hollow Crypt), `paint.ts` (the world painter the East Road uses, T-059), `vesper.ts` (Vesperfen, Realm II), `stjernheim.ts` (Realm III), the East Road's land (`wilds.ts`), its ruins (`ruins.ts`) and dungeons (`delves.ts`) built from text pieces (`stamps.ts`, T-142), the waystones' painter (`waystone-art.ts`, T-144), the Colosseum (`colosseum.ts`, `colosseum-art.ts`, T-146), their painters, and the effect sheets baked by `scripts/bake-*.mjs`, `types.ts` |
| `src/game/combat/` | `FoeRegistry` (`registry.ts`), the `Foe` base class, Feilheim foes and `FEILHEIM_FOES` (`foes.ts`), Vesperfen (`vesper.ts`), Stjernheim (`stars.ts`, `sorenna.ts`), the East Road (`road.ts`, `dreads.ts`) and the Far Road's bosses (`horrors.ts`, T-138), the wretches and wardens of the road and its delves (`wretches.ts`, T-142), the Colosseum's vermin (`vermin.ts`, T-146), the bosses' run (`sprint.ts`, T-150), their abilities (`arts.ts` the engine, `kits.ts` each boss's own, T-151), each boss's bane (`bane.ts` the contract, `banes/<kind>.ts` one each, T-165), hit boxes and the `World` API (`types.ts`) |
| `src/game/aurelheim/` | Realm IV, loaded lazily: world, foes (`+ AURELHEIM_FOES`), King Aldric, render, music |
| `src/game/net/` | Playing together (T-143, T-180), in the desktop game and dev builds: finding each other (`webrtc.ts`), rooms (`room.ts`), what the games of a story share (`together.ts`), foes as messages (`pack.ts`), drawing the others (`others.ts`), a guest's save (`guest.ts`), names, the list of friends and the invitation in both modes (`company.ts`), the title panel (`lobby.ts`). The Hearthwild's own part is `src/game/hearth/net/` |
| `src/game/systems/` | Player controller (`player.ts`), combat resolution (`combat.ts`), pickups, drops and urns (`pickups.ts`), level traps (`traps.ts`), arena and Guardian boss flow (`arena.ts`), the cursed stones' ordeals (`ordeals.ts`, T-142), the Colosseum's bouts (`colosseum.ts`, T-146) and cards (`boons.ts`, `boon-ui.ts`, T-148), area grid and dynamic tiles (`area.ts`), world renderer (`render.ts`), DOM UI (`ui.ts`), HUD (`hud.ts`), panels, map and help (`panels.ts`), control names in prompts (`prompts.ts`), menu components (`widgets.ts`), pause menu and settings views (`pause.ts`), the equipment screen (`equipment.ts`, T-179), Save v3 (`save.ts`), XP, levels and skill points (`growth.ts`, T-075) |
| `src/scripts/` | Player settings (`settings.ts`), display settings: the resolution frame and fullscreen (`display.ts`, T-083), sound effects and volume buses (`sound.ts`), achievements, the `yf:` storage wrapper |
| `src/content/` | Text the town's panels show (portfolio content; the panels become services, D-045) |
| `scripts/` | Art painters (`art/`), PNG & CDP helpers (`lib/`), `build-art.ts`, `smoke.ts`, `measure.ts`, `perf.ts` |
| `tests/` | Node test runner tests for combat fairness, physics, geometry, balance tables (`balance.test.ts` + `balance-baseline.json`), foe registry (`foe-registry.test.ts`), player controller (`player.test.ts`), combat resolution (`combat.test.ts`), pickups/loot (`pickups.test.ts`), traps (`traps.test.ts`), arena/boss flow (`arena.test.ts`), area grid (`area.test.ts`), world renderer (`render.test.ts`), player settings (`settings.test.ts`), display settings (`display.test.ts`), gamepad input (`gamepad.test.ts`), control prompts (`prompts.test.ts`), seeded RNG (`rng.test.ts`), font licences (`licenses.test.ts`), that the story builds nothing (`story-unbuilt.test.ts`), Save v3 (`save.test.ts`) and XP and levels (`growth.test.ts`) |

## Commands

```sh
npm run dev      # paints the art, serves http://localhost:5173
npm run check    # tsc, strict
npm test         # node --test, needs Node 24 (native TypeScript)
npm run smoke    # headless Chromium/Edge smoke test over CDP (needs Node 24)
npm run online-smoke    # four connected games walk the story together (T-143, T-180); alone, about 1.5 minutes
npm run online-courts   # three stand before every realm's boss (about 4 minutes)
npm run online-hearth   # three in one Hearthwild: dig, build, trade, sleep, leave and return (-- --slow: over a poor line)
npm run online-nights   # three in one Hearthwild: the Tide, a keeper, neighbours, a lift, a sealed room (-- --slow)
npm run desktop:online  # two copies of the local desktop game meet through the public services
npm run measure  # verifies gameplay balance measurements against tests/balance-baseline.json
npm run perf     # performance benchmark: the five scenes at 1× and 4× CPU (about 6 minutes)
npm run build    # paints the art, builds dist/ with relative paths
npm run art      # repaints public/art and src/generated only
```

## How to build a feature

Use [docs/templates/FEATURE_TEMPLATE.md](docs/templates/FEATURE_TEMPLATE.md) for anything bigger than a bug fix.

1. Understand the existing system: its doc and its code.
2. State the intended improvement and its acceptance criteria.
3. List dependencies and risks.
4. Plan the steps. Big changes go to the owner first (rule 2).
5. Implement in small, behaviour-preserving steps.
6. Verify the integration and test for regressions (below).
7. Review the performance cost ([docs/production/PERFORMANCE_STANDARDS.md](docs/production/PERFORMANCE_STANDARDS.md)).
8. Update the docs (below).
9. Name the next logical task in CURRENT_TASKS.md.

## Testing requirements

- Every change must pass `npm run check`, `npm test`, `npm run build` and `npm run smoke`.
- Gameplay logic that can run in Node (physics, foes, areas, data) gets a test in `tests/`. Existing tests encode
  the fairness rules and must keep passing.
- Anything players see or hear also gets a playtest in the running game. Follow
  [docs/production/TESTING_AND_QA.md](docs/production/TESTING_AND_QA.md), which covers the regression checklist and
  the `window.__game` harness (dev builds only).
- Report exactly what was run and what was not.

## Documentation updates (part of every change)

- The system's own doc, the single source of truth named in INDEX.md.
- DEVELOPMENT_STATUS.md, CURRENT_TASKS.md and CHANGELOG.md.
- DECISION_LOG.md when a decision was made; TECHNICAL_DEBT.md when debt was added or paid off.
- A doc that no longer matches the code is a bug. Fix it in the same change.

## Scope management

Priorities: **P0** critical foundation · **P1** core gameplay · **P2** important expansion · **P3** polish and optional
· **P4** long-term ambitions. P2–P4 work never delays an open P0 or P1 task in the current milestone. One polished
realm beats several unfinished ones, so build and prove a system before mass-producing content. Record every scope
change in DECISION_LOG.md.

## Definition of Done

A task is done only when all of these hold:

- [ ] It is implemented and integrated with the existing systems.
- [ ] It follows [docs/CORE_DESIGN_RULES.md](docs/CORE_DESIGN_RULES.md) and [docs/CODING_STANDARDS.md](docs/CODING_STANDARDS.md).
- [ ] Existing features still work: the regression checklist was run.
- [ ] The relevant edge cases are handled: death mid-action, area transitions, a panel open, reloads, old saves.
- [ ] `check`, `test`, `build` and `smoke` pass; new logic has tests where practical.
- [ ] It meets the performance budget.
- [ ] It has no known critical bugs. Known limitations are written down.
- [ ] Its docs, status and changelog are updated, and its acceptance criteria are met.
