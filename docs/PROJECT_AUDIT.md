# Project audit — 2026-12-07

A dated snapshot of the repository at the start of the project. It is **not updated** as work goes on; the live
state lives in [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md). Where a later doc and this one disagree, the later
doc describes the newer state.

## Scope and method

- **Inspected:** every file under `src/`, `scripts/` and `tests/`, plus `index.html`, `package.json`,
  `tsconfig.json` and `vite.config.ts`. The area contents below were counted by loading the real world modules in
  Node, not estimated.
- **Checks run on 2026-12-07,** in the session that extracted the game:
  - `npm run check` was clean and `npm test` passed 15 of 15 tests. `npm run build` succeeded, and the built game
    also ran from a subfolder. The production build does not expose `window.__game`.
  - A browser playtest of the dev server covered:
    - the title screen and Begin;
    - running (88 px) and jumping (42 px);
    - striking a skeleton (3 → 2 HP);
    - the content panels, whose 19 media files all loaded;
    - the portfolio links;
    - the three ways out (HUD button, map, Esc), restarting, and the lazy load of the Aurelheim code and art.
- **Not done here:**
  - a full playthrough of the crypt, the Guardian or Aurelheim in this standalone build (the unit tests cover their
    rules, and the portfolio project playtested them before the extraction);
  - touch devices, Firefox and Safari;
  - performance profiling;
  - measuring how long a playthrough takes.

## Project facts

| Item | Fact |
| --- | --- |
| Origin | Extracted on 2026-12-07 from the developer portfolio (`YonesF/Portfolio`, branch `redesign-dark-fantasy`, commit `e6b192b`), where it was "Adventure Mode". The two copies do not sync |
| Version control | **None.** The folder is not a git repository (Q-006) |
| Stack | TypeScript 6 (strict), Canvas 2D, DOM for UI panels, WebAudio, Vite 8; Node 24 runs the art scripts and the tests |
| Runtime dependencies | None |
| Dev dependencies | `typescript`, `vite`, `@types/node` |
| Build | `dist/` with relative paths, runs from any folder on a static server |
| Saves | Browser `localStorage`, keys prefixed `yf:` |

### Code size

| Path | Lines | Notes |
| --- | ---: | --- |
| `src/game/game.ts` | 2930 | The `Game` class: nearly all gameplay and rendering |
| `src/game/aurelheim/` | 2417 | Realm II: world, 4 foes, King Aldric, render, music |
| `src/game/combat/` | 776 | `Foe` base class, skeleton, crow, Guardian, dummy |
| `src/game/engine/` | 671 | Loop, input, renderer, particles, physics, feel, light |
| `src/game/systems/` | 689 | DOM UI, HUD, panels |
| `src/game/world/` | 660 | Kingdom, interiors, crypt, types |
| `src/game/game.css` | 874 | Game UI styles |
| `src/content/` | 876 | Portfolio text the panels show |
| `src/scripts/` | 501 | Sound, achievements, storage |
| `src/styles/` | 763 | Tokens, fonts, base styles copied from the portfolio |
| `scripts/` | 7714 | Procedural art: painters, PNG encoder and decoder |
| `tests/` | 517 | 15 tests |

## Architecture summary

`src/main.ts` shows the title screen and its main menu (T-047). **Continue**, or the creator's Begin, calls
`startAdventure()` in `src/game/index.ts`, which loads six
images and creates a `Game`. `Game` owns a fixed-step `Loop` (1/60 s, up to 5 catch-up steps, render interpolation)
and the input, renderer, particles, lighting, HUD and DOM UI. Areas are data (`AreaDef`: ASCII tile rows plus entity
lists) that `Game.buildArea()` turns into a physics grid, entities, foes and render caches. Foes subclass `Foe` and
talk to the game through a narrow `World` interface. Realm II loads lazily as a bundle
(`loadAurelheimBundle()`); its state and its update and render code still sit inside `Game`.
Full detail: [TECHNICAL_ARCHITECTURE.md](TECHNICAL_ARCHITECTURE.md).

## Systems inventory

| System | Status | Where | Notes |
| --- | --- | --- | --- |
| Game loop | `[IMPLEMENTED]` | `engine/core.ts` `Loop` | Fixed 1/60 step, frame clamp, interpolation, rolling perf stats |
| Keyboard input | `[IMPLEMENTED]` | `engine/core.ts` `Input` | 11 actions with a fixed key map. No remapping |
| Touch input | `[IMPLEMENTED]` `[VALIDATE]` | `systems/ui.ts` | On-screen buttons for coarse pointers; not tested on a device in this build |
| Gamepad | **missing** | — | — |
| Renderer | `[IMPLEMENTED]` | `engine/core.ts` `Renderer` | Integer scaling, target height 216 px (230 portrait), width ≤ 560, atlas frames, tints |
| Physics | `[IMPLEMENTED]` | `engine/physics.ts` | Tile collision (solid, one-way), coyote time, jump buffer, variable jump |
| Camera | `[PARTIAL]` `[LIMITATION]` | `game.ts` | Horizontal follow with look-ahead. Fixed height per area: no vertical scrolling, so areas are 15 rows tall |
| Game feel | `[IMPLEMENTED]` | `engine/feel.ts` | Hitstop, trauma shake (off under reduced motion), slow motion |
| Lighting | `[IMPLEMENTED]` | `engine/light.ts` | Dithered darkness with lights and lit ledges (the crypt) |
| Particles | `[IMPLEMENTED]` | `engine/core.ts` `Particles` | Pooled: 140 on low-end devices or reduced motion, else 320 |
| Areas and entities | `[IMPLEMENTED]` | `world/*.ts`, `game.ts` | 6 areas, 26 entity kinds, doors, spawns, random spawn groups, arenas |
| Dialogue | `[IMPLEMENTED]` | `systems/ui.ts` `say()` | Speaker and lines, advance or skip. No branching or choices |
| Panels | `[IMPLEMENTED]` | `systems/panels.ts` | HTML panels over the paused game: content, map, help |
| Map and fast travel | `[IMPLEMENTED]` | `game.ts` `openMap()`, `src/game/worldmap/` (T-091) | An illustrated world map with the places found as markers; its card travels to any kingdom landmark or room, and to the portals once their bosses are beaten. "Nothing is locked" |
| Minimap | `[IMPLEMENTED]` | `systems/ui.ts` | Outdoor areas: landmarks and player marker |
| HUD | `[IMPLEMENTED]` | `systems/hud.ts` | Hearts (ward heart in pale gold), souls, relics, boss bar in three styles |
| Player combat | `[IMPLEMENTED]` | `game.ts` | Two-swing blade chain, dash with a shield, air dash, i-frames, knockback ([design/COMBAT_SYSTEM.md](design/COMBAT_SYSTEM.md)) |
| Foes | `[IMPLEMENTED]` | `combat/foes.ts`, `aurelheim/foes.ts` | 6 regular foes and a training dummy ([design/ENEMY_DESIGN.md](design/ENEMY_DESIGN.md)) |
| Bosses | `[IMPLEMENTED]` | `combat/foes.ts` `Guardian`, `aurelheim/aldric.ts` | 2 bosses with phases and arenas ([design/BOSS_DESIGN.md](design/BOSS_DESIGN.md)) |
| Traps | `[IMPLEMENTED]` | `game.ts` `updateTraps()` | Spikes, timed spikes, crumbling slabs, a pendulum blade, a breakable wall, barricades, a pressure-plate gate |
| Pickups | `[IMPLEMENTED]` | `game.ts` `updatePickups()` | Souls (magnetised), ember flasks (+2 HP), relics |
| Checkpoints and death | `[IMPLEMENTED]` | `game.ts` `rest()`, `die()` | Shrines heal and set the respawn point. Death respawns there after 2.3 s |
| Relics | `[IMPLEMENTED]` | `game.ts` `RELICS` | 4 permanent passive upgrades |
| Blessings | `[IMPLEMENTED]` | `game.ts` `BLESSINGS` | 1 of 3 per crypt descent, chosen at random |
| Saving | `[PARTIAL]` | `game.ts` `writeSave()`, `scripts/storage.ts` | One unversioned JSON save in localStorage, written on every change ([TECHNICAL_ARCHITECTURE.md](TECHNICAL_ARCHITECTURE.md#persistence)) |
| Achievements | `[PARTIAL]` | `scripts/achievements.ts`, `content/achievements.ts` | 15 defined, 12 reachable. Toasts render behind the game (BUG-002). No list view |
| Sound effects | `[IMPLEMENTED]` | `scripts/sound.ts` | 42 synthesised effects (one, `blade`, is never played), ambient wind, one on/off toggle |
| Music | `[PARTIAL]` | `aurelheim/audio.ts` | Procedural mood music in Aurelheim only. Feilheim and the crypt have none |
| Title screen | `[IMPLEMENTED]` | `index.html`, `src/main.ts`, `src/game/systems/title.ts` | Main menu (Continue, New game, Settings, Credits; T-047), load error message, return to title |
| Pause menu, settings | **missing** | — | Panels pause the game, but there is no pause menu and the sound toggle is the only setting |
| Art pipeline | `[IMPLEMENTED]` | `scripts/` | Procedural painters → PNG atlases and typed frame maps, byte-identical on every run |
| Tests | `[PARTIAL]` | `tests/` | 15 Node tests on combat fairness, physics and level geometry. No browser, save or UI tests |

## Content inventory

### Areas (all 15 tiles tall, 16 px tiles)

| Area | In-game name | Width | Contents |
| --- | --- | ---: | --- |
| `kingdom` | The Awakening Grounds ("Home"), outdoor | 200 | The town of Feilheim (4 façades, 4 doors), the Old Wanderer and the Blacksmith, a talking crow, 2 chests (`secret`, and `hill` with the CV), 9 milestones along the Forgotten Road, the Bonfire, 3 signposts, a training dummy, an illusory wall, 8 landmarks |
| `hall` | The Hall of Memories ("About me") | 29 | A memory wisp, a portrait (About panel), 4 trophy pedestals |
| `library` | The Ancient Library ("Skills") | 30 | The Archivist, 6 lecterns (skill branches) |
| `guild` | The Guild Hall ("Projects") | 26 | The Guild Master, a quest board, 2 trophy pedestals |
| `crypt` | The Hollow Crypt ("An optional descent") | 160 | 7 regions, darkness 0.66. Contents: <ul><li>3 shrines, 5 lore tablets, 8 urns</li><li>10 foe placements (6 skeletons, 3 crows, the Guardian); random spawn groups pick which appear on each descent</li><li>3 relic chests</li><li>traps: spikes, timed spikes, crumbling slabs, a pendulum blade, and a cracked wall to a hidden ossuary</li><li>an ember flask, the boss arena with portcullises, and the golden memory portal (after the Guardian)</li></ul> |
| `aurelheim` | Realm II — Aurelheim, outdoor | 300 | 5 regions, 5 shrines, 8 lore tablets, 1 lore chest. 13 foes: 6 Royal Swordsmen, 2 Royal Sentinels, 3 Dawn Archers, a Gilded Champion and King Aldric. Also 2 breakable barricades, a pressure-plate timed gate, 2 ember flasks and the Sunlit Court arena |

### Characters and interactables

- **Speaking characters:** the Old Wanderer, the Blacksmith, the Crow, the Memory wisp, the Archivist and the Guild
  Master. All of them sit in Feilheim and present portfolio content or hints. Aurelheim has no NPCs; it tells its
  story through tablets, barks and the boss.
- **Lore:** 5 crypt tablets (the Ember Order), 8 Aurelheim tablets (Aldric's decrees, the resistance, the wanderer's
  past), 1 Aurelheim chest (the wanderer's sun-medallion).
- **Relics (4):** Emberheart, Phantom Sigil, Bloodstone and Wanderer's Grace. They come from the 3 relic chests and
  the Guardian; each source grants one relic you lack, chosen at random.
- **Achievements:** 15 defined. `cartographer`, `eclipse` and `old-words` belong to the portfolio website and cannot
  be earned in this build (Q-013).

## Progression and economy

| Element | State |
| --- | --- |
| Health | 5 hearts, +1 with Emberheart. A Blessing of Embers adds a ward heart that is lost first |
| Damage | The blade deals 1, or 2 with Bloodstone |
| Souls | Dropped by foes, magnetised to the player and saved on pickup. **There is nothing to spend them on** |
| Relics | The only permanent progression (4 passives) |
| Blessings | A temporary boon chosen at random at the first crypt shrine, kept until you leave the crypt |
| Missing | Experience, levels, attributes, skills, equipment, inventory, merchants, crafting, quests (the Guild's "quests" are portfolio case studies), difficulty options |

## Art, UI and audio

- **Art** `[IMPLEMENTED]`:
  - All pixel art is painted by TypeScript (`scripts/art/`). The hero is 20×24 px on 16 px tiles.
  - Two palettes: the moonlit kingdom and crypt (abyss, stone, gold, blood, mystic, ember, parchment) and sunlit
    Aurelheim (ivory, gold, emerald, with crimson corruption).
  - Parallax skies, dithered lantern light and animated props.
  - Details: [production/ART_DIRECTION.md](production/ART_DIRECTION.md).
- **UI** `[IMPLEMENTED]`:
  - DOM over the canvas: stone and gold frames, the pixel fonts Jersey 10 and Pixel Operator, Alegreya Sans for body
    text.
  - Dialogue box, title cards, hint bar, minimap and HUD; focus trapping and labelled buttons.
  - Gaps: no pause menu, settings or controller navigation. BUG-001 (panel overflow) and BUG-002 (toasts) are listed
    in DEVELOPMENT_STATUS.md.
  - Details: [production/UI_UX_GUIDELINES.md](production/UI_UX_GUIDELINES.md).
- **Audio** `[PARTIAL]`:
  - Synthesised sound effects for movement, combat, pickups and UI.
  - Wind ambience in Feilheim.
  - Procedural music with six moods in Aurelheim only.
  - Sound is on by default with a single toggle; there are no volume controls.
  - Details: [production/AUDIO_DIRECTION.md](production/AUDIO_DIRECTION.md).

## Portfolio heritage

The game was built inside a portfolio website. These parts still carry that origin and **block a commercial release**
until the owner decides what to do with them (Q-002):

- **Personal data:** the developer's name, portrait (`public/assets/yones.webp`) and CV
  (`public/assets/Yones-Feili-CV.pdf`, in the `hill` chest).
- **Third-party trademarks:** the logos of Google, Microsoft, Shell, Kartverket, UiA, Pizzabakeren and Tangen
  (`public/assets/logos/`), plus project screenshots in `public/assets/`.
- **Portfolio panels:** the town's buildings, NPCs and objects open the About, Skills, Projects, Journey, Arsenal and
  Contact panels (`src/content/`, `src/game/systems/panels.ts`). Their buttons link to the live portfolio
  (`PORTFOLIO_URL` in `src/lib/url.ts`).
- **Meta writing:** "Adventure Mode" in the HUD; a hidden crypt tablet joking that relics hide "the same place the
  best bugs hide"; a last tablet that thanks the visitor "for exploring this far"; code comments about the
  portfolio.

## Strengths

1. **Combat feel and fairness.** The timings are tight, hitstop and shake are tuned, and every foe attack has a
   wind-up and a punish window. Tests protect the fairness rules: hitboxes match the art, the Guardian's charge
   always ends at a wall, checkpoints are safe, and bodies never get stuck in walls.
2. **Solid engine primitives.** A fixed step with interpolation, perf counters, integer scaling, pooled particles,
   cached tile layers and a lazily loaded realm bundle.
3. **Content as data.** Areas are ASCII grids plus entity lists, with random spawn groups, arenas and dark levels.
   Adding a room needs no engine change.
4. **A reproducible art pipeline.** No binary art sources: every PNG is rebuilt byte-for-byte from code.
5. **No runtime dependencies.** A small, fast build that runs anywhere.
6. **A strong atmosphere and lore seeds** (the ember, memory, false light) that can grow into a full story.
7. **Accessibility basics:** reduced motion is respected, focus is trapped in panels, controls are labelled, and
   there are touch controls.

## Weaknesses and risks

| Area | Finding | Tracked as |
| --- | --- | --- |
| Architecture | `game.ts` is a 2930-line class mixing simulation, combat, pickups, traps, arenas, Aurelheim glue and rendering | TD-001 |
| Architecture | Gameplay numbers sit in constructors, inline literals and constants across files | TD-002 |
| Architecture | Foes spawn from a `switch` and interactions run through `if` chains, so new content means editing the core | TD-004 |
| Architecture | Realm II's state and systems live in `Game` | TD-005 |
| Persistence | The save has no version or backup. A corrupted save silently resets to empty, and the game writes to storage on every soul | TD-003 |
| Determinism | `Math.random()` is used directly, so descents cannot be seeded, reproduced or tested | TD-018 |
| Engine | Fixed-height areas (15 rows, no vertical camera) limit level design | TD-019, Q-008 |
| Tooling | No version control, mixed CRLF/LF line endings, no browser tests, no lint or format config | TD-011, TD-012, TD-013 |
| Coupling | The world data imports portfolio content, which needs Vite's `import.meta.env`, so the kingdom cannot load in Node tests without a shim | TD-020 |
| Localisation | All text is inline in TypeScript | TD-007 |
| Design | No progression beyond 4 relics; souls have no use; no items, economy or quests | M2, M3 |
| Design | Few enemy types (6 regular foes, 2 bosses) and no elites or mini-bosses | M2 |
| Platform | No gamepad, pause menu, settings, desktop build or Steam integration | M1, M9 |
| Legal | Personal data and third-party logos in the build; font licences not yet bundled | Q-002, [production/ASSET_MANAGEMENT.md](production/ASSET_MANAGEMENT.md) |
| Bugs | Panel content overflows on short screens; achievement toasts are hidden behind the game; a stale comment in `aldric.ts`; 3 unreachable achievements | BUG-001–BUG-004 in [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md) |

## What to preserve, improve, expand, refactor, introduce

| Action | What |
| --- | --- |
| **Preserve** | The combat feel and its timings; the fairness rules and their tests; the art direction and palettes; the ember, memory and false-light lore; the crypt and Aurelheim as built; the Guardian and Aldric fights; the procedural art and audio pipeline; zero runtime dependencies |
| **Improve** | Saving (versioning, migration, backup, fewer writes); achievement toasts; panel layout on short screens; the audio settings |
| **Expand** | Enemy roster (elites, mini-bosses, new families per realm); Feilheim into a working hub; descents into real roguelite runs; music beyond Aurelheim |
| **Refactor** (in steps, behaviour unchanged) | Split `game.ts`; move balance numbers into data; registries for foes and entity kinds; a realm module interface; seeded RNG |
| **Introduce** | Version control; a pause menu and settings; gamepad support; items, equipment and inventory; an economy that spends souls; quests; abilities and skills; browser smoke tests; later, desktop packaging and Steamworks |

## Verification

Checked on 2026-12-07:

- Every number in this audit was read from the code. The area contents and foe counts came from loading
  `buildWorld()` and `buildAurelheim()` in Node, the line counts from `wc -l`.
- The check results come from the runs listed under "Scope and method".
- A claim with no check behind it is marked `[VALIDATE]`.
- After the docs were written, a script checked every link, anchor, backticked path and cited symbol against the
  repository. It caught two wrong counts in this audit, now corrected: 26 entity kinds (not 27) and 42 sound effects
  (not 30).
