# T-172: The living

## Summary

- **Task:** T-172 · **Priority:** P0 (the owner's request, 2026-12-23) · **Decision:** D-141
- **Status:** done, not yet judged by the owner
- **Owning doc:** this file for how characters are drawn; [ART_DIRECTION.md](../production/ART_DIRECTION.md) for the rules

The owner asked for every character, creature, foe, boss and living sprite to be redrawn as handcrafted pixel art that
stands beside [the carved world](T-170-carved-world.md): "This is a visual remaster, not a gameplay redesign."

## 1. What must not change

Numbers, abilities, attacks, timing, hit boxes, collision, saves and controls. Under `src/game/data/` only the three
shades of the hair colour Ash changed, from steel grey to a warm one, because grey hair read as a helmet. Where an
animation has more frames than before, the frames share the old time: a wind-up still ends when it ended.

## 2. How a body is made

One world pixel is one art pixel, for a crow and for the Bone Colossus. Nothing is scaled up, down or turned after it is
painted.

**The sculptor** (`scripts/lib/figure.ts`). A `Figure` is built of limbs, balls, plates and cloth in fractions of a
pixel; each carries a material. `finish()` then lights the whole from the upper left, chooses the nearest step of each
material's short ramp, edges every part in its own darkest shade, and lays a thin rim of moonlight on the back. Metal
gets a hard narrow light, cloth broad folds, bone a chalky one, skin a soft one. Faces and small ornaments are stamped by
hand on top, for there a single pixel is the expression.

**The rig** (`scripts/art/rig.ts`). Two-legged figures share joints: `rig()` places hips, spine, shoulders and head,
`reach()` bends an arm or a leg so that the hand or foot lands where the pose says. A walk is eight frames with the weight
going down on contact and up on passing; coats, hair and tails follow a step behind.

| Painter in `scripts/art/` | Who |
| --- | --- |
| `wanderer`, `wanderer-dress` | The player: 32 frames, four class helms, twelve heads of hair, faces, five capes, the 24 suits of armour |
| `bestiary` | Skeletons, crows, the Forgotten Guardian, the crow in the trees |
| `crypt-foes` | The Ashen Acolyte, the Crypt Wraith, the Oathbound |
| `road-foes` | The East Road's hound, wight, beetle, thornling, imp and rust knight; the Moor King, the Bone Colossus, the Cinder Wyrm |
| `dreads` | The Hollow Hart, the Widow of Rime, the Briar Maw, the Eyeless Sun; baked by `scripts/bake-dreads.mjs` |
| `stjernheim-foes`, `sorenna` | The eight of Stjernheim and their elites; Sorenna |
| `keepers` | The sexton, the mourner, the augur and the herald; baked by `scripts/bake-keepers.mjs` |
| `singers` | The choir of Vesperfen: cantor, ferryman, reeds, and Maera before and after she cracks |
| `aurelheim-court` | The Order's four and King Aldric |
| `folk`, `townsfolk` | Feilheim's four, sixteen shopkeepers with their trades, sixteen passers-by, a cat, rooks |
| `small-life` | The training dummy, the memory wisp, garden birds and butterflies |

Kept as they were then: the horrors, the vermin, the wretches of the delves and the banes. All but the banes were drawn
anew in the [second pass](T-173-the-living-second-pass.md) (T-173), with materials, in-between frames and effects.

## 3. Rules that came of it

1. **The silhouette names the character.** Fill it with one colour: it must still be told from every other. Bosses have
   one great shape each: a halo of dials, antlers under a crown, organ pipes, gravestones on a spine.
2. **A blade ends where its attack box ends**, within two or three pixels. A longer blade lies to the player.
3. **Wind-ups move the weight away from the blow**, and the weapon outside the body's outline.
4. **The player carries marks that hold against every place**: a cloak with a lit edge, a pale shape at the head and a
   lantern, against stone, snow, marble and fire.
5. **Glow is small and stepped.** A face under a glow is no longer a face.
6. **A town person has a trade before a face**: what they hold, wear and lean on says it at 1×.
7. **Whoever stands has a shadow at the feet**, drawn by the world (`groundShadow()`), never baked into the sprite.

## 4. In the game

- The hero's frames are 40 × 36 on the same collision body of 10 × 22; the sprite hangs from the feet. The key prompt
  and an online friend's name stand higher, clear of the horns.
- `world/townsfolk.ts` and `world/singer-sheet.ts` hold the cells of two new sheets, `public/art/townsfolk.png` and
  `singers.png`; `public/art/road-foes.png` with `src/generated/road-foes.ts` is the third. Without a sheet (the mock
  images of the tests) nothing is drawn in its place.
- In Aurelheim a knight's words stand over his helm and no longer cover it.
- Reduced motion keeps what it kept: no shake, no shudder in a wind-up; the creator's wanderer stands still.

## 5. Verification

| Check | Result, 2026-12-23 |
| --- | --- |
| Type check, build | Clean, built |
| `npm test` (new: `tests/living.test.ts`, 2) | 1023/1023 |
| `scripts/smoke.ts` | 16/16 |
| Looked at, in the running game | Every foe and boss drawn anew, in a fight, wind-up to recovery; the wanderer in every realm; eight shops, the streets of four havens; the creator, the bag, the wardrobe |
| `npm run measure` | Not run: it already failed before T-170 |

Six tests described the old drawing and were brought up to date without loosening what they ask: the atlas's size and
frame counts (`aurelheim-art`), the elder's four pictures and the prompt's height (`render`), and where the creator's
wanderer stands (`creator`). The first run of `living` found the cat's tail cut off by its cell, since mended.

**Speed**, CPU throttled 4× (`scripts/perf.ts`, 30 s a scene), every scene within budget:

| Scene | Update, ms a step | Render, ms (worst frame) | Render after T-171 |
| --- | --- | --- | --- |
| Kingdom: the town | 1.18 | 2.81 (13.4) | 2.96 (8.9) |
| Crypt: the Broken Cloister | 1.27 | 4.87 (22.8) | 4.87 (12.7) |
| Crypt: the Guardian's phase two | 1.54 | 4.62 (16.0) | 4.45 (15.4) |
| Aurelheim: the Silent Kingdom | 1.80 | 2.46 (20.7) | 2.61 (9.1) |
| Aurelheim: Aldric's Phase II | 1.48 | 2.23 (8.9) | 2.39 (8.4) |

Part of the two runs overlapped, so the worst frames are the pessimistic reading. A walk along the East Road at column
400, one of its busiest places, takes 4.9 to 6.5 ms and went over the 6 ms budget in two runs of six; the same walk with
every creature taken out takes 4.8 to 5.1, so the creatures cost some 0.4 ms of it and the scenery the rest.

**Weight:** `public/art` is 5,190 KiB, 1,367 KiB more than after T-171, most of it the wanderer's clothes (`hero-look.png`,
531 KiB) and the East Road's creatures (267 KiB). The art build takes about 24 s, 10 s longer than before.

## 6. Not checked

The installed Windows game, a real phone, a gamepad in hand, Firefox and Safari. No person has played through it. The
Colosseum's foes were looked at one by one, not over a whole ladder.

## 7. Next logical task

Done: the [second pass](T-173-the-living-second-pass.md). The trophies in the Hall of Champions keep their carved masks
(only the axes behind them are new), and the banes keep their earlier art.
