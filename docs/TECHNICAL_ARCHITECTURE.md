# Technical architecture

Single source of truth for the stack, the module layout, the runtime flow, the data model and the save format.
Code conventions: [CODING_STANDARDS.md](CODING_STANDARDS.md). Dependencies between modules:
[SYSTEM_DEPENDENCIES.md](SYSTEM_DEPENDENCIES.md). Known debt: [TECHNICAL_DEBT.md](TECHNICAL_DEBT.md).

Checked against the code on 2026-12-07. Every section is `[IMPLEMENTED]` unless it says otherwise.

## Stack

| Layer | Choice |
| --- | --- |
| Language | TypeScript 6, strict, with `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`, `verbatimModuleSyntax`, and imports that include the `.ts` extension |
| Rendering | Canvas 2D for the world; DOM and CSS for the HUD, dialogue, panels and touch buttons |
| Audio | WebAudio. Every game sound is synthesised at runtime; the one recorded sound is the opening film's own narration and score, inside its video files (T-082, D-060). `[IMPLEMENTED]`: the real film is in `src/film/` (2026-12-14); its sound with sound on `[VALIDATE]` |
| Build | Vite 8 with `base: './'`, so all paths are relative; bundles go to `dist/bundle/`; the target is ES2022 |
| Art | Node 24 runs `scripts/build-art.ts`, which paints PNG atlases and writes typed frame maps |
| Tests | Node's built-in test runner on the `.ts` sources (native type stripping) |
| Runtime dependencies | None |

## Repository layout

```text
index.html               the game's frame (.game-frame, T-083) holding the title screen and main menu, game stage, toast host
src/main.ts              boot: CSS, art URLs, icon sprite, the main menu, creator, start and quit flow
src/game/
  index.ts               startAdventure(): inject game.css, load images, new Game
  game.ts                class Game: loop, simulation orchestration, camera, buildArea()/enter(), Aldric/Aurelheim glue, UI glue
  game.css               styles for the game's DOM layer
  engine/                core.ts (Loop, Input, Renderer, Particles, loadImage), gamepad.ts (readPads, PadReader, padActions, usePads), rng.ts (Rng, createRng, randomSeed, parseSeed), physics.ts, feel.ts, light.ts
  data/                  freeze.ts, player.ts, relics.ts, drops.ts, feilheim.ts, aurelheim.ts (deep-frozen balance tables), looks.ts (classes, looks and leans), skills.ts (the class skills), catalogue.ts (the item catalogue: MATERIALS, FAMILIES, CATALOGUE, CATALOGUE_RECIPES, ITEM_ALIASES, item(), ICON_INDEX, T-065) with items-rare.ts and items-misc.ts, opening.ts (the opening film's timings, levels and caption size, and the kneel after it, T-082)
  world/                 types.ts (AreaDef, EntityDef…), areas.ts (kingdom + 3 interiors), crypt.ts, paint.ts (the world painter: WORLD_SEED, hash32, noise, fbm, Grid, Mask, T-059), undercroft.ts (the Undercroft, built as `well`, T-059), well.ts (the 64 × 48 Old Well, kept for the tests since T-059)
  combat/                types.ts (Box, World API), registry.ts (FoeRegistry), foes.ts (Foe base, Feilheim foes, FEILHEIM_FOES)
  systems/               player.ts (PlayerController), combat.ts (PlayerCombat), pickups.ts (Loot), traps.ts (Traps), arena.ts (BossArena), area.ts (AreaGrid, cellOfTile), render.ts (WorldRenderer, frameKey, tileHash), camera.ts (the camera's height: cameraY, CAM_V, T-053), chunks.ts (the tile world in chunks: CHUNK, ChunkStore, T-054), craft.ts (the bag and the hand recipes, T-055; its items are the catalogue's since T-065; the station recipes, recipesAt(), T-063), dig.ts (what digs, reach, where a block may go, T-055; the stations, stationsNear(), digTime(), T-063), hand.ts (Hand: aiming, digging, placing, items pulled in, T-055; the forage taken and items lying saved, T-056), edits.ts (the terrain edits a save holds, per chunk: chunkHash, encodeChunk, applyChunk, T-056), bag-ui.ts (the hotbar, the bag panel and the hand's marks, T-055), ui.ts (GameUI: DOM layer), hud.ts (Hud), panels.ts (panel and help HTML; the map is `src/game/worldmap/`, T-091), prompts.ts (control names by device), widgets.ts (menu components & focus nav), pause.ts (pause menu & settings views), save.ts (Save v3, T-075; v2 from T-056, v1 from T-003), growth.ts (XP, levels and skill points: grant(), T-075), look.ts (the wanderer's look), creator.ts (Start your adventure), creator-view.ts (its markup, pixel icons and altar, T-051), wardrobe.ts (the Cloakwright's stall: owned capes and its panel), skills.ts (ClassSkills: the class skills' hits and effects), title.ts (main menu state, credits, the New game question), opening.ts (the opening film's player, T-082), opening-state.ts (its pure half: yf:opening, volume, the WebVTT parser, the letterbox)
  aurelheim/             index.ts (lazy bundle), world.ts, foes.ts (+ AURELHEIM_FOES), aldric.ts, render.ts, audio.ts, types.ts
src/scripts/             settings.ts (SettingsV1), display.ts (resolution frame, fullscreen), sound.ts (volume buses), music/ (score.ts, instruments.ts, player.ts, songs/: the themes, T-089), achievements.ts, storage.ts
src/content/             portfolio text the panels show (types.ts plus data files)
src/lib/url.ts           base-URL helpers, PORTFOLIO_URL
src/styles/              tokens.css, kit.css (the interface's parts, T-174), fonts.css (+ fonts/*.woff2), base.css, creator.css, opening.css (T-082)
src/film/                the opening film (T-082): opening.webm (VP9 + Opus, 24,774,383 bytes), opening.mp4 (H.264 + AAC, 41,713,809 bytes), opening-poster.jpg (149,544 bytes), opening.en.vtt (1,570 bytes); hashed into dist/bundle/ (the captions into the script)
src/generated/           written by build-art: art.ts, atlas.ts, aurelheim-atlas.ts, hero-look.ts, ui-icons.ts, item-icons.ts (T-065), scenery.ts (T-170), road-foes.ts (T-172), arms.ts (T-173), kit.css + kit/*.png (T-174), signs.ts (T-175)
scripts/                 build-art.ts, preview-art.ts, smoke.ts, measure.ts, perf.ts, art/* (painters, palettes; art/icons/* the item icons, T-065; art/scenery/* the carved world, T-170), lib/* (figure: the sculptor of characters, T-172; heat: the brush of the effects, pack: cells onto a sheet, T-173; pixmap, PNG, CDP)
public/art/              written by build-art: atlases, parallax layers, frames, items
public/assets/           images and the PDF the panels show (portfolio heritage)
public/licenses/         the fonts' licence texts and README.txt, copied into every build
tests/                   adventure.test.ts, area.test.ts, arena.test.ts, aurelheim.test.ts, aurelheim-art.test.ts, aurelheim-scenes.test.ts, balance.test.ts, barks.test.ts, catalogue.test.ts, combat.test.ts, creator.test.ts, edits.test.ts, foe-registry.test.ts, gamepad.test.ts, item-icons.test.ts, licenses.test.ts, looks.test.ts, oneway.test.ts, pickups.test.ts, player.test.ts, prompts.test.ts, render.test.ts, rng.test.ts, save.test.ts, settings.test.ts, title.test.ts, wardrobe.test.ts, skills.test.ts, traps.test.ts, balance-baseline.json
```

Added by T-176: `src/game/hearth/` (the sandbox worlds, a game class of its own loaded on demand; its parts are listed in
[its feature document](features/T-176-the-hearthwild.md#architecture)), `scripts/art/hearth/` (its painters, run at the end of `npm run art`),
`src/generated/hearth.ts` and `public/art/hearth-*.png`. `src/scripts/sound.ts` gained `ambienceGraph()`, which only the sandbox's soundscape uses.

Added by T-085 to T-111:

- `engine/keybinds.ts`: the keyboard layout (T-096).
- `data/`: `vesper.ts`, `stjernheim.ts`, `star-fx.ts`, `casts.ts`, `armor.ts`, `set-boons.ts`, `hud-scenes.ts`.
- `world/`: `vesper.ts` (Realm II and the gates between realms), `stjernheim.ts` (Realm III), the painters `fen-art.ts`,
  `star-art.ts` and `cast-art.ts`, and the baked effect sheets (`*.png`).
- `combat/`: `vesper.ts` (its foes and Maera), `stars.ts` (Stjernheim's foes), `sorenna.ts`.
- `systems/`: `key-editor.ts` (Settings → Controls), `bag-hero.ts` (the bag's character and stats), `armory.ts` (armour
  lists and Sets), `compass.ts`, `rites.ts` (legendary set powers), `skyworks.ts` (Stjernheim's rules).
- `src/title-scene/`: the living title screen (T-110, T-167), painted on planes the compositor slides (`planes.ts`, T-168); `guardian.txt` is baked by hand with
  `scripts/bake-title.ts` from `scripts/title/colossus.ts`.
- `scripts/bake-*.mjs`: bake the PixelFX effect sheets, by hand, with the pinned checkout at `../pixelfx`.
- `scripts/bake-banes.mjs`: the bosses' banes (T-165), from `scripts/banes/<kind>.mjs` into `world/banes.png` and
  `world/bane-sheet.ts`; `scripts/preview-bane.mjs <kind>` shows one at work in the ring while it is made.

## Runtime flow

1. **Boot** (`src/main.ts`):
   - imports the fonts, the tokens and the base CSS;
   - sets a `--art-<name>` CSS variable for each generated art file and injects the UI icon sprite;
   - wires the main menu (T-047, D-037): `refreshMenu()` reads the save without writing (`titleState()` in
     `systems/title.ts`) and labels `[data-start]` Continue or New game; Settings, Credits and the New game question
     open as panels over the title.
2. **Start** (`play()` and `create()` in `main.ts`):
   - hides the title and shows the stage;
   - New game on a fresh adventure opens `createCharacter()` (`systems/creator.ts`, T-045); Continue enters play
     directly, including legacy saves without a look;
   - New game over a journey opens the creator too; its Begin calls `startOver()` (`systems/save.ts`), which backs the
     journey up before writing a fresh save with the look, and leaves it untouched if either step fails;
   - creator Back tears down its input listeners and returns to the title without saving; creator Begin passes its
     `HeroLook` into `startAdventure(stage, { onExit: quit, usingPad, seed, look })`;
   - creator Begin first plays the opening film (`playOpening()`, `systems/opening.ts`, T-082) while `yf:opening`
     does not say it was seen; its black overlay stays over the stage until `startAdventure()` resolves (with
     `opening: true`, so `Game.start()` kneels the wanderer, faces east, settles the camera and fades the HUD in) and
     goes in a `finally`. `?opening=force` plays it on every start in dev builds;
   - rechecks storage at Begin, and `Game` accepts a new look only when its own save load is still fresh;
   - `devSeed()` reads `?seed=` in dev builds only; production builds pass `undefined`;
   - unlocks the `awakened` achievement.
   - If anything throws, the stage shows an error and a way back.
3. **Load** (`src/game/index.ts`):
   - injects `game.css` once;
   - loads 20 images in parallel: the main atlas, the shared backgrounds and item sheets, and the art and effects of
     Vesperfen, the skill casts, the rites and Stjernheim. Aurelheim's art stays in its lazy bundle;
   - constructs `Game` and calls `game.start()`;
   - in dev builds, exposes `window.__game`;
   - returns `() => game.destroy()`.
4. **Construct** (`Game` constructor):
   - sets `readonly seed` (from `opts.seed` or `randomSeed()`) and `rng = createRng(this.seed)` first so every host built afterwards can read them (T-011, D-014);
   - builds the DOM UI, HUD, renderer, `Feel`, the particle pool and input;
   - loads the save;
   - wires system hosts (`LootHost`, `AreaHost`) and the `World` API object that foes call, each exposing `rng` as a live getter (`get rng() { return game.rng; }`);
   - observes resizes, pauses on a hidden tab, traps focus.
   - Every listener uses one `AbortController`, so `destroy()` tears everything down.
5. **Loop** (`Loop` in `engine/core.ts`):
   - `requestAnimationFrame` feeds an accumulator, and the loop runs fixed `update(1/60)` steps, at most 5 per
     frame, with the frame time clamped to 0.1 s;
   - `render(alpha)` interpolates between steps;
   - `loop.perf` keeps moving averages of frame, update and render time and the worst frame.
6. **Panels and the pause menu** stop the loop and set `input.uiCapture`. Esc during play or the HUD Menu button opens
   the pause menu (`Resume`, `Settings`, `Controls`, `Return to title`); Esc steps back from Settings and Controls, and
   closing any panel resumes the game.
7. **Exit** (`Return to title` inside the pause menu, or the map's exit button): `opts.onExit()` calls `quit()` in
   `main.ts`, which flushes the save, destroys the game and shows the title again.

## Engine (`src/game/engine/`)

| Module | Responsibility |
| --- | --- |
| `core.ts` `Loop` | The fixed-step loop with perf stats |
| `core.ts` `Input` | Maps key codes to 11 `Action`s. Keeps `down`, `padDown` and `pressed` sets, takes gamepad actions via `pad()`, tracks `usingPad` (`<html data-pad>`), calls `onAction` on presses, binds touch buttons (`bindButton`), and passes keys to the UI while `uiCapture` is set |
| `gamepad.ts` | Standard-mapping Gamepad API reader (`readPads()`, `PadReader`, `padActions()`) and shared newest-listener `requestAnimationFrame` poller (`usePads()`, D-035) |
| `keybinds.ts` | The keyboard layout: defaults, stored changes and labels (T-096). `Input` looks each key up here and remembers which action a held key started. `Input.mouseStrike()` adds one strike per left click (T-100) |
| `rng.ts` | Seeded gameplay RNG (`Rng`, `createRng()` sfc32 + splitmix32 with 12 warm-up draws, `randomSeed()`, `parseSeed()`, `MAX_SEED`; Node-safe, T-011, D-014) |
| `core.ts` `Renderer` | Integer-scaled canvas, sized from the game's frame (on a fixed Resolution the frame, not the window, T-083): the logical height targets 216 px (230 in portrait), the width is at most 560 px, and the height at most 270 px (300 in portrait). Draws atlas frames by key (`draw`, `drawFeet`), pre-tints frames, and draws glows |
| `core.ts` `Particles` | A fixed-size pool (140 or 320) of typed particles |
| `physics.ts` | `PHYS` (re-exported from `data/player.ts`), `moveBody()` (axis-separated tile collision with one-way platforms), `Cell` types, the `TileMap` interface |
| `feel.ts` `Feel` | Hitstop, trauma-based screen shake (skipped while Screen shake is off or motion is reduced, checked every frame via `shakeAllowed()`) and slow motion |
| `light.ts` `Lighting` | The dithered darkness overlay with point lights and lit edges, used in the crypt |

## World data model (`src/game/world/types.ts`)

- **`AreaDef`** fields:
  - `id`, `name`, `subtitle`, and `cols` × `rows` (every area has 15 rows but the Undercroft, 192 since T-059; taller ones scroll, T-053);
  - `tiles`: one ASCII string per row;
  - `outdoor`, `theme` (`kingdom`, `interior`, `crypt`, `aurelheim`);
  - `entities`: a list of `EntityDef`;
  - `spawns`: named x positions, and optional `spawnRows`: the row each spawn looks down from for its floor (T-053);
  - optional: `landmarks`, `dark`, `groups` (how many members of each random group appear), `sky`, and `arena`
    (trigger x, gate columns, rows).
- **`EntityDef`**:
  - 26 kinds (npc, door, chest, shrine, foe, blade, portal, plate…);
  - a position (x is the centre, y the feet);
  - optional fields: sprite, dialogue `lines`, `panel`, a door target `to`, a persistent `id`, `foe` kind, a
    random `group`, `relic`, `glow`, the pendulum parameters, and a trigger's `box`, the tiles where it names its place
    (T-059).
- **Tile legends** are documented in the headers of `areas.ts` (`.` `#` `B` `=` `F` `I`), `crypt.ts` (`C` `^` `t`
  `X` `G`), `undercroft.ts` (`d` `r` `o` `k` `u` `i` `v` `e` `w` `:` `p`, T-059) and `aurelheim/world.ts` (`P` `M` `R`
  `W` `K` `T` `G`…); what the wanderer builds (`h`, the bricks `s` `j` `c` `x` `y` `z`, the stations `n` `f` `a`) is in
  `systems/dig.ts` (T-063). `T = 16` px.
- **Building an area** (`Game.buildArea()`):
  - clears per-area gate, trap and Aurelheim runtime state, configures the boss arena (`BossArena.setupArea()`) and
    Aurelheim's barricades/timed gate;
  - delegates to `AreaGrid.build()` (`src/game/systems/area.ts`, D-031), which resets `cells`/`dyn`/`cracked`, scans the
    tiles through `cellOfTile()` into a live `Uint8Array` physics grid while registering crumbling slabs and spikes with
    `Traps` and reading gate cells from `BossArena`, computes the crypt's lit rims, shuffles random entity groups and
    returns the kept entity definitions;
  - instantiates the kept entities and spawns foes in one pass in `Game` (keeping `ents`, `foes` and RNG order intact),
    adds the crypt's region triggers and the Vesperfen portal when the Guardian is beaten;
  - readies the tile caches (`WorldRenderer.buildCaches()`), whose chunks are painted as they near the view (D-047).
- **`AreaId`** is a closed union: `kingdom`, `hall`, `library`, `guild`, `crypt`, `aurelheim`, `well` (the Old Well since T-055, the Undercroft since T-059). Adding an area means
  editing it (TD-004).

## Combat model

- **`Foe`** (`src/game/combat/foes.ts`) is an abstract base class:
  - fields: position (x is the centre, y the feet), `hp`/`maxHp`, `state` and `t`, `facing`, `flash`, `dead`/`gone`,
    `damage`;
  - methods: `hurtbox()`, `attackBox()`, `update(dt, world)`, `draw()`, `hit(dmg, dir, world)`, `lights()`.
- **The `World` interface** (`combat/types.ts`) is everything a foe may ask of the game: time, map, player, `reduced`,
  `playerActive`, `rng` (live getter on `Game.api`, D-014), `solidAt`/`groundAt`, `hurtPlayer`, `shove`, particle
  `burst`, `shake`/`stop`, `sfx`, `drop` (souls and flasks), `shock`, and for Aurelheim `spawnProjectile`, `spawnBeam`,
  `spawnRune`, `spawnSlash`, `bark`.
  - Foes never touch `Game` directly. This interface is the reason foes can run in Node tests.
- **Player control:** `PlayerController` (`src/game/systems/player.ts`, D-026, T-006) owns player movement, jump/coyote/buffer,
  dash, swing timers and `bladeBox()`, afterimages, animation selection and player drawing behind a Node-safe
  `PlayerHost` interface, mutating `Game.player`'s shared `Body` in place.
- **Player combat:** `PlayerCombat` (`src/game/systems/combat.ts`, D-027, T-023) owns player health, ward,
  invulnerability, stun, flash and death state plus `vulnerable`, `hurtBox()`, `hurtPlayer()`, `shove()`, `die()`,
  `resolveBlade()` and `impact()` behind a Node-safe `CombatHost`, sharing `Game.player`, `PlayerController` and `Feel`.
- **Pickups, drops and urns:** `Loot` (`src/game/systems/pickups.ts`, D-028, T-024) owns pickups (souls, ember flasks,
  relics), `drop()`, `relicFrom()` (which saves the relic as it appears, T-019), `grant()` (`claim()` then
  `reveal()`), `updatePickups()`, pickup drawing/glows/lights and `strikeUrns()` behind a Node-safe `LootHost`, sharing
  `Game.player`, `PlayerCombat`, `Feel` and the save (`Save`, `SaveV3` since T-075).
- **Level traps, pit return and safe footing:** `Traps` (`src/game/systems/traps.ts`, D-029, T-025) owns crumbling
  slabs, spike pits, timed spikes, pendulum helpers (`bladeHead()`), safe-footing capture, `pitReturn()` and
  slab/crypt-rim drawing behind a Node-safe `TrapsHost`, sharing `Game.player` and `PlayerCombat`.
- **Arena and Guardian boss flow:** `BossArena` (`src/game/systems/arena.ts`, D-030, T-026) owns the shared arena
  phase (`arena`), portcullis gate map (`gates`), `boss` (`Guardian`), `shocks`, `setGate()`, `updateGates()`,
  `updateGuardian()`, `blockByBoss()`, `updateShocks()`, `winBoss()` and portcullis/shock drawing and lights behind a
  Node-safe `ArenaHost`, sharing `Game.player`, `PlayerController`, `PlayerCombat`, `Feel` and the save (`Save`, `SaveV3` since T-075). King Aldric's
  half of `updateArena()`, the defeat sequence and `au.drawDynamicTiles()` stay in `Game` for `RealmModule` (T-022,
  D-015) and reach `arena`, `gates` and `setGate()` through `Game.bossArena`.
- **Area grid and dynamic tiles:** `AreaGrid` and pure `cellOfTile()` (`src/game/systems/area.ts`, D-031, T-027) own
  `cells`, `map`, `dyn`, `cracked`, `rims`, `illusoryFound`, tile scanning, crypt rim runs, random entity groups,
  ground queries (`groundBelow()`, `solidAt()`, `groundAt()`), the hollow wall (`strikeHollowWall()`, `hitWall()`,
  `tickWallShake()`, `emitHollowWallDust()`, `addWallLight()`), the kingdom's illusory wall (`checkIllusoryWall()`),
  and dynamic-tile/rim drawing (`drawDynamicTiles()`, `drawRims()`) behind a Node-safe `AreaHost`, sharing
  `Game.player`, `Feel` and the save (`Save`, `SaveV3` since T-075). `Game.buildArea()` (order of calls), `enter()`, `ents`/`foes` instantiation,
  `spawnCryptPortal()`/`portalAppearT`, and Aurelheim's barricades and timed gate stay in `Game`.
- **World rendering:** `WorldRenderer`, pure `frameKey()` and `tileHash()` (`src/game/systems/render.ts`, D-032, T-028)
  own the tile and back-wall caches, painted in chunks since T-054 (`tileChunks`, `backChunks`, `buildCaches()`,
  `invalidateTiles()`, `paintWhole()`; D-047), the four
  backdrops and interior ceiling gradient, entity drawing (`drawEnt()`, `ANIMATED`), crypt darkness (`drawDarkness()`,
  `RIM`), dynamic-tile dispatch (`drawDynamicTiles()`), and full frame composition (`render()`: glows, outdoor fog,
  interaction prompt, lazy vignettes, wound sting, defeat haze with Aldric's eyes, overwhelm flash, fade and echo
  text), behind a Node-safe `WorldRendererHost` (injecting canvas creation) and `WorldRendererDeps` (sharing `Game`'s
  live engine and system instances). `Game.render(alpha = 1)` delegates to `this.view.render(alpha)`, and `resize()`,
  `enter()` and `destroy()` call `dropVignettes()`, `dropCeilingGradient()` and `dropCaches()` at their exact hooks.
  Vesperfen and Stjernheim draw their own backdrop and stone (`world/fen-art.ts`, `world/star-art.ts`). Foes are culled
  60 px outside the view, 150 px for Vesperfen's and 230 px in Stjernheim; those realms' bosses are always drawn.
- **Camera height:** pure `cameraY()` and its parts in `src/game/systems/camera.ts` (D-046, T-053). Areas one view tall
  (`VIEW_ROWS`, 15) keep the fixed height (`fixedCamY()`). In taller ones the camera frames the floor the wanderer
  stood on (`VerticalCam.anchor`) at `CAM_V.feetAt`, holds still through jumps, follows falls with a look-ahead, keeps
  its margins and stays inside `camYBounds()`. `Game` holds `camV`, calls `frameCamY()` in `enter()`, `resize()` and
  every step, and keeps `prev.camY` for `WorldRenderer`'s interpolation; foes more than 200 px above or below a tall
  area's view rest.
- **Tile chunks:** pure `CHUNK`, `chunkTiles()`, `forEachChunkIn()` and `ChunkStore` in `src/game/systems/chunks.ts`
  (D-047, T-054). `WorldRenderer` paints the tiles and the crypt's back wall in chunks of 32 × 32 tiles. Each chunk is
  painted in the area's own coordinates with what reaches into it from around, so the chunks fit without a seam.
  Chunks in view are painted before they are drawn. After drawing, one more within `CHUNK_AHEAD` (128 px) is painted
  ahead, and chunks farther than `CHUNK_KEEP` (384 px) are let go. `invalidateTiles()` makes chunks stale in both
  layers, and `repaintTiles()` paints a few tiles again in place, clipped, in every chunk that is up to date (T-055).
  The cells stay one flat array per area (`AreaGrid.cells`).
- **The hand (D-048, T-055):** `Hand` (`systems/hand.ts`) holds the `Bag` (`systems/craft.ts`), the cursor, the tile
  being worked and the items lying about per area. Each step `Game` passes it the input (the pointer in world pixels,
  the right stick, Use, ↑ and ↓) and a `HandWorld`. In an `editable` area a tile it breaks or places goes through
  `Game.editTile()`: the area's tile string (`setTile()`), the cell (`cellOfTile()`), then
  `WorldRenderer.repaintTiles()` for the tile and its neighbours. `WorldRenderer` calls the host's `drawDig()` after
  the entities in front, which draws the items, the cursor and the cracks (`drawHand()` in `systems/bag-ui.ts`).
- **The item catalogue (D-050, T-065):** every item and recipe is data in `src/game/data/catalogue.ts` (with
  `items-rare.ts` and `items-misc.ts`), pure and Node-safe. `ITEMS` in `systems/craft.ts` is the whole catalogue; an
  item is `live` once a system uses it and `planned` until then, and the bag offers only the hand recipes whose output
  is live. A pick digs only ground whose hardness (`DIGGABLE`'s `hard`) is no higher than its `power`
  (`digInfo(tiles, c, r, power)`). A renamed id goes in `ITEM_ALIASES`, which `Bag.restore()` follows. An item's
  icon is cell `ICON_INDEX.get(id)` of the item sheet, 32 to a row (`iconFrame()` in `systems/bag-ui.ts`); the sheet
  is loaded at start and drawn as `Images.items`.
- **Stations (D-052, T-063):** a workbench `n`, a stone furnace `f` and a copper anvil `a` are tiles (`STATIONS` in
  `systems/dig.ts`), open like air (`cellOfTile`) and drawn from their item's icon. `stationsNear()` finds those within
  the hand's reach (5 columns, 4 rows); `recipesAt(near)` (`systems/craft.ts`) gives the recipes they allow, and
  `ALL_RECIPES` is the catalogue's recipes whose output and inputs are live. `canPlace()` stands a station only on
  solid ground or a plank and puts no block on one; `Hand` lets a station fall when the ground under it is dug
  (`systems/hand.ts`), and `Game` checks the stations near again when a recipe is clicked. A pick's pace is
  `digTime()`: a quarter faster per step of power above `max(2, hardness)`.
- **The world painter (D-051, D-052, T-059):** `src/game/world/paint.ts` is pure and Node-safe: a fixed `WORLD_SEED`,
  `hash32` (salted, apart from the renderer's `tileHash`), `noise`, `fbm`, `Grid` (a `Uint8Array` of character codes)
  and `Mask`; it never calls `Math.random()`, `Date` or the game's rng. `undercroft()` (`world/undercroft.ts`) paints
  512 × 192 tiles (strata, caves, worm tunnels, headroom, veins, forage), each layer from its own range of salts,
  around handmade pieces masked from the painter, inside a ward-stone frame. Its columns lie under the kingdom's at
  `UNDERCROFT_OFFSET` (156). `buildWorld()` returns it as the area `well`, so saves and the kingdom's door keep
  naming it; it is painted at every boot (TD-043). `PAINTER_VERSION` marks a deliberate change to the land, which
  `tests/painter.test.ts` pins by hash. Feature doc: [features/T-059-world-painter.md](features/T-059-world-painter.md).
- **Place boxes (T-059):** a trigger with `EntityDef.box` `[c0, r0, c1, r1]` names its place and shows its card only
  while the wanderer's feet are inside the box.
- **Hits:**
  - `PlayerCombat.resolveBlade()` checks `this.pc.bladeBox()` against every foe's `hurtbox()` in view and then invokes
    `Game.strikeBreakables()`, a thin dispatch that routes urns to `Loot.strikeUrns()` (T-024, D-028), the hollow wall
    to `AreaGrid.strikeHollowWall()` (T-027, D-031), and checks Aurelheim's barricades inline (TD-023);
  - each foe's `attackBox()` and `BossArena.updateShocks()` are checked against `this.combat.hurtBox()`, delegating
    damage and shoves to `PlayerCombat` (as do `World.hurtPlayer()` and `World.shove()`);
  - Aurelheim projectiles, beams, runes and slashes are resolved in `Game.updateAurelheimSystems()`.
- **Spawning:** `Game` owns a `FoeRegistry` (`src/game/combat/registry.ts`, D-025) initialised with `FEILHEIM_FOES`
  and extended idempotently with `bundle.foes` (`AURELHEIM_FOES`) via `attachAurelheim()` whenever `this.au` is set.
  `Game.spawnFoe()` spawns through the registry with `{ tileSize: T, flags: this.save.progress.flags, rng: this.rng }` (unknown kinds
  spawn nothing) and then runs `Game.wireBoss()` to dispatch boss hooks by kind — delegating Guardian to
  `BossArena.attachGuardian()` (T-026, D-030) while keeping Aldric wiring until realm modules arrive (TD-005, D-015).
  `FoeKind` is an open `string`, verified by `tests/foe-registry.test.ts`.

## Realm bundles

- `src/game/aurelheim/index.ts` exports `loadAurelheimBundle()`. It dynamically imports Realm IV's code (its own
  Vite chunk, including `src/game/data/aurelheim.ts` and `AURELHEIM_FOES`) and loads its art, then returns the foe
  registry entries (`foes`), combat hazard table (`combat: AURELHEIM_COMBAT`), draw functions, images and audio.
- `Game` preloads the bundle on entering Stjernheim or resuming with Sorenna beaten. The memory portal requires the
  Guardian, Maera and Sorenna. Stjernheim's own rules live in `Skyworks` (`systems/skyworks.ts`, [T-111](features/T-111-stjernheim.md)). [T-085](features/T-085-vesperfen.md) documents the area builder, combat and renderer.
- `enterAurelheim()` and `leaveAurelheim()` start and stop the realm's music and theme.

This is the seed of the realm module pattern (D-015). Today the realm's state (`auProjectiles`, `auBeams`, …), its
update code and its defeat sequence still live in `Game` (TD-005).

## UI layer (`src/game/systems/`)

- **`GameUI`**:
  - builds the DOM over the canvas: top bar (area name, map, help, menu), HUD host, minimap, hint bar, dialogue box,
    title card, panel frame (with fixed `.g-panel-foot`), touch controls;
  - `say()` runs a dialogue; `openPanel()`, `replacePanel()` (swapping pause-menu views while keeping the close
    callback) and `closePanel()` manage panels; `trapFocus()` uses `focusables()` from `widgets.ts` to keep keyboard
    focus in the open panel; `padNav()` drives focus, tabs, widget stepping and right-stick scrolling from a gamepad
    (T-010, D-035).
- **`Hud`** paints hearts, souls and relic icons from atlas frames, and runs the boss bar.
- **`panels.ts`** builds the read-only content and help HTML as strings, escaping every value with `esc()`.
- **`prompts.ts`** (T-010, D-035) maps `'keyboard' | 'touch' | 'gamepad'` to hint names (`actName()`, `skipName()`),
  one-time tips (`TIPS`), `{walk}`…`{pause}` dialogue text (`fillControls()`) and Controls/Help rows (`controlRows()`).
- **`widgets.ts`** (T-009, D-034) provides reusable menu components (list, slider, switch, choice/radio group, tabs),
  delegated listeners (`wireWidgets()`), and focus navigation (`focusables()`, `moveFocus()`, `stepControl()`,
  `stepTabs()`). A grid component waits for M2's inventory (TD-010).
- **`pause.ts`** (T-009, D-034) renders the three pause views (`renderPause()`, `renderSettings()`, `renderControls()`)
  and applies `g-change` setting updates (`applySettingChange()`); the Display tab's Fullscreen and Resolution go on
  to `applyDisplayChange()` in `display.ts`.

### Display: the game's frame and fullscreen (T-083, D-061)

- `src/scripts/display.ts` lays out the game's frame (`.game-frame` in index.html, holding the title, the stage and
  the toasts): on `resolution: 'auto'` it is the window; a size is laid out at that size in CSS pixels (on any density; the
  renderer then counts those as its pixels) and scaled to fit the window (`fitFrame()`, pure and unit-tested), centred on black, with `<html data-resolution>`
  set. The scale is CSS `zoom` where a run-time check (`zoomMapsPointer()`) finds standardized zoom, which puts the
  canvas's on-screen box in the window's pixels the mouse's aim divides by (`<html data-frame-zoom>`); elsewhere a
  transform. The frame is a size container, so the layout's breakpoints are `@container frame` queries and its
  `cqw`/`cqh` units read the frame; the renderer's integer scaling reads the frame through `.g-viewport`. Touch
  screens (a coarse primary pointer) always use Auto.
- Fullscreen is a live switch (`requestFullscreen` / `exitFullscreen`), never stored, kept true by
  `fullscreenchange` and resize; a refused request shows a note saying a click or a key press is needed.

## Audio

- `src/scripts/sound.ts` owns one lazily created `AudioContext` with three buses — `music` (`audioGraph()`),
  `effects` (every `sfx()`, UI included) and `ambience` (`wantAmbient()` wind) — feeding `master`.
  - Channel gains follow a quadratic curve `(percent / 100)²`, with `× 0.6` headroom on `master` so 100 % keeps the
    original loudness; live changes glide over 20 ms via `setTargetAtTime`.
  - Four volume percentages (0–100, master 0 = mute), `screenShake` and `motion` (`'system' | 'reduce' | 'full'`) live
    in `SettingsV1` (`src/scripts/settings.ts`, stored under `yf:settings`). `yf:sound = 'off'` remains a mute request
    (stops new sounds at once and becomes master 0 on load).
- `src/game/aurelheim/audio.ts` `AurelheimAudio` plays procedural music in six moods (`peaceful`, `tension`, `boss1`,
  `boss2`, `defeat`, `silent`) through the `music` bus from `audioGraph()`.
- `src/scripts/music/` (T-089, D-066) plays one theme at a time on the `music` bus: `score.ts` (the step notation,
  `compile()`, `trackFor()`: Realm I's theme, the same from below in the crypt and caves, Vesperfen's, none in
  Aurelheim or a boss fight), `instruments.ts` (thirteen synthesised instruments and a generated reverb), `player.ts`
  (`wantMusic()`, called by the title and every frame by `Game.update()`; notes scheduled 0.35 s ahead on the audio
  clock every 90 ms; cross-fades; nothing before the first gesture or while sound is off; a hidden tab fades out). The
  songs (`songs/`) are their own lazy chunks.
- `src/game/worldmap/` (T-091, D-068) is the world map: `atlas.ts` (pure: the geography in map pixels, each area's
  route from a column to a point, `placeOf()`, the regions and their haze, the markers, `found()`,
  `noteDiscovery()`, `visibleMarkers()`, `objective()`), `paint.ts` (paints the parchment from the atlas into a
  `Pixmap`; its own lazy chunk, kept as an image for the session) and `screen.ts` with `worldmap.css`
  (`renderWorldMap()` HTML and `wireWorldMap()`: zoom, pan, tooltip, card, keys). `Game.openMap()` opens it;
  `Game.update()` notes the region the wanderer stands in.

## Rendering order (`WorldRenderer.render()`, delegated from `Game.render()`)

1. The backdrop for the theme: sky and parallax (`drawOutdoorBackdrop()`), the crypt's moon and back wall (`drawCryptBackdrop()`), an interior with window beams and cached ceiling gradient (`drawInteriorBackdrop()`), or Aurelheim's (`au.drawBackdrop()`).
2. Back entities, such as façades (`drawEnt()`).
3. The tile chunks in view, painting first any that are missing or stale (T-054), and the dynamic tiles (`drawDynamicTiles()` or `au.drawDynamicTiles()`).
4. Front entities (`drawEnt()`), Aurelheim ambient life (`au.drawAmbientLife()`), pickups (`Loot.drawPickups()`) and foes (culled to 60 px outside the view).
5. Shockwaves (`BossArena.drawShocks()`) and Aurelheim's combat effects (`au.drawCombatFx()`), with the knight barks in `BARK_FONT`, wrapped to the view (T-029).
6. The player: afterimages, the sprite, the slash (`PlayerController.draw()`).
7. Particles (`Particles.draw()`).
8. Crypt darkness (`drawDarkness()` with sky shafts, lights and `RIM` lit edges), glows (player lantern outside Aurelheim, entity glows within 80 px, pickup glows) and ground fog (Feilheim outdoors).
9. The interaction prompt (suppressed while the UI is busy).
10. The dark vignette (Feilheim only) and crimson wound sting (`hurtVignette`), the defeat haze with Aldric's glowing eyes, the overwhelm flash and the fade.
11. The "Wake up." echo text, in `ECHO_FONT` (the pixel font, T-018).
12. After drawing, one chunk near the view is painted ahead, and chunks far from it are let go (`tendChunks()`, T-054).

## Playing together `[PARTIAL]`

The online test (T-143) hangs on `Game.together`, which is null in every ordinary game. With it, the panels no longer
stop the loop, hitstop is off, the save goes nowhere, and foes are thought for by one player per area and mirrored by the
others. Files, rules and limits: [the online test](features/T-143-online-test.md).

## Persistence

| Key | Owner | Content |
| --- | --- | --- |
| `yf:adventure` | `SaveManager` (`src/game/systems/save.ts`) | The adventure save, JSON (`SaveV3`, below) |
| `yf:adventure:backup:v0` | `SaveStore` (`src/game/systems/save.ts`) | Untouched copy of the legacy v0 save, kept on its first migration; written once, never pruned |
| `yf:adventure:backup:v1` | `SaveStore` (`src/game/systems/save.ts`) | Untouched copy of a v1 save, kept on its first v1 → v2 migration (T-056); written once, never pruned |
| `yf:adventure:backup:v2` | `SaveStore` (`src/game/systems/save.ts`) | Untouched copy of a v2 save, kept on its first v2 → v3 migration (T-075); written once, never pruned |
| `yf:adventure:backup:corrupted:<ISO>` | `SaveStore` (`src/game/systems/save.ts`) | Timestamped untouched copy of each unreadable save; the newest 3 kept (`pruneBackups()`, T-056) |
| `yf:adventure:backup:replaced:<ISO>` | `startOver()` (`src/game/systems/save.ts`) | Timestamped untouched copy of a journey that New game replaced (T-047); the newest 3 kept (`pruneBackups()`, T-056) |
| `yf:capes` | `systems/wardrobe.ts` | A JSON array of the cape ids bought at the Cloakwright's stall; outside the journey, so a New game keeps them (T-046) |
| `yf:ach` | `scripts/achievements.ts` | A JSON array of unlocked achievement ids |
| `yf:settings` | `scripts/settings.ts` | Player settings JSON (`SettingsV1`: four volumes, `screenShake`, `motion`, `resolution`: `'auto' \| '1280x720' \| '1600x900' \| '1920x1080'`, added in version 1 by T-083 and read as `'auto'` when missing) |
| `yf:sound` | `scripts/settings.ts`, `scripts/sound.ts` | Legacy: `'off'` is a mute request, turned into master 0 at load and removed (stops new sounds at once) |
| `yf:keyboard-v2` | `engine/keybinds.ts` | A JSON object of only the changed slots, keyed by slot id (`row:index`), laid over the defaults (T-166, BUG-024), so a key added to `KEY_ROWS` later keeps every custom layout. Unknown slots and unsafe codes are left out. An old `yf:keyboard-v1` array (35 codes in the T-096 slot order) is read by its frozen slot list until the layout is next saved, which removes it. Kept outside the journey, so a New game keeps it |
| `yf:opening` | `src/main.ts`, `systems/opening.ts` (format: `systems/opening-state.ts`) | The opening film (T-082): `{"version":1,"seen":true,"captions":true}`. `seen` once it was shown; `captions`, the player's C. Outside the journey, so a New game keeps it; anything unreadable reads as not seen, captions on |

All storage access never throws: `SaveStore` (`src/game/systems/save.ts`) wraps `localStorage` for the adventure save
and `store` (`src/scripts/storage.ts`) wraps it for achievements, settings and the legacy sound key. Unavailable or full
storage simply means progress stays in memory for this visit.

### Save v3 `[IMPLEMENTED]` (D-058, T-075)

`CURRENT_SAVE_VERSION = 3`. `Save` is `SaveV3`: v2's fields, unchanged except the TD-044 shift below, plus XP and the
skill tree. Feature doc: [features/T-075-xp-and-levels.md](features/T-075-xp-and-levels.md).

```ts
interface SaveV3 {                     // src/game/systems/save.ts
  version: 3;
  // … every SaveV2 field, plus:
  progress: { …; xp: { total: number;                    // all XP ever earned; the level is derived from it
                       ledger: Record<"areaId:kind", n>; // kills per area and kind since the last level-up
                       firstKills: string[];             // foe kinds killed at least once
                       seenRegions: string[] } };        // `${areaId}:${title}` region titles seen
  character: { …; tree: { ranks: Record<nodeId, n>;      // learned nodes (T-076); {} until then
                          slots: [id | null, id | null]; // ability slots; null in slot 1 = the class's own skill
                          respecs: number;               // respecs bought, for the price (T-076)
                          bonusPoints: string[] } };     // bosses whose skill point was paid: 'guardian', 'aldric'
}
```

- **Migration:** `migrate()` goes v0 → v1 → v2 → v3. `migrateV2ToV3` adds `emptyXp()` and `emptyTree()` and moves
  every item lying in `world.drops.well` `SAVE_V2_WELL_SHIFT_PX` (3,168 px: 198 columns, from the Old Well's shaft at
  its column 8 to the Undercroft's at column 50 + `UNDERCROFT_OFFSET` 156; pinned by a test against both maps' entry
  spawns) east, paying TD-044, but only when every item of the list lies inside the old 64 × 48 Old Well: a list with
  any item outside it was written after T-059 in Undercroft coordinates and is left as it is (T-166, BUG-019). A save that is already v3 is never shifted again. `normalizeV3` cleans the new fields
  one by one (`cleanXp`, `cleanTree`: counts must be whole and ≥ 0, unknown kinds are kept, a slot that repeats the
  other is dropped); only a wrong type of the whole `xp` or `tree` makes a save corrupted.
- **Backups:** a v2 save is copied untouched to `backup:v2` once, with the same retry through `pendingBackup` as v0
  and v1; the v2 copy is never pruned.
- **XP in the save:** the illusory wall's discovery is kept once per save by a new flag, `progress.flags.illusory`
  (flags already kept unknown names). Achievements never give XP: they are per browser (`yf:ach`).
- **Newer saves:** a save with `version > 3` is left untouched and read-only.
- `[LIMITATION]` The TD-044 shift applies to every v2 save's `well` items, including a v2 written after T-059 (no
  released save is v2, so no player is affected).

### Save v2 `[IMPLEMENTED]` (D-049, T-056)

`CURRENT_SAVE_VERSION = 2`. `Save` is `SaveV2`: v1's fields, unchanged, plus the bag, the forage taken and the
world the player changed. Feature doc: [features/T-056-save-v2.md](features/T-056-save-v2.md).

```ts
interface SaveV2 {                     // src/game/systems/save.ts
  version: 2;
  createdAt: string; updatedAt: string;
  progress: { chests: string[]; read: string[]; flags: SaveFlags;
              gathered: string[] };     // forage picked up, `${areaId}:${x},${y}`
  character: { relics: string[]; souls: number; look?: HeroLook;
               bag: SaveBag };          // { counts: [id, n][]; hotbar: (id | null)[9]; selected }
  world: { edits: Record<areaId, Record<"cx,cy", string>>;   // a chunk's edits, `${hash}|${runs}`
           drops: Record<areaId, [item, x, y][]> };          // items lying; the newest 200 an area kept
}
```

- **Edits per chunk** (`src/game/systems/edits.ts`, pure): a chunk is 32 × 32 tiles (D-047). Its string is `hash`,
  8 hex digits of FNV-1a over the chunk's tiles as `buildWorld()` built them, then `|` and `;`-joined runs
  `${skip},${count}${ch}` in row order. Only tiles that differ from the area as built are stored. `Game` keeps each
  editable area's tiles as built (`originals`) before applying the save (`restoreWorld()`), and `editTile()`
  re-encodes the touched chunk.
- **Applying edits:** `applyChunk` is all or nothing. A chunk is skipped, and left in the save untouched, when its
  hash no longer matches (the world was repainted), when it does not parse or fit, or when any change fails
  `editAllowed(was, now)` (`systems/dig.ts`): the tile as built must be one the pick breaks (`DIGGABLE`) or open
  air `.`, and the new tile `.` or one an item places (`PLACEABLE`). A stale or hand-edited save can never open
  ward stone or fill warded air (`:`, `world/undercroft.ts` since T-059; `world/well.ts` before).
- **The bag:** ids are plain strings, so a new item never breaks a save; `Bag.restore()` drops an unknown id and cuts
  a count to its stack. A renamed id loads as its new item through `ITEM_ALIASES` (T-065: `pick` → `stone-pick`).
  The hotbar is 9 slots (`SAVE_HOTBAR_SLOTS`); a different size would need v3.
- **Migration:** `migrate()` goes v0 → v1 → v2. `migrateV1ToV2` adds an empty bag, `gathered: []` and
  `world: { edits: {}, drops: {} }`. `normalizeV2` cleans field by field (`cleanBag`, `cleanWorld`); only a wrong
  type at the root or of a whole field makes a save corrupted.
- **Backups by version:** a migrated save is copied untouched to `backup:v0` or `backup:v1`, by the version it came
  from, each written once. Before T-056 every migrated save went under `v0`, so a v1 text would have been filed as
  v0, or not copied at all if a v0 copy existed. A failed backup is kept as `pendingBackup { reason, raw }` and
  `SaveManager.flush` retries it with that reason.
- **Pruning:** after each timestamped backup, `pruneBackups()` keeps the newest `SAVE_BACKUPS_KEPT` (3) under that
  prefix (`corrupted:`, `replaced:`); the v0 and v1 copies are never pruned. Browser storage is about 5 MB per
  origin, counted in UTF-16, and a large world makes each full copy larger. It needs `key()`, `length` and
  `removeItem()` on the storage and is skipped silently without them.
- **Writing:** `SaveManager.beforeWrite` lets the game copy the bag, the gathered keys and the lying items into the
  save just before each write. `Bag.onChange` and `editTile()` mark the save dirty; v1's debounce and flushes apply.
- **Corrupted and newer saves:** as in v1 below; a fresh save is now a v2, and a save with `version > 2` is left
  untouched and read-only.
- **Size:** the worst case tested, the Old Well's lower right chunk (32 × 16 tiles) dug to a checkerboard, is under
  5,000 characters; the whole 64 × 48 Old Well at worst is estimated at about 16 KB, not measured. The playtest's save, with one edited chunk, was 718 bytes.
  The 512 × 192 Undercroft (T-059) has not been measured; measuring it is planned for T-060 (queued).
- **The Old Well grown into the Undercroft (T-059):** edits saved in the old 64 × 48 Old Well fail their chunk hash and
  are skipped. Items saved lying inside ground are lifted to the first open tile above on load (`Hand.unbury()`), or
  let go. Items lying in the old Old Well kept their old coordinates, 198 columns west, until Save v3's migration
  moved them (T-075, TD-044 closed).

### Save v1 `[IMPLEMENTED]` (D-016, T-003)

As T-003 built it. v2 keeps every v1 field and rule unless the section above says otherwise; where this section
names `SaveV1` or version 1 for a fresh or newer save, read the current version (2).

```ts
interface SaveV1 {                     // src/game/systems/save.ts
  version: 1;
  createdAt: string; updatedAt: string;  // ISO dates
  progress: { chests: string[]; read: string[]; flags: Record<string, boolean> };  // guardian, ossuary, aurelheim*
  character: { relics: string[]; souls: number; look?: HeroLook };  // look: T-044, absent until a character is made
}
```

- **Module & adapter:** `src/game/systems/save.ts` is pure TypeScript with no top-level browser globals, so Node tests
  import it directly (`tests/save.test.ts`). `SaveStore` (`load`, `save`, `backup`) hides `localStorage` now
  (`createLocalStorageSaveStore`) so filesystem or Steam Cloud storage can replace it later.
- **Migration:** `migrate(raw)` upgrades version 0 saves (the flat `{ chests, read, relics, souls, guardian, ossuary,
  aurelheimEntered, aurelheimCompleted }` shape) to `SaveV1`, preserving every field. The first time a v0 save is
  migrated, the untouched raw string is written to `yf:adventure:backup:v0` before `yf:adventure` is upgraded. If
  that backup fails, `yf:adventure` is left untouched and `SaveManager` retries the backup before any later write,
  skipping writes while the backup still fails.
- **Corrupted and newer-version saves:** an unreadable or structurally invalid save is copied untouched to a
  timestamped key (`yf:adventure:backup:corrupted:<ISO>`) so later corruptions never overwrite earlier copies. Once
  that backup succeeds, a fresh `SaveV1` is written right away and saving continues normally, with a short
  non-blocking notice inside the game (`.g-notice` in `GameUI`, not an achievement toast); the session stays
  `readOnly = true` only if the backup itself fails. A save with `version > 1` is left completely untouched
  (`readOnly = true`) with a notice stating progress in this session will not be saved.
- **Debounced writes:** `SaveManager` coalesces `markDirty()` writes to at most once per `SAVE_DEBOUNCE_MS` (1000 ms),
  eliminating per-soul storage writes in the frame loop. Pending changes flush immediately on area change
  (`Game.enter()`), exit to the title (`Game.destroy()`), `visibilitychange` (when hidden) and `pagehide`.
- **Future changes:** any change to the save shape adds `version: n+1`, a migration step in `migrate()` and tests.
- **Character creation (T-045):** routing uses `parseSave()` without mutating storage. The creator does not save
  drafts; `Game` applies `GameOptions.look` only to a fresh save, through the existing optional `character.look`.
- [Armor](features/T-107-armor.md) stores collection and slot IDs separately in optional `character.armor`.
  The same equipment drives the portrait, pose atlas and stat modifiers. Armor loot uses a separate
  seeded stream and saves with the source flag or the roaming boss reward.
  Existing saves retain their look, or the original Blade when absent. The title keeps a chosen look in memory
  after starting so returning to play still uses it when storage is unavailable.
- **New game (T-047, D-037):** `startOver(store, look)` returns `started`, `unwritable` (nothing stored and storage
  cannot write: the look stays in memory) or `kept` (the backup or the write failed, so nothing changed).
- `[LIMITATION]` One save slot in browser storage today; multiple slots and Steam Cloud arrive in later milestones.

## Build and assets

- `npm run art`, and therefore `dev` and `build`, runs `scripts/build-art.ts`. It writes:
  - in `public/art/`: the atlases, parallax layers, frames and item icons;
  - in `src/generated/`: `art.ts` (URLs with `?v=<hash>` cache-busting), `atlas.ts` (`ATLAS_URL`, `FRAMES`,
    `FACADE_DOOR_X`), `aurelheim-atlas.ts`, `hero-look.ts` (the look layers' rows and columns, T-044),
    `ui-icons.ts` and `item-icons.ts` (`ITEM_ICONS`, T-065);
  - `public/favicon.svg`.
- **The carved world (T-170):** `scripts/art/scenery/painters.ts` paints ground, walls, buildings and props in up to six
  worker threads onto the fourteen sheets `public/art/scenery-*.png`; `src/generated/scenery.ts` holds where
  each lies. `world/scenery.ts` lays them, `world/fixtures.ts` picks a thing's picture and `world/road-scenes.ts` builds
  the East Road's far ruins. Since T-171 `world/verge-art.ts` lays the ground between road and distance,
  `world/firelight.ts` the light on walls and the shadows at feet, and `world/life.ts` what sways, drips, bends and
  falls ([feature doc](features/T-170-carved-world.md)). All of it reads the area and the clock and changes neither.
- **The living (T-172):** `scripts/lib/figure.ts` sculpts and lights a body, `scripts/art/rig.ts` poses it, and a painter
  for each kind of character makes its frames ([feature doc](features/T-172-the-living.md)). Three sheets are new:
  `public/art/road-foes.png`, `townsfolk.png` (cells in `world/townsfolk.ts`) and `singers.png` (`world/singer-sheet.ts`).
- **Its second pass (T-173):** `scripts/art/arms.ts` and `hazards.ts` paint what the bosses throw and call up onto
  `public/art/arms.png`; `world/arts-art.ts` lays it, `world/beam.ts` draws every beam, `world/warning.ts` every warning,
  and `combat/keys.ts` chooses the drawings between two poses ([feature doc](features/T-173-the-living-second-pass.md)).
- **The item icons (T-065, T-175):** `itemSheet(CATALOGUE, size)` (`scripts/art/icons/index.ts`) paints every catalogue
  item at its index into three sheets of 32 columns, at 24, 48 and 16 cells, each an indexed PNG. `ITEM_ICONS` holds their
  URLs and sizes, `cell`, `cols`, `count` and `catalogue`, a hash of the ids and templates it was painted for, which
  `tests/item-icons.test.ts` checks against the catalogue.
- The output is deterministic: the same code produces the same bytes.
- Vite's `base: './'` keeps every URL relative, so `dist/` runs from any folder or host path.

## Dev tooling

- **`window.__game`** (dev builds only) is the running `Game`. The playtest harness drives it frame by frame:
  [production/TESTING_AND_QA.md](production/TESTING_AND_QA.md#playtest-harness).
- **`scripts/preview-art.ts`** renders the scene and the sprite sheets enlarged, for reviewing art.

## Target architecture `[PROPOSED]`

Reached in behaviour-preserving steps (see TD-001 and the M1 tasks); never as a rewrite. Each step needs the owner's
approval where rule 2 of CLAUDE.md applies.

| Target | Why | First step |
| --- | --- | --- |
| `src/game/data/` balance and content tables (player, blade, dash, relics, blessings, foes, drops, bosses) | Tuning without code changes (R-D3) | `[IMPLEMENTED]` T-004 (`src/game/data/*.ts`, `tests/balance.test.ts`, `npm run measure`) |
| Registries: `FoeKind` → factory, entity kind → handler | New content without editing the core (TD-004) | `[PARTIAL]` Foe registry & open `FoeKind` `[IMPLEMENTED]` in T-005 (D-025); entity-kind handlers, area registration, `AreaId` and boss wiring remain open |
| Systems split out of `Game`: player controller, combat resolution, pickups and economy, traps, arena and boss flow, area grid and dynamic tiles, world renderer | Smaller files with clear owners (TD-001) | `[IMPLEMENTED]` All seven splits done (TD-001 paid; `game.ts` is 1,789 lines after T-009, T-010 and T-011): player controller (`src/game/systems/player.ts`, T-006, D-026), combat resolution (`src/game/systems/combat.ts`, T-023, D-027), pickups, drops and urns (`src/game/systems/pickups.ts`, T-024, D-028), traps (`src/game/systems/traps.ts`, T-025, D-029), arena and boss flow (`src/game/systems/arena.ts`, T-026, D-030), area grid and dynamic tiles (`src/game/systems/area.ts`, T-027, D-031) and world renderer (`src/game/systems/render.ts`, T-028, D-032) |
| `RealmModule` interface: `load()`, `onEnter()`, `update()`, `render()`, `onLeave()`, plus its own state | Realm III and later plug in without touching `Game` (D-015) | Move Aurelheim's arrays and systems behind it |
| Seeded RNG (`createRng(seed)`), passed down instead of calling `Math.random()` | Reproducible descents and deterministic tests (D-014) | `[IMPLEMENTED]` T-011 (D-014: `src/game/engine/rng.ts`, one stream per game injected via live getters on `World`/`LootHost`/`AreaHost` and `FoeSpawnContext`; `Math.random()` kept only for cosmetics); a stream per descent still to come with the descents in M5 (TD-035) |
| Save v1 and the storage adapter | Safety for saves; Steam Cloud later (D-016) | `[IMPLEMENTED]` T-003 (`src/game/systems/save.ts`); Save v2 in T-056 (D-049); Save v3 in T-075 (D-058) |
| Input sources (keyboard, gamepad, touch) feeding one action map, with rebinding | Controller support and configurable controls | `[IMPLEMENTED]` T-010 (D-035: keyboard, touch and standard gamepad feed `Input`'s action map via `engine/gamepad.ts`); rebinding still to come (M8) |
| Small DOM UI components (list, slider, switch, choice, tabs, focus navigation; grid later) | Inventory, shop and settings screens usable with a controller | `[IMPLEMENTED]` T-009 (`src/game/systems/widgets.ts`, D-034) except the grid (M2 inventory) |
| String tables (`src/game/i18n/en.ts`) | Localisation-ready (TD-007) | New text first, then a migration pass |
| A desktop wrapper (Electron is the candidate) with a Steamworks bridge | Steam release (D-013) | The M3 packaging spike; integration in M9 |

### Open-world engine `[PROPOSED]` (D-044)

What a far larger Feilheim to dig into and build on needs from the engine. Each step keeps the existing areas playing
exactly as before (`npm run measure` exact, the smoke test passing) and is proven in the proving ground (T-060)
before content is built on it. Design: [design/DIGGING_AND_BUILDING.md](design/DIGGING_AND_BUILDING.md).

| Part | Today | Target | Task |
| --- | --- | --- | --- |
| Camera | **Done** (D-046): `cameraY()` in `systems/camera.ts` keeps 15-row areas at the fixed height and frames taller ones; TD-019 paid | Follows the wanderer up and down with a dead zone and look-ahead, clamped to the area; 15-row areas keep today's framing | T-053 |
| Tile storage | **Kept flat** (D-047): `AreaGrid.cells`, one `Uint8Array` of `cols × rows` per area, plus `dyn`; chunks index into it | Chunks of 32 × 32 tiles as the unit of caching, edits, saving, light and the painter's hashes, over cells kept in one array per area. D-047 departs here from the first proposal, cells and an edit layer in each chunk; the edit layer comes with T-055 and T-056 (since T-056, the save keeps each chunk's edits against the area as built, D-049) | T-054 |
| Tile caches | **Done** (D-047): `WorldRenderer` paints the tiles and the crypt's back wall in chunks of 32 × 32 tiles as they near the view, paints a stale chunk again before drawing it, and lets far ones go | One cache per chunk, painted when it first nears the view and re-painted only when an edit touches it; far chunks are dropped | T-054 |
| Terrain edits | **Done** (D-048): in an `editable` area the hand digs and places; an edit writes the tile string and `AreaGrid.cells` and re-paints the tile and its neighbours in place; ward stone and every other area refuse edits | Digging and placing change a chunk's cells, re-autotile the neighbours and mark the chunk for re-painting; ward stone and warded places refuse edits | T-055 |
| Light | `Lighting` (`engine/light.ts`) cuts dithered discs from a darkness layer around each light | A coarse light grid per chunk, filled from torches, glowing tiles and the lantern and drawn with the same dither; foes of the dark read it | T-057 |
| World data | **Done for the Undercroft** (D-051, D-052): `world/paint.ts` paints it from a fixed seed around handmade pieces, pinned in tests by one hash of the whole land (not yet a hash per chunk); the other areas are tile strings written by hand in `world/areas.ts` and the realm folders | Set pieces stay written by hand; the deterministic world painter fills the land around them from a fixed seed, and tests pin each chunk's hash | T-059 |
| Saves | **Save v2** (D-049): v1's flags, relics, souls and chests, plus the player's edits per chunk (run-length encoded against the area as built, with a hash of the chunk), the bag, the forage taken and the items lying, with a tested migration from v1 | The save also keeps placed light and the map seen, each added with a version bump and a migration; those two are still to come with T-057 and T-058 | T-056 (done), T-057, T-058 |

**Budgets** `[VALIDATE]` in T-060's perf scenes, on the development PC and with its CPU throttled 4×
([production/PERFORMANCE_STANDARDS.md](production/PERFORMANCE_STANDARDS.md)):

- Re-painting after an edit takes under 2 ms, and a frame re-paints at most one chunk. A probe in T-054 measured a
  full chunk at about 1 ms of script at full speed and 5–7 ms with the CPU throttled 4×; in T-055 the frame after an
  edit in the Old Well took 24.6 ms at 4× with whole chunks marked stale, and 1.12 ms (worst 2.7 ms) once only the
  edited tiles were painted again (TD-040). Painting ahead stays at one chunk a frame.
- Updating the light grid after an edit takes under 1 ms.
- The frame budget holds while digging, building and running through the world.
- A save holding a long session's edits stays under 1 MB in browser storage.

## Constraints `[LIMITATION]`

- **Edits re-paint a window of tiles:** since T-055 an edit paints again only the tile and its eight neighbours, in
  place. That is exact for the dig site's tiles, but not for every theme: the crypt's back-wall pillars read their whole
  column, and Aurelheim's ledge posts and depth shading reach further (TD-040). Those areas are warded today.
- **One save,** in browser storage.
- **The game's frame needs container queries** (Chrome 105+, Safari 16+, Firefox 110+), since T-083 moved every
  breakpoint to `@container frame`. A fixed Resolution scales by `zoom` only where it is standardized (Chrome 128+,
  Firefox 126+), else by a transform; only headless Chrome was tested (D-061, `[VALIDATE]`).
- **Canvas 2D on the main thread,** with no workers. T-012 measured every benchmark scene within budget on the
  development PC and with its CPU throttled 4× ([DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md#performance-baseline)),
  but not on real low-end hardware or the Steam Deck (`[VALIDATE]`,
  [production/PERFORMANCE_STANDARDS.md](production/PERFORMANCE_STANDARDS.md)).
- **The kingdom's world data imports portfolio content,** which needs Vite's `import.meta.env`, so Node tests can
  load only the crypt and Aurelheim without a shim (TD-020).
