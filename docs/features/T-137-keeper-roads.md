# T-137 · The keeper roads

Implemented 2026-12-16 · D-117

Each town’s east door leads to a playable approach to its realm. Across four roads this adds 408 columns, 18 encounters, eight high chests and four watchfires. The four existing boss arenas, fast travel requirements and established terrain coordinates stay intact.

| From | Road | Beyond | Keepers | HP / damage / XP each |
| --- | --- | --- | --- | --- |
| Hartgate | The Cinder Stair · 84 columns | The Hollow Crypt | 3 Cinder Sextons | 5 / 1 / 12 |
| Lastbell | The Soundless Locks · 96 | Vesperfen | 4 Brine Widows | 7 / 1 / 16 |
| Meridian | The Broken Ephemeris · 108 | Stjernheim | 5 Blind Astronomers | 9 / 2 / 21 |
| Vigil | The Uncrowned March · 120 | Aurelheim | 6 Gilded Apostates | 12 / 2 / 26 |

## Reading a road

- In the funeral arcade the mourners counted the lost in coals. Sextons raise two fires, trading the order of the sign at their feet and the one at yours. Jump the fire and punish the kneel.
- The last ferryman refuses the king’s dead. Under the hanging bells a wave converges on your last position, then spreads outward on the next cast. Cross above it. The lower path uses timed teeth.
- The astronomers’ tables omit one eclipse. Their star shafts strike your position and then flank it. Return to the middle briefly, but watch for the repeated centre strike. Pendulums guard the climbs.
- Above a marching army’s abandoned standards, a broken crown darkens the sun. Jump the Apostate’s two low sweeps, then change sides to clear two taller crown strikes. The paired keepers can cover each other’s recovery.

Each keeper commits at the start of its tell. Warning times fall from 830 to 670 ms. Each mark deals damage for 160 ms and fades for 240 ms. A full cast can hit at most once. A crown of three sparks marks the last keeper. It adds another strike after 360 ms, recalling the previous road’s magic after Realm I. Recovery windows run from 1.18 to 0.94 seconds. Death cancels outstanding marks. The entrance oath gives hints. One-way ledges offer a high route over solid steps and spikes.

## Rewards

| Suit / affinity | Full set bonus | Seal relic |
| --- | --- | --- |
| Ash Vespers / Blade | Burial Hymn | Key of Ash · +1 opening swing damage |
| Pale Wake / Wind | Second Tide | Salt Chalice · +40 ms dash protection |
| Starless Choir / Ember | Midnight Sun | Blind Star · −0.35 s cooldown, respecting floors |
| Sunless Crown / Bulwark | Crownless Oath | Quill of Absolution · +1 maximum heart and +1 second swing damage |

> Since T-142 the watchfires are gone, and the last seal pays 110 souls and puts the road's relic on sale in its town
> instead of giving it. The skill point comes from the broken seals.

The first kill gives leggings. High chests west and east of the watchfire give boots and helmet respectively. The final seal gives the chestplate and relic. These sets also join normal loot, so an already owned piece rolls ordinary loot. All four pieces can be worn by any class. The original random relic pool and its achievement stay separate.

Each distinct seal relic grants one skill point, including at level cap. Eight tier-two nodes now take a third rank costing two points each. Blade improves its second swing and Arc recovery, Wind improves dash recovery and Phantom Step damage, Ember improves cooldowns and bolt damage, and Bulwark gains a heart and longer bash stun. Existing ranks keep their effects.

## Integration and verification

- `data/vigils.ts` stores road layouts and combat tuning. `world/vigils.ts` builds existing tile, trap, shrine and chest entities. `world/vigil-art.ts` caches one deterministic skyline and draws the gate sockets. The atlas locates a road at the departure town’s east gate.
- `combat/keepers.ts` registers four foes. Run `node scripts/bake-keepers.mjs` with the sibling PixelFX checkout to regenerate `src/game/world/keepers.png`. Four rows of ten 48×48 poses precede five rows of 64×80 effects, each with eight warnings and ten release frames. All effects are authored in the script. No runtime PixelFX dependency. Run `npm run art` for wearable layers and icons.
- `game.ts` records each fallen keeper as `seal.<road>.<origin column>` in existing boolean save flags. Chest ids are stable. The watchfire is a death checkpoint during play. Cleared roads start near the exit until both caches are claimed, then the town door goes directly to the realm. The old boss prerequisites still apply.
- `tests/vigils.test.ts` checks collision traversal in both directions, layout, prerequisites, casts, save parsing, relic effects and third ranks. `node scripts/smoke-keepers.mjs` passed all four routes in an isolated browser. It uses scripted hits and interactions to test gate locks, a partial clear, watchfire, rewards, re-entry and the shortcut. It does not measure player win rates.
- For manual balance review, try an unarmoured Blade and a ranged Ember. Approach each paired encounter from both directions, die after resting, then collect any missed high chest and return through town.
