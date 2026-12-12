# The vertical camera and taller areas

## Summary

- **Task:** T-053 · **Milestone:** M2, first stage (the world engine) · **Priority:** P1
- **Status:** done 2026-12-12
- **Owning doc:** [Technical architecture](../TECHNICAL_ARCHITECTURE.md#open-world-engine-proposed-d-044)
- **Approval:** the owner approved taller areas and a vertical camera as the world engine's first step on 2026-12-12
  ([D-044](../DECISION_LOG.md#d-044-feilheim-far-larger-to-dig-into-and-build-on-t-052)). How the camera frames is
  recorded in [D-046](../DECISION_LOG.md#d-046-the-vertical-camera-t-053). It pays TD-019.

## 1. The existing system

`Game.camY()` set the camera at one fixed height per area: the area's bottom at the view's bottom, with an 8 px strip
of sky outdoors. `resize()` capped the view at the kingdom's 15 rows, so every area was exactly one view tall and
nothing taller could be built (TD-019). A spawn found its floor by looking down from the top row
(`AreaGrid.groundBelow()`), and foes woke within 200 px of the view, but only to the left and right.

## 2. Intended improvement

A world to dig into goes down (D-044). The camera has to follow the wanderer up and down in areas taller than the
view, without changing how the existing areas look or play.

## 3. Acceptance criteria

- [x] Areas one view tall (15 rows) keep the old height exactly, and `measure` matches every earlier trace.
- [x] In a taller area the camera frames the floor the wanderer stands on 68% down the view, on a whole pixel.
- [x] An ordinary jump does not move the camera. Landing on a higher floor eases it up, and it settles exactly.
- [x] Falls are followed with up to 48 px of look-ahead, so the wanderer sees where they will land.
- [x] The wanderer never leaves the view: the head stays at least 56 px below the top and the feet at least 40 px
      above the bottom, except where the area's own top or bottom is in view.
- [x] The camera stays inside the area, with the same strip of sky above an outdoor area's top.
- [x] It eases between physics steps like the horizontal camera.
- [x] Entering an area, respawning and resizing frame the wanderer at once.
- [x] A spawn can look for its floor from a given row (`spawnRows`), so one deep in a tall area does not land on the
      roof.
- [x] Foes far above or below the view of a tall area rest, as foes far to the side always have.
- [x] Required checks pass.

## 4. Dependencies and risks

- **Needs:** D-044. **Unblocks:** the chunked tile world (T-054) and the proving ground's tall areas (T-060).
- **Unchanged:** every existing area, the horizontal camera and `camFollows`. The baseline gained
  `browser.cameraTrace` and nothing else.
- **Harnesses:** a `prev` without `camY` (as `scripts/measure.ts` sets it) draws at the current height, so the older
  traces needed no change. `Game.camY()` stays as the fixed height that `measure` places its camera with.
- **Pit returns** move the wanderer within an area without a snap. In a tall area the margins keep the wanderer in
  view and the camera eases from there. Respawns go through `enter()` and are framed at once.
- **Memory:** until T-054 an area's tiles and back wall were each painted into one canvas as large as the area, so tall
  areas had to stay small. T-054 paints them in chunks near the view (D-047).
- **Feel not judged yet:** the framing numbers live in `CAM_V` and get tuned in the proving ground (T-060)
  `[VALIDATE]`.
- **Perf:** not run. The camera adds a few sums per step, and no benchmark scene has a tall area.

## 5. Plan

1. `src/game/systems/camera.ts`, pure: `VIEW_ROWS`, `CAM_V`, `isTall()`, `fixedCamY()`, `camYBounds()`,
   `lookAhead()`, `camYTarget()`, `snapCamY()`, `followCamY()` and `cameraY()`.
2. `src/game/game.ts`: `frameCamY()` in `enter()`, `resize()` and every step; `prev.camY`; the view capped at
   `VIEW_ROWS`; the foes' vertical wake band in tall areas.
3. `src/game/systems/render.ts` eases the height between steps; `src/game/world/types.ts` adds `spawnRows`;
   `AreaGrid.groundBelow(x, fromRow)`.
4. `tests/camera.test.ts` (8), one more test each in `tests/area.test.ts` and `tests/render.test.ts`, and
   `browser.cameraTrace` in `scripts/measure.ts`.

## 6. Verification

- `npm run check`: clean. `npm test`: 224/224 pass (8 new in `tests/camera.test.ts`, 1 in `tests/area.test.ts`, 1 in
  `tests/render.test.ts`). `npm run build`: clean.
- `npm run smoke`: 13/13 pass in about 23 s.
- `npm run measure`: exact match. Compared key by key with the baseline from before the task, it gained only
  `browser.cameraTrace`.
- `browser.cameraTrace` builds a 50 × 48 crypt cavern through the dev harness; it never ships. The wanderer enters at
  the top, walks into the shaft, falls 36 rows, jumps, stands on a high ledge, enters again from row 20, and the view
  is resized. The trace records the camera at each phase and the closest the head and feet came to the edges (56 px
  from the top; feet 189.5 px down a 235 px view). It checks that `prev.camY` tracks the camera, and that a skeleton
  far below stayed asleep for all 345 steps it was out of range.
- The 18 breaks `C1`–`C12` (unit) and `G1`–`G6` (measure) each fail a check. Two passed at first and were fixed:
  - `C1` (the floor framed at mid-view): the test computed its expectation from the same constant. It now pins 317 px
    for a floor at row 30 in a 240 px view.
  - `G2` (foes far below waking): an idle skeleton that thinks still stands still. The trace now records its state
    timer and compares it step by step.
- Seen in headless Edge at 1280 × 720 in the same cavern: the fall stays framed, the floor at the bottom shows as the
  old fixed camera would show it, and on the ledge the wanderer stands 68% down the view.
- `[VALIDATE]` The feel, by the owner, once the proving ground has a real tall area (T-060).

## 7. Docs updated

D-046, technical debt (TD-019 paid), technical architecture, system dependencies, testing and QA, art direction,
current tasks, development status, development roadmap, reading roadmap, the design docs `EXPLORATION`,
`DIGGING_AND_BUILDING` and `WORLD_BUILDING`, the realm template, `CLAUDE.md` and the changelog.
