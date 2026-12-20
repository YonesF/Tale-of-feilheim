# The Ossuary Colosseum

- **Task:** T-146 · **Decision:** D-124 · **Status:** `[IMPLEMENTED]` 2026-12-16 · `[VALIDATE]` the difficulty: no person has played it through

A skull gate in the town, just past the East Road's gate (column 109), leads to an arena where every boss of the game
comes out in turn, each harder than the last, before a crowd of the kingdom's skeletons. The last five are new.

## A run

| Matter | Rule |
| --- | --- |
| Start | Strike the gong. Every run starts at the first bout, with a beginner's kit ([the cards](T-148-colosseum-cards.md)) |
| Bout | The name, 1.9 s, the fight. When the champion falls everyone is healed whole, and 3 s later the cards are dealt; the next one comes once all have chosen |
| Falling | [YOU DIED and the champion's own line](T-152-colosseum-death-screen.md). Alone, the run ends and you stand in the Colosseum again. With others, you wait and rise whole when the bout is won; when all have fallen the run ends |
| Leaving | Through the gate between runs; from the map at any time |
| Pay | 12 + 5 per bout souls, 35 % of it for a bout won before; 1,200 more for the last one's first fall. XP only the first time a bout is won |
| Saved | Flags `colosseum.bout.N`, `colosseum.won`. No save version changed |

## The ladder

Since T-153 the ladder climbs bout by bout and the ring has ledges: [the numbers now](T-153-colosseum-ledges-and-ladder.md). The table below is as T-146 left it.

| Ring | Damage to fell | A touch costs | Champions |
| --- | --- | --- | --- |
| The Outer Ring | 18–56 | 1 heart | Cellar Ghoul, Hollow Hart, Knife Behind You, Ninth King's Lantern, Moor King |
| The Bone Ring | 68–130 | 1–2 | Headsman, Widow of Rime, Forgotten Guardian, Bone Colossus, Briar Maw |
| The Drowned Ring | 150–245 | 2–3 | Cinder Wyrm, Maera, Eyeless Sun, Drowned Bride, Gallows King |
| The Crowned Ring | 272–395 | 2–3 | Sorenna, Choir of Glass, Marrow Queen, Devoured God, Screaming Cricket |
| The Pit | 430–900 | 3–4 | Widow of Hooks, Maggot Bishop, Lord of Flies, Thousand-Legged King, King Aldric ([T-151](T-151-boss-arts.md)) |

- **Staying power** is counted in points of damage; a beginner's swing is 1 (`vigor`, `data/colosseum.ts`). `strike()` divides a hit by the foe's
  `vigor`, which is 1 everywhere else, so a boss keeps its own phases and rages.
- **The pit**: from the second ring on, the crowd and the sand throw things in as well, always marked first. Seven depths,
  0–6. Each player beyond the first makes it one deeper, and every boss already takes 60 % longer per extra player.
- In the ring, roaming bosses do not lose interest at a distance, King Aldric does not tire, and beating Maera, Sorenna
  or Aldric here opens nothing in the story.

## The vermin

Sculpted by `scripts/bake-vermin.mjs` and `scripts/lib/rot-fx.mjs` into `world/vermin.png` and `world/rot-fx.png`:
five creatures and 17 attack effects, all from scratch. Behaviour in `combat/vermin.ts`, numbers in `data/vermin.ts`.
The Thousand-Legged King was redrawn on 2026-12-16 after a picture the owner chose: he stands upright on his own tail,
with a hood of plates, a ribbed belly and two feelers behind. The twist is ours: the belly is a second mouth, stitched
shut while he watches and open when he attacks, and a crown his shell has grown over. He is 19 lengths of seven kinds
(`kingRow()`), each baked at 16 angles; `KING.stance` is the line he stands along. He topples forward into his run. All
of him can be hit, only his head hurts to touch in the run, and his feet are heard.

## Code

`systems/colosseum.ts` runs the bouts without DOM or randomness. `world/colosseum.ts` is the area,
`world/colosseum-art.ts` paints the building, the crowd and the town gate in code. Each ring has its own light. The
vermin's sheets and Aurelheim's bundle (for the king) load at the gate, so nothing is added to the game's start.
Two songs: `scripts/music/songs/colosseum.ts`; the Far Road's five horrors bring their own.

In a shared world the Colosseum's keeper runs it (T-143) and tells the others of each bout through reliable events.

## The gallery (T-157, D-132) [IMPLEMENTED]

Six kinds of spectators share seventeen poses. Each spectator keeps a seat, a preferred gesture and a slight delay.
An entrance draws pointing hands and applause. A hit on the champion sends a wave of cheers out from the impact.
A hit on the player makes some skeletons clutch their skulls while others point. The last quarter of the champion's
health draws a rally. The crowd celebrates victory and bows at a fall. Sustained attacks can keep the crowd moving
without stacking claps. The effects bus carries the bone clatter, intake of breath and cheers.

A dash that actually avoids a hit makes spectators duck, and a guard or ward raises shields. Three consecutive
drops in champion health at most 0.8 seconds apart start a stamping rhythm, interrupted by player damage.
At one heart, spectators cover their eyes. Healing from one heart brings a toast. The crowd waves pennants and
tosses petals after a win. These responses share the existing sound cooldown.

Votive lamps swing below the house crests. The Outer Ring sheds red petals, the Bone Ring sheds soot and cinders,
the Drowned Ring fills with bubbles, the Crowned Ring glitters with gold leaf and the Pit exhales spores.
Decorative particles stay above the wall.

The game observes local health changes and existing bout events. `world/gallery.ts` chooses a pose for each occupied
seat and paints the sprites once per ring. `world/colosseum-art.ts` draws them between the stands and the wall.
The banners bend below their poles. The mask braziers throw sparks above the fighting space. Reduced motion holds
the spectators, cloth and fire still. This changes no attacks, collision shapes, saves or multiplayer messages.

## The last stretch (T-160, D-133) [IMPLEMENTED]

During a fight the gallery follows the fraction of champion health lost, raised to the power 1.55.
The nominal time between footfalls falls from 870 ms to 330 ms. Stamps grow louder, more benches join in,
and cheers overlap near the finish. The one-shot samples in `scripts/gallery-sound.ts` use the effects
and master volume controls. They are prepared at the gate. Stopping the fight stops new beats. Existing
short sounds decay naturally. The victory and introduction cues remain separate.

Each run casts one or two spectators at the gong using cosmetic randomness. Their seats persist across bouts.
After an impact, one visible spectator may toss its skull and catch it with a clunk or laugh with a rattling
jaw. The sound pans to its seat. Acts are spaced four to nine seconds apart at minimum. Reduced motion keeps the
audience still. No network event, save field or gameplay random draw is involved.

## Checks

- Compare footfalls and cheers at full, half and low champion health. Turn effects down to zero, then back up.
  Check that a win, death, or exit stops the rhythm. Verify the casts in `tests/gallery.test.ts`.


- Run `node --test tests/gallery.test.ts tests/colosseum.test.ts`. In the game compare the nearest and furthest
  benches after a hit, cross a quarter of the champion's health, then check victory and defeat in separate runs.
  Enable reduced motion and verify the same arena holds still.


- `tests/colosseum.test.ts`: the ladder only climbs; a whole run; falling; more players; every vermin volley and every
  throw of the pit, each taken alone, can be escaped on foot; all 25 champions wake, fight and fall within the ring.
- `npm run online-smoke` step 10: two players, one gong, one falls and rises, both fall.
- In the running game (headless, silent): the gate, all 25 bouts fought by a script that cannot be hurt, dying, leaving mid-bout, and the save after a reload. About 0.5 ms of CPU a frame.

Not checked: whether a person finds it fair (the pit and a champion striking together are not covered by the fairness
test), and how the songs and the centipede's feet sound.
