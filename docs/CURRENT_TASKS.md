# Current tasks

The ordered task queue. Work from the top: the first open, approved task whose dependencies are met. Close a task
by marking it done with the date and moving it to the bottom section. Never delete an entry, and never reuse an ID.

**Milestone: M1, Core foundation** ([DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md#m1-core-foundation-phase-1)).
Updated 2026-12-07.

## Waiting on the owner

These decisions shape later work. Their details and recommendations are in
[DECISION_LOG.md](DECISION_LOG.md#open-questions).

| Question | Needed before |
| --- | --- |
| **Q-006** Version control: may git be set up, and with which conventions? | T-001 |
| **D-016** Save v1: approve the new save format (old saves migrate to it) | T-003 |
| **Q-002** Portfolio content: what happens to the CV, portrait, logos and portfolio panels? | M2 hub work |
| **Q-003** Genre position (D-008) · **Q-004** death model (D-009) · **Q-005** number scale (D-010) | M2 design |
| Q-001, Q-007–Q-015 | Listed per milestone in the decision log |

## The next ten tasks

| # | ID | Task | Priority | Depends on |
| ---: | --- | --- | --- | --- |
| 1 | T-001 | Version control | P0 | Q-006 |
| 2 | T-002 | Browser smoke test | P0 | T-001 (preferred) |
| 3 | T-003 | Save v1 | P0 | D-016 (the owner's OK) |
| 4 | T-004 | Balance data tables (no value changes) | P0 | T-002 |
| 5 | T-005 | Foe registry | P0 | T-004 |
| 6 | T-006 | Split `game.ts`, step 1: player controller | P0 | T-002, T-004 |
| 7 | T-007 | Fix BUG-001 (panel overflow) | P1 | — |
| 8 | T-008 | Fix BUG-002 (hidden toasts) | P1 | — |
| 9 | T-009 | Pause menu, settings, UI components | P1 | T-003 (settings storage) |
| 10 | T-010 | Gamepad support | P1 | T-009 (focus navigation) |

### T-001 Version control

- `git init` in the project folder.
- A `.gitattributes` that normalises text to LF, which fixes the CRLF/LF mix (TD-011), and an `.editorconfig`.
- A baseline commit of the current state. `node_modules/` and `dist/` stay ignored; the generated art stays
  committed.
- **Needs the owner's OK** and their conventions: author, commit message language, whether to push to a private
  remote.
- **Done when** `git status` is clean after the baseline commit and `git ls-files --eol` shows LF everywhere.

### T-002 Browser smoke test

- An `npm run smoke` script that starts a headless browser against the dev server or a preview of the build.
- It checks, in order:
  1. The title loads with no console errors.
  2. Begin works, and the loading spinner disappears.
  3. The player moves under injected input (through `window.__game` in dev).
  4. A panel opens and closes.
  5. Esc returns to the title, and Begin works again.
- Prefer no new dependency: drive an installed Chromium or Edge over the DevTools protocol with Node 24's built-in
  WebSocket. If that proves brittle, a dev dependency (Playwright) needs a DECISION_LOG entry.
- **Done when** it passes locally, fails when the game is broken on purpose, and takes under 60 s.

### T-003 Save v1

- `version`, `migrate()` from version 0, a `SaveStore` adapter (localStorage now), a backup of unreadable saves,
  and debounced writes: at most once a second, plus on area change, exit and `visibilitychange`.
- Today's fields map one to one (D-016).
- **Needs the owner's OK:** D-016 changes how saves are stored (CLAUDE.md rule 2).
- **Tests:** fixtures of version 0 saves (empty, partial, full), a corrupted save, and the round trip.
- **Done when** an old save keeps every field. A save that will not parse is backed up and the player sees a notice,
  not a silent reset. Writes per soul are gone.

### T-004 Balance data tables

- Move the values listed in [design/DIFFICULTY_AND_BALANCE.md](design/DIFFICULTY_AND_BALANCE.md#configuration-proposed)
  into `src/game/data/`: player, blade, dash, relics, blessings, foes, drops, boss thresholds. **Every value stays
  the same.**
- Tests pin the values.
- Record harness measurements (run distance per second, jump height, swing timing) before and after.
- **Done when** no literal gameplay value remains in the moved systems, and the before and after measurements are
  identical.

### T-005 Foe registry

- Replace `Game.spawnFoe()`'s `switch` with a registry from kind to `{ def, create }`. The Aurelheim kinds register
  when their bundle loads.
- **Done when** adding a foe touches only its class, its data and one registry line. Tests and the smoke test pass.

### T-006 Split `game.ts`, step 1: player controller

- Extract movement, the jump and dash state, the attack state and the player's animation selection into
  `src/game/systems/player.ts`, behind a narrow interface.
- No behaviour change. It is verified by the tests, the smoke test, regression checklist steps 3, 6 and 7, and
  identical harness measurements.
- **Done when** `game.ts` has shrunk by the extracted code and nothing else changed. The next extractions (combat
  resolution, pickups, traps) are written up as T-0xx tasks.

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
| T-015 | `.editorconfig`, if it does not come with T-001 | P3 | TD-012 |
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

*(nothing yet)*
