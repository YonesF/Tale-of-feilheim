# T-110 · The living title screen

Status: `[IMPLEMENTED]` 2026-12-15 · Decision: [D-088](../DECISION_LOG.md#d-088-the-living-title-screen-owner-2026-12-15) ·
Owner's request, 2026-12-15: a better, smoother main menu with better art, where the seasons slowly change, with
night, sunrise, winter, snow and northern lights, for a "WOW" from players.

## What it is

- **A painted world behind the menu** (`src/title-scene/`): a many-spired castle on its crag, a bridge and waterfall,
  mountains, woods and valley mist, and the kneeling knight with a moving cape. All of it is painted in code.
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
