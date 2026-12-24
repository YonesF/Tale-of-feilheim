# T-178 The Hearthwild, looked at again

Decision: [D-147](../DECISION_LOG.md). Builds on [T-177](T-177-the-first-hour.md). Code: `src/game/hearth/`. Tests:
`tests/hearth-first.test.ts`, `tests/hearth-rules.test.ts`, `tests/hearth-counter.test.ts`.

The owner, on 2026-12-24, in two briefs: judge the sandbox again as if somebody else had made it, do not take the last pass
for a success because it was built, play it from a fresh save, mend what is found, and score it honestly. And: is it
*actually* easy? Remove, join and simplify; no new features, no more tutorials, pop-ups or explaining text. The story, the
Colosseum and the starting city stay as they are.

**Nobody but the owner's assistant has judged this.** Everything below was found and measured with simulated players: a
random one that clicks and presses without understanding, and one that does only what the plaque and the flame show, with
real keys and a real mouse in the running game. No real newcomer has played it.

## What was wrong

T-177 had been checked to level 3 and only on paper beyond it. Played on, it broke down there.

| Found | What it did to a player |
| --- | --- |
| **The flame stopped over the mouth of the Well** and never went down | The way to iron ended on the rim of a hole. Six minutes were lost there in each of three worlds |
| On a landing of the Well it sent one back up, or pointed through a stone floor | The same, deeper down |
| **S did nothing on a walkway**, though the controls page said it drops through | Whoever wanted down stood still |
| Two keepsakes of one person were a matter of luck: 9 to 53 old chests on paper before the first pair | The first neighbour, and with them level 4, might never come |
| Who came for one keepsake left, even if the second lay ready | A whole day more; and by day the plaque asked for "another keepsake" one already had |
| A keepsake laid in a chest was never seen by its owner | An aim that could not be met |
| The first of the lost came up to two minutes after dusk | Standing at an empty counter |
| A bed by day only said "It is still light" | Nothing to do but wait for the evening |
| A click on a tree's crown, on the flame or on a bubble did nothing | A random player's clicks went unanswered by the dozen |
| Windows moved under the hand when the card beside them changed | The first click on a shelf was lost |
| **The plaque asked for what could not be made**: it counted what lay in every chest in the light, the hands reach only the near ones | "Build a market stand" with 13 of 24 wood, and no way to find out why. A dead end in one world out of eight |
| The flame pointed at ore under a ruin, whose floor no tool opens, under a closed chest, or under the furnace one had just been asked to put down | Up to fifteen minutes on one spot |
| **A market stand built across the edge of the light** could leave its counter in the dark, and as there is only ever one counter, every stand built after it came without | "Sell something" could never be done in that world again |
| **Whole evenings at the counter without a sale**: one kind of thing is out of favour each day, and then not even its normal price is paid. Nobody is told | Three minutes of waiting, twice in one world, for a newcomer who had laid out honeyberries on the wrong day |
| With goods on the shelf, the owner of a keepsake shopped like anybody else and left | The one the player was waiting for walked past |
| Round the fire the ground is soon full of holes, and a house would not stand there | "The ground is too steep here." |
| With benches and furnaces close to the fire no house fitted from there, and nothing said where one would | A newcomer clicked fourteen places in a row |
| **The plaque led further down while the ember went out.** A small note said "Go back", the plaque said "Dig iron" | The cold was the commonest fall. In one world four times, each time on the way to what was dropped the last time |
| **The breath under water was counted and never shown.** After fourteen seconds one began to die | No way to know why, or that it was coming. With the cold mended, the commonest fall |
| Under water the hero could hardly be seen | Only the lantern showed where one was |
| Beside somebody who waits, the shelf at one's elbow took the key | The plaque says "Speak to the one who waits", the key says "Lay out goods" |
| A bed set down one step outside the light did not count | It stood there, and six more flax were asked for |
| An urn or an open chest kept the ground under it from being dug | "Something stands on this." |
| The first Tide met a newcomer without a sword | Up to eighteen falls in one night for whoever does not fight |
| **With a full bag a keepsake could be lost for good.** A chest opens once, what falls out of it could not be taken, and after seven minutes it was gone | "Find another keepsake" for 55 minutes in one world, on to chests 860 steps away. Its owner could never come |
| **The plaque said "Make iron bar" and the window knew of no iron bar.** The coal lay in a barrel of a ruin that stood in the light; the plaque counted it, the window lists only what is made of things once held | One world stood still there for good |
| Ore under water was pointed at as gladly as dry ore beside it | Five drownings on the way to the iron in one world; two after it was mended |
| With a full bag the plaque went on asking for what could not be picked up | "Fetch what you dropped", for ten minutes, beside the bundle |
| The key that ends a rest, pressed twice, began the night's sleep | One slept through the evening one had rested for |
| After a fall the plaque named the next chore, not what had been dropped; with that mended, it crashed the glass | The bag lay lost in the dark |
| Pictures and words that help nobody yet: 56 things "you do not know", an empty Book tab, the seed, tool prompts in a vault | Reading instead of playing |

## What it is now

### Simplified or removed

* **Windows.** The Hearth fits on one page with its button in sight. The Book is one short page, its tabs come when they
  have something to show, the way shows what is done, what is next and three more, and "Things to try" shows three. The pause
  menu has four entries. The stall says one sentence until the first thing is sold. The controls page shows the keys of the
  hands one is using, and of windows that are open yet.
* **The corner of the glass** has one button at the start and two later; the map's comes with the map.
* **Words.** "Drop", "Sort" and "Options" for what were "Leave behind", "Tidy" and "Choose more". A card says where a thing
  comes from only as far as it can be got now. "Tie a ribbon to it" is offered to those who have a ribbon.
* **Stations.** Everything that stands in the light is at hand when making; one need not go to the right bench.
* **Costs on the way to level 4.** Anvil and copper pick take fewer bars, and the Hearth asks for 6 iron bars and 6 glass
  instead of 10 and 8. The first neighbour is glad of any bed.

### Mended

* **A kinder hand.** What the pointer is over is what is meant: a crown is its tree, the flame is what it stands over. The
  right tool is taken for it. What is too far says "Walk closer."
* **The flame goes down the ladder ahead**, past the edge of a landing, to the next one. Ore under the floor of a ruin is no
  longer pointed at when there is other ore.
* **S goes down**, on a ladder and through a walkway.
* **The first pair is certain.** The flame leads to chests that hold a keepsake, and the second one opened belongs with the
  first (`together()` in `rules/ledger.ts`; the two keepsakes change places, none is made or lost).
* **Whoever comes stays for the second**, sees what lies in the chests of the house, and is the first through the door as long
  as nobody lives there. The first guest comes within seconds of the stall opening.
* **A bed by day lets one rest until evening**, and the plaque says so when only the night can help.
* **The windows with a card keep still** whatever the card says.
* **What lies in a far chest is fetched.** "Fetch wood from the chest", and the flame leads to it. The storehouse still puts every
  chest at hand (`near`, `byFire` in `rules/next.ts`).
* **Ore under a ruin or a closed chest** is only pointed at when there is no other. Urns and open chests give way. The flame and the hand
  now ask the same rule what cannot be dug (`above()` in `hands.ts`); two rules for one thing had drifted apart three times.
* **What the house asks for goes into the light**: the flame leads six cells into it, and the piece says "Put it nearer to the
  fire." out there. A house needs its light from end to end, not only in the middle. A counter in the dark no longer stands
  in the way of a new one, so worlds already caught in this are free again.
* **The first Tide of a new world is half as large** (`TIDE.lesson`), once. Whoever falls in a Tide, in any world, wakes whole,
  and the fire throws back what stands around it; in that first Tide it burns it away, so that one who only stands there falls
  twice, not eighteen times. The plaque keeps silent while a Tide is at the doors.
* **A house finds a place on dug-up ground**: first where it is even, and if there is no such place near, it levels up to seven
  cells (four before). If nothing fits from where one stands, the flame leads to the nearest place in the light that will do.
* **The first evening sells.** Nothing is out of favour in a new world before eight sales (`STALL.learnt`). The owner of a
  keepsake goes straight to the counter, and the plaque says so.
* **Nobody is sent on while they freeze.** With the ember nearly gone the plaque says "Go back to the fire" and nothing else, and
  the button that fetches one home, there since T-177 for whoever is lost, stands under it. Until the fourth fire.
* **The breath is seen**: five bubbles over the head that grow fewer, the last one red. The hero shows through the water.
* **Dry ore comes before drowned ore**, unless it lies forty cells farther.
* **What lies in a chest at hand is known**, so the window can always make what the plaque asks for (`acquaint()` in
  `rules/craft.ts`).
* **Whoever waits comes before the shelf** when the plaque speaks of them.
* **A full bag is said once and plainly**: "Make room in your bag", with the bag's button calling, or "Put something in the
  chest" where there is one. Also before a chest is opened and before something is made. A keepsake never vanishes, and one
  that lies somewhere is pointed at before any chest.
* **The bed takes no second press** for two and a half seconds after a rest.
* **After a fall the flame leads to what was dropped**, for a day.

### Kept

Nothing was taken out of the game. No system, thing or window was put in. The one new act is to rest until evening;
the one new sign shows the breath, which was always counted. Worlds from before keep all they had open (`path` 0).

## How far a player gets

The one that follows the plaque, in time of play. It walks badly and is helped over what a person would climb, 9 to 17
times in a world; the way so helped is counted at walking pace.

Before this pass it needed 27 to 30 minutes to the fourth fire in two of three worlds and never got there in the third.
Now, on the finished version:

| World | Third fire | Fourth fire | Falls |
| --- | --- | --- | --- |
| 5 | 2:20 | 13:19 | 0 |
| 88 | 3:08 | 12:38 | 0 |
| 888 | 3:11 | 17:37 | 0 |
| 1212 | 2:09 | 20:02 | 0 |
| *never used before:* | | | |
| 2323 | 2:11 | 14:08 | 0 |
| 4545 | 2:39 | 13:23 | 0 |
| 6767 | 1:50 | 12:17 | 0 |
| 9191 | 1:45 | 14:38 | 0 |

More than forty worlds were played in all while mending. Most of the faults above came to light because one of them got stuck;
the last two that did were 888 (the lost keepsake) and 88 (the coal). That no one fell in these eight is partly luck: in the
eight worlds before them, four lost somebody to water or to a height.

The one that clicks at random, six minutes at a time: 67 to 99 clicks without any answer before, 8 to 44 now, in six runs;
about 160 to 180 answered before, 225 to 250 now.

## Scores

Given by the assistant that built it, from the measurements above and from looking at every screen. They are a reasoned
opinion, not feedback.

| | Score | Why |
| --- | --- | --- |
| First-time player experience | 7 | The third fire burns after two to three minutes in every world, with one aim in sight at a time. No child has tried it |
| Ease of understanding | 7 | One sentence holds it: keep a fire alive, gather, build around it, and the forgotten come home. That they need two of their own things back is learnt late |
| User-friendliness | 7 | Short windows, one way back everywhere, little lost after a fall. The controls still ask for about eight keys |
| Gameplay intuitiveness | 7 | Clicks do what they point at. That stations and people want the light is only found out by trying |
| Building experience | 7 | A house in one click, or block by block, and what is taken down comes back. Large free buildings are slow by hand |
| Crafting experience | 7 | Everything near is at hand, the list opens on what is asked for. Ore, bar, tool, ore again is a chain one feels |
| Progression clarity | 7 | Always one next step that can be done. Twenty faults in and around it were found on the last day of testing, so there may be a twenty-first |
| Visual quality | 8 | One hand throughout, readable at a glance. Deep down it is very dark, and small text is small on a phone |
| Enjoyment | 6 | Good moments: the first light, the first house, the first who stays. Between the third and the fourth fire lie ten to eighteen minutes of mostly digging. Fun cannot be measured with a bot |
| Replayability | 6 | Every land is new and there is much to find, but the first hour runs along the same line each time |
| Overall | 7 | Sound, handsome and now without a dead end known to us; not proven fun by anyone |

## What was checked (2026-12-24)

* Unit tests 1113/1113, type check and build; the built page loads every file and has no developer handle. Smoke test 16/16.
* The story, the Colosseum and the starting city: no file of theirs was changed, and the smoke test plays them. The sandbox
  leaves nothing in their saves.
* Worlds from before: three made with the published version and opened with this one, not one cell or thing changed.
* All 328 objects set down, used and taken up without an error; every window by keyboard, gamepad signals and touch; five
  screen sizes. On the two narrowest the clock touches the plaque's edge, as before.
* Speed at a quarter of the processor: drawing as before (3.7 to 6.6 ms), the game's logic two to three and a half times as much
  (0.5 to 2.2 ms, before 0.3 to 0.8, limit 3), the worst single frame 31.4 ms (limit 33). At full speed the logic takes a
  tenth of a millisecond.

## Known limits

* **No real person has played it.** Not a child, not a casual player, not one who came by the portfolio. The scores are the
  builder's own.
* Both simulated players are poor walkers. They find dead ends well and say nothing about joy or boredom.
* Beyond level 4 nobody has played in one go; levels 5 to 8 are checked by rules and by scenes set up for it.
* Not tried on a real phone, with a real gamepad or in an installed Windows build.
* The way from the third to the fourth fire is still the longest without a new sight.
* Water and heights still take whoever does not heed them.
* The last two dead ends each showed in a single world out of more than forty. Others as rare may be left.
* A chest that stands beyond the light but within reach is not counted by the plaque; the making window does count it.
