# The Ossuary Colosseum

- **Task:** T-146 · **Decision:** D-124 · **Status:** `[IMPLEMENTED]` 2026-12-16 · `[VALIDATE]` the difficulty: no person has played it through

A skull gate in the town, just past the East Road's gate (column 109), leads to an arena where every boss of the game
comes out in turn, each harder than the last, before a crowd of the kingdom's skeletons. The last five are new.

## A run

| Matter | Rule |
| --- | --- |
| Start | Choose a class at the gong. Every run starts at the first bout, with a beginner's kit ([the cards](T-148-colosseum-cards.md)) |
| Bout | The name, 1.9 s, the fight. When the champion falls everyone is healed whole, and 3 s later the cards are dealt; the next one waits for Ready after the card and skill choices |
| Falling | [YOU DIED and the champion's own line](T-152-colosseum-death-screen.md). Alone, the run ends and you stand in the Colosseum again. With others, you wait and rise whole when the bout is won; when all have fallen the run ends |
| Leaving | Through the gate between runs; from the map at any time |
| Pay | 12 + 5 per bout souls, 35 % of it for a bout won before; 1,200 more for the last one's first fall. XP only the first time a bout is won |
| Saved | Flags `colosseum.bout.N`, `colosseum.won`. No save version changed |

## Crowd favour

A crowned skull under the boss bar tracks each fighter's favour from 0 to 100. Damage to the champion counts for the whole company, while dodges, survival and gifts are personal. No favour or pickups carry over to a new bout.

| Action | Favour |
| --- | --- |
| Hit the champion | 5 for the first strike, 9 for the second and 13 thereafter. Keep the gap at or below 1.15 seconds. Taking damage breaks the chain. Damage ticks within 0.28 seconds of a scored hit do not score again. |
| Dash through an incoming hit | 24 once per dash, or 36 with one heart left. Empty dashes earn nothing. |
| Counter after falling to one heart | 20 instead of the usual strike within 2.5 seconds, once per escape. A successful dodge spends this opportunity too. |

At 100 the stands salute and two spectators throw ceremonial gifts. Walk over each item once and win the bout to display it in the Hall of Champions. Neither gift changes health, wards, cooldowns, damage, currency or the champion's behaviour. Reduced motion shows the landed items without the throw.

`systems/favour.ts` tracks the score and collection. `world/gallery.ts` selects occupied seats, shared with the tomato volley. `world/gifts.ts` paints both sprites. Run `node --test tests/favour.test.ts tests/gallery.test.ts tests/tomatoes.test.ts` to verify the scoring, reset and seat rules.

## Hall of Champions

Between runs, use the Champions door between the gate and the gong. Both ends of the walkable gallery have a return door to the arena. The world map places it at the Colosseum. The entrance disappears for the entire run.

The 25 mounts follow the five rings in bout order. A clear replaces the chained lock with a carved likeness and weapons. The plaque shows Colosseum victories for that champion. Inspect it to read about the keepsake and see which crowd gifts have been preserved. A ruby flask and azure hourglass light separate sockets. They can be earned on different wins. Losing ends the chance to bank that bout's gifts.

### Gladiator ranks and champion titles

Open **Champion titles** below the class portraits at the gong or read the illuminated register to the right of the Hall entrance. Choose an earned title to wear it or choose the worn title again to remove it. The gong shows your rank and title. The first introduction announces your title. The victory banner names promotions and highlights the highest new rarity, giving the all-boss crown priority. These honours confer no combat benefits.

The twelve ranks from Unknown Prisoner to Legendary Champion count distinct bosses at 0, 1, 3, 5, 8, 10, 13, 15, 18, 20, 23 and 25. The collection has 29 common, 37 uncommon, 87 rare, 65 epic and 12 legendary titles. Each boss offers seven challenges across victories, clean fights, gifts, one-heart finishes and classes. The ring, class and arena challenges count across runs unless explicitly stated.

- **Sovereign of the Ossuary** requires all 25 victories. The final boss flag alone is insufficient.
- **The Unbroken** requires one victory without taking a hit. A spent ward or a heart lost to poison breaks the attempt. A fully blocked or dodged attack is safe.
- **The Crowd's Favourite** requires a victory at full favour. A previously banked gift also proves that feat.
- **Deathless** requires all 25 victories in sequence in one run without dying. Your company can still earn a victory if you fall, but resurrection cannot restore the streak.

`data/glory.ts` supplies the names. `systems/glory.ts` derives the roll from Hall tallies and personal Save v3 boolean flags, checking health and favour before revival. Older victories and trophy sockets count immediately. Earlier class picks, hits, deaths and remaining hearts cannot be reconstructed. The online test retains its session-only saves. `tests/glory.test.ts` covers attainability, rank thresholds, legacy credit, interrupted runs and title selection across save parsing.

The hall reads the adventure's Save v3 progress flags. `systems/honours.ts` maintains one tally key per kind, replacing its previous key, and permanent flags for the two optional trophies. Older clear flags prove one win at minimum. A plus sign denotes this lower bound even as new victories accrue. The existing online test keeps progress for its session only.

`world/champions.ts` defines the room and doors, `data/trophies.ts` the carvings and inscriptions, and `world/champion-art.ts` the cached bays and live lights. Run `node --test tests/champions.test.ts` for room layout, win counts, save round trips, legacy records and trophy collection.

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

## The hunt in the ring (T-162, D-135) [IMPLEMENTED]

Only the champion created by Game.setChampion receives a Pursuit. Its profile in data/pursuit.ts
sets its acceleration, pace, reach, clearance and preferred sequence of moves. In combat/pursuit.ts
the host chooses a destination relative to the current quarry, then commits to it for a short time.
The seeded variations let the player bait a charge or dodge a pass. In this side view, circling
means crossing behind the fighter and returning from the other flank. Gates turn a retreat inward.
The pit has no solid body. The normal body, terrain and ledge rules still apply.

- The Hart bounds through, the Lantern gives ground, and the Colossus builds up speed with audible
  steps every 42 px while stalking. The Wyrm can pass under a fighter before warning of a breach.
- After 0.32 s of a released cast, vermin can leave the launch point. The Cricket springs to the
  player's level, the Bishop hauls itself forward in pulses and the Fly sweeps back across its path.
  The King feeds his segments along his head's path. Only his original warned rush deals contact damage.
- The Widow shrieks, runs up the nearer gate and crosses overhead before falling on the original
  mark. The warning lasts 1.62 s. The turn and climb are drawn from the same state on guests.
  Fast turns trigger brief compression unless reduced motion is on. Mandible snaps and scratches
  share a cooldown. The new movement adds no damage and leaves recoveries intact.

Run node --test tests/colosseum.test.ts for gate escapes, moving targets, ledge pursuit, the five
vermin after release and the Widow's landing. In play, wait near each gate, then cross under the web
after the warning. Check that the mark stays fixed and that a harmless crossing costs no health.

2026-12-20 validation passed TypeScript, production build, 919 tests, 16 local smoke checks and 12 online checks.
A muted browser run with a stationary invulnerable fighter recorded travel for every champion.

### Winged champions

Each winged champion chooses one of three passes at takeoff, never the previous one. Target height,
distance and the seeded combat roll influence that choice. Wingbeats change speed through each pass.
The Widow of Rime dips, glides or retreats to maintain range. The Eyeless Sun climbs, hangs and dives
with a varying crest and a possible pull-up. The Screaming Cricket bounds one to three times and
the Lord of Flies loops, weaves or feints twice. Grounded turns separate flights. On a ledge the Cricket keeps its usual marked leap. Passes commit to a destination at takeoff, deal
no contact damage and finish before the next warning. Already released spells remain dangerous.

Flight lives in `combat/flight.ts`, with height, duration and wingbeat rates in `data/gaits.ts`.
The feet on the sand still anchor ground effects. The sprite, hurtbox and light follow the flight
height together. The last two rows of each of the dread and vermin movement sheets hold eight wing
frames per champion. Run `node --test tests/colosseum.test.ts tests/sprint.test.ts` to check
flight, landing, ledge pursuit and sheet layout.

## Champion entrances (T-161, D-134) [IMPLEMENTED]

The gong starts a 1.9-second introduction. The camera frames the champion and the player together where space
allows. The champion's cue sounds after 0.32 seconds. Each entrance has its own landing time and the first
benches answer before the distant ones. A minority react differently. The fighters wait for the bell.

| Champion | Entrance | Crowd |
| --- | --- | --- |
| Cellar Ghoul | Claws rake through the sand | Lean in, gasp and point |
| Hollow Hart | Vault between branching antlers | Salute and toast |
| Knife Behind You | Lunge out of three knife cuts | Point, duck and cover eyes |
| Ninth King’s Lantern | Descend with nine orbiting lights | Lean in, bow or hide |
| Moor King | Rise through ripples | Bow, raise shields and salute |
| Headsman | Advance under a sweeping axe arc | Raise shields, stamp and point |
| Widow of Rime | Emerge from ice spires | Cover eyes or lean in |
| Forgotten Guardian | Iron gates part | Salute, raise shields and clap |
| Bone Colossus | Plunge from above and dislodge stone | Duck and brace behind shields |
| Briar Maw | Break out through thorny vines | Duck, gasp and hide |
| Cinder Wyrm | Breach and dive into the opening burrow | Duck, cheer and point |
| Maera | Float between expanding sound waves | Bow, applaud and toast |
| Eyeless Sun | Descend through a solar halo | Cover eyes, bow or salute |
| Drowned Bride | Rise through a veil of bubbles | Bow, lean in and gasp |
| Gallows King | Swing on a rope | Point, bow and duck |
| Sorenna | Swoop under a fan of feathers | Point, wave flags and salute |
| Choir of Glass | Materialise inside spinning crystals | Applaud and throw hands up |
| Marrow Queen | Rise beneath a crown of bone | Bow, salute and raise flags |
| Devoured God | Appear through a dark eye | Gasp, cover eyes or bow |
| Screaming Cricket | Bound in three jumps | Lean in, stamp and wave flags |
| Widow of Hooks | Descend on silk | Point, gasp and duck |
| Maggot Bishop | Surface between splitting shell fragments | Cover eyes, lean and point |
| Lord of Flies | Weave through a swarm | Duck, cover eyes or brace |
| Thousand-Legged King | Burrow up between climbing legs | Shield, duck and gasp |
| King Aldric | Descend through golden rays and a crown of stars | Bow, cheer and wave flags |

The visual offsets in `world/entrances.ts` leave simulation positions untouched. `world/gallery.ts` runs the
local clock from the existing bout announcement. Joining a fight already in progress skips the entrance.
Reduced motion keeps the champion and spectators still. The title, sound cues and timing remain.
Run `node --test tests/entrances.test.ts tests/colosseum.test.ts` to check the roster, reactions and timing.
Check a full entrance in play and verify that movement, the boss and pit hazards start at the bell.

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

## The fall of a champion (T-163)

When a champion falls it is no longer simply gone. `world/falls.ts` keeps, for each of the 25, the moment its body breaks, how high above its feet, and the sound of it (`endings`), and draws the fall from a picture taken of the champion at the last blow, so a guest who has lost the foe still sees it. The camera holds both fighters until a little after the break. The braziers catch one after another outward from the blow, and the crowd answers once from each bank (`Gallery.celebrate`, `ovation`), then quiets before the cards. King Aldric leaves his crown.

Checked: `tests/falls.test.ts` (25 distinct falls; the ovation’s order and end), all 25 falls played in the running game without an error, and the run goes on to the cards after each. Not checked: how it sounds. Under reduced motion there is no fall animation.
