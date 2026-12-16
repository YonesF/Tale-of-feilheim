# T-099 · The long East Road: new lands, foes and rare bosses

Status: `[IMPLEMENTED]` 2026-12-15 · Decision: [D-077](../DECISION_LOG.md#d-077-the-long-east-road-owner-2026-12-15) ·
Owner's request, 2026-12-14: more and new enemies on the East Road, a far longer map, backgrounds that no longer repeat,
and occasional rare bosses, all designed from scratch.

> The road has since been carried on past the Hollow Crown: [T-138](T-138-far-road.md). Column counts and the road's end below are as of T-099.

## What it is

- **Four times the road.** The Wildlands (`src/game/world/wilds.ts`) run 5120 columns instead of 1280
  (`WILDS_VERSION` 2). Past Frostfell come five new lands, each with its own ground shape and decor:
  - **The Barrow Moor** (from column 1280): low rolling ground, barrows, standing stones.
  - **The Bonefields** (2040): gullies among the bones of giants.
  - **The Cinder Wastes** (2800): jagged ground and ash dunes under a burning mountain.
  - **The Thornwood** (3560): hilly briar forest.
  - **The Hollow Crown** (4320–5119): a fallen city on raised ruin shelves. The road ends at a signpost by the east wall.
- **Foes along the whole road.** 171 foes stand on level ground, more of them the further east: about 12 per 1000
  columns in the Reach, 40 in the Hollow Crown. None stand in the first 40 columns or near a land's title.
- **Six new foes** (`src/game/combat/road.ts`, stats in `src/game/data/road.ts`, art painted in code in
  `src/game/world/road-art.ts`). Each attack has a wind-up and leaves a window to strike back:
  - **Moor Hound:** crouches, then pounces.
  - **Barrow Wight:** hovers, raises its blade, lunges.
  - **Bone Beetle:** curls and rolls at you. Blows glance off the roll; it ends dazed on its back and takes double damage.
  - **Thornling:** hides in the ground. The soil heaves, it bursts up and lashes, then sinks back.
  - **Cinder Imp:** flies, glows, and lobs an ember in an arc.
  - **Rust Knight:** its shield turns blows from the front. It turns slowly, and its overhead slam leaves it open.
- **Three rare bosses.** Ten sites along the far lands may hold one. Each visit, a site's boss is there with a
  chance of 0.3 (`RARE_CHANCE`); otherwise the site is empty. The bosses fight in the open, without an arena: each
  has its own health bar and name, two or three attacks, and a second phase under half health. Each drops many souls
  and a flask.
  - **The Moor King:** a giant crowned wight. It cleaves, dashes, and in phase two raises grave-lights under you.
  - **The Bone Colossus:** stomps and charges; in phase two, shockwaves and falling bones.
  - **The Cinder Wyrm:** swims under the ash, breaches beneath you after a crack of warning, breathes fire,
    and in phase two spits coals.
- **Backdrops that never repeat** (`src/game/world/road-backdrop.ts`). In the Wildlands, four painted parallax
  layers replace the town's repeating far, lights and middle images. A crescent hangs above the road. The shapes come
  from deterministic hashes of each layer's own position, so walking on always shows new ground. Each land has its
  own palette and set pieces, and neighbouring lands cross-fade. Landmarks stand at fixed places: the town's lights
  behind you, Frostfell's peak, the Moor's stone circle and lantern, the Great Skull, the volcano, the Thorn Mother,
  and the Hollow Crown's citadel, which grows as you near it. Layers are painted into 256 px tiles on demand, with an
  LRU of 48 tiles, and drawn with `drawImage`.
- **High Watch and the sky (T-103, D-081).** The keep at column 65 is a background landmark with
  a stone viaduct, stained glass, banners and warm windows. Scarlet maples frame the road.
  Clouds and ridges move across the moon. Each of the eight lands has a separate dusk palette.
  The two most recently painted sky canvases share the three-build frame budget with the tiles.
  Reduced motion omits the flock and shooting stars. No terrain, collision or save changes.
  To check, travel east from town, walk under the bridge and compare skies on either side of a
  biome boundary. The moon should stay horizontally aligned. Repeat with reduced motion.
- **XP.** Kill XP for the new foes: hound 4, wight 6, beetle 6, thorn 5, imp 7, Rust Knight 10. Each boss is
  worth 120, under the same anti-grind ledger as any kill (`src/game/data/xp.ts`).
- **The world map** (`src/game/worldmap/atlas.ts`): the road runs on south down the map's east side, with the five
  new lands as regions and landmarks.

## Hooks

- `game.ts`: `ROAD_FOES` in the `FoeRegistry`.
- `systems/render.ts` `drawSky`: for the area `wilds`, `drawRoadBackdrop` plus a light per-land wash (`backdropTint`).
- `data/xp.ts`: `...ROAD_XP, ...ROAD_BOSS_XP` in `XP.kills`.

## Verified (2026-12-15)

- `npm run check` is clean.
- `npm test` passes, including the new `tests/road-foes.test.ts` and `tests/road-backdrop.test.ts`, and
  `tests/wilds.test.ts` updated (version 2, eight lands, foe placement, density, boss sites, walls).
- The build is OK, smoke passes 15/15, and `measure` is an exact match.
- A headless playtest in the game passed 31 checks (again after the review's fixes), with screenshots of every land, every foe and every boss:
  - 5120 columns, all six foes placed, and eight lands seen;
  - every foe and boss attacks and can hurt the wanderer;
  - every boss can be slain and pays its XP;
  - no page errors.
- The playtest found three problems, now fixed:
  - the wyrm could not climb a step to reach you;
  - its fire passed over a standing wanderer's head;
  - a boss with two live hazards only checked the first.
  The thornling's lash also reaches a little further.
- An independent review found nothing serious. Its findings, now fixed:
  - walking foes stopped at any step one tile high, so a wanderer one step up was safe; they now climb and descend
    one-tile steps, and the hound leaps higher at a wanderer above it;
  - the Moor King's grave-lights and the Colossus's bones now rise from the ground under the wanderer, not at the
    boss's own height;
  - imps hung higher than meant.
  Left as they are: each foe's pose is painted the first time it is seen (a small hitch), the first backdrop tiles
  can cost a few frames on entering, and a rare boss pays its XP on every kill, under the ledger that halves and then
  stops kill XP until the next level.

`[VALIDATE]`: the owner's look and feel, the balance in real play, and the 4× CPU throttle with the backdrop.
Saved digging in the Wildlands is kept only for chunks that did not change, so edits near the old east wall
(column 1260 and on) are skipped once.

## Steady camera (T-104)

D-082 · The road holds its vertical framing through small changes in footing. The band
extends up to two tiles either way, with less travel on short screens to leave room for
jumps and landings. Beyond the band only the excess height moves the frame. Below the
surface by more than two tiles, standard fall tracking takes over. The sky and fog stay
at the normal floor height on screen and recede when the camera descends underground.

Verified in Chrome by running and jumping over the first rise. A separate terrain trace
sampled columns 7–5119 at 240 logical pixels high. The skyline stayed at y=163 throughout.
Camera tests cover reversing over steps, jumps, climbs and drops at different view heights.
