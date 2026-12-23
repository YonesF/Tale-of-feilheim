# T-173: The living, second pass

## Summary

- **Task:** T-173 · **Priority:** P0 (the owner's request, 2026-12-23) · **Decision:** D-142
- **Status:** done, not yet judged by the owner
- **Owning doc:** this file for materials, effects and in-between frames; [T-172](T-172-the-living.md) for how a body is
  made and posed

Five briefs from the owner, one harsher than the next: materials that look like what they are, monsters nobody has seen
elsewhere, movement without stiffness, effects that are spectacular and still readable, and a last look at the whole as
an art director would before a release.

## 1. What must not change

Numbers, abilities, attacks, reach, timing, hit boxes, collision, saves and controls. An effect is drawn over the box it
hurts in; a warning still lasts as long as it lasted.

## 2. Materials

`mat(kind, ramp, line?, wear?)` in `scripts/lib/figure.ts` gives each stuff its own surface, not only its own colours:

| Material | How it is told apart |
| --- | --- |
| Metal | A hard, narrow light beside a deep dark, a second dim light from below, and rust or verdigris in its hollows |
| Leather | Dull and even, with one small gleam where it is pulled tight |
| Cloth | Broad soft steps, with folds drawn from where it hangs or is pulled |
| Bone | Chalky and pale far into the shade, with grime in its hollows |
| Chitin | Dark, with one wet gleam and a cold edge underneath |
| Gems | Dark at the heart, one hard point of light, and the light that has gone through on the far side |
| What is not of this world | Painted with the brush of the effects (section 5): brightest at its core, and never lit by the moon |

`wear` is laid out from each part's own corner, so rust rides along when the part moves and never flickers. What lies on
top throws a shadow on what is under it, and the light that grazes a surface is swept clean of single stray pixels.

Engravings, borders, rivets, gems and notches are placed by hand where the piece asks for them. `sword()` in
`scripts/art/rig.ts` takes `runes`, written strokes down the fuller: the Guardian's burn, Aurelheim's are gilt, the Moor
King's are green. The Colosseum's own bosses are clay (`scripts/lib/sculpt.mjs`), rewritten to the same light.

## 3. Creatures

T-172 left the horrors, the vermin and the wretches as they were. They no longer met the bar beside the rest, and are
drawn anew: the cricket, spider, maggot and fly (the centipede is lit anew); the Drowned Bride, the Gallows King, the Choir of Glass, the
Marrow Queen and the Devoured God; the ghoul, lantern, flayer, stalker and bloat of the delves, and their wardens.

What a creature does is read off its body. What is fast is thin, low and leaning; what is heavy carries its weight in
front and lands on it; what casts holds the thing it casts with.

## 4. Movement

Between the key poses there are now drawings of the way there: the weapon lifted, gathered, on its way, and brought up
again, and the body thrown back when struck. `src/game/combat/keys.ts` picks them by the clock. They stand at the two
ends of a state and never lengthen it. The crypt's and Stjernheim's foes have 22 columns each, Aurelheim's atlas 22 more
frames (232).

## 5. Effects

**One brush.** `scripts/lib/heat.ts` holds the shapes everything burns, drips and sweeps with: a field of heat cut into
flat steps of a ramp, eaten away in clumps as it dies. `scripts/art/blows.ts` prints it for `npm run art`,
`scripts/lib/spell.mjs` for the sheets baked with PixelFX. No soft circles, no transparency to hide an edge.

**One warning.** `dangerBox()` and `dangerRing()` in `src/game/world/warning.ts` mark where a blow will fall, everywhere:
four corners, a filling floor and threads that climb as the time runs out.

| Where | What is new |
| --- | --- |
| `public/art/arms.png`, `src/generated/arms.ts` | What the 25 bosses throw (`scripts/art/arms.ts`, 67 things) and call out of the ground (`scripts/art/hazards.ts`). It was drawn with rectangles while the game ran. `world/arts-art.ts` lays it |
| `world/beam.ts` | Every beam: a white core with a ragged edge, ending at the floor |
| `world/keepers.png` | The keepers' five strikes (`scripts/art/vows.ts`). The bake no longer needs PixelFX |
| `world/crypt-fx.png`, `stjernheim-fx.png`, `wretches.png`, `rot-fx.png`, `skill-casts.png`, `rites.png`, `widow-silk.png`, `vesper-fx.png` | Baked again with the shared brush, on sheets of the same size; only `wretches.png` grew, by the drawings of section 4 |

## 6. Rules that came of it

1. **A thing thrown is a thing**, not a coloured dot: an apple has a stalk, a snake a belly, a shard its broken edge.
2. **It is the size it hurts with.** A thing drawn larger than its box is a lie, and so is one drawn smaller.
3. **Nothing of a strike hangs under the floor**, and the last frame of what fades is nearly empty (`tests/living.test.ts`).
4. **The boss is never hidden by its own spell**, nor the player by either.
5. **A light in an eye is a point.** A skull with a glow in it is a lamp; one lit pixel is a stare.
6. **Clear a pixel with `Pixmap.put(x, y, 0)`.** `set()` blends, so a clear colour changes nothing. That fault hid in two
   painters until the pictures were looked at.

## 7. Verification

| Check | Result, 2026-12-23 |
| --- | --- |
| Type check, build | Clean, built |
| `npm test` (new in `tests/living.test.ts`: 2) | 1025/1025 |
| `scripts/smoke.ts` | 16/16 |
| Looked at, in the running game | The arts of all 25 bosses in the Colosseum, King Aldric and his court, the wretches of the delves, the four keepers and two of the fen's choir, from warning to rest |

The size and frame counts in `aurelheim-art` were brought up to date; what the test asks is the same.

**Speed**, CPU throttled 4×. The bosses' arts, several in the air at once, 360 frames each:

| Boss | At most in the air | Render, ms: mean, worst | Update, ms: mean, worst |
| --- | --- | --- | --- |
| The Devoured God | 22 | 3.2, 12.1 | 0.5, 3.9 |
| The Eyeless Sun | 28 | 1.9, 9.1 | 0.5, 4.1 |
| The Cinder Wyrm | 34 | 2.0, 6.1 | 0.6, 2.6 |
| The Moor King | 30 | 1.0, 7.9 | 0.3, 4.2 |
| The cricket | 48 | 1.5, 6.1 | 0.5, 2.8 |
| The centipede | 45 | 1.5, 8.0 | 0.6, 3.7 |

The Eyeless Sun's first run had one frame of 104 ms. Five more runs had none over 9.1 ms, so it is put down to the PC,
not proved.

The benchmark's scenes (`scripts/perf.ts`, 12 s a scene), all within budget:

| Scene | Update, ms a step | Render, ms (worst frame) | Render after T-172 |
| --- | --- | --- | --- |
| Kingdom: the town | 1.41 | 2.95 (8.6) | 2.81 (13.4) |
| Crypt: the Broken Cloister | 1.63 | 5.15 (14.3) | 4.87 (22.8) |
| Crypt: the Guardian's phase two | 1.80 | 4.77 (14.2) | 4.62 (16.0) |
| Aurelheim: the Silent Kingdom | 1.88 | 2.36 (19.6) | 2.46 (20.7) |
| Aurelheim: Aldric's Phase II | 1.58 | 2.37 (6.9) | 2.23 (8.9) |

**Weight:** `public/art` is 5,609 KiB, 419 KiB more than after T-172, 118 KiB of it `arms.png`. The sheets in
`src/game/world/` weigh 1% more than before the two passes.

## 8. Not checked

The installed Windows game, a real phone, a gamepad in hand, Firefox and Safari. No person has played through it. The
Colosseum's fights were filmed one art at a time, not fought over a whole ladder. `scripts/smoke-keepers.mjs` (T-137)
stops at its first gate, because it no longer finds the gate it looks for; it does the same on the commit before T-168.

## 9. Next logical task

The owner's look at each creature and spell. The banes ([T-165](T-165-boss-banes.md)) and the Far Road's own scenery sheet
keep their art, and so do the trophies in the Hall of Champions.
