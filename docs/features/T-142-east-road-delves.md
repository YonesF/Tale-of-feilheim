# T-142 · The East Road rebuilt: ruins, delves, ordeals, and a harder economy

Status: `[IMPLEMENTED]` 2026-12-16 · Decision: D-120 · Owner's request, 2026-12-16: the road was a long walk in a
straight line. Give it challenges, new foes, structures, dungeons and secret levels; sell relics for 600 souls or more;
far fewer places to heal; blows of one, two or three hearts by the foe's strength; more, very dear, work at the smiths;
armour and healing flasks much rarer.

## On the road

- **33 ruins** in the thirteen lands; with the twelve stones and twelve delve doors, 57 places, one about every 145 columns: towers with a chest on the roof, fallen bridges over
  spikes, covered ways with blades, walled keeps, stepped tombs, well shafts, fallen halls, toll walls. Each is a piece
  of text in `data/roadside.ts` (`RUINS`); `ROADSIDE` lists what stands in which land. The ground is levelled under each.
- **Chests** pay `25 + 7 × land` souls (land 0–12 from west to east), once.
- **Cursed stones** (12, one in each land but Frostfell): accept, and two to four waves rise. Winning pays
  `70 + 20 × land` souls and 25 XP once, then 12 souls a visit. Going more than 300 px away, or falling, ends it.
- **Four watchfires on the whole road** instead of five on its last third: Barrow Moor, Thornwood, the Sunken Shore and
  the Pale Orchard, each 1,800–2,300 columns from the next.

## The delves

Six dungeons have a mouth on the road, and come out again 440–760 columns further east, so a delve is also a way past
the road above it. The far door stays shut until the warden falls. From the outside the exit is barred until then; after
that it is a shortcut both ways.

| Delve | From → to | Rooms | Warden | Vault |
| --- | --- | ---: | --- | ---: |
| The Root Cellar | Ashwood → Frostfell | 8 | The Cellarer | 220 |
| The Barrow of Nine Kings | Barrow Moor → Bonefields | 8 | The Ninth King's Lamp | 280 |
| The Slag Foundry | Cinder Wastes → Thornwood | 9 | The Foreman | 350 |
| The Undercrown | Hollow Crown → Sunken Shore | 10 | The Usher of the Undercrown | 430 |
| The Hangman's Oubliette | Gallowmarch → Glass Nave | 10 | The Foreman | 520 |
| The Root Vault | Pale Orchard → Last Dark | 11 | The Ninth King's Lamp | 620 |

**Three secret levels** are on no map and no compass. Each hides behind false stone in one of the road's three stepped
tombs (Ashwood, Barrow Moor, Sunken Shore): the Drowned Moon (climbing, no warden, 600 souls), the Hush (almost no
light, Veilstalkers only, 750) and the Cradle of Teeth (three wardens, 1,200).

A delve's doors heal nothing: hearts are carried down and back up. A fall inside returns you to the door you came in by;
above ground the last real rest counts again. Fallen wardens stay fallen (`delve.<id>.<n>`); vault and chest ids are
`delve-<id>-…`. All are existing save shapes: no version change.

## New foes

| Foe | HP | Hearts | What it does |
| --- | ---: | ---: | --- |
| Gravewretch | 5 | 1 | Runs in and claws twice, the second further |
| Corpse Lantern | 7 | 2 | Keeps its distance and raises three pillars of light |
| Veilstalker | 5 | 2 | Hardly visible; vanishes and stabs from behind |
| Plague Bloat | 6 | 3 | Swells for a second and bursts. Kill it first: a bloat that bursts pays nothing |
| The Flayer | 18 | 3 | One great cleave. Does not flinch |

Four wardens (62–96 HP) are larger kin with longer volleys; under half health they quicken by 16%. Every strike is marked
on the ground as wide as it hurts, and no mark moves. `tests/wretches.test.ts` proves each volley can be escaped on foot.

## Economy and difficulty

| | Before | Now |
| --- | --- | --- |
| Relics | Free, from chests, the Guardian and cleared roads | Bought at the gate towns' markets: 650, 750, 950, 1,500; the four road relics 900–2,000, in their own town once that road's seals are broken |
| What gave a relic | — | Pays 110 souls |
| Smiths' works | One per town, 30–140 souls | Five per town, 250–3,200 souls, 20 in all. An old stamp stays paid for |
| Armour from chests / roaming bosses / story bosses | 100% | 7% / 12% / 35% |
| Buying armour | 35 and 95 souls | 180 and 480 |
| Uncertain ember flasks | 10–75% | Three tenths of that. Boss and keepsake flasks stay certain |
| Places to rest | 27 | 12: crypt 2, Undercroft 1, Vesperfen 1, Stjernheim 2, Aurelheim 2, East Road 4, keeper roads none |
| A blow | 1, bosses 2 | 1, 2 or 3 by weight |

The bonfire in the kingdom is the one rest not counted above. Guaranteed armour remains for feats: the keeper roads'
seals and high chests, Stjernheim's trials and full star chart. The skill point of a cleared road comes from its seals.

Three-heart blows: Rust Knight, Flayer, Plague Bloat, Oathbound cleave, Gilded Apostate, Gilded Champion, elite Prism
Knights, the Guardian's slam, leap and nova, and the heaviest blows of the road's bosses and Sorenna.

## How it is built

- `world/stamps.ts`: the text pieces' legend and `lay()`. `world/ruins.ts`: `siteRuins()` places, `raise()` builds.
- `data/delves.ts`: eleven rooms, nine delves. `world/delves.ts`: joins rooms floor to floor. `world/delve-art.ts`:
  backdrop, stone tint, mouths and cracks, painted in code.
- `data/wretches.ts`, `combat/wretches.ts` (`onslaught()` is pure), `scripts/bake-wretches.mjs` → `world/wretches.png`
  (needs the sibling `pixelfx` checkout; the game does not).
- `systems/ordeals.ts`: the cursed stones. `systems/havens.ts`: `tempered()`, `relicsFor()`.
- `WILDS_VERSION` is 4: what was dug or built in changed chunks of the Wildlands is skipped on loading (D-049).

## Verified (2026-12-16)

- Type check, 753 tests, build, 15 browser checks and the retaken balance baseline pass. The tests walk all 57 places and
  all nine delves with the wanderer's own jump, no dash: every chest, door and far side is reached, both ways.
- Driven by script in the running game, silent: the mouth, the sealed far door, a warden's fall, the exit further east and
  back in, a fall inside, a barred exit, false stone and a secret level, an ordeal won and one abandoned, a relic and a
  work bought, and both shop panels at 1280, 640 and 390 px wide.
- `npm run perf`: all five standing scenes within budget at 1× and 4×. A probe of the new places: delves 60 fps at both;
  the road 60 fps at 1× and about 54 at 4×, the same as before this change (TD-043).
- **Not done:** no person has played it. The wardens, the prices and the length between rests are judged on paper only.
  Phones were not tried.
