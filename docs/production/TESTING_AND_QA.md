# Testing and QA

Single source of truth for the test strategy, the regression checklist, the playtest harness and bug reporting.
Known bugs live in [../DEVELOPMENT_STATUS.md](../DEVELOPMENT_STATUS.md#known-bugs). Each bug hunt, with root causes and proof, is recorded in [BUG_TRACKER.md](BUG_TRACKER.md).

## Layers

| Layer | Tool | Covers | Status |
| --- | --- | --- | --- |
| Type check | `npm run check` (tsc, strict) | The whole repository | `[IMPLEMENTED]` |
| Unit and integration (Node) | `npm test` (`node --test`, `node:assert/strict`) | Physics, foes, bosses, level geometry, generated art, balance tables, foe registry, player controller, combat resolution, pickups/loot, traps, arena/boss flow, area grid, world renderer, Save v1 and v2 and the saved terrain edits, player settings, gamepad input, control prompts, seeded RNG, font licences, Aurelheim's knight barks, one-way platforms | `[IMPLEMENTED]`, 1021 tests (2026-12-23, T-171) |
| Build | `npm run build` | Bundling, relative paths, art generation | `[IMPLEMENTED]` |
| Browser smoke test | `npm run smoke` (`scripts/smoke.ts`, headless Chromium/Edge over CDP) | Boot, title, the character creator (T-045), the main menu (T-047), the Cloakwright's stall (T-046), every class skill (T-048), movement, Map/Esc panel, Esc pause menu → Return to title → second Begin, desktop & touch panel-overflow/visibility audit (all 30 panels + 4 pause views + `[data-quest]` at `1280×600` & `360×640`, `.g-touch` hidden, rendered controls, 4 real-touch Act tap-through cases), achievement toasts over loot panel and touch pads (layering, pass-through input, non-focusable, auto-dismissal), pause menu / settings / persistence / live reduced-motion & screen-shake / panel-key & held-Esc checks, and full gamepad play/menus/prompts/focus-rings/disconnect, no console/network errors | `[IMPLEMENTED]` T-002, T-007, T-008, T-009, T-010, T-045, T-047 |
| Several games at once | `npm run online-smoke`, `online-courts`, `online-hearth`, `online-nights` (three or four headless browsers over real WebRTC, with an introduction server of their own; `scripts/lib/online.ts`). Run each alone; the two for the Hearthwild take `-- --slow` for a poor line | Joining, the story with its bosses, the Hearthwild's ground, chests, creatures, nights, neighbours and lifts in company, leaving and coming back, whose save keeps what (T-180) | `[IMPLEMENTED]` |
| Balance measurement | `npm run measure` (`scripts/measure.ts`, Node + `window.__game` over CDP) | Run speed, jump height, blade, dash, health, knockback, relics/blessings, foe/boss hits-to-kill, attack cycles, drops, area-spawn snapshots, 10-segment seeded player trace (`759` frames), 6-segment seeded combat trace (`669` frames), 5-segment seeded loot trace (`369` frames), 5-segment seeded trap trace (`533` frames), 4-segment seeded arena trace (`280` frames), seeded area trace (`7` builds + `206` frames), seeded render trace (`7` builds + `75` frames + `5` canvas pixel hashes), 6-segment seeded obstacle trace (`372` frames), 8-segment seeded interaction trace (`81` frames), full-descent seed replay (`browser.seedTrace`, 3 fresh pages), the camera trace in a 48-row cavern (`browser.cameraTrace`) and the chunk trace (`browser.chunkTrace`: seams in every theme and a 96-row cavern) against `tests/balance-baseline.json` | `[IMPLEMENTED]` T-004, T-005, T-006, T-011, T-023–T-028, T-032, T-033, T-053, T-054 |
| Performance benchmark | `npm run perf` (`scripts/perf.ts`, headless Chromium/Edge over CDP) | Frame rate, update and render times and the worst frame in the five benchmark scenes at 1× and 4× CPU, a save write's time, and `loop.perf` against the frames' own timings | `[IMPLEMENTED]` (T-012); budgets reported, not enforced |
| Regression checklist | A person or an agent, by hand | The whole game, before a task counts as done | `[PROPOSED]` below |
| Playtests | The harness (internal); people (from M2) | Feel, fairness, balance, clarity | `[PARTIAL]` |
| Release QA | Platform checklists | Desktop builds, Steam features | `[PROPOSED]` M9 |

## Existing tests `[IMPLEMENTED]`

> **Since T-179 (D-148)** `hand`, `edits`, `craft`, `crafting-v2` and `bag-ui.test.ts` are gone with the modules they
> covered, and the Undercroft's part of `painter.test.ts` with them; what is said about them below is history.
> `tests/story-unbuilt.test.ts` holds that no story place can be changed, that the Well leads nowhere, and that an old save
> keeps its bag and edits; `tests/equipment.test.ts` covers the equipment screen.

**`tests/adventure.test.ts`:**

- builds the crypt's tile map through the game's own `cellOfTile()`, with the hollow wall unbroken and the arena's
  gates shut (T-016);
- attack boxes end where the drawn weapon does;
- the Guardian's charge always ends against a wall, earning the stagger;
- a rising skeleton can be struck once its bones gather, and keeps rising;
- a skeleton still punishes standing in reach of its lunge;
- every crypt checkpoint is a spawn point on solid ground, clear of waking foes;
- the physics never leaves a body inside a wall;
- crypt foes (the Guardian through both phases, a crow's dives and six skeletons) roll only from the world RNG, so one
  seed replays identically under two `Math.random()` noise streams and another seed differs (T-011).

**`tests/area.test.ts`:**

- drives `AreaGrid` and `cellOfTile()` (`src/game/systems/area.ts`) with a stub `AreaHost`, real `Feel`, real `Save`
  and shared `Body` on hand-made `AreaDef`s and real `crypt()` (`src/game/world/crypt.ts`), asserting exact equality
  with `BLADE` and `tests/balance-baseline.json` (`browser.areaTrace`):
  - `cellOfTile()` across every legend character and all four themes (pinning `'F'` as `Cell.Air` only in Aurelheim,
    `'G'` open vs closed, `'X'` unbroken vs broken, and unknown characters as `Cell.Air`), row-major `build()` scan
    order, `map.cell()` reflecting live writes to `cells`, and real `crypt()` unbeaten/beaten counts against the
    baseline;
  - crypt rims covering `#`, `B` and `=` beneath `.`, `^` or `t`, closing runs at the right edge, skipping row `0` and
    producing none outside the `crypt` theme;
  - random entity groups drawing `members − 1` spawn rolls per group from `AreaHost.rng` (with `Math.random()` throwing)
    in `Object.entries` order (pinned with distinct per-group rolls so reversed group order fails), keeping the first `n`
    after Fisher-Yates shuffle, keeping ungrouped entities and preserving original entity order (including on real
    `crypt()`);
  - `groundBelow()`, `solidAt()` and `groundAt()` across ceilings, `OneWay`, `Solid`, `Air`, fallthrough (`rows × T`),
    all four corners and all four out-of-bounds edges (including `x`-edge checks winning over `r < 0`);
  - `groundBelow(x, fromRow)` looking down from a spawn row in a 30-row area, taller than the view, and from rows `0`,
    `3` and `5` (T-053);
  - hollow wall reset from `flags.ossuary`, one hit per swing via `atk.hit` holding `cracked`, all four strict
    `overlap()` edges of a single `'X'` tile pinned to `1 px`, each of rows `3`, `4` and `5` hittable on its own, all
    9 `hitWall()` effects in exact order with exact arguments, shatter at `BLADE.crackedWallHits` (3), and
    `tickWallShake()` matching baseline break-frame shake;
  - `emitHollowWallDust()` drawing once per call while unbroken even without `'X'` tiles, strict `<` threshold,
    `r === 5` and `|c·T − body.x| < 200`, exact particle arguments, reduced-motion rate `0.3`, and zero draws once
    broken;
  - `addWallLight()` lighting only unbroken row-4 `'X'` tiles at `(c·T + 8 − camX, r·T + 8 − camY, 14, 0.35)`;
  - `checkIllusoryWall()` running in `kingdom` only, reading `area.tiles` at player centre (not left edge or feet),
    firing `unlockIllusory()` then `sfx('door')` once only, and surviving rebuilds;
  - `drawDynamicTiles()` and `drawRims()` checking `'I'` floor/wall art and `1` vs `0.45` alpha, `'X'` art and jitter,
    `'t'` spike phase and phase-1 rattle, reduced motion suppression, `dyn` order and exact pixel culling boundaries.

**`tests/arena.test.ts`:**

- drives `BossArena` (`src/game/systems/arena.ts`) with a stub `ArenaHost`, real `Guardian`, real `PlayerController`,
  real `PlayerCombat`, real `Feel`, real `Save` and shared `Body` on a test-owned `TileMap` + `Uint8Array` cells,
  asserting exact equality with `GUARDIAN` and `tests/balance-baseline.json` (`node.guardian`, `browser.health`):
  - `setGate()` ignoring unknown columns and same state, turning cells `Cell.Solid` immediately on close, waiting for
    `k < 0.5` on open, and triggering `'gate'` sfx + exact `0.2` shake both ways;
  - `updateGates()` moving `k` at `3/s` closing and `1.6/s` opening (clamped), turning columns `Cell.Air` on the exact
    frame `k` drops below `0.5` (not at `0.5`), and firing the landing burst once with exact position and arguments;
  - `setupArea()` configuring phase and both gates for crypt unbeaten, crypt beaten, and non-crypt arenas;
  - `updateGuardian()` locking in strictly on left-edge `p.x > trigger` while `idle`, `!boss.dead` and `playerActive()`,
    closing entrance only, waking `Guardian`, showing the title, and refreshing the boss bar every frame while `fight`
    and `!combat.dying`;
  - `blockByBoss()` pushing out left and right (decided by player centre, not left edge), zeroing `vx` only when moving
    in, honouring the `6 px` top allowance, and skipping dash, charge, dormant, rising, dead, `!playerActive()` and
    solid wall probes;
  - shockwaves travelling at `GUARDIAN.shockwave.speed`, pinning the hit box's top, left and right edges to the pixel,
    stopping at walls (`t = 99`) and expiring at `GUARDIAN.shockwave.duration` without hurting an overlapping player,
    knocking back along travel even at `9.5 px` past player centre in both directions (pinning the knockback offset
    above `9.5 px`, the maximum an overlapping hit can distinguish), and drawing one `Math.random()` per shock per
    frame (emitting particles strictly below `sdt × 30`);
  - `winBoss()` executing all 10 effects in exact order (including opening entrance before exit, relic at
    `(boss.x, boss.y − 30)`, `1400 ms` `hideBoss` and `1200 ms` `spawnCryptPortal(true)` callbacks), wired via
    `attachGuardian()` to `Guardian.onDefeat`.

**`tests/aurelheim.test.ts`:**

- builds Aurelheim's tile map through the game's own `cellOfTile()`, with its gates shut (T-016);
- the portal frames and Aurelheim's separate lazy assets exist and decode;
- the world has all 5 areas, obstacles and safe checkpoints;
- enemy and King Aldric attack boxes align with their sprites;
- the Sentinel blocks frontal hits but takes damage when flanked or recovering;
- the Dawn Archer telegraphs, fires visible arrows and backsteps;
- the Gilded Champion's two-hit combo leads into a fair punish window;
- Aldric moves through Phase I → II → III without a double trigger or softlock;
- Aldric's Phase II patience ends a duel the player only evades;
- the physics never traps a body inside a wall;
- King Aldric's duel rolls only from the world RNG, replaying identically under two `Math.random()` noise streams and
  differing under another seed (T-011).

**`tests/aurelheim-art.test.ts`:** (T-049)

- every Aurelheim sprite has the name and size `src/generated/aurelheim-atlas.ts` gives it, 174 frames on a
  512 × 519 sheet, and each foe's animations keep their frame counts;
- `selout()` edges each part in its own ramp's darkest shade, and where two parts meet the darker outline wins;
- no character, effect, prop or portal frame uses the old ink outline (`A.ink`, `A.inkSoft`);
- every character frame's silhouette is edged in at least three colours;
- the five foes and the cloth props wear sky blue, and no sprite uses burgundy;
- crimson is on every frame of Aldric and on the corrupted effects, never on the radiant ones, and among the props
  only on the decree, the note, the portrait and the broken statue.

**`tests/aurelheim-scenes.test.ts`:** (T-050)

- the sky, far and mid layers are 960 × 270 and the palace 480 × 224, as `src/generated/aurelheim-atlas.ts` records,
  and each of the six peaks tops out within two rows of its summit;
- the far and mid skylines meet across the seam, and no layer changes more across the seam than beside it;
- each peak's snow ends in a smooth line, not in teeth;
- the gilded building on the far layer is one landmark, at most 90 px wide and centred on the cliff at x = 676;
- the sun's core is centred on `AU_SUN`, inside the first screen and above the peaks;
- no backdrop uses burgundy, and the palace carries sky-blue cloth;
- no backdrop pixel is near-black.

**`tests/balance.test.ts`:**

- pins every value in `src/game/data/` (`player.ts`, `relics.ts`, `drops.ts`, `feilheim.ts`, `aurelheim.ts`), checks
  relic/blessing texts and order, verifies `PHYS` and `ALDRIC_*` re-exports, and asserts every table is deep-frozen;
- checks that the header comment of `src/game/aurelheim/aldric.ts` names the phase thresholds its code uses:
  `ALDRIC_PHASE2_HP` for Phases I and II, `ALDRIC_FINAL_HP` for Phase III (BUG-003, T-013).

**`tests/barks.test.ts`:**

The knight barks' only cover: no `npm run measure` trace draws a bark (TD-036, T-029).

- `BARK_FONT` is the family `--font-pixel` names first, at a size its `size-adjust` turns into 16px, and equals the
  echo's `ECHO_FONT`;
- `wrapBark()` breaks only between words and greedily, keeps every word, and gives a word wider than the line a line
  of its own;
- `drawAurelheimCombatFx()` on a recording fake 195 art pixels wide (a portrait phone) wraps King Aldric's longest
  bark onto two lines one `BARK_LINE` apart, on one pill that grows by a line and stays inside the view; 421 px wide,
  the same bark stays one line on a `BARK_PILL_H` pill.

**`tests/camera.test.ts`:** (T-053)

- areas one view tall keep the fixed height the game used before, at four view heights, indoors and outdoors, and
  `cameraY()` keeps them there whatever the wanderer does;
- a tall area's bounds run from its top (a strip of sky outdoors) down to the fixed height; an area one view tall
  pins both;
- a snap frames the floor 68% down the view on a whole pixel (317 px for a floor at row 30 in a 240 px view), and the
  bounds win near the top and bottom;
- an ordinary jump (`PHYS.jump`, `PHYS.gravity`) never moves the camera;
- landing on a higher floor eases the camera up without overshooting and settles exactly on the new framing;
- a fall is followed: the anchor follows the feet, the feet stay above the bottom margin, and the look-ahead reaches
  `leadMax` at `PHYS.maxFall`;
- 200 random runs keep the camera inside its bounds, the head below the top margin and the feet above the bottom
  margin, unless the area's own top or bottom is in view.

**`tests/chunks.test.ts`:** (T-054)

- `CHUNK`, `CHUNK_AHEAD` and `CHUNK_KEEP` pinned as numbers;
- chunk counts round up, and the last chunk of a row or column is cut to the area;
- `forEachChunkIn()` finds the chunks a view meets: one px either side of a seam, a view taller than a chunk meeting
  four, a rectangle ending exactly on a seam, rectangles wholly outside the area on each side, an empty one, and one
  partly outside;
- `ChunkStore`: a painted chunk is fresh until an edit touches one of its tiles, an edit on column 32 touches only the
  chunk right of the seam, edits outside the area touch nothing, two edits need one paint, and `reset()` empties it;
- `keepOnly()` lets go of chunks that do not meet the rectangle, at both edges of a seam, sizing the cut last chunk by
  its own tiles.

**`tests/craft.test.ts`:** (T-055, D-048)

- the items, the recipes and the bag: stacks fill the first empty hotbar slot, the last one empties its slot, the
  selection wraps, crafting takes the inputs and refuses short of them;
- (T-056) the bag's state saves and restores, and a stale or forged state cannot break its rules (unknown ids dropped,
  counts cut to the stack); `onChange` fires on adding, taking and choosing a different slot (not the same slot or a
  full stack), so the game saves it;
- `digInfo()`, `inReach()`, `canPlace()` (air inside the area, a neighbour to lean on, never into a body or ward stone)
  and `edgeMask()` on small maps;
- (T-065) the pick is `stone-pick`, a stack of blocks holds 999, `digInfo()` gives each tile's hardness and refuses
  ground harder than the pick's power, and a save's old `pick` restores as the stone pick.

**`tests/hand.test.ts`:** (T-055)

- the pick breaks soil in 0.3 s and rock in 0.6 s while Use is held on one tile, and letting go or moving resets it;
- nothing breaks out of reach, in ward stone, or in an area that is not `editable`;
- a block places every 0.15 s, only where it may go, and the slot empties with the last one;
- the keys aim ahead, below and above, the stick steps out by reach and the mouse wins;
- items fall to the floor, wait, are pulled in from 88 px and land in the bag; forage lies ready once;
- (T-056) forage counts as gathered only once it is picked up, keyed by its place; forage still lying is not saved as
  a drop; a restored hand lays out only the forage not taken and puts the items left lying back.

**`tests/render.test.ts`, the repaint (T-055):** `repaintTiles()` makes no canvas, leaves a stale chunk alone, and
paints the tiles into a painted chunk with an absolute transform, clipped and cleared, with the same draws as a whole
paint of that range.

**`tests/edits.test.ts`:** (T-056, D-049)

- a chunk as built has no edits, and a tile changed and changed back is stored as nothing;
- edits round-trip in every chunk of the Old Well, runs and all;
- a saved edit can never open ward stone or fill warded air, and a chunk with one bad change changes nothing;
- edits on a chunk whose ground has changed, or that do not parse or fit, are skipped;
- a chunk dug to a checkerboard, the worst case (the Old Well's lower right chunk, 32 × 16 tiles), stays under 5,000
  characters.

**`tests/catalogue.test.ts`:** (T-065, D-050)

- the catalogue holds at least 500 items, each id once and kebab-case, in the order `ICON_INDEX` (and so the icon
  sheet) follows;
- the twelve tiers each give exactly one item of every family that fits them, at their tier; every tier crafts a
  sword, a spear, a bow and a hammer; pick power never falls from one tier to the next;
- every item has a name and a note of at least 12 characters (R-P1), a whole stack from 1 to 999 and a grade of 0–2;
  weapons, armour, tools and trinkets stack to 1, arrows excepted;
- at least 40 items come from dungeons and bosses, and none of them has a recipe;
- the live items are exactly stick, stone, soil, plank and the stone pick; every recipe names real items; the bag's
  hand recipes are exactly `pick` and `plank`, made from live items; what the ground drops is live, and only `d`, `p`
  and `r` are placed;
- `pick` is an alias of `stone-pick`, every alias points at a real item and none is an item itself, and the save's
  hotbar is as long as the bag's.

**`tests/item-icons.test.ts`:** (T-065, D-050)

- every item paints from the ramps and the glint alone, with no half-transparent pixel, into at most 256 colours;
- every template is used, and every icon has at least 24 pixels and spans at least 8 in width or height;
- the sheet paints the same bytes twice, and two items look exactly alike only when their template, ramps and grade
  are the same;
- the generated `ITEM_ICONS` matches the catalogue (count, hash, columns, size) and `public/art/item-icons.png` is an
  indexed PNG.

**`tests/crafting-v2.test.ts`:** (T-063, D-052)

- every live item can be had: from the ground, from forage, or made from what can be had;
- each ore needs the pick before it: stone breaks bone and copper, copper iron, iron silver, silver emberstone;
- a stronger pick digs faster, and the stone pick keeps its T-055 times;
- what is built comes back to any pick; blocks and bricks are solid ground, stations stand open;
- a station stands only on ground, while a block may lean on anything;
- the bag offers a station's recipes only beside one, and the hand recipes always; the furnace smelts.

`tests/hand.test.ts` gained three tests from T-063's review: any carried item can be put in a hotbar slot with all
nine full; a station on dug ground comes away with it and no block is built on a station; a pick taken up mid-strike
starts the strike again at its own pace. The catalogue test's live set is now T-063's 29 items. T-063's playtest
(headless) went from a workbench to a furnace, 13 copper bars, an anvil, a copper pick and bricks, dug a furnace back
and found the edits kept in the save ([feature doc](../features/T-063-crafting-v2.md)).

**`tests/painter.test.ts`:** (T-059, D-051, D-052)

- the painter is the same every time and never rolls the game's dice (`Math.random` stubbed);
- the Undercroft is 512 × 192, under the kingdom at its offset, and keeps the id `well`;
- pinned: the painted land's hash, so a change is deliberate (bump `PAINTER_VERSION`; saved edits of changed chunks
  are skipped);
- the frame is ward stone and only the well's shaft opens at the top; no pocket is sealed off from the landing without
  crossing ward stone;
- ores lie at their depths; forage lies on a floor in open air, one per place; before the pick the landing offers at
  least three sticks and three stones without digging;
- painting is quick enough to run when the game starts;
- the mine's shrine stands on ward stone under warded air; every foe, sign, tablet and urn stands on a floor in open
  air; every tile is one the game knows; each place's title box keeps apart from the others;
- on foot: the Old Mine's shaft is walked down to every gallery and back up, and from the rope a new player walks the
  landing, the passage and the root cave while the Smithy's cellar stays shut.

`tests/hand.test.ts` also checks that an item saved where the ground has since changed is lifted out of it
(`Hand.unbury()`). T-059's playtest (headless) entered the Undercroft, read the place names, reached the mine, the Seal
and the shrine, dug copper with the stone pick and was refused iron, with 0 errors; its 4× CPU probe is in
[PERFORMANCE_STANDARDS.md](PERFORMANCE_STANDARDS.md). `npm run perf` does not enter the Undercroft yet (T-060).

**`tests/combat.test.ts`:**

- drives `PlayerCombat` (`src/game/systems/combat.ts`) with a stub `CombatHost`, real `Feel`, real `PlayerController`,
  shared `Body` on a flat `TileMap`, and real foes from `FEILHEIM_FOES`, asserting exact equality against
  `tests/balance-baseline.json` (`browser.health` and `browser.blade`) where scenarios match:
  - damage clamping `hp` at `0`, fresh `hurtBox()` per call, baseline `inv`/`hurtT`/knockback/hitstop;
  - Blessing of Embers ward absorbing a whole multi-damage hit;
  - vulnerability refusing hits during invulnerability, dash shield, inactive player and pit return (live check);
  - knockback direction including the centred (`-facing`) fallback;
  - shove range, dash/inactive refusal, immunity to `inv`/`dashShield`, `Math.min` upward `vy` rule, and clearing only
    the attack;
  - lethal damage calling `die()` once only and routing Aldric-fight lethal hits through `tryAldricDefeat()`;
  - timers (`inv`/`hurtT`/`shoveT` on `sdt`, `hurtFlash` on `dt` under slowmo) and `clearOnEnter()` preserving
    `hurtFlash`;
  - `resolveBlade()` active window, base vs Bloodstone damage, once-per-swing per foe, refused hits (Guardian roar)
    not added to `atk.hit`, view bounds, impact weights (`1`/`0.6`/`0.3`/`0.5`), `struck` (except dummy), grounded-only
    recoil, and `strikeBreakables(box, atk)` running after foes.

**`tests/creator.test.ts`:** (T-051)

- every class and look option is a radio in its own group, in data order, with only the chosen one checked and in
  the Tab order;
- the colour swatches carry their names (a spoken label and a tooltip) and their ramp, and each field names its choice;
- capes not owned are `aria-disabled`, with a padlock and their price; owned ones say Owned or Free;
- the caption names each class, its blurb, its strength and its skill;
- the text is trimmed: one note (`creatorNote()`), none of the dropped lines, no gold frame; four corner ornaments
  and two carved rules;
- the class glyphs are 9 × 11, distinct, and drawn as whole-pixel rects with crisp edges;
- the altar's pixels stay in bounds with no black, the wanderer is centred with its feet on the top step and only glow
  behind it, and both candles are lit.

**`tests/foe-registry.test.ts`:**

- verifies every foe placed in any Feilheim or Aurelheim area (`buildWorld()` via a `url.ts` shim for TD-020, plus
  `buildAurelheim()`) has a registered entry in `FEILHEIM_FOES` / `AURELHEIM_FOES` and checks each of the 9 known kinds
  is placed;
- checks each entry's `create(x, y, ctx)` produces a `Foe` matching `def.kind` and honours `ctx.tileSize` (Crow roam
  bounds) and `ctx.flags.guardian` (Guardian defeated state);
- checks unknown/missing kinds spawn nothing (`null`), re-registering an identical entry is a no-op, conflicting
  entries throw, and a standalone fake foe registers with only its own class, data and entry;
- verifies every registered foe kind rolls its spawn start from `ctx.rng` in order (phase first, then skeleton facing
  or crow initial wait) and never from `Math.random()` (T-011), and that King Aldric keeps his rolled phase too, his
  fight's phase being `bossPhase` and starting at `1` (TD-021, T-031).

**`tests/gamepad.test.ts`:**

- exercises `readPads()`, `PadReader`, `padActions()` and `usePads()` (`src/game/engine/gamepad.ts`) in Node (9 tests):
  - merging multiple connected `mapping === 'standard'` pads and ignoring disconnected, non-standard and >index-15
    inputs;
  - trigger threshold `PAD.press` (0.5) vs `pressed` fallback for buttons reporting value 0;
  - stick dead zone (`PAD.deadZone` 0.3), clamping, missing/NaN axes and strongest-deflection merge;
  - `PadReader` edge-triggered `pressed`, wake press, `dt` cap (0.1 s), `used` on press or stick leaving centre only,
    `reset()`, and `nav` priority (d-pad over left stick, opposite cancellation, main axis past `PAD.navStick` 0.5,
    auto-repeat after `0.4 s` then every `0.12 s`);
  - `padActions()` play layout (`X` strike, `A` jump, `B`/`RB`/`RT` dash deduplicated, `Y` interact, `View` map,
    left stick & d-pad ◀ ▶ walk, `up`/`down`/`Menu`/`LB`/`LT`/`LS`/`RS` silent in play);
  - `usePads()` shared poller on stand-in globals: newest-listener routing, no held-press bleed across listener
    transitions, surviving a throwing listener, `lost()` firing once when the last pad disconnects, and stopping polling
    when idle.

**`tests/licenses.test.ts`:**

- reads each `src/styles/fonts/*.woff2` name table (copyright, family, licence URL) in Node and checks it against
  `public/licenses/` (2 tests):
  - every font is listed in `README.txt` under its own family, with the licence its file declares (OFL 1.1 or
    CC0 1.0), and the listed licence text is in the folder;
  - an OFL text is the OFL 1.1, opens with the font's own copyright line (which `README.txt` quotes too) and names no
    Reserved Font Name; a CC0 text is the CC0 1.0 legal code;
  - the folder holds no text `README.txt` does not list, and `README.txt` lists no font file that does not exist.

**`tests/oneway.test.ts`:**

One-way platforms (`Cell.OneWay`) under bodies, foes and dropped souls, through the real `AreaGrid` wired the way
`Game` wires it: a 4-tile platform over an open floor, narrower than the foes' 40 px patrol radius (TD-013, T-030).

- `AreaGrid` counts the platform as ground (`groundAt()`) but not as solid (`solidAt()`);
- `moveBody()` lands a body falling from above on the platform, lets a body jumping from below rise past it and
  come down onto it, and lets a body whose feet are already inside the platform's row fall through to the floor;
- a patrolling skeleton and a patrolling royal swordsman walk the platform edge to edge for 30 s, turning at its
  edges, and never step off;
- a skeleton lunging at a player just past the platform's edge stops at the edge (`walk()`'s ledge check);
- 12 souls dropped over the platform bounce and come to rest on it, or on the floor past its edges.

**`tests/pickups.test.ts`:**

- drives `Loot` (`src/game/systems/pickups.ts`) with a stub `LootHost`, real `Feel`, real `PlayerCombat`, real
  `PlayerController`, real `Save` and shared `Body` on a flat `TileMap`, asserting exact equality against
  `tests/balance-baseline.json` (`browser.drops` and `browser.health.flaskHeal`) where scenarios match:
  - `drop()` base count, Blessing of Souls multiplier applied before the 40-soul cap, flask roll always drawn after
    souls, and exact loot-roll order from `LootHost.rng` (with `Math.random()` throwing);
  - `relicFrom()` selecting only missing relics in `RELIC_IDS` order with one loot roll from `LootHost.rng` (even when
    only one is missing, with `Math.random()` throwing), saving the relic as it appears, and the fallback drop when all
    relics are held;
  - BUG-005 (T-019): a relic from `relicFrom()` is saved with one write, Emberheart's heart and the `'relics'`
    achievement before it reaches you, survives `clearForArea()`, and on arrival only shows its title card and ring;
  - motion: gravity, `maxFall`, floor bounce snap/restitution/friction/`bounceMinVy`, magnet delay/radius/accel/drag,
    and no magnet pull while dying;
  - souls: collect delay and pre-move radius, `+1` and one save write per soul, `0.05 s` sfx throttle surviving area
    changes, and 2-particle burst;
  - flasks: collect delay, `placeFlask()` `t = 1` immediate availability, full-health refusal, heal capped at live
    `maxHp` (base and Emberheart), and live `hp` across two flasks on the same frame;
  - relics & `grant()` (`claim()` then `reveal()`): rise, hang, chase, zero `Math.random()` during the particle ring,
    save/write/title/hitstop, Emberheart's extra heart (at full health and when hurt), duplicate guard, and `'relics'`
    achievement only once all four relics are held;
  - compaction running only above 60 entries while preserving untaken order;
  - `strikeUrns()` breaking overlapping urns once per swing via `atk.hit`, rolling the soul count from `LootHost.rng`
    after the clay burst (with `Math.random()` throwing), setting hitstop `0.03 s`, and matching baseline min/max urn
    drops.

**`tests/player.test.ts`:**

- drives `PlayerController` (`src/game/systems/player.ts`) on a small flat `TileMap` with a stub `PlayerHost` and
  asserts exact equality against `tests/balance-baseline.json` where scenarios match:
  - 1 s run distance and velocity cap (base and Wanderer's Grace);
  - full vs short-cut jump apex and air frames;
  - coyote jump within the 0.1 s ledge window and late refusal after the window;
  - jump buffer before landing;
  - one air dash per airtime with landing refill;
  - dash distance, duration, shield and cooldown across all 4 Phantom Sigil × Blessing of Wind combinations, plus
    solid-wall bounce cancellation (`0.3 s` cooldown);
  - `bladeBox()` reach and swing chain/completion frames;
  - jumping during a swing preserves the active hitbox before `BLADE.activeEnd` and cancels the swing tail from
    `BLADE.activeEnd` onwards.

**`tests/prompts.test.ts`:**

- exercises `actName()`, `skipName()`, `TIPS`, `fillControls()` and `controlRows()` (`src/game/systems/prompts.ts`)
  against all areas from `buildWorld()` (via `url.ts` shim) and `buildAurelheim()` (4 tests):
  - Old Wanderer's two control lines and the crypt Warning tablet's dash hint stay word for word unchanged on keyboard
    and touch, and substitute Xbox button names on gamepad;
  - no dialogue line anywhere in the world retains an unfilled `{…}` placeholder (pinning exactly 3 templated lines);
  - `controlRows()` keeps keyboard and touch rows verbatim and provides all 8 gamepad rows;
  - `actName()`, `skipName()` and `TIPS` follow the device used last.

**`tests/display.test.ts`:**

- the display settings (T-083, D-061; 9 tests): `resolutionSize()` and the labels; `fitFrame()` on Auto (the window,
  unscaled, at any density), a size in a 16:9 window scaled up and down, the CSS size as size / `devicePixelRatio`,
  windows of other shapes (centred, bars snapped to screen pixels), and an empty window or a broken density (no NaN);
  no fullscreen and no resolution offered without a browser; the F11 and refusal notes and the zoom check's rule
  (`zoomMeasuresInWindowPixels()`); `applyDisplayChange()`, which `applySettingChange()` hands the two new names to
  (`pause.ts` itself needs Vite's `import.meta.env`, so that routing line is not unit-tested; smoke step 15 covers
  it): `resolution` is stored, wrong values refused, `fullscreen` never stored, other names left alone.

**`tests/opening.test.ts`:**

- the opening film's pure half (`src/game/systems/opening-state.ts`, T-082; 24 tests): the `yf:opening` key's format,
  its parsing (nothing, broken, unknown and older values read as not seen with captions on; a newer build's value is
  never written over) and saving one field at a time; `shouldPlayOpening()` (Begin only, once, once a visit without
  storage, the dev switch); `filmVolume()`, `filmMuted()`, `captionsAtStart()`, the skip's ramp and the wind's cue;
  `vttTime()` and `parseVtt()` (a BOM, CRLF, identifiers kept, title lines marked by an identifier ending in `:title`,
  settings, NOTE and STYLE blocks, tags, entities, broken cues) and the shipped `src/film/opening.en.vtt`; `cueAt()`,
  `captionAt()` (a title line never over the playing film, with the captions on or forced on; every line in the text
  mode), `cuesEnd()`, `captionPx()`, `contentBox()` and the text mode's `PlayClock`; `filmPrompt()`; and, with a
  stand-in `AudioContext`, that `wantAmbient(true)` starts the wind before any `Game` exists, that `Game.start()`
  asking again adds no second wind, and that `yf:sound = 'off'` starts none.

**`tests/render.test.ts`:**

- drives `WorldRenderer`, `frameKey()` and `tileHash()` (`src/game/systems/render.ts`) with a stub `WorldRendererHost`,
  real `Feel`, shared `Body`, recording fakes for `Renderer`/`CanvasRenderingContext2D`, `Lighting`, `Particles`,
  `PlayerController`, `Loot`, `Traps`, `BossArena`, `AreaGrid` and offscreen canvas creation, using hand-made `AreaDef`s
  and real `crypt()` (`src/game/world/crypt.ts`) with atlas rects taken from `FRAMES` (28 tests):
  - early return before the first area, pass ordering across all four themes and `isAu` gating (`au !== null`);
  - camera `alpha` clamping (`[0, 1]`), interpolation, both rounding modes (`camFollows` true vs false) and `Feel`
    shake offset;
  - the camera's height eased between steps from `prev.camY`, and held at the current height when a harness's `prev`
    has no `camY` (T-053);
  - gating for lantern, fog, dark vignette, interaction prompt (`near`, `uiBusy`, `isTouch`, `usingPad` drawing
    `pad-prompt.png` even when `isTouch` is true and hiding under `uiBusy`, door vs non-door offset,
    and bob speed at `t = 0.6` distinguishing `sin(t × 5)` from `sin(t × 4)`), wound sting (`hurtFlash`, `dying`
    below its cap at `t = 0.5` → `0.3` and capped at `0.85`, low-health pulse on its own in crypt and Aurelheim, off
    in kingdom, off at `hp = 2` in crypt, and off at `hp = 1` in Aurelheim during `defeatSeq`'s `'overwhelm'` stage),
    defeat haze stages and Aldric's crimson eyes (`aldric` null / facing both ways), overwhelm flash `0.92` cap, fade
    colour/ordering, echo at `0.02` (skipped), `0.025` (drawn) and `1.4` (clamped), and invulnerability blink
    (suppressed while dying);
  - the echo's `ECHO_FONT`: the family `--font-pixel` names first, at a size that its `size-adjust` in
    `src/styles/fonts.css` turns into 16px, and no serif font set (T-018);
  - exact view-culling margins: foes and foe lights (`60 px`), entity glows (`80 px`), entity darkness lights (`90 px`),
    and entity draws (`120 px`);
  - `frameKey()` for every entity kind plus `.0` default fallback; `drawEnt()` keys/flips/checks for live body-centre
    NPC facing, non-flipping crow, closed/opening/opened chest, lamp post + torch (`y − 30`), portal alpha + `lighter`
    shimmer alpha, unbroken/broken urn, 16 px chain spacing, lit/unlit shrine, read/unread milestone,
    pedestal/wisp/lectern/door keys, pendulum chain link positions/colours (`k = 0, 3, 6`, alternating `#6a6976` /
    `#3c3d4c`) and `-ang` head transform, reduced-motion freezing of
    `au.fountain`/`au.cherry` while keeping `prop.mushroom` animating, Aurelheim `au.cherry`/`au.oak`/`au.wheat` sway
    across the `0.35` sine threshold (`0.33` → frame `0`, `0.36` → frame `1`), and no-op triggers/plates;
  - `drawEnt()` drawn every 0.05 s for 2.4 s (T-035), pinning each animated entity's rate, frame count, phase and
    draw offset: bonfire (`9/s`, 8 frames, `y + 1`), torch and lamp flame (`9/s`, 4 frames, the flame at `y − 30`),
    portal (`7/s`, 4 frames, `y + 1`), NPC and crow (`1.6/s`, 2 frames), wisp (`6/s`, 3 frames, plus its unrounded
    3 px bob at `sin(t × 2 + phase)`), lectern (`2/s`), pedestal item (`y − 12` plus a rounded 1 px bob), lit shrine
    (`8/s`, `y + 1`), `au.fountain` (`6/s`), `au.banner` (`2.6/s`), `au.cherry` and `au.wheat` sway, the
    `ANIMATED` decor (`prop.runestone`, `prop.candles`, `1.5/s`) and the door; graves and ferns picking their variant
    from their column (`% 3`, `% 2`); and the portal shimmer's width (`14 ± 3` px at `sin(t × 4.5)`), height and
    position;
  - the lantern and entity glows (T-036), rendered at three times in the kingdom and once in Aurelheim: the key,
    position and strength of the lantern (`7 px` ahead of the body's centre, `16 px` down, `0.55 + flick`, facing
    either way), bonfire, torch, lamp, portal (`0.68 ± 0.14` at `sin(t × 3.5)`, times its fade-in), wisp, lectern,
    read milestone, forge, lit shrine (fire `6 px` to the right, or Aurelheim's sun at `0.42`) and soul glows
    (`e.glow` and tablets, none in Aurelheim), against an unread milestone, an unlit shrine, another facade and plain
    decor that give none, and the shared flicker `sin(t × 9) × 0.04 + sin(t × 23) × 0.03`;
  - the time and reduced motion that `render()` hands on (T-037), with reduced motion off and on: to
    `AreaGrid.drawDynamicTiles()` and `Traps.drawSlabs()` (then `BossArena.drawGates()`) in the kingdom, the crypt,
    an interior and Aurelheim before its bundle has loaded, and to the bundle's `drawBackdrop()`,
    `drawDynamicTiles()` (with Aurelheim's barricades, timed gate and the arena's gates) and `drawAmbientLife()` once
    it has;
  - the crypt moon's clip and the interior backdrop's repeats (T-038): the moon's `rect` clamped to the left and right
    screen edges, down to 1 px, and skipped (no `clip`) once its gap is fully off screen or the area has no sky; the
    interior's brick columns (`c0` to `c1`, clamped to the area), its 4 dark and 8 light brick rows, and pillars
    every 8 columns up to `c1 + 1`, each a shaft on rows 2–11 with its cap and base 2 px to the left, at five
    cameras including one past the area's right end and one left of its start;
  - every tile the painter draws for a small kingdom, crypt and interior map, painted whole (`paintWhole()`, T-039), read
    back from the atlas rects as `key@x,y` in draw order: kingdom tops with their left and right ends, side faces,
    plain and deep ground, a bone, open and buried `'B'`, planks and tufts; crypt floors, both walls, `'B'` open and
    buried, ledges, spikes, the `#08090d` edges (2 px down on open tiles) and the drips under overhangs; and interior
    tops, deep foundation, floors over floors, blocks, planks and tufts;
  - the crypt's back wall (`paintWhole('back')`, T-040) for a map with a sky gap: the top row of each column's wall stones and
    their variants, the lit lip on each broken top, pillars only where the wall reaches the vault and stands 4 rows
    clear (shafts, cap, base and cobweb), the niches each column and row allows, and the vault shade's gradient;
  - every tile the painter draws in Aurelheim (T-041), read back from the bundle's atlas rects: grass with its
    ends, earth, open and buried cobble and marble, walls, the bridge and ledges, and no `'F'`; the ivory posts under
    each ledge run (where they stand, how far they reach, which drops they skip, and one post's every rect); and the
    depth shading, cell by cell, from 0.07 a row down to its 0.36 cap, restarting below a gap;
  - `drawDarkness()` exact call order and arguments (sky shafts, player, entities, foes, pickups, shocks, swing light
    inside/outside its active window, hollow-wall glint, and both rim passes with `RIM = 0.55`);
  - the painter (`paintWhole()`) and pinned `tileHash()` (`(0,0)`, `(1,0)`, `(3,5)`, `(12,11)`): skipped row-0 dynamic/air tiles,
    kingdom grass tuft count under `above === '.' && (c × 13 + r) % 4 !== 0`, interior `'F'` floor draw, Aurelheim
    atlas usage, `#C6BFA9` post fill and `source-atop` `0.070`/`0.140` depth-shade fills, crypt `#08090d` edge fill,
    overhang drip rect and the back wall (only in crypt, with `#2e2f3c`/`#14151d` moon-lip fills, pillar-cap
    rect and `[0, 0, 0, 8 × T]` vault gradient) on real `crypt()`;
  - backdrops (outdoor parallax factors and `drawSky()` window-light flicker outside and inside the `sin(t × 2.1) > 0.97`
    `−0.3` dip, bounded tightly at `t = 0.6` (`sin ≈ 0.952`) and `t = 0.65` (`sin ≈ 0.979`); crypt moon `rect`/`clip`/`restore` before the back wall's chunk and omission of `mid.png`; interior window-beam
    culling count, `ceilGrad` geometry/stops/caching on `camY` and `dropCeilingGradient()`) and lazy vignettes (radial
    gradient geometry and stops, reuse across frames, and `dropVignettes()` rebuild at a new size);
  - zero `Math.random()` draws across `buildCaches()` + `render()` in all four themes, painting the chunks in view
    included (T-054);
  - the chunks (T-054): on maps of 40 × 40 tiles in all four themes, every chunk of a layer draws over its own pixels
    exactly what painting the whole layer draws there, in the same order and with the same fill, alpha and composite.
    The maps put on the seams tufts reaching up across row 32, drips hanging into it, a pillar and cobweb across
    column 32, ledge posts on and across both seams, ledges begun left of a chunk, and depth shading carried down
    across row 32. Each chunk is moved to its place and painted with smoothing off, and cut chunks are sized to the
    area;
  - the chunks' life in `render()` (T-054): `buildCaches()` paints nothing; the chunk in view is painted before it is
    drawn, with the exact source and destination rects; one chunk more within 128 px is painted ahead each frame,
    and none once all are; chunks more than 384 px away are let go; an edit (`invalidateTiles()`) makes its chunk
    stale, and it is painted again before it is next drawn, while a stale chunk out of reach waits; the back wall is
    chunked in the crypt only and drawn first; and nothing is drawn for an area whose chunks were not readied, or
    after `dropCaches()`.
  *(The visual details TD-013 listed as covered only by `browser.renderTrace` are all pinned here now, T-035–T-041.)*

**`tests/rng.test.ts`:**

- exercises `createRng()`, `randomSeed()`, `parseSeed()` and `MAX_SEED` (`src/game/engine/rng.ts`, T-011, D-014; 5
  tests):
  - exact replay over 1,000 draws and independent state across generator instances;
  - pinned first three draws for seeds `0`, `42` and `MAX_SEED`, plus 32-bit wrap (`-1` matches `MAX_SEED`);
  - `[0, 1)` bounds and uniformity over 100,000 draws plus distinct first draws across seeds `0`–`99`;
  - `randomSeed()` reading 32-bit values from `crypto.getRandomValues()` without touching `Math.random()`, and falling
    back to `Math.random()` when `crypto` is absent;
  - `parseSeed()` accepting whole numbers `0`–`4,294,967,295` (trimmed) and rejecting overflow, negatives, signs,
    decimals, exponents, hex, non-digits and empty values.

**`tests/save.test.ts`:**

- empty, partial and full version 0 saves migrate losslessly to Save v1 and keep a first-time v0 backup;
- corrupted saves are copied to a timestamped backup key, immediately start a fresh v1 save with a notice so saving
  resumes normally (without duplicating backups on reload), and stay read-only only if the backup fails;
- saves from a newer version are left untouched, stay read-only and show a notice;
- Save v1 round-trips every field cleanly through the storage adapter;
- debounced writes coalesce rapid updates into one write and flush immediately on request or dispose;
- storage errors never throw, and `SaveManager` retries a failed v0 backup before any write (skipping writes while it
  still fails);
- (T-056) a v1 save upgrades to v2 with an empty bag and an unchanged world and is kept once under `backup:v1`, with
  the v0 copy untouched; a failed v1 backup leaves the v1 save untouched until a retry succeeds;
- (T-056) a v2 save round-trips the bag, the forage gathered, the edits and the items lying; a damaged bag or world is
  cleaned field by field, not thrown away;
- (T-056) timestamped backups are pruned to the newest 3 of each kind, and the v0 and v1 copies stay.
- (T-056) the items lying about are capped to the newest 200 an area when a save is written, not only when read.
- (T-056) before there is a pick, forage taken comes back on the next visit (R-E2); with a pick, it stays taken.

T-056 proved these tests with five injected faults, each caught by at least one test, the files then restored
byte-identical: no edit rule check, a v1 save filed as v0, no pruning, forage never recorded, and no stack clamp. Its
playtest in headless Edge (1280 × 720) upgraded a seeded v1 save, dug, placed and gathered in the Old Well, flushed
and reloaded the page, and found the tiles, the bag, the hotbar and its selection, the forage gathered and the items
lying identical ([feature doc](../features/T-056-save-v2.md)).

**`tests/worldmap.test.ts`:**

- the world map's atlas and screen (T-091, D-068) in Node: every route's columns rise and every point is on the map;
  every marker on the map and inside its inset below ground or in Aurelheim; every marker with a spawn at that spawn's
  column in the game's own areas; every travel target an existing area and spawn; `found()` with its own flag and an
  older save's; `noteDiscovery()` reporting a find once; `visibleMarkers()` hiding hidden regions, unmet needs and
  areas the game lacks; the next step's order (and without Vesperfen); no land under haze named in a fresh map, the
  Drowned Mere found with Vesperfen; Aurelheim's haze over its whole inset and nowhere else; `renderWorldMap()` for four saves (no hidden
  place in the page, Travel only in the card, one autofocus, the exit, markers west to east); the haze and the icons.

**`tests/music.test.ts`:**

- the realms and systems of T-085 to T-111: `tests/vesper.test.ts` and `tests/vesper-art.test.ts` (Vesperfen's gates,
  attacks and painting), `tests/stjernheim.test.ts` (its map, foes, Sorenna, wells, lenses, shards and trials),
  `tests/armor.test.ts` (pieces, saves, odds and set bonuses), `tests/keybinds.test.ts`, `tests/realm-hud.test.ts`,
  `tests/compass.test.ts`, and `tests/title-clock.test.ts` and `tests/title-land.test.ts` (T-110, T-167), and
  `tests/title-menu.test.ts` (T-167: the menu's stones, the logo and the sizes in the stylesheet), and
  `tests/title-planes.test.ts` (T-168: the title's layers glide and rest sharp),
  `tests/scenery.test.ts` (T-170: every tile, prop and place has its carved picture, chunks meet without a seam, a dug
  tile stays within what is repainted; T-171: every land and vigil has its own growth and city, flames burn inside their
  rooms, and nothing hangs in the way),
  `tests/living.test.ts` (T-172: every townsperson and singer is on its sheet, whole in its cell and on its feet; T-173: everything the bosses
  throw has its pictures, and the keepers' strikes stay above the floor and end empty);
- the music's step notation and songs (T-089, D-066) in Node: note names to MIDI and Hz; a part of the wrong length
  refused; holds, chords, accents and drum hits read; swing; for each of the six songs every part fits its section,
  every note lies between A1 and D7, every voice plays and every section has a voice, the loop runs 30–150 s, and the
  levels stay low (song gain at most 0.45, notes at most 0.25); `trackFor()` for every kind of place, Aurelheim and a
  boss fight.

**`tests/settings.test.ts`:**

- exercises `SettingsV1` (`src/scripts/settings.ts`) and audio-bus helpers (`src/scripts/sound.ts`) in Node with an
  in-memory `KeyValueStore` (11 tests):
  - `defaultSettings()` values (`100` on all four volumes, `screenShake: true`, `motion: 'system'`, `resolution: 'auto'`);
  - `parseSettings()` reads `resolution` (T-083): the four choices kept, anything else Auto; settings stored before
    T-083 keep their values and gain Auto, still version 1;
  - `parseSettings()` fallback on `null`, broken JSON and non-objects, plus field-by-field clamping/rounding of volumes
    and validation of `screenShake` and `motion` (`'system'` / `'reduce'` / `'full'`);
  - newer-version (`version: 2`) settings returning defaults with `writable: false`;
  - `loadSettings()` one-shot legacy `yf:sound = 'off'` migration into `master: 0` with key removal (both on fresh and
    existing settings), removal of other `yf:sound` values (`'on'`), zero writes when nothing migrates, and preserving
    both newer-build settings and the legacy key when `writable` is `false`;
  - `volumeGain()` quadratic curve (`(percent / 100)²`, with `master` scaled by `0.6` headroom: `100 → 0.6`,
    `50 → 0.15`, `music` `50 → 0.25`);
  - `soundEnabled()` honouring a live `localStorage['yf:sound'] = 'off'` write on a running page (rule 11).

**`tests/traps.test.ts`:**

- drives `Traps` (`src/game/systems/traps.ts`) with a stub `TrapsHost`, real `PlayerCombat`, real `PlayerController`,
  real `Feel` and shared `Body` on a test-owned `TileMap` + `Uint8Array` cells, asserting exact equality with
  `PLAYER_HEALTH.hazards` and `tests/balance-baseline.json` (`browser.health`):
  - `spikePhase()` 2.4 s cycle, exact `1.1` / `1.5` / `2.3` boundaries and `0.04 s` column stagger;
  - timed spikes safe in phases 0 and 1, hurt + `-230 px/s` bounce in phase 2 after damage, and vulnerability gating;
  - spike pits damaging and returning, returning without damage while invulnerable, killing without return at 1 heart,
    and ignoring dash shield with `inv = 0`;
  - first overlapping spike ending the loop on a small map where a timed spike sits beside a pit;
  - hazard gate skipping spikes and pendulums while `!playerActive()` or `returning`;
  - crumbling slabs cracking with adjacent partner (no partner sfx, 1-frame array-order offset), falling after `0.5 s`
    (`Cell.Air` + stone burst), and returning after `3 s` (`Cell.OneWay`) unless blocked, then immediately when clear;
  - pendulums (`bladeHead()` with/without defaults, `140 px` horizontal reach gate, exact `pendulumHitRadius` boundary,
    vulnerability gate and knockback source in both swing directions);
  - safe footing mutating `safe` in place only when grounded on two `Cell.Solid` cells (refusing `Cell.OneWay`, ledges,
    airborne, `returning` and `dying`);
  - `pitReturn()` setting `returning`, starting fade through host, reading `safe` live in the callback, zeroing
    velocity, snapping `prev` through host and clearing `returning`.

Tests load the real modules and the committed atlas (`src/generated/atlas.ts`, `public/art/*.png` through
`scripts/lib/png-decode.ts`). After changing art, run `npm run art` before `npm test`.

## Browser smoke test `[IMPLEMENTED]`

`npm run smoke` runs `scripts/smoke.ts` with no extra dependencies: it starts an ephemeral Vite dev server on
`127.0.0.1`, launches an installed Chromium or Edge headless (`CHROME_PATH` overrides auto-detection), silences audio
via `localStorage['yf:sound'] = 'off'` (plus `--mute-audio`), and drives the page over the Chrome DevTools Protocol
using Node 24's built-in `WebSocket` and `fetch`.

Every new document also finds the opening film seen (`yf:opening`, T-082), so New game → Begin goes straight into
play in every harness; only step 14 removes the key, without navigating.

It fails on any `console.error`, uncaught exception, or failed HTTP/network load, and verifies fifteen steps in order
(budget: under 60 s; 27.9 s locally on 2026-12-14 after T-083's step 15; 26.5 s locally on 2026-12-14 with the real film in `src/film/`; 27.0 s on 2026-12-13 after
T-082's review and its title lines, against the stand-ins, with step 14 taking 1.7 s of it):

1. The title screen loads cleanly with "Tale of Feiliheim" and its leading menu button (`[data-start]`).
2. The first Begin opens "Create your wanderer" (T-045, T-098) without saving; Back returns to Begin; every class changes
   the preview and each line of its caption, and every appearance control changes the preview and the name its field
   shows (T-051). At `1280×720` every choice shows without scrolling; at `1280×720`, `360×640` and `640×360` the
   altar is scaled by whole pixels (×5 or more on a desktop, ×3 or more elsewhere) and never smoothed, on a phone it
   comes before the classes, and Back and Begin stay on screen. Each size is measured two frames after the resize.
   Begin starts play, and a reload keeps a saved Bulwark's look and six hearts.
3. Holding `right` for 60 fixed steps via `window.__game` moves the player at least 40 px and resumes the loop.
   One left click starts one strike, does not use the held item and does not repeat (T-100).
4. Pressing `M` opens the Map panel (`#g-panel-h`, pausing the loop) and pressing `Esc` closes it and resumes play.
5. Pressing `Esc` opens the pause menu (stopping the first game's loop and focusing `Resume`), choosing Return to title
   exits to the title screen, and clicking Begin a second time mounts a fresh `Game` instance.
6. Every panel (all 27 `panel` requests in the area definitions, `{ kind: 'quests' }` if absent, Map with and without
   its portal row, Help, and all 4 pause menu views — `main`, `settings` Sound, `settings` Display, and `controls`)
   plus a tome's `[data-quest]` link flow is checked at `1280×600` and `360×640` in both desktop and touch modes
   (emulating `prefers-reduced-motion: reduce` so the modal-in animation is instant; `68` desktop + `72` touch checks):
   every frame fits the viewport, `.g-root` never scrolls, every `a`/`button` in the open panel outside a closed
   `<details>` or `[hidden]` tab panel is rendered (`getClientRects().length > 0`), the close button and every visible
   action control remain inside the frame and uncovered, and in touch mode `.g-touch` computes to `display: none` while
   each panel is open. The touch pass also sends real `Input.dispatchTouchEvent` taps on the Act pad at four entities
   (`bonfire` at `390×844`, `kartverket` milestone at `390×844`, `tangen` milestone at `360×640`, and `data` lectern at
   `640×360`), verifying the opened panel stays open after lift and no capture-phase click reaches `.g-panel`.
7. Achievement toasts (with `yf:ach` cleared, touch emulated at `360×640`, and `prefers-reduced-motion: reduce`):
   pressing Begin unlocks `The Awakening` and a real Act tap on the CV chest unlocks `Treasure Hunter`; every toast is
   checked both over the open loot panel and over the touch pads (inside viewport, opacity `1`, non-focusable, on top
   under a temporary hit-test override, taking no input and blocking no underlying pad or panel control, with focus
   never inside `.toasts`), and all toasts leave on their own within 6 s.
8. Pause menu, settings and input (T-009, D-034): checks `yf:sound = 'off'` migration to `master: 0` on load; verifies
   panel keys stay in panels (`Space` scrolls the quest board, `Enter` toggles a quest `<summary>`); walks the pause
   menu with `ArrowDown`/`ArrowUp`, switches tabs and moves sliders/switch/radios with `ArrowLeft`/`ArrowRight`, opens
   the map with `M` from a focused slider, checks `Esc` stepping back from Settings and Controls and resuming from
   `main`, and verifies held `Esc` (`e.repeat`) does not flicker or close; confirms settings persist across reload
   (including `data-motion` on the title screen); checks live reduced-motion override (`System`, `On`, `Off`) against
   both `g.reduced` and CSS modal animation duration, and verifies camera shake stops when either `Screen shake` is off
   or motion is reduced; and taps the phone HUD Menu button and `Resume` via real touch events at `360×640`.
9. Gamepad play, menus and prompts (T-010, D-035): injects a stand-in `navigator.getGamepads()` (`window.__pad`) and
   verifies title Begin on wake press `A` with gamepad prompts, left-stick dead zone and walk, `A`/`X`/`B` and `RT`
   past half, mouse HUD click + `B` close proving `[data-pad]` focus rings across Resume/Settings/chosen-tab/switch-on/
   chosen-radio/slider (plus the keyboard ring on the chosen Sound tab), Old Wanderer hint + `pad-prompt.png` draw +
   gamepad dialogue lines + `A` reveal without jumping, `Menu` pausing over dialogue, d-pad/auto-repeat/`A`/`B`/`LB`/
   `RB`/`◀ ▶` navigation, gamepad Controls rows, `B` held into play not dashing, keyboard press switching prompts back
   and next pad press reclaiming them, `View` map travel, right-stick scroll + d-pad + `Menu` close on a text panel,
   disconnect auto-pausing, and Return to title by `A` without a held `A` starting a new game. The creator opens on a
   held wake press with a focus ring (with `Emulation.setFocusEmulationEnabled`, since headless Edge gives a page no
   window focus before real input), `B` leaves it without saving, and d-pad + `A` make a wanderer.
10. Existing saves skip the creator and keep their progress: v1 without a look, a v0 migration, newer and corrupted
    saves, and a save that appears while the creator is open (Begin rechecks).
11. The main menu (T-047): a fresh title leads with New game and offers no Continue; Credits name every font, link a
    licence file that loads, make the menu inert and close on Esc back to their button; title Settings persist under
    the game's name; a journey shows Continue, its summary line and New game; "Keep my journey" and the creator's Back
    change nothing; Begin on the creator backs the old journey up once and starts from nothing with the new look.
12. The Cloakwright's stall (T-046): with 100 souls the prompt names the stall and `E` opens it; a cape too dear
    changes nothing and names the shortfall; buying the Ashen Mantle takes 30 souls, writes `yf:capes` and the save at
    once and repaints the wanderer; taking it off and wearing it again is free; at 360 × 640 and 640 × 360 nothing is
    cut off; a New game starts with no souls, and its creator offers the mantle, keeps the other four locked to clicks
    and steps over them with the arrows.
13. The class skills (T-048): a save without a look casts the Rising Arc on the real `R` key, which cuts a skeleton
    and the crow over the head; the cooldown is near 5 s, a second press does nothing, and the touch pad reads "Arc"
    and dims. The Phantom Step cuts two skeletons; the Ember Bolt leaves after its wind-up and bursts on a skeleton
    seven tiles off; the Shield Bash turns a blow from the front aside and stuns a skeleton, which holds still. In the
    crypt the HUD chip shows the skill's icon, label, `R` (`LB` on a pad) and the cooldown; at 360 × 640 and
    640 × 360 the touch actions and walk pad fit without overlapping.
14. The opening film (T-082): with `yf:opening` removed, New game → Begin shows the film's overlay and no
    `window.__game`; the video plays muted (rule 11), and at the first caption's time (the first cue in
    `src/film/opening.en.vtt` that is not a title line) the caption shows its words, with focus on the overlay. A pause
    from outside the player (`video.pause()`, as media keys do) shows the Paused layer with Resume focused, a play from
    outside leaves it paused, and Resume plays it again. An `error` on the last `<source>` turns it into the text mode
    (the video paused, the words carrying on) with no console error. `Esc` skips into play, with the kneel
    (`opts.opening`, `awakeningT` > 0) and `yf:opening` written as seen. "Watch the opening" replays it by keyboard
    (`Enter`), `Esc` returns to the title with focus back on the item and no game. With
    `prefers-reduced-motion: reduce` it waits on the Watch or Skip choice (Watch focused, no video), and Skip starts
    play and counts as seen.
15. Display settings (T-083, D-061): the title's Settings → Display ends with Fullscreen and Resolution; a mouse click
    on 1280 × 720 sets `<html data-resolution>`, lays the frame out at 1280 × 720 and scales it to fit the window,
    centred, and stores it; the game then renders at 3× (426 × 240), and a mouse move to a point found from the
    frame's own numbers reads back as the same view point in `__game.pointer`; Auto makes the frame the window again.

## Balance measurement `[IMPLEMENTED]`

`npm run measure` runs `scripts/measure.ts` (sharing headless browser CDP helpers in `scripts/lib/cdp.ts` with
`scripts/smoke.ts`) and compares live measurements against the committed baseline in `tests/balance-baseline.json`,
exiting non-zero on any mismatch:

- **In Node:** imports every Feilheim and Aurelheim foe/boss class directly (passing `MATH_RNG` so gameplay draws follow
  the `Math.random()` stubs for deterministic drop min/max) and measures hits-to-kill (base and Bloodstone), soul drops,
  flask chances, attack wind-up/active/recover timings, speeds and damages — including full attack cycles for Cursed
  Crow (takeoff, hover, telegraph, dive, recover, post-recover hover), Royal Swordsman, Royal Sentinel, Dawn Archer
  (draw, recover, cooldown, backstep) and Gilded Champion (both combo slashes and pause), plus Aldric's phase thresholds
  and patience timer.
- **In the browser (`window.__game`):** silences audio, stops the loop, injects input and steps `update(1 / 60)` (routing
  `g.rng` through each block's `Math.random()` stub across all nine existing browser blocks so recorded traces stay
  identical, T-011) to measure run distance/speed (base and Wanderer's Grace), full and short-cut jump height, blade
  swing frames/box/damage/recoil,
  dash distance/duration/shield/cooldown across all 4 Phantom Sigil × Blessing of Wind combinations plus wall-bounce
  cooldown, health/Emberheart/ward/invulnerability/hurt stun/knockback/shove/flask heal, soul drops (Blessing of Souls,
  40-soul cap, urn min/max, relic chest fallback), and a deterministic seeded area-spawn snapshot across every area
  (`kingdom`, `hall`, `library`, `guild`, `crypt` with Guardian undefeated and defeated, and `aurelheim` via `Game`'s
  own bundle loader) recording each spawned foe's kind, position, HP, damage, state, facing, random phase, `isBoss`,
  Crow roam bounds, and Guardian/Aldric hook attachment.
- **Seeded player trace (browser, fresh page after all measurements above):** drives `g.input`, `g.update(1 / 60)` and
  `g.render(1)` across 10 deterministic segments (`759` frames total: `idle`, `walk`, `jump`, `jumpBuffer`, `coyote`,
  `swing`, `dash`, `inFrameHit`, `panelMidJump`, `deathMidSwing`). Each frame records only observable output — `g.player`
  (`x`, `y`, `vx`, `vy`, `grounded`), `g.combat.hp`, `g.cam.x`, every `hero.*` and `fx.slash.*` renderer call (key,
  position, flip, alpha, tint) and the per-frame `Math.random()` call count — stored as compact strings so mismatches
  name the exact segment, frame and field.
- **Seeded combat trace (browser, fresh page after the player trace):** `browser.combatTrace` drives `g.input`,
  `g.update(1 / 60)` and `g.render(1)` across 6 deterministic segments (`669` frames total: `liveHitAndShove`,
  `playerEdges`, `wardAndInvuln`, `bladeAndBreakables`, `cryptHazards`, `aurelheimCombat`). Each frame records all
  player-trace fields plus `g.combat` (`ward`, `inv`, `hurtT`, `shoveT`, `hurtFlash`, `dying.t`), tracked foe HPs,
  breakable/hazard state and `g.loot.pickups.length`.
- **Seeded loot trace (browser, fresh page after the combat trace):** `browser.lootTrace` drives `g.input`,
  `g.update(1 / 60)` and `g.render(1)` across 5 deterministic segments (`369` frames total: `dropsAndMotion`,
  `blessingAndCompaction`, `flasks`, `relics`, `aurelheimKeepsake`). Each frame records player/combat/camera/save
  state, `saveWrites` (wrapping `g.saves.markDirty`), `fxEmits` (wrapping `g.fx.emit`), `rngCalls`, title text, and
  compact 64-bit hashes (`<len>#<hex>`) of `pickups`, pickup `draws`, `glows` and crypt `lights`.
- **Seeded trap trace (browser, fresh page after the loot trace):** `browser.trapTrace` drives `g.input`,
  `g.update(1 / 60)` and `g.render(1)` across 5 deterministic segments (`533` frames total: `slabs`, `safeFooting`,
  `timedSpikes`, `spikePits`, `pendulumAndReload`). Each frame records player/combat/camera state, `safe`/`returning`,
  `fade` (`a`, `dir`), `prev` (`x`, `y`), `rngCalls`, `fxEmits`, drawn pendulum head/angle (wrapping
  `g.r.ctx.translate` and `g.r.ctx.rotate`), and compact 64-bit hashes (`<len>#<hex>`) of all slabs (`c, r, state, t`,
  cell), trap sprite `draws` (`tile.spikes-*`, `tile.crumble-*`) and crypt rim `edges` (`g.lighting.edge`).
- **Seeded arena trace (browser, fresh page after the trap trace with clean `yf:adventure` and `yf:ach`):**
  `browser.arenaTrace` drives `g.input`, `g.update(1 / 60)` and `g.render(1)` across 4 deterministic segments (`280`
  frames total: `guardianLockIn`, `guardianFight`, `guardianVictoryAndReload`, `aldricCourt`), using one fixed `1550 ms`
  pause after victory so `winBoss()`'s `1200 ms` portal and `1400 ms` `hideBoss` `later()` timers settle deterministically.
  Each frame records player/combat/camera state, `arena`, every gate (`col`, `closed`, `k`, column cells), Guardian or
  King Aldric state, boss bar DOM state (`hidden`, name, fill width, `is-aldric`, `is-crimson`), title text,
  `feel.timeScale`, `saveWrites`, `flags.guardian`, `guardian` achievement (`localStorage['yf:ach']`), portal presence
  and `portalAppearT`, `rngCalls`, `fxEmits`, and compact 64-bit hashes (`<len>#<hex>`) of `shocks`, `tile.gate*` /
  `fx.shock.*` `draws`, portcullis `clips` (wrapping `g.r.ctx.rect`) and crypt `lights`.
- **Seeded area trace (browser, fresh page after the arena trace with clean `yf:adventure` and `yf:ach`):**
  `browser.areaTrace` records 7 seeded area builds (`kingdom`, `hall`, `library`, `guild`, `cryptUnbeaten`,
  `cryptBeaten`, `aurelheim` via `g.enterAurelheim()`, pinning `g.player.grounded = true` before each build) — hashing `cells`, `dyn`, `rims`, `crumbles`, `spikes`, `ents`,
  `foes` and per-column `groundBelow()`, and recording gate states, `cracked`, `illusoryFound`, `rngCalls`, `fxEmits`,
  `solidAt()`/`groundAt()` probes across edges/corners/tile kinds, and portal presence/`portalAppearT` — plus two
  frame-by-frame segments (`206` frames total: `hollowWall` with `176` frames covering normal-motion dust wait, short
  swing, 3-hit crack/jitter/break, post-break silence, reduced-motion 3 swings and crypt reload; and `illusoryWall`
  with `30` frames covering dust roll in `kingdom`, walking west to reveal alpha `1 → 0.45`, hall round trip and
  single unlock). Each frame records player/camera state, `cracked` and wall-column cells, `illusoryFound`,
  `saveWrites`, `flags.ossuary`, `ossuary`/`illusory` achievements (`localStorage['yf:ach']`), `rngCalls`, and compact
  64-bit hashes (`<len>#<hex>`) of `dyn`, `g.fx.emit` calls, `tile.crypt-*`/`tile.spikes-*` `draws`, `lights` and
  `edges`.
- **Seeded render trace (browser, fresh page after the area trace with clean `yf:adventure` and `yf:ach`):**
  `browser.renderTrace` preloads Aurelheim, disconnects `ResizeObserver` after `g.loop.stop()` and gates recording to
  synchronous `g.render(alpha)` calls so asynchronous resizes never pollute the log. It records `7` seeded cache builds
  (`kingdom`, `hall`, `library`, `guild`, `cryptUnbeaten`, `cryptBeaten`, `aurelheim` via `g.enterAurelheim()`, pinning
  `g.player.grounded = true` before each build) with sizes and `getImageData` pixel hashes of each layer painted whole
  (`g.view.paintWhole()`), which must equal the same layer put together from its chunks (T-054), `75` frames across
  `6` segments (`backdrops` 11, `alphaAndShake` 7, `entitiesAndCulling` 22,
  `darknessAndGlows` 6, `promptAndVignettes` 12, `overlaysAndBlink` 17) hashing the wrapped `g.r.ctx` display list
  (naming images by URL filename, tile chunks by layer and chunk with the chunk's pixel hash the first time a segment
  draws it (T-054), other canvases by first-seen order with first-draw pixel hash, gradients by creation order, skipping `Lighting`'s own canvas while recording all `g.lighting` calls) plus
  per-frame `Math.random()` count (`0` in render), and `5` full main-canvas pixel hashes (`kingdomTown`, `hall`,
  `cryptCloister`, `aurelheimApproach`, `defeatHaze`).
- **Seeded obstacle trace (browser, fresh page after the render trace; T-032):** `browser.obstacleTrace` enters
  Aurelheim with no foes and records `372` frames across `6` segments: `gateOpens` 30 (the player on the Crown's
  Approach plate; the gilded gate's four cells turn to air as it passes half-open), `gateCloses` 52 (off the plate,
  336 unrecorded frames with the gate open, then the timer runs out and the cells turn solid again), `latchedOpen` 10
  (past the gate, it stays open 8 s later), `arrowAndGate` 161 (an arrow stops at the closed gate, then flies through
  the open one until its 2.4 s lifetime ends), `orbAndFloor` 30 (an orb falls through the one-way balcony and stops
  on the marble floor) and `barricade` 90 (an arrow stops at the unbroken garden barricade without harming it; two
  blade hits break it, and the next arrow flies through and hits the player). Each frame records the player's
  position, grounding and health, the plate, timer, gate openness and gate cells, the barricade's hits, state and
  cells, and every projectile. The page checks each step and fails with a named error if one goes wrong.
- **Seeded interaction trace (browser, fresh page after the obstacle trace; T-033):** `browser.interactionTrace`
  records `81` frames across `8` segments in the kingdom, the library and the guild hall: `reachWindow` 33 (the
  player swept past the first signpost 2 px at a time, then below and on the hill chest's ledge), `wanderer` 16
  (interact turns the player to the Old Wanderer, and each press reveals or turns a line until he is done),
  `blacksmith` 6 (up talks too; his last line opens the smithy and earns `quartermaster`), `secretChest` 7
  (opening saves it and earns `treasure`; its panel follows 420 ms later, and once open it stays in reach and
  opens the panel at once), `bonfire` 5 (resting from 1 heart heals, seats the player and earns `kindled`; closing
  the panel stands them up), `milestone` 4 (read twice, saved once), `lecterns` 8 (the third different tome earns
  `scholar`; a tome read twice counts once) and `questBoard` 2 (`questgiver`). Each frame records the kind in
  reach and the hint's key and verb, the dialogue's line, line count and letters shown, the panel, sitting, health,
  facing and x, the achievements, the saved chests and read milestones, and the tomes read. It records no names or
  panel and dialogue text, so a change to the portfolio's words does not move it. The page checks each step and fails
  with a named error if one goes wrong.
- **Seed replay (browser, fresh pages after the interaction trace; T-011, D-014):** `browser.seedTrace` opens three
  fresh pages via `?seed=` — seed `20261210` under two different `Math.random()` cosmetic noise streams (runs A and B),
  then seed `20261211` (run C). Each run clears `yf:adventure` and `yf:ach` **only after** the next page's title screen
  has loaded (lesson: leaving the previous page triggers `SaveManager`'s `pagehide` flush, which rewrites anything
  cleared before navigation), checks that the save is fresh, verifies every gameplay draw matches `createRng(g.seed)`
  after the kingdom training dummy's one spawn roll, and plays a full crypt descent (descend, first shrine blessing,
  every pre-arena foe, remaining urns, trial relic chest, Guardian through both phases). Fails unless `g.seed` equals
  `?seed=`, zero draws strayed, cosmetic `Math.random()` was exercised, runs A and B match in every field, and run C's
  trace differs from A's; records `replay` (A) and `otherSeed` (C) in `tests/balance-baseline.json`.
- **Camera trace (browser, a fresh page after the seed replay; T-053, D-046):** `browser.cameraTrace` builds a 50 × 48
  crypt cavern through the dev harness (it never ships): a top floor with a shaft, a plank ledge at row 20 and a
  skeleton on the floor 36 rows down. The wanderer enters at the top, walks into the shaft and falls, waits, jumps, is
  set on the ledge and enters again from row 20 (`spawnRows`), and the view is resized. It records the camera at each
  phase, the closest the head and feet came to the view's edges, whether `prev.camY` tracked the camera every step,
  and whether the skeleton changed at all, its state timer included, during the `345` steps it was more than 200 px
  below the view.
- **Chunk trace (browser, a fresh page after the camera trace; T-054, D-047):** `browser.chunkTrace` first paints the
  40 × 40 maps of `tests/render.test.ts` in all four themes whole and chunk by chunk. It fails unless both give the
  same pixels and something was painted, and records each layer's hash and how many pixels it covers. Then it builds
  an 80 × 96 crypt cavern through the dev harness (it never ships): a corridor, a shaft down to a floor 88 rows below,
  and a walk back west along that floor. It records every chunk painted, in view or ahead, with the frame it was
  painted in; every chunk let go; the most chunks held and the most painted in one frame (3, on entering: two in view
  and one ahead); and, after an edit under the wanderer's feet, that its chunk is painted again in both layers before
  it is drawn, with the frame unchanged.

- `[PROPOSED]` Run `npm run measure` before and after every change to gameplay code (refactors such as T-006 and
  T-023–T-028 should keep an exact match; intentional balance changes update `tests/balance-baseline.json` via
  `npm run measure -- --update` alongside `tests/balance.test.ts`). This is a proposal and does not change the
  Definition of Done in `CLAUDE.md`.

## Performance benchmark `[IMPLEMENTED]`

`npm run perf` runs `scripts/perf.ts` (T-012), which shares `scripts/lib/cdp.ts` with the smoke test and measure. It
plays the five benchmark scenes of [PERFORMANCE_STANDARDS.md](PERFORMANCE_STANDARDS.md#how-to-measure) in a dev
build at `1280×720`, first at full speed and then with the CPU throttled 4×, in about 6 minutes:

- **Each speed** gets a fresh page: it clears the save once the title is up, presses Begin, and wraps `g.update` and
  `g.render` on the instance. The loop calls them through `this`, so the wrappers time exactly what `loop.perf`
  times. Each scene reseeds `g.rng` (`20261212`) and is set up with the loop stopped:
  - the town: the kingdom at the smith, a patrol from column 50 to 98;
  - the Broken Cloister: the crypt at the cloister, a patrol under the crows;
  - the Guardian: walks into the arena, then lands blows until phase two starts and the Guardian roars;
  - the Silent Kingdom: enters Aurelheim the harness way, then patrols past its archers, swordsmen and sentinel;
  - Aldric: walks into the court, ends his speech, triggers Phase II and ends his "Enough." line.
- **The scripted player** walks between two columns, jumps every 100 steps and dashes every 230, and has its hearts
  refilled every step, so it never falls.
- **Each scene** times the browser's bare frame clock (with the loop stopped) before and after, then runs 3 s of
  warm-up and 30 s recorded (`--seconds` 5 to 45, `--scene` to pick scenes).
- **It fails** (exit 1) when, in a recorded frame, the player leaves the scene's bounds or area, the boss leaves its
  phase or the fight ends, a panel or dialogue is open, the player falls, a transition starts or the loop stops; when
  a scene misses what it should show (the camera travelling in the town, crows and their dives, the Guardian's and
  Aldric's wind-ups, foes near the Silent Kingdom's camera, Aldric's hazards); when `loop.perf`'s averages differ
  from the frames' own by more than 0.05 ms + 10%, or its worst frame is not the scene's; when the 4× throttle slows
  a fixed workload less than 2.4×; or on any page error.
- **It reports** the frame rate against the clock, the update time per step, the render time, the worst frame, the
  dropped frames (over 1.5 clock intervals), their p99s, and a save write (`SaveManager.flush()`, 200 writes) against
  the budgets, without failing.
- Breaks proved in T-012: `L1`–`L4` (`loop.perf`'s four fields), `S1`–`S8` (the scenes, the scripted player, the
  loop and the throttle), `G1` (no crows), `A1` and `A2` (arguments), and `B1` (a 7 ms wait in every render,
  reported over budget with exit 0).
- `[PROPOSED]` Run `npm run perf` before and after a change that could cost frame time (rendering, lighting,
  particles, new foes or systems), on the same machine in one session. This is a proposal and does not change the
  Definition of Done in `CLAUDE.md`.

## What needs a test `[PROPOSED]`

- **Always:** a new foe or attack (R-C1–R-C3), a new checkpoint or spawn (R-C5), physics changes (R-C6), save
  migrations (every version step, plus a corrupted-save case), balance data (values pinned so refactors cannot shift
  them), loot tables (expected values, no impossible rolls), descent assembly (thousands of seeds: always a path,
  shrines within N chambers).
- **Where practical:** data validation for content (unique ids, references that resolve, frames that exist).
- **Never mock what can be loaded.** Foes run against a small `World` stub (see the existing tests); everything else
  is real.

## Regression checklist `[PROPOSED]`

Run it before marking a gameplay or UI task done; skip the parts the change cannot touch, and say so.

1. `npm run check`, `npm test` and `npm run build` pass, and the console shows no errors on load.
2. Title → Begin → the game loads; "Lighting the torches…" disappears. On a new adventure the opening film plays
   first, once (T-082): with `localStorage` cleared, New game → Begin plays it; Esc skips into the kneel; the next
   Begin does not play it again, and the title's "Watch the opening" does.
3. Walk, jump (short and full), dash on the ground and in the air; strike the training dummy; the hitstop and sparks
   show.
4. Talk to the Old Wanderer; read a signpost; open and close a panel (Esc and the button); toggle the map (M) and
   help (H); walk west into the illusory wall (columns 4–5 of the Awakening Grounds) so it fades and reveals the
   `secret` chest behind it.
5. Fast-travel from the map to an interior and back.
6. Descend into the crypt:
   - the title card appears and the crypt's surface rims are lit in the dark;
   - resting at the first shrine grants a blessing;
   - the hint and tip appear once;
   - cross the Trial of Steps (columns 47–74): crumbling slabs crack, fall and return; the pendulum swings and hits
     fairly; jump-dash across the gap; timed spikes cycle and bounce when bared; falling onto pit spikes returns you
     to the last solid footing;
   - in the Broken Cloister, strike the hollow wall (column 103) from the upper ledge: it cracks and shakes on the
     first hit, shatters on the third hit into the hidden ossuary, and stays open after a reload.
7. Take damage: invulnerability blinks; die on purpose; respawn at the shrine after about 2.3 s with full health.
8. Break an urn; collect souls; pick up a flask when hurt.
9. Guardian (with a save where it is not beaten): the gates close; phase two roars; victory opens the gates; a relic
   comes out; the Vesperfen portal appears. Cross the loft, rest, die and retry. Jump the toll, avoid
   the choir and defeat Maera. Reload and confirm one portal and no repeat boss reward.
   Rise to Stjernheim (T-111): ride a star well, light the three lenses, lose and win a trial, beat Sorenna, and
   confirm the memory portal appears. Before that, Aurelheim stays locked on the map.
10. Enter Aurelheim: its music mood changes, if sound is on in a private pane; rest at a shrine; the barricade breaks;
    the pressure plate opens its gate.
11. Aldric: Phase II dialogue, then the defeat sequence; wake in Feilheim with "The memory fades."
12. Reload the page: progress (souls, relics, chests, guardian) persists.
13. Exit to the title through Return to title in the pause menu and through the map's button, and press Continue
    again: both work twice in a row.
14. Resize the browser window during play and while the pause menu is open: the canvas rescales cleanly, the camera
    re-frames, both vignettes rebuild and the pause frame stays inside the viewport without errors or distortion.
15. Pause menu and settings (T-009):
    - Esc and the Menu button open the pause menu, but not over another panel, during the portal transition or during
      the defeat sequence;
    - the arrows, Tab, Enter, the mouse and touch all work in it;
    - settings apply at once and survive a reload;
    - Esc steps back from Settings and Controls, and resumes from the list;
    - holding Esc does not make it flicker;
    - over a dialogue, the dialogue carries on after Resume.
16. Gamepad (T-010, D-035) — with a gamepad alone (a real controller, or smoke step 9's stand-in):
    - the d-pad walks the main menu, `A` chooses, `Menu` continues, `B` closes its panels, and prompts name the
      pad's buttons;
    - walk (left stick or d-pad), jump (`A`), strike (`X`) and dash (`B`, `RB`, `RT`); triggers count only past half;
    - `Y` talks, `A` advances and `B` ends a dialogue; `Menu` pauses over it;
    - pause menu: d-pad/left stick, `A`, `B`, `LB`/`RB` and `◀ ▶` on settings, with a visible focus ring; held d-pad
      repeats;
    - `View` opens the map, and `A` travels;
    - the right stick scrolls a text panel, and `Menu` closes it;
    - a key press switches prompts back to the keyboard, and the next pad press switches them back to the pad;
    - unplugging mid-play pauses;
    - Return to title by `A`, and a held `A` does not begin a new game.
    - `[VALIDATE]` Real-controller checks by the owner (headless Chrome sees no hardware pad):
      - with an Xbox-style controller in Chrome and Edge on Windows, play the whole regression checklist with the pad
        alone (exceptions: Help `H`, reached via `Menu` → Controls, and browser reload/resize);
      - sound starts with the first pad press in Chromium (Firefox and Safari wait for a click or key, `[LIMITATION]`);
      - unplugging mid-play pauses, and plugging back in and pressing `A` resumes;
      - `RT` dashes from a half pull, `LT` does nothing, and a resting stick neither walks nor moves menu focus;
      - PlayStation/Switch pads show Xbox names (D-035), and pads without `mapping === 'standard'` are ignored
        (`[LIMITATION]`).
17. Display settings (T-083, D-061): in Settings → Display, Fullscreen enters and leaves fullscreen, and leaving with
    the browser's Esc turns the switch Off (Esc may also reach the game, doing what Esc does there: closing a panel or
    pausing); with F11 the switch shows On and says to leave with the browser's own fullscreen key (F11); a gamepad's A on
    Fullscreen is refused by the browser and shows "Fullscreen needs a mouse click or a key press (or F11)". Each Resolution scales the whole game (title,
    creator, film, play, panels) to fit with black around it and survives a reload; digging aims at the tile under
    the mouse at every size; Auto looks as before. `[VALIDATE]` in Chrome, Edge, Firefox and Safari, on a
    high-density laptop and on a real phone (no Resolution there).

## Playtest harness

In dev builds only, `window.__game` is the running `Game`. Its fields are TypeScript-private but reachable at runtime,
so the game can be driven frame by frame from the browser console or an automation script:

```js
localStorage['yf:sound'] = 'off';          // silences effects at once (becomes master 0 on next load), if the owner can hear the pane
const g = window.__game;
g.loop.stop();                              // take over the clock
g.input.down.add('right');                  // hold a direction ('left', 'right', 'up', 'down', 'jump', 'attack', 'dash', …)
g.input.pressed.add('jump');                // a one-frame press
for (let i = 0; i < 60; i++) g.update(1 / 60);   // step one second
g.render(1);                                // draw the result for a screenshot
g.input.down.clear();
g.loop.start();                             // hand the clock back
```

- **To replay a game from a seed (dev builds only, T-011, D-014):** read `window.__game.seed`, open the dev server with
  `?seed=<number>` (`0`–`4,294,967,295`), and replay from the title with the same inputs. Harnesses may also swap
  `g.rng` directly (`World`, `LootHost` and `AreaHost` read it through live getters).
- **To watch the opening film again (T-082):** remove `localStorage['yf:opening']` and choose New game, or open a dev
  build with `?opening=force`, which plays it before every start, Continue too. The title's "Watch the opening"
  replays it in any build. Set `yf:sound = 'off'` first in a pane the owner can hear (CLAUDE.md rule 11).
- **To jump to Aurelheim:**
  1. In an isolated test save set `guardian`, `maera` and `sorenna` to `true` in `g.save.progress.flags`,
     then `g.enter('stjernheim', 'memory', false)` and `g.portalAppearT = 1`.
  2. Reset `g.fade = { a: 0, dir: 0, then: null }` and `g.transitioning = false`.
  3. Call `g.enterAurelheim()`. It does nothing while any of the three flags is missing (T-111).
- **Read state** from `g.player`, `g.area`, `g.foes`, `g.ents`, `g.enter()`, `g.r`, `g.fx`, `g.lighting`, `g.render()`,
  `g.cam`, `g.prev`, `g.look`, `g.near`, `g.fade`, `g.time`, `g.maxHp`, `g.save`, `g.aldric`, `g.defeatSeq`,
  `g.portalAppearT`, `g.clampCam()`, `g.panelKind`, `g.pauseView`, `g.openPause()`, `g.showPause(view)`, `g.reduced`
  (assigning `g.reduced` pins reduced motion for the session; otherwise it follows Settings), and `g.loop.perf` (all
  stay on `g`). Player movement,
  dash, swing and animation state lives on `g.pc` (`facing`, `coyote`, `buffer`, `atk`, `atkBuffer`, `dash`,
  `dashBuffer`, `dashCd`, `dashShield`, `airDash`, `anim`, `ghosts`, `ghostT`, `bladeBox()`; T-006, D-026). Player
  health, damage and combat resolution state lives on `g.combat` (`hp`, `ward`, `inv`, `hurtT`, `shoveT`, `hurtFlash`,
  `dying`, `vulnerable`, `hurtBox()`, `hurtPlayer()`, `shove()`; T-023, D-027). Pickups, drops and relic spawning live
  on `g.loot` (`pickups`, `drop()`, `relicFrom()`; T-024, D-028). Level traps, pit return and safe footing live on
  `g.traps` (`safe`, `returning`, `crumbles`, `spikes`; T-025, D-029). Shared arena state and Forgotten Guardian boss
  flow live on `g.bossArena` (`arena`, `gates`, `boss`, `shocks`; T-026, D-030). The current area's tile grid, dynamic
  tiles, hollow wall, crypt rims, illusory wall and ground queries live on `g.grid` (`cells`, `map`, `dyn`, `cracked`,
  `rims`, `illusoryFound`, `groundBelow()`, `solidAt()`, `groundAt()`; T-027, D-031). World-render caches live on
  `g.view` (T-028, D-032): the tile and back-wall chunks (`tileChunks`, `backChunks`; T-054, D-047), and
  `paintWhole()` paints a whole layer for a check.
- **To drive a gamepad by hand:** replace `navigator.getGamepads` before load (as `scripts/smoke.ts` step 9 does via
  `Page.addScriptToEvaluateOnNewDocument`) so it reads `window.__pad` (`{ buttons: number[17], axes: number[4] } | null`)
  with `mapping: 'standard'`, then dispatch `new Event('gamepadconnected')` once `window.__pad` is set.
- **To time frames** the way `loop.perf` does, wrap `g.update` and `g.render` on the instance (the loop calls them
  through `this`), as `scripts/perf.ts` does. Set `g.loop.perf.worst = 0` when a scene starts.
- **Use it for** exact situations (a frame-perfect dash through an attack, a boss phase) and for measuring. It does
  not replace playing by hand.
- In a narrow browser pane, real-size screenshots need a larger window or a headless browser.

## Bug reports

Give each bug an ID (`BUG-###`) in DEVELOPMENT_STATUS.md, with:

- the steps to reproduce;
- the expected and actual result;
- the build or date;
- the area and position;
- the seed: read `window.__game.seed` in a dev build and replay it with `?seed=` (T-011, D-014); production builds do
  not show or accept it yet (TD-035);
- the save JSON if relevant (`localStorage['yf:adventure']`).

Severity:

- **critical:** crash, lost save, softlock;
- **major:** a feature does not work;
- **minor:** works badly;
- **cosmetic.**

## What "verified" means

A change is verified only by checks that actually ran: the commands, the checklist items, the playtest steps. The
session report says which ones ran and which did not (CLAUDE.md rule 3).
