# Camera zoom

- **Task:** T-147 · **Decision:** D-125 · **Status:** `[IMPLEMENTED]` 2026-12-16

Settings → Display → **Camera zoom**: Normal, Far or Farthest. Further out shows more of the world.

| Matter | Rule |
| --- | --- |
| Steps | Whole screen pixels to an art pixel, so nothing blurs (`engine/view.ts`): at 1080p 5, 4 and 3, which show 384, 480 and 640 px of width |
| Small screens | Steps that would be the same are not offered: at 1280 × 720 there is Normal and Far |
| The most it shows | 720 × 372 art px |
| Rooms | Stay as close as they must: a room narrower than the view would only gain emptiness |
| Places one view tall | Show more width. Their sky fades out above and their soil goes on below (`Renderer.drawSkirt()`) |
| Taller places | Show more height as well, up to their own |
| Stored | `zoom` in `yf:settings` (version 1; older settings read as Normal) |

Normal is exactly the view the game had: the balance comparison still matches.

The Display tab is laid out two to a row, so it needs no scrolling at 1280 × 720.

## Checks

`tests/view.test.ts` and `tests/settings.test.ts`. Every open area and all four realms were looked at zoomed out, at 1280 × 720 or
1920 × 1080 (headless). Drawing took 0.2–2.7 ms a frame on the development PC. Not checked: a phone held upright, an
ultrawide screen, or a slow computer.
