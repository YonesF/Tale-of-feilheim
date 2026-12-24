# Performance standards

Single source of truth for performance budgets, how to measure them, and the habits that keep the game fast. Coding
habits: [../CODING_STANDARDS.md](../CODING_STANDARDS.md#performance-habits-implemented).

## Today `[IMPLEMENTED]`

- **Loop:** a fixed 1/60 s step, at most 5 catch-up steps per frame, frame time clamped to 0.1 s, rendering
  interpolated for high-refresh screens.
- **Built-in counters:** `Loop.perf` keeps moving averages (each new frame weighs 5%) of the frame interval, a frame's
  update time (all its steps together) and its render time, in ms, plus the longest frame (update and render) since
  it was last reset. In dev builds, read them as `__game.loop.perf`.
- **Benchmark:** `npm run perf` (`scripts/perf.ts`, T-012) plays the five benchmark scenes at full speed and with the
  CPU throttled 4×, and prints their frame, update and render times against the budgets, plus the time of a save
  write ([How to measure](#how-to-measure)). The baseline is in
  [../DEVELOPMENT_STATUS.md](../DEVELOPMENT_STATUS.md#performance-baseline).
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

  Added since (2026-12-12, T-065): the item icon sheet, `public/art/item-icons.png`, 31 KB (31,452 bytes), loaded
  with the other images when the adventure starts. The totals above were not measured again.

  Added since (2026-12-14, T-082): the opening film in `src/film/`, hashed into `dist/bundle/`: `opening.webm`
  30.0 MB (30,028,859 bytes), `opening.mp4` 33.3 MB (33,337,362 bytes, the fallback), `opening-poster.jpg` 127 KB
  (126,771 bytes); its captions (1,570 bytes) are bundled into the script. Loaded only after Begin on a new journey,
  never on page load or at the title: Begin fetches the poster and the WebM only. The build grows by about 63 MB
  (`dist/` 63 MB with the film).

  Since the painted edition (2026-12-14): `opening.webm` 24,774,383 bytes, `opening.mp4` 41,713,809 bytes and
  `opening-poster.jpg` 149,544 bytes, about 66.6 MB in the build.

  Measured again on 2026-12-15, after T-085 to T-111: `public/art` holds 46 PNGs, 950,140 bytes in all. The four baked
  effect sheets in `src/game/world/` add 1,413,118 bytes.
  Measured again on 2026-12-23, after the carved world (T-170): `public/art` is 2,748 KiB (1,177 KiB before), 1,502 KiB
  of it the six `scenery-*.png` sheets; after its second pass (T-171) 3,823 KiB, 2,351 KiB of it fourteen sheets; after the characters (T-172) 5,190 KiB, and after their second pass (T-173) 5,609 KiB. The interface (T-174, T-175) brings it to 5,957 KiB with its icons, and adds 44 KB of small pictures and a 4 KB typeface to the bundle. What it costs per frame, before and after, is in
  [the feature doc](../features/T-170-carved-world.md#4-verification).

- **The Undercroft, a probe** (2026-12-12, T-059): measured once by a script on the development PC with the CPU
  throttled 4×, not by `npm run perf`, whose scenes do not enter the Undercroft (planned for T-060, queued):

  | What | Time |
  | --- | --- |
  | Title screen | 805 ms |
  | The world painter at boot (cold) | 251 ms (about 30 ms in Node at full speed) |
  | Entering the Undercroft | 16 ms |
  | Walking and falling for 30 s | Median frame 0.7 ms; 7 of 1,800 frames over 16.7 ms; the worst 40 ms, when a chunk full of ground was painted |
  | A teleport (as an entry, behind the fade) | 15–83 ms |

  The 40 ms frame, a chunk full of ground painted in one frame during play, is over the 33 ms worst-frame budget
  (TD-043); entries and teleports happen behind the fade. The painter runs at every boot, whether or not the wanderer
  goes below (TD-043).

- **Build times measured on 2026-12-11** (T-042, TD-015): on the development PC (Intel Core i5-10400), the median of
  5 runs (3 for the npm scripts) on a copy of the project, each run as its own process:

  | Step | Time |
  | --- | --- |
  | Art: `node scripts/build-art.ts` | 0.82 s, of which 0.63 s is the painting `build-art.ts` reports |
  | `vite build` | 0.50 s |
  | `vite` dev server, until ready | 0.29 s (Vite reports 0.24 s) |
  | `npm run art` | 1.33 s |
  | `npm run build` (art, then `vite build`) | 1.85 s |

  The repaint costs more than Vite's own build or dev start: it is most of the wait before `npm run dev` serves a
  page, and npm adds about 0.5 s to each script. It writes the same bytes every time (all 44 tracked files under
  `public/` and `src/generated/`).

- **Not measured yet** `[VALIDATE]`:
  - memory use;
  - the time from Begin to playing;
  - performance on real low-end PCs (the low-end proxy slows the development PC's CPU, not its GPU) and on the Steam
    Deck.

## Budgets `[PROPOSED]`

| Metric | Budget | Notes |
| --- | --- | --- |
| Frame rate | Steady 60 fps on the reference machines | The step is fixed, so slow frames show as stutter, not slow motion (up to 5 steps per frame). Headless, `npm run perf` judges it against the browser's own frame clock |
| `update` (per step) | ≤ 3 ms average | `loop.perf.update` averages a frame's steps together; `npm run perf` reports it per step |
| `render` (per frame) | ≤ 6 ms average | `loop.perf.render` |
| Worst frame | ≤ 33 ms during normal play | `loop.perf.worst`, reset per scene |
| Time from Begin to playing | ≤ 2 s on desktop with a warm cache | Today it loads 6 images. On the first Begin of a new journey the opening film plays first (skippable, T-082), so the 2 s is measured from the film's end or skip |
| Realm bundle load | Hidden behind a fade or preloaded | Aurelheim already preloads on entering the crypt |
| Save write | ≤ 2 ms, at most once a second (debounced) | Debounced at 1000 ms in `SaveManager` (T-003, TD-003 paid); write duration measured by `npm run perf` (T-012) |
| Memory | Stable over a 60-minute session: no growth across area changes | Check heap snapshots before and after 10 area round trips |

**Reference machines** (confirmed by the owner with T-012 on 2026-12-10): the owner's development PC (Intel Core
i5-10400, 32 GB, NVIDIA GeForce GTX 1660 Ti, Windows 11); a low-end proxy, the same PC with the CPU throttled 4×
(Chrome DevTools' CPU throttling, which `npm run perf` applies); and the Steam Deck in M8.

## How to measure

Run `npm run perf` (about 6 minutes; Node 24 and an installed Chromium or Edge, like the smoke test). It plays the
five benchmark scenes:

- the kingdom at the town;
- the crypt's Broken Cloister (lighting plus crows);
- the Guardian's phase two;
- Aurelheim's Silent Kingdom;
- Aldric's Phase II.

1. It serves a dev build and opens it headless at `1280×720` (`426×240` logical), with the sound off and a fixed
   seed. In each scene a scripted player walks, jumps and dashes, its hearts refilled, for 3 s of warm-up and then
   30 s: first at full speed, then with the CPU throttled 4×. `--seconds` takes 5 to 45 (Aldric's Phase II ends
   after his 55 s of patience), and `--scene` picks scenes (`town`, `cloister`, `guardian`, `silent`, `aldric`).
2. For each scene it prints the frame rate next to the browser's own frame clock, the update time per step, the
   render time, the worst frame (`loop.perf.worst`, reset per scene), the dropped frames and what the scene showed
   (crows, attacks, foes); then a table, and the time of a save write at each speed.
3. It exits 1 if a scene is not what it should be (the wrong place, a boss out of its phase, no foes at work, a
   stopped loop, a fallen player), if `loop.perf` disagrees with the frames' own timings, if the throttle does not
   take, or on any page error. Numbers over budget are reported, not failed, while the budgets are proposed.
4. Record the table, the machine and the date in
   [../DEVELOPMENT_STATUS.md](../DEVELOPMENT_STATUS.md#performance-baseline).
5. Profile any frame over budget with the browser's Performance panel. To read the counters by hand, play a dev
   build (with the sound off for shared panes) and read `__game.loop.perf`; set `__game.loop.perf.worst = 0` as a
   scene starts.

**Reading the numbers:**

- Headless frames follow the browser's own clock, not a display, and that clock drifts: on the development PC it has
  run at 60 Hz and at 56.6 Hz. So the frame rate counts as steady when the game keeps 95% of the clock's slower
  reading (timed with the game stopped, before and after each scene) and drops under 1% of its frames.
- On the same PC, times at full speed differ by up to 2× from one run to the next (the CPU's clock varies). Compare
  a change with runs before and after it, on the same machine in one session, not with the recorded baseline.

## Rules

- New systems state their per-frame cost in the feature doc and stay inside the budget. A system that needs a bigger
  share of it needs an approved decision.
- No per-frame allocations in hot paths. Pool, cache and cull.
- Do not optimise without a measurement. Premature optimisation is out of scope (directive §16).
- The desktop wrapper (M3 spike) must match or beat the browser's numbers on the same machine.
