# T-167 · The Vigil: the main menu made anew

Status: `[IMPLEMENTED]` 2026-12-23 · Decision: [D-138](../DECISION_LOG.md) · Owner's request, 2026-12-23: an
extremely beautiful and unique main menu with the same components, in high-quality, highly detailed pixels.

## What it is

- **The Forgotten Guardian, grown to a mountain.** He kneels behind his planted sword over a town that has settled
  round its point. Moss grows on his shoulders, one horn is broken, and the ember burns
  in his cracked breastplate. The sun at dusk and the moon at night come to stand behind his helm.
- **He is awake.** The ember beats like a slow heart and lights his arms, the rooftops and the river. His eyes follow
  the pointer a little and blink. Sparks climb past his helm.
- **The wanderer** of the current save still keeps watch, now on a cliff between the menu and the valley, by a fire
  and three grave swords with red ribbons. Days, seasons, weather and northern lights are those of
  [T-110](T-110-living-title.md); the golden hours now last longer than noon and midnight.
- **The logo.** FEILIHEIM in faceted gold between two horns. Its middle I is the Guardian's sword, with the ember in
  the pommel, beating in time with his.
- **The oathstone.** The menu is a basalt pillar standing in the turf: one course per item, each with a sign in a
  bronze socket. The chosen course wakes: its sign, cracks and words take the ember's light, a small bronze blade
  marks keyboard and gamepad focus, and the scene catches a little of the glow. Pressed, the course sinks.

Components, texts, order and behaviour are unchanged: Continue with its save line, New game, Play together (test),
Settings, Watch the opening, Credits, and Quit in the desktop game. The panels keep the game's own frame.

## One pixel for everything

The scene is painted in about 640 × 360 native pixels and shown enlarged by a whole number of **device** pixels.
`fit.ts` picks that number and one of four shapes; `scene.ts` gives it to the page as `--dot` and `data-fit`, and
`base.css` lays out the logo, stones and letters in multiples of `--dot`. Jersey 10 is set at 56/3 dots and Pixel
Operator at 1000/71.25, so a font pixel is a scene pixel too.

| Shape | When | Layout |
| --- | --- | --- |
| `wide` | Most screens | The large logo over the stone at the left, the Guardian at the right |
| `short` | Under 350 native px high or 600 wide | The small logo |
| `side` | Under 480 CSS px high (a phone on its side) | The logo beside the stone, so items stay large enough to touch |
| `tall` | Narrower than 1.15 : 1 | The logo in the sky, the Guardian under it, the stone at the foot |

## Motion (T-168)

The owner, 2026-12-23: the trees on the shoulder float, and the mouse, clouds, sun and moon move jerkily. The frames
were steady at 60 a second; the steps were too long. Everything moved in whole native pixels, three device pixels at
1080p, so a slow cloud stood still and then jumped, and each layer jumped at its own time as the pointer moved.

- `planes.ts`: each thing that moves by itself has a canvas of its own, 19 in all, which the compositor slides by
  fractions of a device pixel. The land's layers come to rest on whole device pixels, where they are sharpest. Where a
  native pixel is over 4 device pixels (4K) the land is painted small and slid by whole device pixels, to save memory.
- Still layers are painted only when their light changes, the clouds every 12 frames, what lives (the ember, the fire,
  the town) every other frame. Snow, rain, leaves, sparks and birds are drawn on device pixels in the plane in front.
- Each of the three cloud layers drifts as one, about twice as fast as before. The pointer's lean starts and stops softly.
- The picture froze for a fifth of a second about 50 s in, when the moon's ice halo first drew a ring-shaped gradient.
  The halo is a sprite now. Avoid new kinds of gradient in the middle of the scene.
- The pines and the ladder are gone from his shoulders.
- The planes' memory is given back while the game runs.

Measured at 1920 × 1080 (GTX 1660 Ti) during a sweep of the pointer: every layer moves in at least 291 of 299 frames,
the nearest by at most 0.6 device px a frame (before: 3 px at a time). 16.7 ms between frames, 17.1 at worst, also at
4K; no frame over 25 ms in a whole year of the cycle at six times its speed.

## His hands (T-169)

The owner, 2026-12-23: the hands are too small for him, make them bigger and more detailed; remove the little tower.

- Each gauntlet is now in proportion to the helm (a fist is a little over a third of its height; before, a fifth): a
  plated back, bronze-studded knuckles, four jointed fingers and a thumb round the hilt, one hand over the other. The
  forearms are heavier, under flared cuffs edged in bronze. `gauntlet()` in `scripts/title/colossus.ts` models one hand
  in its own space; `HANDS` places the two.
- Pommel, grip, guard and blade grew with them. The ember lights what he holds under it.
- The right hand was mended the same day: the owner saw its little finger vanish into the cuff and the hand sit
  oddly. Both hands now show four whole fingers with fluted plates, close round the grip one over the other, with the
  thumbs behind it.
- Nothing stands on his shoulders any more: the tower and its layer (`perch`) are gone.
- The haze over his arms drifts. By height alone it had drawn straight dotted lines across them.

## How it is made

- **The Guardian** is sculpted in `scripts/title/colossus.ts` as a signed distance field and baked by
  `node scripts/bake-title.ts` (by hand, about 6 s) into `src/title-scene/guardian.txt` (228 KB of base64, about
  170 KB over the wire; text because installed games refuse an update holding a file type they do not know). It holds
  materials, normals and ember light, not colours, so every hour, season and snowfall lights him like the painted
  layers. `guardian.ts` packs and unpacks it.
- **The rest of the land** is painted by `land-paint.ts` in the worker. `land-load.ts` puts the Guardian among the
  layers. `land-light.ts` colours them; what the ember lights is a second canvas per layer, added over the first,
  so the ember can beat without any repainting.
- **The logo and the stones** are made by the art build: `scripts/art/wordmark.ts`, `title-menu.ts` and the small
  sculptor `relief.ts`. The stones' sizes are in `STONE`, and `tests/title-menu.test.ts` holds the stylesheet to them.
- **The backdrop** for when the scene cannot run (`scripts/art/title.ts`) is one dusk painted from the same maps.
- Development only, as before: `?titleTime=<s>`, `?titleSpeed=<n>` and `window.__titleScene.hold(t)`.

## Verified (2026-12-23)

- Type check, 1002 tests, the production build and smoke 16/16 (menu by keyboard, mouse, touch and scripted gamepad).
- Screenshots over a year, with and without a save, with Quit and with the longest notice: 1280 × 720, 1366 × 768,
  1920 × 1080, 2560 × 1080, 3440 × 1440, 1440 × 900 at 2×, 800 × 600, 1024 × 768, 768 × 1024, and phones from
  320 × 568 to 430 × 932 both ways up. Settings, Credits and "Start anew?" open over it.
- At 1920 × 1080: a steady 16.7 ms between frames; the scene's own work is about 1.2 ms (median), 8 ms at worst. The
  land arrives about 1.4 s after the page opens, behind a menu that is there from the start. A cold browser has one
  long task of about 0.4 s at start, and a warm one none.
- It draws nothing while the title is hidden or the game runs, and one still frame with reduced motion. A Resolution
  setting keeps the stones and the scene on the same whole pixel.
- With its canvas refused, the menu stands over the painted backdrop.

`[VALIDATE]`: the owner's look, a real phone, a physical gamepad, Firefox and Safari.
