# Aurelheim's backdrops repainted

## Summary

- **Task:** T-050 · **Milestone:** M1 · **Priority:** P2
- **Status:** done 2026-12-12
- **Owning doc:** [Art direction](../production/ART_DIRECTION.md#aurelheim-a-in-scriptsartaurelheim-palettets)
- **Approval:** on 2026-12-12 the owner called Aurelheim's background "very buggy" and asked for the mountains, the
  castle and the rest to be remade, in the same positions, so that it looks professional; a quiz settled four choices
  ([D-041](../DECISION_LOG.md#d-041-aurelheims-backdrops-repainted-t-050)).

## 1. The existing system

`scripts/art/aurelheim-scenes.ts` paints Aurelheim's four parallax images: the sky, the far layer (snow peaks,
foothills, the cliff, a far copy of the palace), the mid layer (hills, wheat, windmills, the aqueduct, cottages and
trees) and the close-up Royal Palace of Areas IV and V. `src/game/aurelheim/render.ts` tiles the first three as the
camera scrolls (at 0.03, 0.12 and 0.28 of it) and raises the palace over the Crown's Approach. T-043 calmed their
gradients; T-049 repainted the sprites in front of them.

## 2. Intended improvement

Rendered as the game draws them, the backdrops had these faults:

- **The far layer did not wrap.** Peaks were clipped at x = 0 and x = 959, so approaching the court a peak ended in a
  vertical cut.
- **Snow ended in teeth.** The snow line dropped in steps every three columns, like a comb, and thin stripes ran down
  the rock.
- **Two palaces.** In the Crown's Approach the far layer's copy of the palace stood beside the close-up palace.
- **The palace's cliff** was a grey camouflage of noise with a dark hole in it, and its waterfalls began in mid-air
  and ended in a white smear.
- **The windmills' sails** were a hatch of loose white lines; the palace's walls were flat fills; its banners and
  stair carpet were burgundy.
- **The sun was never on screen:** it was painted at x = 720 of a sky that scrolls at 0.03 of the camera.

The fix repaints all four images in the same positions and sizes, without touching the renderer.

## 3. Acceptance criteria

- [x] The same images in the same sizes (960 × 270 three times, 480 × 224), and everything where it was: the six peaks'
      summits, the foothills and the cliff at x = 676, the river, both waterfalls, the aqueduct, the windmills, the
      gazebo, the cottages, the trees and every part of the palace.
- [x] The sky, far and mid layers are painted on a canvas that wraps (`Wrap`), so they tile with no seam.
- [x] The peaks are faceted planes lit from the upper right, capped with snow that ends in a smooth line and runs down
      the ridges; a paler range stands behind them in haze.
- [x] The far cliff is upright limestone with ledges and ferns, the waterfalls run from its lip to its foot into
      spray, and it carries the Sun Cathedral: one gilded dome between two bell towers, not a second palace.
- [x] The sun stands in view from the first screen (`AU_SUN`, x 340), with a halo in banded rings and cumulus banks
      lit from its side.
- [x] The mid layer has a patchwork of fields and hedgerows, wheat in rows, latticed windmill sails, a shaded
      aqueduct, timber-framed cottages and shaded trees.
- [x] The palace has coursed and shaded stone, gilded mouldings, scalloped spires, a ribbed dome, glazed windows and
      sky-blue banners, pennants and carpet; no backdrop uses burgundy or a near-black pixel.
- [x] Required checks pass; the balance baseline changes only in the two Aurelheim pixel hashes.

## 4. Dependencies and risks

- **Needs:** the Pixmap API (`scripts/lib/pixmap.ts`), the `A` palette, `CLOTH` from `aurelheim-paint.ts` (T-049)
  and the separate-image step of `build-art.ts`.
- **No code path changes:** the renderer, the scroll factors and the palace's rise are untouched; only the four PNGs
  and their URLs in `src/generated/aurelheim-atlas.ts` change. The Aurelheim atlas is not rebuilt differently.
- **Measure:** `aurelheimApproach` and `defeatHaze` hash the screen with the backdrops in view, so both change.
  `defeatHaze` sometimes flakes; if it differs again after `--update`, update once more.
- `[LIMITATION]` The tests check the rules (sizes, summits, the seam, the snow line, the landmark's width, the sun,
  the palette); whether the scenery reads well was judged in renders of the composed backdrop and in game.

## 5. Plan

1. `scripts/art/aurelheim-scenes.ts`: rewritten around `Wrap`, with the same exports (`AU_W`, `AU_H` and the four
   painters) and a new `AU_SUN`.
2. `tests/aurelheim-scenes.test.ts` (7 tests), the re-recorded baseline, then the docs.

## 6. Verification

- `npm run check`: clean. `npm test`: 207/207 pass (7 new in `tests/aurelheim-scenes.test.ts`). `npm run build`:
  clean (art 11 images, 196.5 KiB, atlas 512 × 620, Aurelheim 512 × 519).
- `npm run smoke`: 13/13 pass in about 23 s. `npm run perf`: every scene within budget.
- `npm run measure`: `npm run measure -- --update` changed exactly two values, `browser.renderTrace.pixels`
  `aurelheimApproach` and `defeatHaze`. Then an exact match.
- On the old art five of the seven tests fail, each on the fault it guards (the seam, the snow, the second palace, the
  sun, burgundy). The 12 breaks `R1`–`R11` (unit) and `R12` (measure) each fail a check.
- Inspected as the game composes the layers at 2–3× over the whole level, and in game at 1280 × 720 in each area. The
  first pass found the cliff reading as a brick dam, the back range as flat paper, the small clouds as beads and the
  keep washed out; all were fixed before these checks.

## 7. Docs updated

Art direction, D-041, testing and QA, technical architecture, development status, the task queue, the changelog,
the roadmap, the reading roadmap and CLAUDE.md.

## 8. Next logical task

None queued in M1: T-014 waits on Q-013 and T-017 on the owner (TD-014).
