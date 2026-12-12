# T-059: The world painter and the Undercroft

**Status:** Done 2026-12-12. **Decisions:** D-051 (the Undercroft's size and order, the owner's), D-052 (the layout and
the details, Claude's calls for the owner to confirm). **Code:** `49437e3`.

## What the player gets

The well in Feilheim's square now leads down into **the Undercroft**, 512 × 192 tiles (about 19 screens across and 13
down), lying under the kingdom so that the well's shaft comes down where the well stands:

1. **Strata.** Soil with rock lenses and roots near the top (to about row 40), a blend of soil and rock (to about row
   56), then rock with pockets of soil to the bottom. The boundaries wander.
2. **Caves and tunnels** to explore, every open run at least 3 tiles tall.
3. **Ore by depth:** copper from row 34, iron from row 80, silver from row 125, emberstone from row 160, and bone round
   the Hollow Crypt's shell, for crafting v2 (T-063).
4. **Places made by hand:**
   - the Old Well's landing, passage and root cave, as before, with their sign and 8 pieces of forage;
   - **the Old Mine:** a shaft of short planks, two rows apart, left and right in turn, walkable down and back up to
     galleries at rows 30, 60 and 92; a "Miner's tally" tablet; the **Shrine of the Old Mine** on warded ground under
     warded air; 4 skeletons;
   - **the Smithy's cellar** (columns 244–262, under the kingdom's smith): a warded ceiling and an urn;
   - **the Hollow Crypt's ward shell** under the mausoleum, with a tablet in an alcove;
   - **the Ember Order's chamber** (columns 300–314, rows 120–128), behind one seam of rock;
   - **the Seal** at the bottom: a warded hall with seams of rock through both walls and a tablet.
5. **Names where you are.** The Old Well, the Old Mine, the Ember Order and the Seal show their title card only while
   the wanderer stands inside them.
6. **Forage on the floors:** 178 in all (56 sticks and 122 stones, the landing's 8 included), more near the top,
   sticks high up.

The Undercroft is framed in ward stone; only the shaft opens at the top. It is the same for every player (R-R2).

## The owner's choices (2026-12-12)

The owner asked: "Polish the build system, add a lot of stuff, create good pixel assets for atleast 500 items ...
Also expand the map extraordinarly, follow the MD files", and answered "Save v2, then a huge Undercroft
(Recommended)" (D-051): Save v2 first (T-056), then about 512 × 192 tiles grown from the Old Well by the world
painter.

**Claude's calls, made without the owner and reversible** (D-052 lists them for the owner to confirm): the layout, the
offset of 156 columns, keeping the id `well` with the name "The Undercroft", the shrine and 4 skeletons in the mine,
the Smithy's cellar, the vein depths, and the tablets' words (the Miner's tally, the warded wall, the last seal). Also
that items an old save left lying in the 64 × 48 Old Well keep their old coordinates, with no save version bump (below).

## How it is built

| Part | Where |
| --- | --- |
| The painter's tools: `WORLD_SEED` (fixed), `hash32` (salted, apart from the renderer's `tileHash`), `rand01`, `noise`, `fbm`, `Grid` (a `Uint8Array` of character codes), `Mask`. Pure and Node-safe: no `Math.random()`, `Date` or game rng | `src/game/world/paint.ts` |
| The Undercroft: `undercroft()`, `UNDERCROFT_COLS` (512), `UNDERCROFT_ROWS` (192), `UNDERCROFT_OFFSET` (156), `PAINTER_VERSION` (1); the strata, caves, worm tunnels, headroom, veins, forage, and the handmade pieces masked from the painter | `src/game/world/undercroft.ts` |
| `buildWorld()` builds `well: undercroft()` | `src/game/world/areas.ts` |
| `EntityDef.box` `[c0, r0, c1, r1]`: a trigger with a box names its place only while the wanderer's feet are inside | `src/game/world/types.ts`, `src/game/game.ts` |
| `Hand.unbury()`: items saved lying inside ground are lifted to the first open tile above, or let go | `src/game/systems/hand.ts`, `src/game/game.ts` |
| `drawHand()` skips items off the screen | `src/game/systems/bag-ui.ts` |
| The 64 × 48 Old Well, no longer built by the game, kept as the small dig site of the edit tests | `src/game/world/well.ts` |

### How the land is painted

In order, each layer from its own range of salts so that changing one leaves the others alone:

1. **Strata,** per column, the boundaries wandering by one-dimensional noise.
2. **Caves** from noise stretched 2:1, and **worm tunnels**, one a chunk below the soil.
3. **Headroom:** every open run is made at least 3 tall, grown down where it cannot grow up; lone specks are cleared.
4. **Veins:** copper rows 34–120, iron 80–170, silver 125–184, emberstone 160–185; bone round the crypt's shell.
5. **Forage:** per chunk, the floor tiles ranked by hash: 3 a chunk near the top, 2 in the middle, 1 deep.

The handmade pieces are masked, so the painter never touches them, and the frame is ward stone. It paints in about
30 ms in Node. The painted land is pinned in tests by a sha256 prefix (`4a3a4dfcb1e66357`); a change to it is
deliberate and bumps `PAINTER_VERSION`, and saved edits on changed chunks are then skipped (D-049, call 3).

### Saves

The area keeps the id `well`, which saves and the kingdom's door name.

- **Edits** saved in the old 64 × 48 Old Well fail their chunk hash and are skipped, kept in the save untouched.
- **Items left lying** there are lifted out of the ground on load (`Hand.unbury()`), or let go if nothing above is
  open. They keep their old coordinates, so they lie 156 columns west of where they were left. No save version bump
  was made: Save v2 is from the same day and the game has never shipped, so no player's save holds them. A release
  must first add a v2 → v3 migration that shifts the `well` drops by 156 columns (TD-044).
- **Forage** is keyed by place, so the moved forage lies there again once.

## Verification

| Check | Result |
| --- | --- |
| `npm run check` | Clean |
| `npm test` | 295/295 (was 279): `tests/painter.test.ts` (15) new: the same land every time with `Math.random` stubbed; the size, offset and id; the pin; the ward frame with only the shaft open; no sealed pocket; ore depths; forage on floors, one per place; 3 sticks and 3 stones near the landing before the pick; the build time; the shrine on ward under warded air; entities on floors; only known tiles; title boxes apart; the mine walked on foot down to every gallery and back up; the landing, passage and root cave walked from the rope with the cellar shut. 1 new hand test for `unbury()` |
| `npm run build` | OK |
| `npm run measure` | Exact |
| `npm run smoke` | 13/13 |
| `npm run perf` | Not run: its scenes do not enter the Undercroft (T-060) |
| Playtest, headless | Entered in 4–5 ms; the right place names at the landing; the mine and the Seal; 4 skeletons; the shrine usable; copper dug with the stone pick and iron refused; 0 errors |
| Probe at 4× CPU | Title 805 ms; the painter 251 ms (cold); entry 16 ms; walking and falling for 30 s: median frame 0.7 ms, 7 of 1,800 frames over 16.7 ms, the worst 40 ms when a chunk full of ground was painted; a teleport (as an entry, behind the fade) 15–83 ms. A probe, not `npm run perf` |
| Review | Two reviewers and two verifiers. Fixed: the Smithy's cellar overlapped the landing piece and opened into the root cave (moved to columns 244–262); the mine's shaft had full-width planks that cannot be dropped through and the row-92 gallery had no way in (now the zig-zag of short planks, with a test that walks it); headroom left 61 short slits (now 10, under the handmade pieces, a nit); the layers' salts collided; the sign and the Miner's tally said untrue things. Not fixed in code, Claude's call: the items lying in the old Old Well (above). Refuted: `unbury()` letting an item go when nothing above is open (intended and tested) |

## Known gaps

- **No perf scenes in the Undercroft.** `npm run perf` does not enter it; only the probe above. They are planned for T-060 (queued).
- **A chunk full of ground** is painted in one frame, up to 40 ms at 4× CPU, and the painter runs at every boot
  (about 250 ms at 4×, cold) (TD-043).
- **Darkness is one value** for the whole Undercroft until light and darkness (T-057).
- **The map** does not show what was seen yet (T-058).
- **Items lying in the old Old Well** keep their old coordinates (TD-044).
- **Touch has no hand yet** (TD-041, T-064).
