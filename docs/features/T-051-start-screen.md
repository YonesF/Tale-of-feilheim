# "Start your adventure" redrawn in pixels

## Summary

- **Task:** T-051 · **Milestone:** M1 · **Priority:** P2
- **Status:** done 2026-12-12
- **Owning doc:** [UI and UX guidelines](../production/UI_UX_GUIDELINES.md#create-your-wanderer-t-098-d-076)
- **Approval:** on 2026-12-12 the owner called the "Start your adventure" screen not good and asked for it to be clean,
  with a dark fantasy look; a quiz settled the layout, the frame, the choices and the text
  ([D-042](../DECISION_LOG.md#d-042-start-your-adventure-redrawn-in-pixels-t-051)).

## 1. The existing system

`src/game/systems/creator.ts` (T-045, D-036) builds the creator: four class cards, a portrait of the wanderer, and
hair, colour, skin, face, helm and cape choices, above a Back/Begin footer. T-046 added the capes, T-048 each class's
skill. Its styles are in `src/styles/creator.css`.

## 2. Intended improvement

At 1280 × 720 the creator was a gold-framed box in three crowded columns: tall class cards, a portrait with empty
space under it, and rows of chunky named buttons that scrolled past the fold, with five lines of helper text. It did
not match the main menu (T-047), which is a dark field with a bonfire and no box.

## 3. Acceptance criteria

- [x] No boxed panel: a dark field with an ember glow, carved pixel rules with a gold diamond, and pixel ornaments in
      the corners, like the main menu.
- [x] The wanderer stands on a lit stone altar, painted in pixels (a dithered glow, a stepped plinth with a gold rune,
      two candles) and scaled by whole pixels; the class's story, strength and skill are beside it.
- [x] The four classes are a row of pixel tiles, each with its own pixel glyph.
- [x] One framed panel holds the choices as pixel tiles: words for hair styles and faces, shaded swatches for colours,
      a pixel switch for the helm, two-line tiles for capes. Every option stays visible and clickable.
- [x] Each field names its choice; a swatch is named by its label and tooltip too, never by colour alone.
- [x] Capes not owned show a padlock and their price and stay locked.
- [x] The text is trimmed: the portrait note and the closing line are gone, and one short note replaces the helm and
      cape notes.
- [x] At 1280 × 720 everything fits without scrolling; smaller screens scroll above the fixed Back/Begin footer, and on
      a phone the altar comes first.
- [x] Mouse, keyboard, touch and gamepad work as before, with a focus outline on every tile.
- [x] Required checks pass and the balance baseline stays unchanged.

## 4. Dependencies and risks

- **Needs:** T-045's creator, T-046's capes, T-048's skills, the shared widget functions (`wireWidgets()`,
  `stepControl()`, `moveFocus()`), and the main menu's look (T-047).
- **Unchanged:** what a choice does, saving, the routes in and out, and every `data-` hook that smoke and the gamepad
  code use (`[data-creator]`, `[data-setting]`, `[data-value]`, `[data-creator-preview]`, `[data-creator-back]`,
  `[data-creator-begin]`).
- **Tiles keep their focus ring:** the tile's face is drawn by `::before` with clipped corners, so the button's own
  outline is never clipped.
- **Smoke timing:** after `Emulation.setDeviceMetricsOverride` the new size's styles apply on the next frames, so
  step 2 now waits two frames before it measures. Step 12's stall check does not wait yet (TD-039).
- **Perf:** not run. The creator is shown before the game loop starts and is in none of the benchmark scenes.

## 5. Plan

1. `src/game/systems/creator-view.ts`: the markup (`renderCreator()`, `creatorNote()`), the pixel icons (`pxSvg()`,
   the class glyphs, a padlock, a diamond, the corner ornament) and the altar (`altarPixels()`, `ALTAR`,
   `HERO_AT`, `PLINTH_TOP`). No DOM, so node tests read it.
2. `src/game/systems/creator.ts` mounts it, paints the altar once, and refreshes the caption, the value labels and the
   note; `src/styles/creator.css` rewritten.
3. `tests/creator.test.ts` (7), smoke step 2, then the docs.

## 6. Verification

- `npm run check`: clean. `npm test`: 214/214 pass (7 new in `tests/creator.test.ts`). `npm run build`: clean.
- `npm run smoke`: 13/13 pass in about 23 s. Step 2 now also checks the caption and the value labels, the fit at
  1280 × 720, the altar's whole-pixel scale and its crisp rendering at three sizes, and the altar before the classes on
  a phone.
- `npm run measure`: exact match with the unchanged baseline.
- The 17 breaks `U1`–`U9` (unit) and `S1`–`S8` (smoke) each fail a check. `S5` (the classes before the altar
  on a phone) passed at first: step 2 measured each size before its styles applied. It now waits two frames.
- Inspected at 1280 × 720, 1920 × 1080, 390 × 844 and 640 × 360. The first pass scrolled at 1280 × 720, its glow read
  as a noisy block, its candles as posts and its candle halos as bushes, and the six hair tiles were cramped on a
  phone; all were fixed before these checks.
- `[VALIDATE]` A physical controller and a real phone, by the owner.

## 7. Docs updated

UI and UX guidelines, D-042, testing and QA, technical architecture, system dependencies, technical debt (TD-039),
development status, the task queue, the changelog, the roadmap, the reading roadmap and CLAUDE.md.

## 8. Next logical task

None queued in M1: T-014 waits on Q-013 and T-017 on the owner (TD-014). TD-039 is a small fix for any session.
