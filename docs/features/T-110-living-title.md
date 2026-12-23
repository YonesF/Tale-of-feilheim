# T-110 · The living title screen

Status: `[IMPLEMENTED]` 2026-12-15 · Decision: [D-088](../DECISION_LOG.md#d-088-the-living-title-screen-owner-2026-12-15) ·
Owner's request, 2026-12-15: a better, smoother main menu with better art, where the seasons slowly change, with
night, sunrise, winter, snow and northern lights, for a "WOW" from players.

> Since [T-167](T-167-the-vigil.md) (2026-12-23) the scene shows the Forgotten Guardian in place of the castle, on a
> native-pixel canvas, and the menu is a carved stone. The clock, seasons, weather, light rig and wanderer described
> here are still in use; the castle, its patrol, the menu's shade and the bronze plates are gone.

## What it is

- **A painted world behind the menu** (`src/title-scene/`): a many-spired castle on its crag, a bridge and waterfall,
  mountains, woods and valley mist, and the saved wanderer with a windblown scarf. All of it is painted in code.
- **Days and seasons.** A day lasts 160 s and each season one day: autumn, winter, spring, summer. The scene opens
  on an autumn sunset. Night falls, the windows light up, and winter follows with snow. Each change takes about 40 s.
- **Weather and light.** Northern lights on clear winter nights (and some late autumn ones), falling snow, leaves,
  petals and soft rain, fireflies, birds and bats, stars, a moon with phases, and sun rays at low sun.
- **Smooth.** Native pixel art is drawn to a canvas at screen resolution, so slow motion glides. The pointer leans
  the layers a little.
- **Framing.** Wide screens see more land to the west. On tall screens the castle and the knight sit above the logo.
  A soft dark pool under the logo and the menu deepens by day and over snow.

## How it works

- `clock.ts`: time, season and weather as a pure, continuous function of seconds.
- `sky.ts`, `weather.ts`: sky, sun, moon, stars, aurora and clouds; what falls and flies.
- `land-paint.ts`, `land-sheet.ts`, `land-light.ts`, `land.ts`: the land is painted once as material maps in a worker
  (`land-worker.ts`), recoloured for the light a slice per frame, and cross-faded.
- `scene.ts`: the canvas, the loop, the framing and the menu's shade. `main.ts` mounts it in one guarded line.
- It draws only while the title is shown and the page visible. Reduced motion holds one still frame. If anything in
  it fails, the canvas is removed and the page's own backdrop shows.
- Dev builds only: `?titleTime=<s>`, `?titleSpeed=<0.1..200>` and `window.__titleScene.hold(t)`.

## Verified (2026-12-15)

- `tests/title-clock.test.ts` and `tests/title-land.test.ts` (27 tests).
- Headless at 4× CPU and 1600 × 900: about 60 fps, p95 frame cost 6 to 12 ms, measured before the aurora was
  strengthened. Some loads show one gap of about 0.2 s, and a fresh browser profile one of 0.5 to 0.8 s while the GPU
  starts up.
- Menu contrast sampled over a year: the median is at least 6.7 for every item. Single pixels behind the "Tale of"
  ribbon fall to 2.4 at some moments.
- Screenshots of every season from 390 × 844 to 3440 × 1440.
- An independent review and a re-check. Fixed: lighting jumps, a 0.1 s stall on returning to the title, a stuck
  scene after a motion change, missing error guards, winter noon legibility, and mist that jumped after each fade.

Left as it is: switching reduced motion on snaps to the still frame, and the scene keeps about 25 MB during play.
`[VALIDATE]`: the owner's look, and a real phone.

## The night watch (T-116, D-093)

The foreground branch in `bough.ts` uses the existing seasonal weights to blend
four cached paintings. Bare snow-covered twigs give way to blossom, green leaves
and copper foliage. The branch stays anchored to the corner at every aspect ratio.

`watch.ts` draws the patrol, rose window and banners in castle coordinates.
The fire and rising embers move with the knight's cliff. Both layers use the
land's time, fade and glow sprite. Reduced motion holds these effects still.

`scripts/art/title-button.ts` paints three transparent plates. Run `npm run art`
to rebuild them. The primary action wears crimson with or without a save.
The secondary buttons light up on hover or focus. Gold arrows mark focus.

Verified 2026-12-15 with type checking, 596 tests including the new plate test,
production build, 15 smoke checks and an exact balance match. In Chrome, check
the scene at 0, 45, 140, 300 and 450 seconds for dusk, night and all four seasons.
Checked keyboard focus, fresh and saved titles, narrow portrait and short
landscape viewports, and identical screenshots 600 ms apart with reduced motion.
Physical phone review remains open.

## The saved wanderer (T-117, D-094)

On load and each return to the title, `refreshMenu` parses the stored journey
once for both the summary and the hero. The title never writes to the save.
A fresh title shows a Blade with the royal cape. That preview grants no items.
A saved character with no cape wears only the class scarf. A legacy save
without appearance data uses the gameplay default. With storage unavailable
the creator's look can survive this visit, but gear needs a readable save.

The worker paints an empty cliff and returns its footing. `wanderer.ts` uses
`recolouredSheet` and `drawLookFrame` to render the same layers as gameplay.
Day and night portraits are cached per outfit. The standing pose keeps boots
planted during breathing and weight shifts. A separate cloth pass gives the
five capes their own length, folds and trim, with an 18 fps native pixel buffer
to avoid scaling seams. Cold breath follows the exhale. Reduced motion freezes
these effects. The sky has smaller colour steps, valley fog has more opacity
steps. T-118 restored nearest-neighbor terrain.

To verify, change armor and cape, return to title, then reload. Compare the
helmet and uncovered face, mixed pieces and bare slots against the inventory.
Chrome checks used isolated saves for Blood Regent, Hollow Saint in snow,
mixed armor and an unarmored Wind with no cape. Also checked the fresh title,
portrait layout and a stationary reduced-motion canvas. The land tests cover
the anchor, absence of baked-in armor, moving hem and mist steps.

## Facing the castle (T-118, D-095)

The title shows the wanderer from behind, looking up and right. The cached
portrait fills the back of each helmet using its suit palette, keeping crests
and horns. Without a helmet, hair and skin follow the saved colors. The face
is turned away, so the head lift replaces the blink and lantern glance.

The body shifts over planted boots. The cape now crosses the back with a
traveling fold, curling hem and a stitched star on the royal cape. The tilt
pivots at the neck. Reduced motion holds the pose. The land renderer inherits
the scene's disabled image smoothing for all terrain layers.

Compare the bridge and mountain silhouettes at dusk, then check a crested
helmet by moonlight, uncovered hair at sunset, no cape in spring and a dark
cloak against winter snow. Verify that the title holds still under reduced motion.
