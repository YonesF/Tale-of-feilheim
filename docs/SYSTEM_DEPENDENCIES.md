# System dependencies

What depends on what: in the code today, at runtime, and among the systems still to build. Read the relevant section
before changing a system, so the change does not break something downstream. Module layout:
[TECHNICAL_ARCHITECTURE.md](TECHNICAL_ARCHITECTURE.md).

## Module graph today `[IMPLEMENTED]`

```text
src/main.ts
 ├─ src/game/systems/title.ts ── data/looks.ts, systems/save.ts (parseSave), systems/widgets.ts (esc)
 ├─ src/game/systems/pause.ts (renderSettings, applySettingChange) and systems/widgets.ts, for the title's panels
 ├─ src/scripts/display.ts (initDisplay: the resolution frame and fullscreen, T-083) ── scripts/settings.ts
 ├─ src/game/systems/creator.ts ── systems/creator-view.ts, data/looks.ts, systems/look.ts, systems/widgets.ts,
 │                               engine/gamepad.ts, engine/core.ts (loadImage), generated/hero-look.ts, styles/creator.css
 │   └─ systems/creator-view.ts ── data/looks.ts, data/skills.ts, systems/widgets.ts (esc); no DOM (T-051)
 ├─ src/game/systems/wardrobe.ts (loadOwnedCapes: the capes the creator unlocks, T-046)
 ├─ src/game/systems/save.ts (read-only start routing; startOver() is New game's one write, Game owns the rest)
 ├─ src/game/index.ts ── game.css, generated/atlas.ts, generated/art.ts, engine/core.ts (loadImage)
 │   └─ src/game/game.ts
 │       ├─ systems/wardrobe.ts ── data/looks.ts, systems/look.ts, systems/widgets.ts (esc), scripts/storage.ts (yf:capes)
 │       ├─ systems/skills.ts ── data/skills.ts (── data/freeze.ts, data/looks.ts (types)), systems/player.ts, combat/types.ts
 │       ├─ data/player.ts, data/relics.ts, data/drops.ts (── data/freeze.ts; no browser globals)
 │       ├─ engine/core.ts, engine/gamepad.ts (── engine/core.ts (types)), engine/rng.ts (no imports), engine/physics.ts (re-exports PHYS from data/player.ts), engine/feel.ts, engine/light.ts
 │       ├─ world/areas.ts ── world/crypt.ts, world/undercroft.ts, generated/atlas.ts,
 │       │                    content/journey.ts, content/skills.ts ── lib/url.ts (import.meta.env)
 │       │   └─ world/undercroft.ts ── world/paint.ts (pure, no imports: the world painter, T-059), world/types.ts (types) (pure: the Undercroft, T-059)
 │       ├─ combat/registry.ts ── engine/rng.ts (types) (FoeRegistry; no browser globals)
 │       ├─ combat/foes.ts ── data/feilheim.ts, combat/registry.ts (types), engine/core.ts (types), engine/physics.ts, engine/rng.ts (types), combat/types.ts (── engine/rng.ts (types))
 │       ├─ systems/player.ts ── engine/physics.ts, data/player.ts, data/relics.ts, engine/core.ts (types), combat/types.ts (types), scripts/sound.ts (types) (PlayerController, PlayerHost; no browser globals)
 │       ├─ systems/combat.ts ── data/player.ts, data/relics.ts, combat/types.ts, engine/physics.ts (types), engine/feel.ts (types), combat/foes.ts (types), systems/player.ts (types), scripts/sound.ts (types) (PlayerCombat, CombatHost; no browser globals)
 │       ├─ systems/pickups.ts ── data/player.ts, data/relics.ts, data/drops.ts, combat/types.ts, engine/physics.ts (types), engine/core.ts (types), engine/feel.ts (types), engine/light.ts (types), engine/rng.ts (types), systems/player.ts (types), systems/combat.ts (types), systems/save.ts (types), scripts/sound.ts (types) (Loot, LootHost; no browser globals)
 │       ├─ systems/traps.ts ── engine/physics.ts, data/player.ts, combat/types.ts, engine/core.ts (types), engine/light.ts (types), systems/combat.ts (types), scripts/sound.ts (types) (Traps, TrapsHost; no browser globals)
 │       ├─ systems/arena.ts ── engine/physics.ts, data/feilheim.ts, combat/types.ts, engine/core.ts (types), engine/feel.ts (types), engine/light.ts (types), combat/foes.ts (types), systems/player.ts (types), systems/combat.ts (types), systems/save.ts (types), scripts/sound.ts (types) (BossArena, ArenaHost; no browser globals)
 │       ├─ systems/area.ts ── engine/physics.ts, data/player.ts, combat/types.ts, engine/core.ts (types), engine/feel.ts (types), engine/light.ts (types), engine/rng.ts (types), world/types.ts (types), systems/player.ts (types), systems/save.ts (types), scripts/sound.ts (types) (AreaGrid, cellOfTile, AreaHost; no browser globals)
 │       ├─ systems/render.ts ── generated/atlas.ts, data/player.ts, systems/chunks.ts, engine/core.ts (types), engine/physics.ts (types), engine/feel.ts (types), engine/light.ts (types), combat/foes.ts (types), combat/types.ts (types), world/types.ts (types), systems/player.ts (types), systems/combat.ts (types), systems/pickups.ts (types), systems/traps.ts (types), systems/arena.ts (types), systems/area.ts (types), aurelheim/index.ts (types) (WorldRenderer, frameKey, tileHash, WorldRendererHost; no browser globals)
 │       ├─ systems/camera.ts ── data/freeze.ts (pure: the camera's height, T-053)
 │       ├─ systems/chunks.ts (pure, no imports: the tile world in chunks, T-054)
 │       ├─ systems/craft.ts ── data/catalogue.ts (── data/items-rare.ts, data/items-misc.ts; T-065) (pure: the items, the hand recipes and the bag, T-055)
 │       ├─ systems/dig.ts ── systems/craft.ts (ITEMS, for PLACEABLE since T-056), engine/physics.ts (types), world/types.ts (types) (pure: what digs, reach, where a block goes, which saved edits are allowed, the stations near, T-055, T-056, T-063)
 │       ├─ systems/hand.ts ── systems/craft.ts, systems/dig.ts, world/types.ts (types), engine/physics.ts (types) (pure: the hand, T-055)
 │       ├─ systems/bag-ui.ts ── generated/dig.ts, generated/item-icons.ts, data/catalogue.ts (ICON_INDEX), systems/craft.ts, systems/hand.ts (types) (hotbar DOM, bag panel HTML, the hand's marks, T-055)
 │       ├─ systems/ui.ts ── scripts/sound.ts, engine/core.ts (types), engine/gamepad.ts, systems/widgets.ts
 │       ├─ systems/hud.ts ── data/relics.ts, generated/atlas.ts
 │       ├─ systems/panels.ts ── content/index.ts, generated/art.ts, lib/url.ts, systems/prompts.ts
 │       ├─ systems/prompts.ts ── engine/keybinds.ts (control names by device; live key names since T-096)
 │       ├─ systems/widgets.ts (menu list, slider, switch, choice, tabs, focus navigation)
 │       ├─ systems/pause.ts ── scripts/settings.ts, scripts/display.ts (the Display tab's Fullscreen and Resolution, T-083), systems/panels.ts, systems/prompts.ts (types), systems/widgets.ts
 │       ├─ systems/save.ts (Save v2, SaveStore, SaveManager; no top-level browser globals; T-056)
 │       ├─ systems/edits.ts ── systems/chunks.ts (pure: a chunk's saved edits, hash and runs, T-056)
 │       ├─ scripts/settings.ts ── scripts/storage.ts
 │       ├─ scripts/sound.ts (── scripts/settings.ts, scripts/storage.ts), scripts/achievements.ts (── scripts/storage.ts)
 │       └─ aurelheim/index.ts   (type-only import; code loaded by dynamic import())
 │           ├─ data/aurelheim.ts (── data/freeze.ts; stays inside lazy chunk, exposed via AurelheimBundle.combat)
 │           ├─ aurelheim/world.ts, foes.ts (+ AURELHEIM_FOES), aldric.ts ── data/aurelheim.ts, combat/foes.ts (Foe, walk), combat/registry.ts (types), combat/types.ts, engine/rng.ts (types)
 │           ├─ aurelheim/render.ts, audio.ts (── scripts/sound.ts audioGraph)
 │           └─ generated/aurelheim-atlas.ts
 └─ engine/gamepad.ts, engine/rng.ts, scripts/settings.ts, scripts/sound.ts, scripts/achievements.ts, generated/ui-icons.ts, generated/art.ts
scripts/build-art.ts ── scripts/art/*, scripts/lib/*, src/game/data/catalogue.ts (the item icons, T-065; scripts/art/dig.ts takes the ramps of scripts/art/icons/core.ts since T-063)  →  writes public/art/*, src/generated/*, public/favicon.svg
scripts/smoke.ts, scripts/measure.ts, scripts/perf.ts ── scripts/lib/cdp.ts (headless Chromium/Edge over CDP)
tests/*.test.ts (incl. rng.test.ts) ── data/*, combat/registry.ts, combat/foes.ts, aurelheim/*, world/crypt.ts, world/areas.ts (via url.ts shim), engine/physics.ts, engine/feel.ts, engine/gamepad.ts, engine/rng.ts, systems/player.ts, systems/combat.ts, systems/pickups.ts, systems/traps.ts, systems/arena.ts, systems/area.ts, systems/render.ts, systems/camera.ts, systems/chunks.ts, systems/prompts.ts, systems/save.ts, scripts/settings.ts, scripts/display.ts (display.test.ts, T-083), scripts/sound.ts, generated/atlas.ts, scripts/lib/png-decode.ts
```

**Boundaries that hold today:**

- `src/game/data/*` has no browser globals and is deep-frozen; `data/aurelheim.ts` and `AURELHEIM_FOES` are imported
  only from `aurelheim/*` (plus Node tests/scripts) so Vite keeps Aurelheim lazy-loaded.
- `combat/registry.ts` has no browser globals, entries are stateless with no closures over `Game`, and foes depend only
  on `combat/types.ts` (`World`, `Box`), their balance tables and the engine. They never import `Game`.
- `systems/player.ts` (`PlayerController`, D-026) has no browser globals at import time, mutates the shared `Body` at
  `Game.player` in place, and reaches `Game` only through `PlayerHost` and `PlayerInput`.
- `systems/combat.ts` (`PlayerCombat`, D-027) has no browser globals at import time, imports nothing from
  `aurelheim/` or `data/aurelheim.ts`, shares `Game.player`, `PlayerController` and `Feel`, and reaches `Game` only
  through `CombatHost`.
- `systems/pickups.ts` (`Loot`, D-028) has no browser globals at import time, imports nothing from `aurelheim/`,
  `data/aurelheim.ts` or `world/areas.ts` (`tileSize` is passed via constructor), shares `Game.player`,
  `PlayerCombat`, `Feel` and readonly `Save` (`SaveV2` since T-056), and reaches `Game` (including dynamic save writes and particle emits)
  only through `LootHost`.
- `systems/traps.ts` (`Traps`, D-029) has no browser globals at import time, imports nothing from `aurelheim/`,
  `data/aurelheim.ts` or `world/areas.ts` (`tileSize` is passed via constructor), never caches `map`, `cells` or `ents`
  across areas, shares `Game.player` and `PlayerCombat`, and reaches `Game` only through `TrapsHost` (without
  duplicating `STONE` or `RIM`).
- `systems/arena.ts` (`BossArena`, D-030) has no browser globals at import time, imports nothing from `aurelheim/`,
  `data/aurelheim.ts` or `world/areas.ts` (`tileSize` is passed via constructor), never caches `area.arena`, `map` or
  `cells` across areas (passed per call or read live via `ArenaHost`), shares `Game.player`, `PlayerController`,
  `PlayerCombat`, `Feel` and `Save`, and reaches `Game` only through `ArenaHost` (without duplicating `STONE`).
- `systems/area.ts` (`AreaGrid`, `cellOfTile`, D-031) has no browser globals at import time, imports nothing from
  `aurelheim/`, `data/aurelheim.ts` or `world/areas.ts` (`tileSize` is passed via constructor), never caches `area` or
  `reduced` between calls (passed per call along with `time`, camera, view width, `RIM` and ambient rate), shares
  `Game.player`, `Feel` and `Save`, and reaches `Game` only through `AreaHost` (without duplicating `STONE` or `RIM`).
- `systems/render.ts` (`WorldRenderer`, `frameKey`, `tileHash`, D-032) has no browser globals at import time (offscreen
  canvas creation is injected via `WorldRendererHost.createCanvas()`), imports nothing at runtime from `aurelheim/`
  (type-only imports only), `data/aurelheim.ts` or `world/areas.ts` (`tileSize` is passed via deps), shares `Game`'s
  live engine and system instances (`r`, `lighting`, `fx`, `feel`, `player`, `pc`, `combat`, `loot`, `traps`,
  `bossArena`, `grid`, `img`) so harness method wraps stay transparent, and reads live frame state only through
  `WorldRendererHost`.
- `systems/camera.ts` (D-046) is pure: no browser globals, no imports but `data/freeze.ts`, and no state but the
  `VerticalCam` that `Game` passes in. It takes the area's size, the tile size and the view's height on each call.
- `systems/chunks.ts` (D-047) is pure: no browser globals and no imports. It knows tile and pixel geometry and which
  chunks of a layer are painted, never a canvas: `WorldRenderer` paints the chunks and hands them in.
- `world/paint.ts` and `world/undercroft.ts` (T-059) are pure: no browser globals, and no `Math.random()`, `Date` or
  game rng, so the Undercroft is the same in every game and in Node.
- `systems/craft.ts`, `systems/dig.ts` and `systems/hand.ts` (D-048) are pure: no browser globals. The hand reads the
  world through `HandWorld` (the area, the wanderer, the bodies, `floorAt()`, `editTile()`) and reports through its
  `events`; `Game` supplies both and owns the input, sounds and the re-painting.
- Aurelheim reaches `Game` only through its bundle object and the same `World` API.
- Area files are pure data builders.

Added by T-085 to T-111, and not drawn in the graph above: `engine/keybinds.ts`; `systems/key-editor.ts`,
`bag-hero.ts`, `armory.ts`, `compass.ts`, `rites.ts` and `skyworks.ts`; `combat/vesper.ts`, `stars.ts` and
`sorenna.ts`; the painters `world/fen-art.ts`, `star-art.ts` and `cast-art.ts`; and `src/title-scene/`, which only
`src/main.ts` imports. What each owns: [TECHNICAL_ARCHITECTURE.md](TECHNICAL_ARCHITECTURE.md#repository-layout).

## Runtime couplings `[IMPLEMENTED]`

These links are not visible in the imports, but break things when changed:

| If you change… | …this depends on it |
| --- | --- |
| Save field `guardian` | The Guardian spawns already defeated. The crypt's exit gate is open. The Vesperfen portal spawns (`spawnCryptPortal`). The map lists the bell ferry |
| Save field `maera` | With `guardian`, unlock the Stjernheim portal and its map destination. Suppress Maera on re-entry |
| Save flag `progress.flags.sorenna` | With `guardian` and `maera`, unlock the Aurelheim portal and its map destination. Suppress Sorenna on re-entry |
| Save flags `progress.flags["stjern.…"]` | Lenses (the dome's door), shards and chart rewards, won trials, rested shrines (map markers) |
| Save field `relics` | `maxHp` (Emberheart), dash cooldown and shield (Phantom Sigil), blade damage (Bloodstone), run speed (Wanderer's Grace), the HUD's relic icons, the `relics` achievement |
| Save fields `chests` and `read` | Chests stay open. Lore and milestones count as read. The `scholar` achievement uses the read Library branches (session only) |
| Content ids (chest, shrine, relic, achievement ids) | Saved progress. Renaming one orphans the player's data (CODING_STANDARDS: ids are save data) |
| Shrine ids and `spawns` keys | Checkpoints (`checkpoint.spawn`) and respawn. Tests check that every crypt checkpoint is a safe spawn |
| `content/journey.ts` and `content/skills.ts` | **The kingdom's layout:** one milestone per journey entry along the Forgotten Road, one lectern per skill branch in the Library. Removing portfolio content (Q-002) reshapes these areas |
| View height (15 rows) | `Game.resize()` caps the view at `VIEW_ROWS` (`systems/camera.ts`). An area 15 rows tall keeps the fixed camera height; a taller one gets the vertical camera (T-053) |
| Atlas frame names in `scripts/art/*` | `FRAMES` lookups in `game.ts`, `systems/render.ts`, `systems/hud.ts`, `world/areas.ts`, the foes, and the tests that measure the drawn weapons |
| Tile characters in a legend | `AreaGrid.build()` / `cellOfTile()` (`src/game/systems/area.ts`), `WorldRenderer`'s chunk painter (`paintTiles()` in `src/game/systems/render.ts`), the Aurelheim tile renderer, and the maps in `tests/adventure.test.ts` and `tests/aurelheim.test.ts`, which call `cellOfTile()` (T-016, TD-006 paid), and in the editable areas `DIGGABLE`, `GROUND`, `PLACEABLE` and `STATIONS` (`src/game/systems/dig.ts`, T-055, T-063) |
| The Undercroft's painted land (`world/paint.ts`, `world/undercroft.ts`, `UNDERCROFT_OFFSET`) | Saved edits: a chunk whose ground changes fails its hash and its edits are skipped (D-049). Items a v2 save left lying in the Old Well are moved 198 columns (shaft to shaft: 50 + `UNDERCROFT_OFFSET` − 8) on the v2 → v3 migration, only when the whole list lies inside the old Old Well (TD-044, paid in T-075, corrected in T-166; `SAVE_V2_WELL_SHIFT_PX` is pinned to both maps' entry spawns). `tests/painter.test.ts` pins the land; a deliberate change bumps `PAINTER_VERSION` (T-059) |
| Foe `kind` strings, area ids and region titles | XP (T-075): `XP.kills` is keyed by `kind`, the anti-grind ledger by `areaId:kind` and the regions seen by `areaId:title`, all in the save. Renaming one pays a kill or a region again, or leaves the ledger orphaned; a new foe kind pays 0 XP until it is added to `XP.kills` (`src/game/data/xp.ts`) |
| The area id `well` | The Undercroft keeps it: saves (edits, drops, forage keys) and the kingdom's well door name it (T-059) |
| `Foe` base class or `World` API | Every foe in both realms, King Aldric, and both test files |
| `PHYS` (`data/player.ts`, re-exported from `engine/physics.ts`) | Player movement, every walking foe (`walk()`), level geometry the tests assume reachable (jump heights, dash gaps) |

## Build order for planned systems

`[PROPOSED]` This order follows from the dependencies below; the milestones in
[DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md) follow it. An arrow reads "is needed by".

```mermaid
flowchart LR
  VC[Version control] --> SMOKE[Browser smoke test]
  SMOKE --> REFAC[game.ts split]
  SAVE[Save v1 + adapter] --> ITEMS
  DATA[Balance data tables] --> REG[Registries]
  DATA --> ITEMS[Item and effect model]
  REG --> REFAC
  RNG[Seeded RNG] --> LOOT[Loot tables]
  RNG --> DESC[Descent assembly]
  INPUT[Input sources + gamepad] --> UIC[UI components]
  UIC --> PAUSE[Pause + settings]
  UIC --> INV[Inventory]
  ITEMS --> INV
  ITEMS --> RELIC[Relics as items]
  INV --> EQUIP[Equipment slots]
  INV --> SHOP[Merchants]
  SOULS[Soul economy rules] --> SHOP
  EQUIP --> SMITH[Blacksmith upgrades]
  SAVE --> QUEST[Quest flags + quests]
  REFAC --> REALM[Realm module interface]
  REALM --> HUB[Feilheim hub services]
  SHOP --> HUB
  SMITH --> HUB
  QUEST --> HUB
  DESC --> SLICE[M2 vertical slice]
  HUB --> SLICE
  LOOT --> SLICE
  EQUIP --> ABIL[Abilities + ember]
  ABIL --> TREE[Skill tree]
  TREE --> M3[M3 progression depth]
  SMITH --> CRAFT[Crafting + materials]
  CRAFT --> M3
```

| Order | System | Needs | Why this order |
| ---: | --- | --- | --- |
| 1 | Version control | — | No refactor is safe without history and diffs |
| 2 | Browser smoke test | Version control | Catches regressions the Node tests cannot see (UI, loading, rendering) before refactors begin |
| 3 | Save v1 and adapter | — | Every new system adds saved state, so the format must be versioned **before** it grows |
| 4 | Balance data tables | — | Items, modifiers and difficulty all read values from data. Moving them later means touching every system twice |
| 5 | Registries (foes, entity kinds) | Balance data | New content (elites, new realms) plugs in without editing `Game` |
| 6 | Split of `game.ts`, in steps | Smoke test, registries | Every system after this one would otherwise grow the 2930-line class |
| 7 | Seeded RNG *(done, T-011, D-014; per-descent stream is TD-035)* | — | Loot tables and descents must be reproducible for testing and fairness checks |
| 8 | Input sources and gamepad, UI components *(input sources & gamepad done, T-010; UI components except grid done, T-009)* | — | Inventory, shop and pause screens must work with a controller from the start; adding it afterwards means rebuilding them |
| 9 | Item and effect model | Balance data, save v1 | Relics, equipment, consumables and blessings become one modifier system instead of string checks in `Game` (TD-016) |
| 10 | Inventory, equipment, merchants, upgrades | Items, UI components, souls | The vertical slice's economy: souls finally have sinks |
| 11 | Quests | Save v1 (flags), dialogue | The settlement needs reasons to talk to its people |
| 12 | Realm module interface | `game.ts` split | Realm III must not repeat TD-005 |
| 13 | Descent assembly | Seeded RNG, registries | Roguelite runs built from handcrafted chambers (R-R3) |
| 14 | Abilities (ember), skill tree, attributes | Equipment, balance data | Builds need gear and a resource first, or the tree has nothing to branch from |
| 15 | Crafting and materials | Upgrades, loot | Deepens the economy after it is proven in M2 |
| 16 | Desktop packaging spike | Save adapter, input | Proves the Steam path early (M3); the integration itself waits for M9 |

`[PROPOSED]` (D-043, D-044) The open-world re-plan puts the world engine first in M2. The vertical camera (T-053)
and the chunked tile world (T-054) are done (D-046, D-047), and so are digging and placing (T-055, D-048), Save v2 (T-056, D-049), crafting v2 (T-063) and the world painter
(T-059, D-051, D-052); the chunks are needed by light (T-057), and the explored map and travel (T-058) build on Save v2. The proving
ground (T-060) needs them all. Orders 9–12 follow in M2's second stage, where building, homes and the town's services
also need digging and placing, quests and the item model. Descent assembly (order 13) moves to M5.

## External dependencies

| Dependency | Used for | Status |
| --- | --- | --- |
| Node 24 | Art build and tests (native TypeScript) | `[IMPLEMENTED]`. An older Node cannot run the scripts |
| Vite 8, TypeScript 6, `@types/node` | Dev server, bundling, type checking | `[IMPLEMENTED]` dev dependencies |
| Canvas 2D, WebAudio, `localStorage`, `ResizeObserver`, `matchMedia`, Pointer Events | The game at runtime | `[IMPLEMENTED]`. Browsers other than Chromium are untested (`[VALIDATE]`) |
| Fullscreen API, CSS container queries, CSS `zoom` | Settings → Display (T-083, D-061): the Fullscreen switch; the game's frame, whose breakpoints read the frame (`@container frame`, `cqw`/`cqh`); a fixed Resolution scaled by `zoom` where a run-time check finds standardized zoom (Chrome 128+, Firefox 126+), else by a transform | `[IMPLEMENTED]`, tested in headless Chrome only. Container queries need Chrome 105+, Safari 16+, Firefox 110+ `[LIMITATION]`; Firefox, Safari and legacy-zoom browsers `[VALIDATE]` |
| Gamepad API | Controller support | `[IMPLEMENTED]` T-010 (D-035; real controller `[VALIDATE]`) |
| Electron (candidate) and steamworks.js (candidate) | Desktop build, achievements, Steam Cloud | `[PROPOSED]` (D-013). Spike in M3, integration in M9 |
| Fonts: Jersey 10, Pixel Operator, Alegreya Sans | UI and text | `[IMPLEMENTED]` self-hosted woff2. Licences recorded and shipped in `public/licenses/` (T-020, [production/ASSET_MANAGEMENT.md](production/ASSET_MANAGEMENT.md#licences-and-provenance)) |
