# Display settings: fullscreen and resolution

## Summary

- **Task:** T-083 · **Milestone:** M1 · **Priority:** the owner's request
- **Status:** done 2026-12-14 in headless Chrome; real browsers, real devices and the gesture rule are `[VALIDATE]`
  (T-084)
- **Owning docs:** [technical architecture](../TECHNICAL_ARCHITECTURE.md#display-the-games-frame-and-fullscreen-t-083-d-061)
  (the frame, the zoom check, fullscreen), [UI and UX guidelines](../production/UI_UX_GUIDELINES.md) (the Settings
  row), [persistence](../TECHNICAL_ARCHITECTURE.md#persistence) (`yf:settings`)
- **Approval:** the owner's request of 2026-12-14, "Add option for full screen in the settings and resolution";
  recorded as [D-061](../DECISION_LOG.md#d-061-display-settings-in-the-browser-fullscreen-and-resolution-owner-2026-12-14).
  The bend of R-V1 a fixed size makes was accepted by the owner on 2026-12-14 (Q-019, answered); the layout on dense
  screens was settled in D-061 (a size lays out in CSS pixels).

## 1. The existing system

Settings (`src/game/systems/pause.ts` `renderSettings()`, shared by the pause menu and the title) had a Sound tab and a
Display tab with Screen shake and Reduced motion, stored in `SettingsV1` (`src/scripts/settings.ts`, `yf:settings`).
The game filled the window; the renderer (`engine/core.ts` `Renderer`) picked a whole-number scale from the stage's
size. What must not change: Auto must look and play exactly as before, phones must never break, and the mouse's aim
(`game.ts`, clientX over the canvas's on-screen box) must stay on the tile under the mouse.

## 2. What was built

- **Fullscreen**, a switch after Reduced motion. Live, never stored: On asks for
  `requestFullscreen({ navigationUI: 'hide' })`, Off leaves. It follows `fullscreenchange` and a resize check. In the
  browser's own F11 fullscreen it reads On, is disabled, and says to leave with the browser's own fullscreen key
  (F11). A refused request leaves it Off, with no console error, and says "Fullscreen needs a mouse click or a key
  press (or F11)" (a gamepad press is not a gesture to the browser). Hidden where `document.fullscreenEnabled` is
  false.
- **Resolution**: Auto · 1280 × 720 · 1600 × 900 · 1920 × 1080, stored as `resolution` (version 1; older settings
  read as Auto). Not offered on a coarse primary pointer, where a stored size is not applied either.
- **One frame for the whole game** (`.game-frame`, index.html): the title, the creator, the opening film, the play view,
  its HUD and panels, and the toasts. On Auto it is the window. A size is laid out at that size in CSS pixels on any
  density (the renderer counts them as its pixels) and scaled to fit, centred, on black (`fitFrame()`, pure). Breakpoints are `@container frame` queries and
  `vw`/`vh` became `cqw`/`cqh`; `contain: layout` keeps the fixed-position screens inside the frame.
- **Scaling:** CSS `zoom` where a run-time check (`zoomMapsPointer()`) finds standardized zoom, so the canvas goes to
  the screen in one nearest-neighbour step; a transform elsewhere. The check replaced `@supports (zoom)` after the
  review: legacy zoom passes `@supports` but measures a zoomed canvas in unzoomed pixels, which would throw the aim off.

## 3. Acceptance criteria

- [x] Settings → Display shows Fullscreen and Resolution after Reduced motion, in the pause menu and on the title.
- [x] Fullscreen enters and leaves by a mouse click and follows the browser's own leaving (headless Chrome, with the
  DevTools grant; the gesture rule itself `[VALIDATE]`).
- [x] Each size lays the game out at that size and fits it, centred, with black bars; it survives a reload.
- [x] Auto is the old layout (the frame is the window; the renderer's scale as before).
- [x] The mouse's tile stays exact under a fixed size, under zoom and under the transform.
- [x] The title, creator, a panel and the opening film fit inside the frame.
- [x] Phones (touch) always use Auto and get no Resolution control.
- [x] `fitFrame()`, `parseSettings()`'s new field and `applyDisplayChange()` have unit tests. The routing line in
  `pause.ts` `applySettingChange()` has none (pause.ts does not load in Node); smoke step 15 covers it.

## 4. Dependencies, risks and limitations

- **Needs:** the Fullscreen API, CSS container queries (Chrome 105+, Safari 16+, Firefox 110+ `[LIMITATION]`), CSS
  `zoom` (optional).
- **R-V1** `[LIMITATION]`: a fixed size in a window that is not a whole multiple of it adds a fractional
  nearest-neighbour scale (3 or 4 screen pixels per art pixel at 1280 × 720 in 1600 × 900). Accepted by the owner (Q-019).
- **Dense screens:** settled: a size lays out in CSS pixels, so 1280 × 720 at 2× keeps the 1× layout (D-061).
- **Gamepad:** a pad's press on Fullscreen is refused by the browser (traced from the HTML spec, not reproduced: headless Chrome's grant lifts the gesture rule); the note says what works `[LIMITATION]` `[VALIDATE]`.
- **Older builds** that rewrite `yf:settings` drop `resolution` (back to Auto) `[LIMITATION]`.
- **The Display tab** scrolls by about a line while a Fullscreen note shows at 1280 × 720 (TD-046).

## 5. Files

`src/scripts/display.ts` (new), `src/scripts/settings.ts`, `src/game/systems/pause.ts`, `src/game/systems/widgets.ts`,
`src/main.ts`, `index.html`, `src/styles/base.css`, `tokens.css`, `creator.css`, `opening.css`, `src/game/game.css`,
`tests/display.test.ts` (new), `tests/settings.test.ts`, `scripts/smoke.ts` (step 15).

## 6. Verification

Run after the review's fixes, 2026-12-14 (headless Chrome 159, sound off):

| Check | Result |
| --- | --- |
| `npm run check` | Clean |
| `npm test` | 413/413 (`tests/display.test.ts` 9, `tests/settings.test.ts` +2) |
| `npm run build` | OK |
| `npm run smoke` | 15/15 in 27.7 s; step 15: the title's Display tab, 1280 × 720 by a click, the frame's fit, 3× 426 × 240, the mouse exact, Auto again |
| `npm run measure` | Exact match, 12.1 s |
| `npm run perf` | Exit 0 in 375.9 s, every scene within budget at 1× and 4× (on Auto); a fixed Resolution not benchmarked `[VALIDATE]` |
| Playtest (a scratch script over `scripts/lib/cdp.ts`) | 67/67 checks, below |

The playtest, after the review:

- **1600 × 900 window:** Auto is the window, no transform; the Display tab lists Fullscreen and Resolution after
  Reduced motion. A script's `.click()` and a CDP click without the DevTools grant are refused: Off, the refusal note,
  no console error. With the grant a CDP click enters fullscreen (On, the note gone); leaving by the API turns it Off;
  the switch leaves; nothing stored. F11 (a stand-in `matchMedia`; CDP cannot emulate display-mode): On, disabled,
  the F11 note; leaving F11 with Settings open: Off, enabled, no note.
- **1280 × 720 in 1600 × 900:** laid out 1280 × 720, scaled 1.25 by zoom (`data-frame-zoom` set), html black, stored,
  kept after a reload; the opening film fills the frame; the creator does not scroll; 3× 426 × 240. The mouse placed
  by `Input.dispatchMouseEvent` at points computed from the frame's own numbers: `__game.pointer` within 0.15 px at 6
  points and the dig cursor on the mouse's tile at the 3 where it shows, under zoom and again with the transform
  forced (`data-frame-zoom` removed: zoom 1, matrix 1.25). Bag, pause and the pause Display tab (567 of 567 px, no
  scroll); fullscreen from the pause menu; Auto again gives the window and 4× 400 × 225 as before.
- **1280 × 720 window:** Auto 3× 426 × 240; 1600 × 900 and 1920 × 1080 scale down to fit; 1920 × 1080 renders 5×
  384 × 216; a 1600 × 720 window centres it with bars 160 px wide, black in pixels (max channel 0).
- **1600 × 900 at 2×:** 1280 × 720 is a 1280 × 720 CSS frame with the 1× layout, zoomed 1.25, 3× 426 × 240 (re-run
  after the density change, 2026-12-14).
- **360 × 640 touch phone:** a stored size is not applied, no Resolution control, Fullscreen shown.
- **Esc in fullscreen (CDP key):** on the title it left fullscreen and also reached the page, closing Settings (what
  Esc does there); in the pause menu's Settings it did not reach the page. Real keyboards `[VALIDATE]`.

Screenshots: `C:/Users/Danie/AppData/Local/Temp/claude/s/075376322558/scratchpad/t083/fix/shots/` (scratch, not kept).
Not checked: the gesture rule itself, repeated toggling, real Esc and F11, a real gamepad, Firefox, Safari, legacy-zoom
Chrome, a real phone and a real high-density screen (T-084).

## 7. Docs updated

D-061 and Q-019 (DECISION_LOG.md), CURRENT_TASKS.md (T-083 done, T-084 proposed, Q-019), DEVELOPMENT_STATUS.md,
CHANGELOG.md, TECHNICAL_ARCHITECTURE.md, SYSTEM_DEPENDENCIES.md, TECHNICAL_DEBT.md (TD-046), CORE_DESIGN_RULES.md
(R-V1), production/ART_DIRECTION.md, production/UI_UX_GUIDELINES.md, production/STEAM_RELEASE_CHECKLIST.md,
production/TESTING_AND_QA.md, CLAUDE.md.

## 8. Next logical task

T-084 `[PROPOSED]`: the display settings in real browsers and on real devices, then TD-046.
