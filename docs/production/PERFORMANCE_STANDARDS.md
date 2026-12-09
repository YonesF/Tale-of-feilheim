# Performance standards

Single source of truth for performance budgets, how to measure them, and the habits that keep the game fast. Coding
habits: [../CODING_STANDARDS.md](../CODING_STANDARDS.md#performance-habits-implemented).

## Today `[IMPLEMENTED]`

- **Loop:** a fixed 1/60 s step, at most 5 catch-up steps per frame, frame time clamped to 0.1 s, rendering
  interpolated for high-refresh screens.
- **Built-in counters:** `Loop.perf` keeps moving averages of frame, update and render time in ms, plus the worst
  frame. In dev builds, read them as `__game.loop.perf`.
- **Habits already in place:**
  - pooled particles: 140 on devices with 4 or fewer cores or with reduced motion, otherwise 320 (decided at Begin, so
    a changed reduced motion setting applies from the next Begin);
  - static tiles and backdrops cached to offscreen canvases;
  - foes and lights culled to the view;
  - pickups compacted occasionally;
  - Aurelheim's code and art loaded lazily;
  - the loop stops while a panel is open or the tab is hidden.
- **Sizes measured on 2026-12-07** (`npm run build`):

  | Item | Size |
  | --- | --- |
  | Main JS | 187.5 KB minified, including the portfolio content |
  | Aurelheim chunk | 44.4 KB |
  | CSS | 24.2 KB |
  | Generated art (`public/art`, 15 PNGs) | 139 KB |
  | `dist/` total | 1.1 MB; 626 KB of it is the portfolio images and the CV PDF (`dist/assets`) |

- **Not measured yet** `[VALIDATE]`:
  - frame times in demanding scenes (the crypt's lighting, the Guardian's phase two, Aldric's Phase II with
    projectiles, runes and beams);
  - memory use;
  - performance on low-end PCs and the Steam Deck.

## Budgets `[PROPOSED]`

| Metric | Budget | Notes |
| --- | --- | --- |
| Frame rate | Steady 60 fps on the reference machines | The step is fixed, so slow frames show as stutter, not slow motion (up to 5 steps per frame) |
| `update` (per step) | ≤ 3 ms average | Measured with `loop.perf.update` |
| `render` (per frame) | ≤ 6 ms average | `loop.perf.render` |
| Worst frame | ≤ 33 ms during normal play | `loop.perf.worst`, reset per scene |
| Time from Begin to playing | ≤ 2 s on desktop with a warm cache | Today it loads 6 images |
| Realm bundle load | Hidden behind a fade or preloaded | Aurelheim already preloads on entering the crypt |
| Save write | ≤ 2 ms, at most once a second (debounced) | Debounced at 1000 ms in `SaveManager` (T-003, TD-003 paid); write duration `[VALIDATE]` in T-012 |
| Memory | Stable over a 60-minute session: no growth across area changes | Check heap snapshots before and after 10 area round trips |

**Reference machines** (to be confirmed by the owner): the owner's development PC; a low-end proxy (Chrome DevTools
with 4× CPU throttling); and the Steam Deck in M8.

## How to measure

1. Use a dev build (`npm run dev`). Turn the sound off for shared panes.
2. Play 60 s in each benchmark scene:
   - the kingdom at the town;
   - the crypt's Broken Cloister (lighting plus crows);
   - the Guardian's phase two;
   - Aurelheim's Silent Kingdom;
   - Aldric's Phase II.
3. Read `__game.loop.perf` at the end of each scene. Profile any frame over budget with the browser's Performance
   panel.
4. Record the numbers, the machine and the date in [../DEVELOPMENT_STATUS.md](../DEVELOPMENT_STATUS.md). Task T-012
   establishes the baseline.

## Rules

- New systems state their per-frame cost in the feature doc and stay inside the budget. A system that needs a bigger
  share of it needs an approved decision.
- No per-frame allocations in hot paths. Pool, cache and cull.
- Do not optimise without a measurement. Premature optimisation is out of scope (directive §16).
- The desktop wrapper (M3 spike) must match or beat the browser's numbers on the same machine.
