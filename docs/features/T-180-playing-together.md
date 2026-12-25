# T-180 Playing together

Decision: [D-149](../DECISION_LOG.md). Code: `src/game/net/`, `src/game/hearth/net/`.
Tests: `tests/net.test.ts`, `guest.test.ts`, `hearth-net.test.ts`, `hearth-save.test.ts`, and the games that play
themselves: `scripts/online-smoke.ts`, `online-courts.ts`, `online-hearth.ts`, `online-nights.ts`.

The owner, on 2026-12-25: "The multiplayer works well, make it so you can play story mode and Hearthwild together, but
everything has too work smoothly". So the [online test](T-143-online-test.md) is no longer a test of a few places: up to
four players walk the whole story together, or live in one Hearthwild world.

It is offered where T-143 was: in the desktop game, and in development builds. The web edition does not have it.

## What a player does

1. **Play together** on the title. The panel asks for a name if the wanderer has none.
2. One chooses **Open my journey** or **Open a Hearthwild world**, and reads out the code of five characters.
3. The others write the code and choose **Join**. The code knows which of the two it leads to.

Whoever is already playing alone need not go back to the title: the pause menu has **Invite friends**. With company it
shows the code, **Go to** each friend, and **Play alone again** for the host, which sends the others home and plays on.

Friends' names and health stand over their heads and in the list on the right, which also says where they are. They are on
the map of both worlds.

## Whose is what

| | The story | The Hearthwild |
| --- | --- | --- |
| The world | The host's journey: bosses, seals, waystones, the map | The host's world: the ground, what is built, the fire, the purse, the days, the neighbours |
| Kept by a guest | Souls, experience, skills, armour, relics, capes, opened chests, read lore, the smiths' work, contracts, the Colosseum's record. They go into the guest's own save | Bag, worn things, health and place. They wait in the host's world, under a random key that the guest's game keeps |
| Never touched | How far a guest's own journey has come | A guest's own worlds |
| Loot | Everybody's own | Everybody within 640 px rolls their own; what is thrown down on purpose is there for anyone |
| When the host goes | The world closes, and everybody has what they earned | The same; the bags wait |

Before the first write of a visit a guest's save is copied, untouched, to `yf:adventure:backup:joined`.
A Hearthwild world is saved as version 2 since this change, for the friends' bags. Version 1 opens as it is.

## Rules in company

- The world goes on behind menus. Whoever has a window open cannot be hurt and is not hunted.
- Bosses and keepers are harder to bring down with every player who faces them, and the Tide brings more.
- A boss's gate waits for whoever is on the way. Who falls rises when the others win, or all begin again.
- In the Hearthwild the night passes when everybody has lain down. A keeper sleeps again only when nobody faces it.
- Two blocks set into one hole at the same moment: the first stands, and the second goes back into its owner's bag.

## How it works

The rule of T-143 holds for both: **your own wanderer is yours**. Each game moves its own player and takes its own blows,
so hands never wait for the line.

**The story.** A place's foes are thought for by one player in it, its keeper, and drawn by the others
([T-143](T-143-online-test.md#how-it-works)). New: every place is open; what changes the journey is a flag told to
everybody, wherever they are; each realm's boss has a court that waits, begins, resets and ends for all (`arena.ts`,
`skyworks.ts`, Aurelheim's memory).

**The Hearthwild.** Every game runs the whole world around its own player, and digs and builds at once.

| File (`src/game/hearth/net/`) | What it does |
| --- | --- |
| `company.ts` | Who is here, the welcome, going to a friend, saying goodbye |
| `ground.ts` | Tiles, walls, things and what lies in them. A guest says what it changed and what was there before; the host answers with how it stands |
| `ledger.ts` | The purse, the fire, the neighbours and other counts, as changes and not as sums |
| `friend.ts`, `track.ts` | How a friend is drawn between two words of theirs: on an even clock, a little behind |
| `creatures.ts` | Foes and animals belong to the game that raised them; blows go to that game, and one nearer takes over |
| `village.ts` | Neighbours, the lost, tame animals and lifts |

Only the host lets time pass, water run, fields grow and neighbours live, and only the host saves.

**Behind another window** a browser stops the picture of a game, and with it, before, everything its player kept for the
others. In company the loop now goes on from a small worker (`engine/clock.ts`), without a picture.

`net/places.ts`, the list of places open in the test, is gone: all are open. `PROTOCOL` is 3, so everybody needs the same
version of the game, and is told so.

## How smooth it is

Measured on 2026-12-25 with three games on one computer, 1920 × 1080, in a world with 4500 things in it:

| | Alone | Three together |
| --- | --- | --- |
| Update, 95 of 100 (4× CPU) | 3.9 ms | 2.9 ms |
| Picture, 95 of 100 (4× CPU) | 13.4 ms | 9.9 ms |
| Between two pictures, middle (4× CPU) | 16.7 ms | 16.6 ms |

The run alone came first, while the world was still being painted, and so it is the slower one; company costs too little to
show. The host sends about
8 kB a second to each friend, a guest about 1 kB. The world of a guest who joins is 0.4 MB, and they stand in it after two
to three seconds. A friend who walks 2 px a step is seen to move 1.99 to 2.02 px a step.

`npm run online-hearth -- --slow` and `online-nights -- --slow` play over a poor line: everything 90 to 210 ms late, and
one in twelve of the quick messages lost. Both end with the same world in every game.

## Known limits

- **Nobody has yet played it from two homes** `[VALIDATE]`. All checks ran on one computer, over real WebRTC links.
- The limits of T-143 that remain: no relay server, so some networks cannot connect two players; a changed game could cheat;
  the public brokers promise nothing (TD-049).
- In the story others do not see your Ember Bolts and other flying effects.
- In the Hearthwild each player has their own happenings, echoes and first-time hints.
- Not tried: a touch screen in company, a real controller, and the installed Windows game.

## Checked

Type check, 1127 unit tests, the build, smoke 16/16, and real games that play themselves, each with a browser of its own:

| | Games | What they did |
| --- | --- | --- |
| `online-smoke` 12/12 | 4 | The town and the road, foes, a cursed stone, waystones, the Colosseum, a dungeon, the host leaving |
| `online-courts` 8/8 | 3 | Invited from the pause menu; the Guardian, Maera, the trials among the stars, Sorenna, King Aldric; who keeps what |
| `online-hearth` 12/12 | 3 | Fire, holes, one chest for two, throwing, creatures, sleep, ten seconds of building over one another, leaving and coming back, going to a friend |
| `online-nights` 9/9 | 3 | Feeding the fire, water, the Tide, a keeper, a lost soul, a neighbour, a lift, a sealed room, a fall |

And once, by scripts not kept: four in one Hearthwild building over one another end with the same world; names never cover
one another from 844 × 390 to 2560 × 1440; a simulated controller opens the pause menu and goes to a friend.
