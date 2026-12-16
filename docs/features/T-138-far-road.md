# T-138 · The Far Road: five lands and five horrors past the Hollow Crown

Status: `[IMPLEMENTED]` 2026-12-16 · Decision: D-118 · Owner's request, 2026-12-16: more bosses on the East Road, a
longer map with beautiful new places, harder bosses the further out one goes, high-quality dark-fantasy designs, and
attacks made from scratch with PixelFX.

## The lands

The Wildlands run 8320 columns instead of 5120 (`WILDS_VERSION` 3). The first 5104 columns of terrain are unchanged.

| Columns | Land | What it looks like |
| --- | --- | --- |
| 5120 | The Sunken Shore | Drowned steeples leaning out of black water under a green moon |
| 5760 | The Gallowmarch | Gallows to the horizon under a red moon, and one oak with a village's worth of rope |
| 6400 | The Glass Nave | A cathedral with no walls: lit windows, buttresses with nothing to hold |
| 7040 | The Pale Orchard | Blossom all year, over bones |
| 7680 | The Last Dark | No moon: a black sun, broken land hanging in the air, a hand the size of a hill |

Each has its own ground, four props (`far-road.png`), four painted parallax layers with one landmark, a moon of its own
colour, weather, a HUD panorama, two compass glyphs and a region on the world map. Ordinary foes are the road's
six and, since T-142, the wretches, closer together than before. Silver lies under the Glass Nave and the Last Dark.

## The horrors

Always home; a new visit allows a rematch, like the other fixed bosses of the road.

| Boss | Health | Warning | Rest | Rages at | XP | Rites (hearts) |
| --- | ---: | ---: | ---: | --- | ---: | --- |
| The Drowned Bride | 78 | 0.78 s | 1.12 s | 50% | 270 | Grasping hands (2), black tide (1), sunken bell (2) |
| The Gallows King | 92 | 0.74 s | 1.04 s | 50% | 320 | Noose (2), dragged hook (1), falling blade (2) |
| The Choir of Glass | 108 | 0.70 s | 0.96 s | 60%, 25% | 380 | Organ pipes (2), scream (1), shattered panes (2) |
| The Marrow Queen | 126 | 0.66 s | 0.88 s | 60%, 30% | 450 | Buried jaw (2), blood threads (2), bone blossom (2) |
| The Devoured God | 150 | 0.62 s | 0.80 s | 66%, 33% | 560 | Eclipse (3), the grasp (3), running rift (2), corona (2) |

- **Reading a fight.** Every strike shows a floor bar exactly as wide as the strike for the whole warning, then never
  moves. What rolls along the ground (tide, scream, rift) can be jumped. A volley lands at most one blow.
- **Rage.** It roars, throws you back, warns 7% and rests 16% shorter, and adds strikes to its volleys.
- **The veil.** Once enraged, the Choir and the God sometimes step into the dark, untouchable, and come out behind you.
- **Leaving** ends the fight; its wounds stay for that visit.
- **The rest of the road climbs too.** From column 2800 a rising floor (`roadHp()`) lifts the rare bosses and the
  Briar Maw (54 to 61), and the Eyeless Sun has 70 instead of 65. No boss is weaker than one met before it.

## Watchfires

Since T-142 four stand along the whole road, two of them before a horror (the Drowned Bride and the Marrow Queen); the
Gallowmarch, the Glass Nave and the Last Dark have none. Originally one stood a short walk before each horror. Resting heals, makes it the place a fall returns to, and opens fast travel
to it on the map (`far.rest.<id>` in the existing boolean flags; no save version change).

## How it is built

- `data/horrors.ts`: every number, the sites and the sheet's layout. `combat/horrors.ts`: `volley()` (pure) and `Horror`.
- `scripts/bake-horrors.mjs` writes `world/horrors.png`: five creatures of 22 poses, sculpted by `scripts/lib/sculpt.mjs`,
  and sixteen rites of 24 frames, written on PixelFX core in `scripts/lib/doom-fx.mjs`. Needs the sibling `pixelfx`
  checkout; the game does not.
- `scripts/bake-far-road.mjs` writes `world/far-road.png`; `world/far-art.ts` draws it.
- `world/wilds.ts` levels 15 columns either side of each horror. `world/road-backdrop.ts` paints the distance.
- `systems/camera.ts` lowers the framed floor while a horror is awake, so it fits; its bar is the HUD's large one.
- The compass shows the 2600 columns round the wanderer on roads longer than that.

## Verified (2026-12-16)

- `npm run check` clean; `npm test` 704 pass; `npm run build` OK; `npm run smoke` 15/15; `npm run measure` exact.
- `tests/horrors.test.ts` searches every place a wanderer could run or jump to, at the game's real speeds and with a
  0.22 s reaction, through every volley of every rage from five distances and both sides: all can be escaped without
  a dash, on level ground. Another test checks that no boss on the road has less health than the one before it.
- In a headless browser with an empty save: all five lands, each boss woken, all first-phase volleys, a rage, hits on
  an idle wanderer, a kill by the blade, and death and return at every watchfire. No page errors. About 0.6 ms per
  update and render on the development machine, unthrottled.

`[VALIDATE]` Not done: no person has played these fights start to finish, so length and difficulty are untested against
real gear; no 4× CPU run; the sound is the existing effects; not checked on a phone.
