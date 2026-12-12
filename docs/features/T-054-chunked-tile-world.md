# The chunked tile world

## Summary

- **Task:** T-054 · **Milestone:** M2, first stage (the world engine) · **Priority:** P1
- **Status:** done 2026-12-12
- **Owning doc:** [Technical architecture](../TECHNICAL_ARCHITECTURE.md#open-world-engine-proposed-d-044)
- **Approval:** the owner approved a chunked world as part of D-044 on 2026-12-12
  ([D-044](../DECISION_LOG.md#d-044-feilheim-far-larger-to-dig-into-and-build-on-t-052)). How T-054 builds it, and
  where it departs from the proposed design, is recorded in
  [D-047](../DECISION_LOG.md#d-047-the-chunked-tile-world-t-054).

## 1. The existing system

On entering an area, `WorldRenderer.buildCaches()` painted all its tiles into one canvas as large as the area, and in
the crypt the back wall into a second one. Each frame drew the part in view (`blitCache()`). The physics reads the
cells, one flat `Uint8Array` per area (`AreaGrid.cells`). The tiles that change (crumbling slabs, the hollow wall,
Aurelheim's barricades and gate) are drawn every frame, apart from the cache. The planned world, about 1,024 × 384
tiles, would have needed canvases of 16,384 × 6,144 px, and an edit would have meant painting the whole area again.

## 2. Intended improvement

Paint the tiles in chunks of 32 × 32 tiles, and only near the view, so an area can grow large and an edit re-paints
only the chunks it touches (D-044). Nothing on screen changes.

## 3. Acceptance criteria

- [x] Every area looks exactly as before. `measure`'s seven cache builds and five full-canvas pixel hashes are
      unchanged, and its 75 recorded frames draw the same as before once their tile draws are merged.
- [x] A chunk paints what painting the whole area puts there, across both seams and in every theme: tufts and drips
      reaching into the next row, the crypt's pillars and cobwebs, and Aurelheim's ledge posts and depth shading.
- [x] Chunks in view are painted before they are drawn, so the view never shows a hole.
- [x] At most one chunk a frame is painted ahead, within 128 px of the view, and chunks more than 384 px away are
      let go.
- [x] An edit makes the chunks it touches stale in both layers, and they are painted again before they are next
      drawn (`invalidateTiles()`, ready for T-055).
- [x] Entering an area paints only the chunks in view.
- [x] The cells stay one array per area, so physics and every caller are unchanged (D-047).
- [x] Required checks pass.

## 4. Dependencies and risks

- **Needs:** T-053. **Unblocks:** digging and placing (T-055), light (T-057) and the world painter (T-059).
- **Unchanged:** the painter (the same tiles, overhangs, posts and shading, in the same order), the cells, physics
  and the dynamic tiles. The baseline re-recorded the draw lists of the 75 `browser.renderTrace` frames, which now
  name chunk canvases, and gained `browser.chunkTrace`.
- **Departure:** the architecture proposed chunks that each hold their own cells and an edit layer. The cells stay
  flat (D-047). Chunks are the unit of caching and invalidation now, and of saving, light and the painter's hashes
  later.
- **Edits:** a stale chunk in view is painted again at once, so an edit at a chunk's corner re-paints up to four
  chunks a layer in one frame. With the CPU throttled 4×, a full chunk takes longer than the 2 ms budget (TD-040).
  Nothing edits terrain yet; T-055 measures real edits.
- **Names:** `tileCache`, `backCache` and `blitCache()` are gone; checks read a whole layer through `paintWhole()`.
  `measure`'s cache-build records keep their old shape, so their values could be compared with the old ones.

## 5. Plan

1. `src/game/systems/chunks.ts`, pure: `CHUNK`, `CHUNK_AHEAD`, `CHUNK_KEEP`, `chunkCols()`, `chunkRows()`,
   `chunkTiles()`, `forEachChunkIn()` and `ChunkStore` (`fresh()`, `put()`, `invalidate()`, `keepOnly()`).
2. `src/game/systems/render.ts`: the painter takes a rectangle of tiles and paints it in the area's coordinates with
   what reaches into it (`paintTiles()`); `paintChunk()`, `drawChunks()`, `tendChunks()`, `invalidateTiles()` and
   `paintWhole()`; `buildCaches()` and `dropCaches()` ready and empty the stores.
3. `tests/chunks.test.ts` (5), two chunk tests in `tests/render.test.ts`, whose painter tests now read
   `paintWhole()`, and `browser.chunkTrace` in `scripts/measure.ts`, whose cache builds now also check that the chunks
   give the same pixels as the whole layer.

## 6. Verification

- `npm run check`: clean. `npm test`: 231/231 pass (5 new in `tests/chunks.test.ts`, 2 in `tests/render.test.ts`).
  `npm run build`: OK. `npm run smoke`: 13/13 pass.
- `npm run measure`: exact match after re-recording. Compared key by key with the baseline from before the task, the
  only changes are the draw lists of the 75 `browser.renderTrace` frames and the new `browser.chunkTrace`; each
  frame's light, randomness and size are unchanged. A copy of `measure` that merges each frame's tile draws into one
  rect per layer gave exactly the old code's frames.
- `browser.chunkTrace`: in all four themes the chunks give the same pixels as the whole layer, across both seams.
  Through the 80 × 96 cavern, the entering frame painted the two chunks in view (tiles and back wall) and one ahead;
  every later chunk was painted ahead, one a frame, never on demand. The top row's chunks were let go once the
  wanderer was well down the shaft, and the east column's once they had walked back west. An edit under the
  wanderer's feet re-painted its chunk in both layers before the next draw, and the frame was unchanged.
- 28 breaks, each applied on its own, and each caught: the tests caught all 28 and `measure` 24. One test was
  tightened on the way: an edit that left the crypt's back wall stale was at first caught only by `measure`.
- Timing on the development PC, by a probe: the median of 12 paints of each chunk. "Script" times the painting calls;
  the upper bound adds a read that makes the GPU finish, which a real frame does not do.

  | Chunk | Script, 1× | Upper bound, 1× | Script, 4× | Upper bound, 4× |
  | --- | ---: | ---: | ---: | ---: |
  | Real areas (32 × 15 tiles), tiles | 0.3–0.4 ms | 1.4–2.1 ms | 1.4–2.4 ms | 4.4–6.6 ms |
  | The crypt's back wall (32 × 15) | 0.7 ms | 3.3 ms | 3.6 ms | 10.8 ms |
  | Full chunks (32 × 32), dense test maps | 0.9–1.4 ms | 4.4–7.2 ms | 5.1–7.0 ms | 13.5–18.8 ms |

  Entering an area used to paint its whole tile layer at once: 8.2 ms for Aurelheim's (33.5 ms at 4×) and 6.3 ms
  for the crypt's (26.5 ms), upper bounds measured the same way. Now only the chunks in view are painted, at most four
  a layer. In the cavern run, frames that painted a chunk ahead took 0.7 ms at the median and 2.0 ms at most at 1×,
  and 4.0 ms and 13.1 ms at 4×, update and render together.
- `npm run perf`: exit 0, every scene within budget at 1× and 4×. Run back to back on the code from before T-054
  ("before") and after it, then the two crypt scenes again, after first; render in ms, with the p99:

  | Scene | CPU | Before | After | Crypt rerun, after | Crypt rerun, before |
  | --- | --- | ---: | ---: | ---: | ---: |
  | Kingdom: the town | 1× | 0.18 (0.40) | 0.41 (1.10) | | |
  | Crypt: the Broken Cloister | 1× | 0.41 (0.70) | 0.45 (1.20) | 0.42 (0.70) | 0.37 (0.60) |
  | Crypt: the Guardian's phase two | 1× | 0.31 (0.50) | 0.29 (0.50) | 0.32 (0.50) | 0.27 (0.40) |
  | Aurelheim: the Silent Kingdom | 1× | 0.23 (0.40) | 0.21 (0.40) | | |
  | Aurelheim: Aldric's Phase II | 1× | 0.23 (0.40) | 0.20 (0.40) | | |
  | Kingdom: the town | 4× | 1.65 (3.20) | 1.90 (3.30) | | |
  | Crypt: the Broken Cloister | 4× | 3.02 (5.50) | 3.63 (6.00) | 3.35 (5.80) | 3.42 (6.10) |
  | Crypt: the Guardian's phase two | 4× | 2.52 (5.30) | 3.02 (4.90) | 2.96 (4.70) | 2.96 (4.90) |
  | Aurelheim: the Silent Kingdom | 4× | 1.95 (3.90) | 2.28 (3.90) | | |
  | Aurelheim: Aldric's Phase II | 4× | 2.04 (4.30) | 1.88 (4.10) | | |

  The first pair's gap at 4× did not come back in the rerun, so it is within run-to-run noise (the 4× throttle itself
  measured 4.46×, 3.97×, 5.33× and 4.75× in these runs). In the first after-run, the town's update time at 1× rose
  with its render, a sign of other load on the PC. What T-054 does add is one more `drawImage` a layer when the view
  crosses a chunk's edge: a scratch count found about 2 chunk draws a frame outside the crypt and 4 in it, against
  1 and 2 before, and 0 to 2 chunks painted a scene. At 1× the crypt scenes drew about 0.05 ms more in the rerun.
  The worst frames, 0.9–13.6 ms, stayed far under the 33 ms budget.
- `[VALIDATE]` Real edits against the 2 ms budget in T-055 (TD-040), and the perf scenes of the proving ground
  (T-060).

## 7. Docs updated

D-047, technical debt (TD-040), technical architecture, system dependencies, testing and QA, current tasks,
development status, development roadmap, reading roadmap, the design doc `DIGGING_AND_BUILDING`, the T-053 feature
doc, the realm template, `CLAUDE.md` and the changelog.
