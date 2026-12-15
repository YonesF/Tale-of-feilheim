# T-111 · Stjernheim, the stopped sky (Realm III)

Status: `[IMPLEMENTED]` 2026-12-15 · Decision: [D-089](../DECISION_LOG.md#d-089-stjernheim-between-vesperfen-and-aurelheim-owner-2026-12-15) ·
Owner's request, 2026-12-15: a big, beautiful realm after Vesperfen with its own map, enemies, attacks made from
scratch with PixelFX, and a boss whose fall opens the portal to Aurelheim. It should be hard to put down.

## What it is

An observatory above the clouds. Its wardens stopped the sky so that one golden day would never end; Sorenna, the
keeper, has not slept since. The realm is 380 × 66 tiles and has no straight road through it:

1. **The Skyquay** (c 1) and **the Falling Field** (c 28): arrival, falling stars, the first trial.
2. **The Orrery Court** (c 132): the middle. A star chart, a shrine, and the dome's door with three empty sockets.
3. **Three wings**, in any order, each with a lens guarded by an elite warden: **the Drifting Isles** above (star
   wells, thin islands), **the Silent Archive** to the east, **the Glass Deeps** below.
4. **The Zenith Dome** (c 334): opens when all three lenses are lit. Sorenna wakes in it.

Star wells (tap jump in the light to ride it) replace ladders. A fall costs half a heart and returns the wanderer to
the last firm footing. Every wing has a star gate back to the court.

## Why a player keeps going

The owner asked for dark patterns. They were told that deceptive or manipulative design would not be built (it breaks
the rules of D-017 and R-P4 in spirit and turns the game against its player), and chose these instead:

- **Secrets and relics.** Twelve star shards, four of them behind false stone or off the road. The chart in the court
  pays at 4, 8 and 12 (souls, a relic, a piece of armour).
- **Challenge rooms.** Three optional trials of three or four waves. The walls rise, and fall when the last foe does.
  Each pays once in full, then a little. A trial runs once a visit; a gate, the map or a death inside the realm is
  still the same visit.
- **Elites and rare foes.** Six elites (twice the health, two attacks in a row) and a Wandering Star that never fights:
  catch it before its light is spent. Those beaten stay down until the next visit.

No timers, streaks, paid choices or rewards for leaving and coming back. Nothing found is ever lost.

**What changes and what it pays.** Three elites always guard the lenses. The other three and the Wandering Star are each
drawn from six places on every arrival from another realm. Once woken, the star runs for 15 s and pays 30 souls. A shard
drops 4 souls, a newly lit lens 20 souls and a flask. A trial pays 35 souls and an armour roll the first time, then 10
souls, and a flask both times. XP, once a save: shard 10, lens 30, trial 25.

**Arriving heals.** Coming into Vesperfen or Stjernheim restores full health, removes a held ward or blessing and moves
the checkpoint. Inside Stjernheim the same happens at every star gate, at the dome's open door and by map travel.

## Foes (`src/game/data/stjernheim.ts`)

Every attack draws its danger area before it hurts (R-C1), keeps its aim once locked, and leaves an opening.

| Foe | Health | Attacks |
| --- | ---: | --- |
| Astrolabe Sentry | 5 | A bronze ring thrown out and back: jump it twice. A ground slam up close |
| Star Acolyte | 4 | A constellation whose lines light in turn. A blink behind you, then a nova |
| Lensbearer | 4 | A ray of light along the floor, its aim locked 0.42 s before it fires. A flare up close |
| Cometling | 2 | A slanting dive that leaves a burning crater |
| Gravity Leech | 5 | A pull you can outrun, then an implosion. Glass spines that march outward |
| Prism Knight | 8 | Blows from the front glance off until it has struck. A lance charge and a three-shard fan |
| Falling stars | – | Land only on their own marked patches |

## Sorenna, Keeper of the Stopped Sky (`src/game/combat/sorenna.ts`)

66 health, one heart a blow, three phases. The sky turns at 68% and 34%: attacks clear and she is guarded for 1.7 s.
She rests 1.0, 0.86 or 0.74 s after a verse, and 1.75 s after the Fallen Moon.

| Verse | Answer |
| --- | --- |
| Crescent | She blinks beside you and cuts. Step through her or jump back |
| Starfall | Stars in a row: stand between them |
| Orrery | Three planets (four after the first turn) swing out and back. Keep clear, hop the low ones |
| Noon | A pillar of light sweeps the floor. Dash through it |
| Eclipse | Run from her when the sky goes dark. If it rings twice, run back to her |
| Fallen Moon | She drops where you stood. Leave, jump the waves, and strike |

Beating her gives 180 XP and a skill point, souls, a relic and a chance at armour, opens the gates and the portal to
Aurelheim, and sets `progress.flags.sorenna`.

## The way through the realms

- Maera's portal now rises to Stjernheim. Aurelheim needs `sorenna` as well as `guardian` and `maera`, **on every
  save**: one that had already reached Aurelheim must free Sorenna to return (the owner's decision).
- The world map has a Stjernheim region in the northern mountains with eight places, each shown once found.
- The realm's progress lives in `progress.flags` under `stjern.`; the save version is unchanged.

## Code

| File | Owns |
| --- | --- |
| `src/game/world/stjernheim.ts` | The map, places, shards, wells, trials |
| `src/game/data/stjernheim.ts`, `data/star-fx.ts` | Balance, flags, XP; the effects' frames |
| `src/game/combat/stars.ts`, `combat/sorenna.ts` | The foes; the boss |
| `src/game/systems/skyworks.ts` | Wells, lenses, shards, chart, trials, veils, star gates |
| `src/game/world/star-art.ts` | All of the realm's drawing |
| `scripts/art/stjernheim.ts`, `stjernheim-foes.ts` | The painted sheets (`npm run art`) |
| `scripts/bake-stjernheim-fx.mjs` | The 27 attack and world effects |
| `src/scripts/music/songs/stjernheim.ts` | *The Day That Would Not End* |

**PixelFX.** The effects are original drawings made with PixelFX's core painter and baked offline into
`src/game/world/stjernheim-fx.png`, like Vesperfen's ([ASSET_MANAGEMENT.md](../production/ASSET_MANAGEMENT.md#stjernheim-combat-effects)).
Nothing of PixelFX runs in the game.

## Verification

- `tests/stjernheim.test.ts`: the whole map can be walked with no place to get stuck, every shard and lens is
  reachable, each of the twelve foe attacks warns and rests, and Sorenna's verses can be avoided (a search walks and
  jumps the orrery without a dash).
- A scripted headless run with the game's own input and update: every well, a trial lost and won, death and return,
  Sorenna beaten in 77 s, and the portals in from Vesperfen and out to Aurelheim.
- Frame cost in seven places (headless, GTX 1660 Ti): update 0.1 ms and render 0.2–0.3 ms at the median, 0.6 ms at
  the 95th percentile. `npm run perf` has no scene of its own for the realm.
- An independent review found seven faults, all fixed: an acolyte could step through a trial's wall, the chart paid at
  most 40 souls, a lens could be lit with its warden led away, trials and elites woke on any move inside the realm, the
  Wandering Star stopped when approached, slabs shook under reduced motion, and a relic reward was thin once every
  relic was held (now armour and souls).
- Still to do `[VALIDATE]`: a person's playthrough. Difficulty, the length of the realm and the trials' pacing have only
  been judged by scripts.
