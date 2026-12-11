# Aurelheim's characters, effects and props repainted

## Summary

- **Task:** T-049 · **Milestone:** M1 · **Priority:** P2
- **Status:** done 2026-12-12
- **Owning doc:** [Art direction](../production/ART_DIRECTION.md#aurelheim-a-in-scriptsartaurelheim-palettets)
- **Approval:** on 2026-12-11 the owner asked for Aurelheim's assets to be recreated cleaner and more detailed, in a
  light-fantasy style, and answered a quiz on scope, size, look, outlines, animation, designs, effects and corruption
  ([D-040](../DECISION_LOG.md#d-040-aurelheims-characters-effects-and-props-repainted-t-049)).

## 1. The existing system

T-043 repainted Aurelheim's backdrops (sky, mountains, soil, road and walls). Its characters, their effects and its
props were still T-016's first pass: flat fills, black-ink outlines and burgundy cloth (`aurelheim-actors.ts`,
`aurelheim-world.ts`).

## 2. Intended improvement

The five foes (Royal Swordsman, Royal Sentinel, Dawn Archer, Gilded Champion, King Aldric), their light-magic effects
and every prop redrawn clean and detailed, in bright ivory, gold and sky blue, with coloured outlines, while every
frame keeps its size, name and count, so no hitbox, timing, telegraph or balance value changes.

## 3. Acceptance criteria

- [x] Every Aurelheim atlas frame keeps its name and size, and the sheet stays 512 × 519 with 174 frames; each foe's
      animations keep their frame counts.
- [x] The same designs, redrawn: shaded on ramps lit from the upper right, with domed helms, cylinder-shaded plate,
      two-tone blades with a gold guard, folded capes and detailed faces (Aldric's hair, beard and crown).
- [x] Cloth is sky blue (tabards, capes, plumes, the archers' hoods, Aldric's stole and lining, banners, the stall's
      awning, the throne, the portrait's field, the pennant, the barricade's emblem); no burgundy is left.
- [x] Coloured outlines: each part is edged in the darkest shade of its own ramp (`selout()`), never black ink.
- [x] Crimson marks only the corruption: the knights' visor glints, Aldric's eyes and crown jewel, his Phase II magic
      (`fx.cslash`, `fx.cbeam`, `fx.corb`, `glow.crimson`) and the king's clues among the props (the decree's seal,
      the portrait's eyes, the note's mark, the flower at the broken statue). The radiant effects carry none.
- [x] The backdrops (`aurelheim-scenes.ts`) and the tiles stay as T-043 left them, apart from the barricade's emblem
      and its cracks.
- [x] Required checks pass; the balance baseline changes only in the two Aurelheim pixel hashes.

## 4. Dependencies and risks

- **Needs:** the Pixmap API (`scripts/lib/pixmap.ts`), the `A` palette, the Aurelheim atlas build in `build-art.ts`.
- **Layout:** because every frame keeps its size, the packer places every frame where it was; only the PNGs change.
  The portal (`prop.portal.*`) is packed in the main atlas, so `public/art/atlas.png` changes as well as
  `aurelheim-atlas.png`.
- **Measure:** `aurelheimApproach` and `defeatHaze` hash the screen with Aurelheim's art in view, so both change.
  `defeatHaze` sometimes flakes; if it differs again after `--update`, update once more.
- `[LIMITATION]` The tests check the rules (sizes, outline colours, palettes); whether the art reads well was judged
  on contact sheets and in-game screenshots. The frame test compares against `src/generated/aurelheim-atlas.ts`,
  which `npm run art` rewrites, so it also pins the frame count and the sheet's size.

## 5. Plan

1. `scripts/art/aurelheim-paint.ts`: the shared ramps (with the new sky-blue `CLOTH` and a `LEATHER` ramp), the
   shading helpers (`tone`, `dome`, `cyl`, `limb`) and the coloured outline (`outlineOf`, `selout`).
2. `aurelheim-actors.ts`: the five foes and the effects redrawn with them, in the same canvases and poses.
3. `aurelheim-world.ts`: the props and the portal repainted; black outlines replaced by `selout()`.
4. `tests/aurelheim-art.test.ts` (6 tests), the re-recorded baseline, then the docs.

## 6. Verification

- `npm run check`: clean. `npm test`: 200/200 pass (6 new in `tests/aurelheim-art.test.ts`). `npm run build`:
  clean (art 11 images, 214.6 KiB, atlas 512 × 620, Aurelheim 512 × 519).
- `npm run smoke`: 13/13 pass in about 23 s. `npm run perf`: every scene within budget.
- `npm run measure`: `npm run measure -- --update` changed exactly two values, `browser.renderTrace.pixels`
  `aurelheimApproach` and `defeatHaze`. Then an exact match.
- The 14 breaks `R1`–`R13` (unit) and `R14` (measure) each fail a check.
- Inspected on contact sheets of every frame at 3–6× over sky and stone, and in game at 1280 × 720 in each area and
  at Aldric. The first sheets found the dithering too busy, the archer's hood too large, the dawn arrow too thick and
  the fountain's jet outlined like a tent; all were fixed before these checks.

## 7. Docs updated

Art direction, D-040, testing and QA, technical architecture, development status, the task queue, the changelog,
the roadmap, the reading roadmap and CLAUDE.md.

## 8. Next logical task

None queued in M1: T-014 waits on Q-013 and T-017 on the owner (TD-014).
