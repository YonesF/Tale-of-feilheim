# Bug tracker

This file is the record of the bug hunts (T-166). Each hunt adds its findings here, so the next hunt can skip what has
already been looked at. Summary rows for the bugs players would notice are also in
[../DEVELOPMENT_STATUS.md](../DEVELOPMENT_STATUS.md#known-bugs). For the test layers and the regression checklist, see
[TESTING_AND_QA.md](TESTING_AND_QA.md).

**Severity:**

- **High:** a run, save or online game can be lost, or the game breaks.
- **Medium:** a visible wrong result that has a workaround.
- **Low:** rare, or cosmetic.

**Status:**

- **Fixed:** a regression test fails on the old code and passes on the fix, or a scripted browser probe shows the bug
  is gone.
- **Fixed (browser):** the fix was verified only by a scripted browser probe or by reading the code. Neither is a
  Node test.
- **Open:** recorded, not changed.

## Hunt 1 · 2026-12-22 (T-166)

**Base:** commit `f5ea0ba`, 970 Node tests passing.

**Method:** five search cycles by separate agents. Each fix was checked by an agent other than the one that made it.

| Cycle | Systems searched |
| --- | --- |
| 1 | Runtime and areas, the UI, gameplay, saves, the online test, performance |
| 2 | Progression and the Colosseum trial, the realms and vigils |
| 3 | The front end (resolution, sound, start flow), interactions |
| 4 | Input (keyboard, gamepad, one-way platforms, camera); a review of every fix |
| 5 | Cross-cutting edges between systems: deaths on cast, level-up and fade frames, pauses mid-fade, Return to title in odd states, two 10-minute random-play soaks (0 errors, heap level at 12–13 MB) |

**Scratch scripts:** the hunt's scripts are not part of the repository. They are probe scripts over `window.__game`
and the Node fuzzers for spawns and imps.

**Performance:** the performance cycle found no leaks and no frame-time regressions.

### Fixed

| ID | Severity | Bug | Root cause and fix | Files | Proof |
| --- | --- | --- | --- | --- | --- |
| BUG-006 | High | A player could spawn buried in a pile of placed blocks, or under a low ledge. | `groundBelow` looked for one free tile and ignored the body's height. Now `groundBelow(x, fromRow, h)` climbs out of a pile. A floor needs `ceil(h/T)` free rows; if the first floor below has no room, the search climbs to the nearest floor above that does. All 142 authored spawns land where they did before. | `systems/area.ts`, `game.ts` (`enterNow`) | `tests/area.test.ts`. Fuzz: 1,012 and 8,368 patterns, none bad. |
| BUG-007 | Medium | After a pit, the player was returned onto footing that had since been dug away. | `Traps.tileChanged(c, r)` resets the safe footing to the area's entry when a tile inside it changes. `editTile` calls it. | `systems/traps.ts`, `game.ts` | `tests/traps.test.ts` |
| BUG-008 | Medium | The Colosseum's stage bounds outlived Return to title. | `Game.destroy()` now calls `setStage()` and `setHall()`. | `game.ts` | Fixed (browser) |
| BUG-009 | Medium | Map or Help could open during a defeat or a door transition. | `openMap` and `openHelp` refuse while `transitioning` or `defeatSeq` is set. Closing still works. | `game.ts` | Fixed (browser) |
| BUG-010 | Medium | Opening the map while a merchant spoke lost the shop's close callback. | `openMap` ends the dialogue before it closes the panel. | `game.ts` | Fixed (browser) |
| BUG-011 | Medium | The Guardian's shocks still hurt after it died. | A `Shock` remembers its thrower (`from`), and `updateShocks` drops the shocks of a dead thrower. | `systems/arena.ts`, `game.ts` | `tests/arena.test.ts` |
| BUG-012 | Medium | A champion and the player falling in the same step counted as a loss. | In the fight phase, a dead champion is checked before the standing loss. | `systems/colosseum.ts` | `tests/colosseum.test.ts` |
| BUG-013 | Medium | In the Colosseum, Sets → Equip set wore the lent suit and its set bonus. | The `wear-` branch refuses inside a trial, as armour does. | `game.ts` | Fixed (browser) |
| BUG-014 | Medium | A level-up in the Colosseum decayed the lent tree's respecs instead of the player's own. | `SaveManager.ownTree` (the kept character, if any), and `levelUp` decays that tree. | `systems/save.ts`, `game.ts` | `tests/boons.test.ts` |
| BUG-015 | High | Checkpoints from a realm, vigil, the Colosseum or Aurelheim outlived leaving. Dying could then respawn the player in Aurelheim without its setup, with invisible sprites. | Every inner area keeps the outside checkpoint in `aboveDelve`, as delves already did, and gives it back on leaving. A rest inside a vigil, Vesperfen or Stjernheim becomes what leaving gives back. | `game.ts` (`inner()`, `enterNow`, `rest`) | Fixed (browser). Reviewed twice. |
| BUG-016 | High | Map travel or Return to title during the Guardian's 1.7 s death lost the win. | `Guardian.settling` and `BossArena.settling`. `openMap` and `openPause` refuse while the Guardian settles. | `combat/foes.ts`, `systems/arena.ts`, `game.ts` | `tests/arena.test.ts` covers the getter; the guard is Fixed (browser). |
| BUG-017 | Medium | Map travel while dying skipped the fall and healed the player. | `openMap` refuses while `combat.dying`, as `goTo` already did. | `game.ts` | Fixed (browser) |
| BUG-018 | Medium | Delve imps were lifted through rock into the ceiling, and their coals were born inside rock. | Each axis moves on its own, with a lift of at most one tile; an axis still buried is undone alone. The hover target stays `COAL_LIFT + 1` px under a low roof, over both the column it steers to and the one it is in (the latter added after QA found it held under a lip). | `combat/road.ts` | `tests/road-foes.test.ts` (wall, low roof, cliff). Fly trace and geometry fuzz of every delve and the Wildlands: 0 issues; hurtbox wholly in rock 0–1% of frames (it was 27–97%). |
| BUG-019 | High | The v2 → v3 migration moved Old Well items 156 columns, not 198. It also moved lists already in Undercroft coordinates. | The shift is now shaft to shaft (`(50 + 156 − 8) × 16`). It applies only when every item lies inside the old 64 × 48 Old Well. | `systems/save.ts` | `tests/save.test.ts` |
| BUG-020 | High | A save whose `souls` was `null` (from NaN or Infinity in JSON) was discarded as corrupted. | `cleanSouls` turns it into 0 and keeps the journey. | `systems/save.ts` | `tests/save.test.ts` |
| BUG-021 | Medium | Failed save writes (storage full or blocked) went unnoticed. | `onWriteProblem` shows `SAVE_WRITE_FAILED_NOTICE`, and the game keeps trying. | `systems/save.ts`, `game.ts` | `tests/save.test.ts`. Needs manual play with storage really full. |
| BUG-022 | Medium | Play together skipped the "Start anew?" question over an existing save. | The Play together branch asks first, as New game does. | `main.ts` | Needs manual play in the desktop build |
| BUG-023 | Medium | A malformed `yf:ach` stopped start-up. | The achievements store reads defensively. | `scripts/achievements.ts` | `tests/achievements-store.test.ts` |
| BUG-024 | Medium | Every custom key layout was reset when a new key was added to `KEY_ROWS`. | `yf:keyboard-v2` stores only the changed slots, by slot id. A v1 array is read by its frozen slot list. | `engine/keybinds.ts` | `tests/keybinds-store.test.ts` |
| BUG-025 | High | Online, a keeper re-entering its own place left the guests with dead mirrors of the foes. | The place passes to a player still there, and the re-entering player becomes a guest. | `net/together.ts` | `tests/net.test.ts` |
| BUG-026 | Medium | Online, foe ids collided after a drop and rejoin. | The ids are tagged per join. | `net/together.ts` | `tests/net.test.ts` |
| BUG-027 | Medium | Others' casts were drawn at NaN. | The cast sends its origin (`x0`, `y0`) and its bounds. | `net/pack.ts`, `net/others.ts`, `game.ts` (`shotNow`) | `tests/net.test.ts`. Needs manual play to check the position on screen. |
| BUG-028 | Low | Positions were extrapolated without bound during a hiccup. | Capped at `GLIDE` (0.3 s). | `net/others.ts` | `tests/net.test.ts` |
| BUG-029 | Low | The mailbox leaked sockets. | Every dialled socket is kept and closed. | `net/webrtc.ts` | `tests/net.test.ts`. Needs manual play against the real brokers. |
| BUG-030 | Low | Malformed packets threw errors or froze the foe mirrors. | The packet shapes are validated, and a list stays a list. | `net/pack.ts`, `net/together.ts` | `tests/net.test.ts` |
| BUG-031 | Low | The host forgot players' look updates, so newcomers saw old looks. | `admit` keeps `info` updates. | `net/room.ts` | `tests/net.test.ts` |
| BUG-032 | Low | A stale link's `info` could throw an error, or overwrite another player's look. | Messages from a link that no longer holds its slot are ignored. | `net/room.ts` | `tests/net.test.ts` |
| BUG-034 | Medium | Changing the resolution or the screen scale at the same CSS size left the renderer stale. | The settings handler resizes on a resolution change, and a re-arming `matchMedia` watch handles DPR changes. | `game.ts` | Fixed (browser) |
| BUG-035 | Low | The wind started in a tab that was hidden while it loaded. | `start()` asks for ambience only when the tab is visible. | `game.ts` | Fixed (browser) |
| BUG-036 | Low | The "online after create" flag outlived a failed creator load. | `quit()` clears it. | `main.ts` | Fixed (browser) |
| BUG-037 | Medium | A dying wanderer drank a flask. | The flask branch requires the wanderer not to be dying. | `systems/pickups.ts` | `tests/pickups.test.ts` |
| BUG-038 | Medium | A placed block could bury a foe that had no hurtbox (dormant, hidden or veiled). | `handWorld()` counts every living foe: its hurtbox, or else a 1 × 2-tile box at its feet. It counts online company too. | `game.ts` | Reviewed; a Node model of the path |
| BUG-039 | Medium | A dash with the feet inside a one-way plank counted as standing, which refilled the air dash and gave a coyote jump. | `moveBody` counts a one-way tile as ground only when the feet are on its top, as landing does. | `engine/physics.ts` | `tests/oneway.test.ts` |
| BUG-040 | Low | An arena-centred camera went past the area's edge. | The centred value is clamped to the area. | `game.ts` (`clampCam`) | Fixed (browser) |
| BUG-041 | Low | The gamepad's D-pad changed the held item outside editable areas. | `slotNext` and `slotPrev` require an editable area. | `game.ts` | Fixed (browser) |
| BUG-042 | Low | The right stick opened the bag but did not close it. | The panel branch closes the bag on `rs`. | `game.ts` | Fixed (browser) |
| BUG-053 | Medium | A Guardian killed by Burn or other delayed damage after the wanderer had fallen was thrown away by the respawn: no flag, XP or portal, and the Guardian came back at full HP. Found in cycle 5 by combining systems. | The respawn in `update()`'s dying branch now waits while `bossArena.settling`, at most 1.7 s with the death screen still up, as `openMap` and `openPause` already did (BUG-016). | `game.ts` | Fixed (browser): the real fight with `treeFx.ignite()` and a lethal hit keeps the win, portal and 120 XP after the respawn |

BUG-033 is not used. BUG-053 was found after the open items were numbered.

### Open

| ID | Severity | Bug | Why not changed |
| --- | --- | --- | --- |
| BUG-043 | Medium | Two web tabs of the game overwrite each other's save, and the last writer wins. | It needs a design: a lock or `storage` events. A proposal is in the hunt's notes. |
| BUG-044 | Low | A rebound toggle key cannot close its own tree, bag or map panel. | This is by design: in `core.ts`, panel shortcuts win over rebound keys, which keeps the tree's Q/E cycling. |
| BUG-045 | Low | The zoom row of an open Settings panel is stale after a resolution change. | Cosmetic. It is right the next time the panel opens. |
| BUG-046 | Low | The map can open during an ordinary door fade. | A door fade is not counted as a transition. Low impact. |
| BUG-047 | Low | Online, a player on the Colosseum death screen cannot leave by the map. | A side effect of BUG-017. That screen's own buttons still work. |
| BUG-048 | Low | A rare Undercroft-era v2 save whose drops all lie in columns 0–63 and rows 0–47 is moved by mistake. | Telling the two apart would tie `save.ts` to the world painters. |
| BUG-049 | Low | After the first key change, an older build shows the default keys, because `yf:keyboard-v1` has been removed. | Downgrades are not promised. |
| BUG-050 | Low | Unknown achievement ids still count in `unlockedCount`. | Minor. |
| BUG-051 | Low | If a layout save fails after the v1 key is removed, the next load gives the default keys. | Needs failed storage at that exact moment. |
| BUG-052 | Low | During a hiccup, a falling player online can be drawn up to about 100 px past where they are. | This is the cost of the 0.3 s glide cap (BUG-028). |
| — | Design | Wildlands rests can be built over. | It is a design question, and only a proposal so far. |
| — | Design | Coyote time is frozen during a dash. | It is a design question. |

### Needs manual play

- **Online:**
  - A party wipe in which both players rise at the same rest.
  - BUG-025 in a real game.
  - BUG-027, the cast position on screen.
  - BUG-029, against the real brokers.
- **Saves:**
  - BUG-021, with storage really full.
  - BUG-022, in the desktop build.
- **Rebalance:** none. No balance number was changed.
