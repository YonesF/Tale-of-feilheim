# The bosses' arts

- **Task:** T-151 · **Decision:** D-128 · **Status:** `[IMPLEMENTED]` 2026-12-17 · `[VALIDATE]` the difficulty: no person has fought them yet

Every boss shared one recipe: a strip of ground was marked, and something came up or down on it. Now each has three to seven
abilities ("arts") that no other boss has, 97 in all, each with its own movement, look and warning.

| Boss | What it does |
| --- | --- |
| The Cellar Ghoul | Bouncing stone apples, hands through the floor, a ring of keys that comes back, slop that mires |
| The Hollow Hart | A ghost herd to jump, spinning antlers, burning hoofprints, cinders |
| The Knife Behind You | Knives that hang and then strike, its own shadows, darkness with needles in it, thrown blades |
| The Ninth King's Lantern | Hunting moths, a wheel of lamp fire, a floor of candles with one gap |
| The Moor King | His sword rolls on alone, a closing crown of lights, drowned soldiers, bog |
| The Headsman | A hook that drags you in, a cleaver that turns at the walls, biting heads |
| The Widow of Rime | A spiral of snow, ice lances high and low, black ice, freezing breath |
| The Forgotten Guardian | Fire wheels, a splitting floor, a molten sword's sweep, his shield in pieces |
| The Bone Colossus | Closing ribs, skulls, thigh bones, dust waves |
| The Briar Maw | Seeds that sprout and hold, a tongue that reels you in, poison spores, lashing briars |
| The Cinder Wyrm | Ash serpents, magma pools, a travelling mound |
| Maera | Notes that silence, bubbles that hold, a tolling ring with one opening |
| The Eyeless Sun | **Do not look**: turn your back or turn to stone. Feathers, a burning gaze, halos |
| The Drowned Bride | An undertow into grasping hands, bouquets, tides, drowning bubbles |
| The Gallows King | Swinging nooses, crows, trapdoors, nails |
| Sorenna | A constellation that lights up, moons, a hole in the night |
| The Choir of Glass | Walls of sound with a way through, glass off every wall, stained light |
| The Marrow Queen | Thrown ribs, poisoned blossom, her brood, blood roots |
| The Devoured God | A black hole, eyes that reverse left and right, the sun's arms, mouths in the floor |
| The Screaming Cricket | Sound waves, sticky mucus, nymphs, a scream that pushes |
| The Widow of Hooks | Webs, a silk line and a bite, venom, her children |
| The Maggot Bishop | Acid, a swinging censer, locusts, a congregation |
| The Lord of Flies | A swarm, carrion wind, egg sacs, softening spit |
| The Thousand-Legged King | Leg spears, rolling segments, poison breath, ink |
| King Aldric | Kneel (be in the air), twelve swords, half the arena, the sun wheel, his own shades, the crown's rays, law blades |

## What they leave on you

`data/arts.ts` AILS, `systems/ails.ts`: webbed, held fast, mired, frozen, slipping, poisoned, burning, silenced, blinded, maddened, turned
to stone. A sign over the head and the hint line say which. A dash tears you out of webs, mud and cold. Nothing that holds can take
hold again for 1.6 s, and poison or fire never takes the last heart.

## How hard

`WRATH` in `data/arts.ts`: 0 out in the world, 1 to 5 in the five rings. Each step gives shorter warnings, shorter rests and more arts in
a row. A hurt boss (two thirds, one third of its health) throws more.

What keeps it fair:

- A new art begins only when the last is nearly over (`overlap`, 0 to 0.65 s). Bosses with blows of their own take turns between the two.
- Every art can be survived untouched: `tests/arts.test.ts` searches every place, jump and dash from ten positions, walls included.
- No warning is shorter than 0.42 s.

A bot that plans its dodges took 2 to 18 hits a minute, a careless one 15 to 32 (`[VALIDATE]` with people). It does not know the
bosses' own blows, so a person who learns them should do better.

## King Aldric

- **The bug:** he turns every blow aside while he stands or walks, and since T-150 he ran in just that state. In the Colosseum he was almost
  never open, shoved you away, and had no death. There he no longer uses that guard, and he falls properly.
- **His place:** the last bout, 900 damage, every art of his own and the shortest pauses. In Aurelheim his duel is as it was.

## How it is built

`combat/arts.ts` is the engine: an art is a pure list of shots, and where a shot is depends on its age alone. Online the keeper sends one
short message (`World.art`) and every game works out the same shots, each hitting its own player. `combat/kits.ts` holds the arts,
`world/arts-art.ts` paints them.

Retired with this: the marked volleys of the hunters, horrors, wardens and vermin. Their pictures stay in the sheets, unused (TD-050).

## The Widow's ground silk

The Widow of Hooks occasionally spits two knots, rising to three and four through her rages when space allows.
She holds her cast until the last thread comes loose. The knots aim at the player's old position and nearby sand,
leaving at least 24 px between nets. Each opens over 0.24 s, holds for 4.2 s and unravels over 0.32 s.
During the hold, feet in the bottom 11 px of the 54 px web reduce running speed to 48%. Walk out, jump clear
or dash through to escape. The silk deals no damage and leaves no timed Webbed ailment. The strongest slow wins.

The shared art call supplies the anchors and the seed for three shapes. Each player checks their own feet through
`Arsenal.inSilk`. Rebuild the airborne knot, unfolding, shimmer and tear frames with `node scripts/bake-silk.mjs`
using the sibling PixelFX checkout. Check both gates, jump through a net and cross its edge twice. Confirm that
speed returns on exit and that a killing blow clears the snares. Automated coverage lives in `tests/arts.test.ts`.
