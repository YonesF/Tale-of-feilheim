# T-055: Dig and place v1

**Status:** Done 2026-12-12. **Decisions:** D-048 (crafting, the hand and the dig site), D-047 (cells kept flat,
accepted by the owner). **Debt:** TD-040 paid in part, TD-041 opened.

## What the player gets

An old well in Feilheim's square, at column 50, leads down into **the Old Well**, a pocket of soil and rock under the
town. It is the first place in the game where the world can be changed:

1. **Gather.** Dry sticks and loose stones lie on the cave floors (10 in all). Walking near one pulls it into the bag.
2. **Craft.** The bag (I, or a press of the right stick) lists what is carried and what can be made by hand: a stone
   pick from 3 sticks and 3 stones, and 2 planks from 1 stick.
3. **Dig.** With the pick in hand, hold the right mouse button over a tile, or F, or LT on a gamepad. Soil breaks in
   0.3 s and rock in 0.6 s, with chips, cracks and dust, and drops its material, which flies to the bag.
4. **Build.** With soil, stone or planks in hand, the same button places a block where the cursor points, one every
   0.15 s while held. A block needs a neighbour to lean on and never goes into the wanderer or a foe. Planks are
   one-way ground.
5. **Ward stone** frames the shaft, the landing and a sealed chamber of the Ember Order deep below. It cannot be dug,
   and the town, the crypt and Aurelheim stay unchangeable: only areas marked `editable` take edits.

What is dug and built stays until the game is reloaded. The bag and the forage do too. Saving them is T-056.

*(Updated 2026-12-12: T-056 now saves them, Save v2, D-049; see [T-056](T-056-save-v2.md).)*

## The owner's choices (2026-12-12)

| Question | Answer |
| --- | --- |
| Where can the wanderer dig? | "A new dig site (Recommended)" |
| How is the pick obtained? | "There should be a whole build function, so you need to find sticks and stones etc and build an pickaxe, take huge insparation from Minecraft, Corekeeper and especially terarria, The rare weapons you find in the dungeons meanwhile items etc you have to build," |
| How does placing work? | "Exactly same as terraria and corekeeper" |
| What happens to edits before Save v2? | "Kept until you reload (Recommended)" |

The inspiration is in the mechanics only: gather, craft by hand, a hotbar, and a cursor within reach. Names, art and
look are the game's own (D-048).

## Controls

| Device | Use the held item | Choose a slot | Bag and crafting |
| --- | --- | --- | --- |
| Keyboard and mouse | Hold the right mouse button where the cursor points (past reach, the first ground toward the mouse, D-056); or F, aimed ahead (↑ above the head, ↓ below the feet) | 1–9, the mouse wheel, or a click on the hotbar | I |
| Gamepad | LT, aimed with the right stick (ahead when it is centred) | D-pad ↑ and ↓ | Press the right stick |
| Touch | Not yet (TD-041) | — | — |

LT used to cast the class skill as well as LB. LB keeps the skill, and the D-pad's ↑ and ↓, which did nothing in play,
now step through the hotbar (D-048 changes D-035's layout).

## How it is built

| Part | Where |
| --- | --- |
| Items, recipes and the bag (9 hotbar slots, stacks of 99, the pick 1) | `src/game/systems/craft.ts` (pure) |
| Which tiles dig and how long, reach (5 columns, 4 rows from the wanderer's middle), where a block may go, the edge mask, `setTile()` | `src/game/systems/dig.ts` (pure) |
| The hand: aiming by mouse, stick or keys, the work on a tile, placing with a repeat, items falling and pulled in, forage spawned once | `src/game/systems/hand.ts` (pure, reads the world through `HandWorld`) |
| The hotbar (DOM), the bag panel's HTML, and the hand's marks over the world (items, cursor, cracks) | `src/game/systems/bag-ui.ts` |
| The dig site's tiles, items, cracks, rope and well, in their own sheet | `scripts/art/dig.ts` → `public/art/dig.png`, `src/generated/dig.ts` |
| The Old Well area | `src/game/world/well.ts`; the door, spawn and landmark in `world/areas.ts` |
| New tiles | `d` soil and `r` rock (solid), `w` ward stone (solid), `p` plank (one-way): `cellOfTile()` in `systems/area.ts`, painted by `WorldRenderer.paintTiles()` with a variant per tile and an edge on each side open to air |
| Wiring | `Game`: the pointer, wheel, number keys and hotbar clicks (`wireHand()`), `handWorld()`, `editTile()`, `drawDig()`, `openBag()`; the `use`, `bag`, `slotNext` and `slotPrev` actions in `engine/core.ts` and `engine/gamepad.ts` |

An edit writes the tile into the area's tile strings and its cell into `AreaGrid.cells`, then calls
`WorldRenderer.repaintTiles()` for the tile and its eight neighbours.

### Re-painting only what an edit touched (TD-040)

The first version marked the chunks stale, as T-054 planned. Measured in the Old Well, the frame after an edit then
took **4.05 ms on average (worst 10.1 ms) at full speed, and 24.6 ms (worst 57.5 ms) with the CPU throttled 4×**,
against 0.12 ms and 1 ms for a frame without one: a visible hitch on every broken or placed block.

`repaintTiles()` now clears and paints again only the edited tiles inside each chunk that is painted and up to date,
clipped to them, with the same painter. The frame after an edit then took **0.17 ms (worst 0.2 ms) at full speed and
1.12 ms (worst 2.7 ms) at 4×**, under the 2 ms edit budget on average.

The first try kept `translate()` on the chunk's context, which still held the offset the chunk was painted with, so any
chunk but the first in each direction was painted off its canvas. A pixel comparison caught it; the repaint now sets
the transform outright, and a unit test pins that.

After 400 edits spread over all four chunks of the Old Well, every chunk was pixel-identical to the same chunk painted
whole. Painting a 3 × 3 window is exact for the dig site's tiles, whose look depends only on their neighbours. It is
not enough for every theme: the crypt's back-wall pillars read their whole column, and Aurelheim's ledge posts and
depth shading reach further. Those areas are warded, so nothing edits them; TD-040 records what an editable area
of those themes would need.

## Verification

| Check | Result |
| --- | --- |
| `npm run check` | Clean |
| `npm test` | 245/245: 8 in `tests/craft.test.ts`, 5 in `tests/hand.test.ts` and 1 repaint test in `tests/render.test.ts` new; the gamepad and prompt tests updated for the new buttons and rows |
| Breaks | Four faults in the hand caught by its tests: the warded-world gate, the place repeat, forage once and the dig reach; the old `translate()` in `repaintTiles()` caught by the new render test |
| `npm run build` | OK |
| `npm run smoke` | 13/13 in 22.7 s (the gamepad controls list updated) |
| `npm run measure` | Re-recorded, then exact twice. Every difference came from the kingdom's new well door: with the door taken out for a run, `measure` matched the old baseline exactly. The door adds one entity, which takes one roll from the seeded stream (so later rolls shift: crypt spawns, the hollow and illusory walls), one draw in the kingdom's frames and new town pixels |
| `npm run perf` | Exit 0, every scene within budget at 1× and 4×, alone on the machine |
| Playtest, headless Chrome at 1280 × 720, sound off | Down the well, gather 6 sticks and 4 stones, craft the pick in the panel, dig a pit and a step, gather 7 soil, place soil and a plank, ward stone refused (cursor red), up to town and back down: edits kept; no console or network errors. In the Old Well while digging: update 0.016 ms, render 0.092 ms (worst 0.30 ms) |

Fixed during the playtest:

- Items were pulled in from 40 px, less than the pick's reach, so a tile broken at full reach left its drop behind.
  The pull is now 88 px.
- The hotbar showed in town with an empty bag (`display: flex` beat `[hidden]`), and its slots were stretched to 92 px
  by the shared button height.
- The recipe buttons centred their text; they read left to right now.
- The Old Well's darkness went from 0.82 to 0.62.

## Known gaps

- **Touch has no hand** (TD-041): no cursor, Use button or bag on touch, and the hotbar is hidden on coarse pointers.
  T-064.
- **The Old Well is dim** away from the lantern, so soil and rock read poorly at the edge of the light. Torches and
  placed light are T-057, and the crafted pieces T-063.
- **Nothing is saved** until T-056: edits, the bag and the gathered forage last until reload, as the owner chose.
  *(Closed 2026-12-12 by T-056: all three are saved.)*
- **The strike does not dig.** The design doc's strike-digging and Plunge are replaced by the hand (D-048); the blade
  stays a weapon.
- **The hotbar shows only in an editable area** (D-057; before, also anywhere once something was carried). It has no Steam Input glyphs yet (M8).
