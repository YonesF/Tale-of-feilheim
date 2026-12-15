# T-098 · Create your wanderer

[IMPLEMENTED] 2026-12-15 · D-076

The chapel preview uses the same layered sprite as gameplay. New characters start with the
helm off. There are 12 hairstyles, 12 hair colours, 10 skin tones, eight facial styles,
six eye colours and six outfit choices including the class palette. Face choices are
mutually exclusive. The helmet covers the head. Choosing any head feature uncovers it.
Outfit dye affects the class garment and leaves the separate collectible cape alone.

The optional name appears in Pause and is limited to 18 characters. Random look changes
hair, face, skin, eyes and outfit, leaving the name, class and cape intact. Undo returns
to the appearance before the last randomization. Only Begin journey commits a look.

## Source and validation

- Edit option tables and cleaning in `src/game/data/looks.ts`. Save v3 accepts optional
  name, eyes and dye. Default colours and blank names need no extra stored fields.
- Run `npm run art` after changing `scripts/art/creator.ts` or `scripts/art/hero-look.ts`.
  The chapel is 168 × 144. The preview and gameplay share the sheet recolouring in
  `src/game/systems/look.ts`. No per-frame pixel rewriting is needed in play.
- Check the full desktop view and the sticky phone preview. Chrome checks covered eight
  viewport sizes including 1348 × 636. Each option produced distinct preview pixels in
  its tested group. Randomize then undo restored the original preview. A named Wind
  character retained all selected fields after starting and reloading.
- 510 tests, type check, build and 15 browser smoke scenarios passed. Render measurements
  select the original helmeted Blade and match the unchanged baseline.
