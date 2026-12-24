# T-177 The first hour: the Hearthwild made easy to understand

Decision: [D-146](../DECISION_LOG.md). Builds on [T-176](T-176-the-hearthwild.md). Code: `src/game/hearth/`. Tests:
`tests/hearth-first.test.ts`, `tests/hearth-world.test.ts`.

The owner, on 2026-12-24: the sandbox is decent, but too confusing. Too much happens, too many things ask for attention,
and one does not know what to do. A 12-year-old should be able to start and have fun at once; an experienced player should
find depth for hours. Not by more text, tutorials or menus. The owner also reported that **opening a barrel froze the game**.

## The frozen barrel

Barrels and crates made with the land had no contents list. The window that shows a chest failed on that, after it had
already taken the keys and the pointer, so nothing answered any more.

* `world.ts`: whatever has room for things gets an empty list when it is made; worlds saved before are mended on loading.
* Barrels and crates in ruins now hold something (`kegs()` in `gen/land.ts`).
* `game.ts` `safely()` and `ui/panels.ts` `open()`: a window that fails gives the keys back and closes. One fault can no
  longer lock the game.

The check of T-176 that "opened every object" had filled each container itself first, so it could not see this. That was a
fault of the check, and it is why the new test opens what the land itself makes.

## What was wrong

Measured on the first screen of a new world, before: 16 separate parts and 49 words on the glass; eleven messages in the
first day; 33 aims to choose from; every system of the game open from the first minute. The one thing that mattered, the
fire, looked like one object among many.

## What it is now

**One rule: the game asks for one thing at a time, points at it in the world, and shows a part of itself when that part
first has a use.**

| Question of a newcomer | The answer in the game |
| --- | --- |
| What do I do? | One plaque with a picture and two or three words ("Chop wood 3/10"). A small flame flies ahead and waits at the very tree, stone or bench |
| How? | The key to press, drawn over the place, until it has been done; gone afterwards. Shown as it is bound, and for pad and thumbs too |
| Why? | The Hearth asks for it itself, with pictures over the fire. Each handful fed pushes the light outward, there and then |
| What can I do? | Tools find themselves: aim at a tree and the axe is out. "For you" shows up to eight things worth making, not 599 |
| How far am I? | The fire has nine levels. When it grows, one card shows what is new, in pictures |
| What comes next? | The plaque goes on by itself, from the first ember to naming the land: 19 steps on one line |

### Simplified, joined or put off

* **The aims**: one line of 19 instead of a list of 33. What is only worth trying (18) stands in the Book and waits for the
  level it needs.
* **The Hearth** grows from what is laid into it, in part or whole, not from a list in a window. The first one asks for wood,
  then for stone, one after the other.
* **A house in one click**: "Small house" and "Market stand" are made ready at the workbench, slide to the nearest place that
  will do, and rise piece by piece. They are made of ordinary blocks, so they can be changed and taken down like any other,
  and they show by example what a room and a shop are.
* **Parts of the glass and windows** (`rules/unfold.ts`): bag, making, building, day, season, ember, purse, letters and
  Tides come one after another. Looking for one early opens it: nothing is ever refused for being early.
* **The first days are calm**: no happenings on day 1, no Blank Tide, letters or echoes before level 3.
* **Making and building**: large cards of what is worth making; groups, search and stars come once more than 26 recipes are known.
* **A new world** is a name and "Begin". Seed and mode are behind "Options" ("Choose more" until [T-178](T-178-the-hearthwild-looked-at-again.md)).

### Kinder to clumsy hands

* A held click no longer digs on into one's own house, nor through the ground under a workbench.
* In a hole one can push off the walls and climb out; digging never traps anybody.
* What does not fit under the pointer goes to the nearest place that will do.
* In a chest or shelf one click carries a heap across.
* What comes loose near the hand flies to it, through rock if need be. Before, ore could fall into a sealed pocket, and the
  flame then pointed at a wall.
* Whoever is down a hole or far out and gets nowhere for half a minute (ten seconds, deep down) is offered "Back to the
  fire", one button under the plaque. It is in the pause menu too, up to the fourth level.
* Trees, stones, copper and clay always lie near the start, and sealed ruins do not.

### What was kept for the experienced

Nothing was taken out of the game: 19 rooms, 12 neighbours, the machines, the locks, the strata and the keepers are all
there, and come up as the fire grows. **Worlds from before keep everything open** (`path` 0) and their land as it was; what
their fires had reached stays reached.

## How it is built

| Part | File |
| --- | --- |
| What the hands can do next, taken apart from the aim by the same tables the world is made of | `rules/next.ts` |
| What is there to be seen yet | `rules/unfold.ts` |
| Feeding and growing the fire | `rules/fire.ts` |
| Which tool the hand takes | `rules/tools.ts` |
| What is worth making | `rules/worth.ts` |
| Where the flame flies, what is taught and when | `guide.ts`, `render/spark.ts` |
| Ready-made houses | `data/kits.ts`, `raising.ts` |

Because the steps are read off the tables, the plaque cannot ask for what does not work. `tests/hearth-first.test.ts`
lets somebody without a will of their own do exactly what it says, from an empty world to naming the land. Writing it found
three aims that led nowhere (memory splinters, cut stones and what only a keeper carries); they lead somewhere now.

## What was checked (2026-12-24)

| Check | Result |
| --- | --- |
| The glass at the start of a new world, before and after | words 49 → 11, separate parts 16 → 2 |
| After the first fire; on later days | words 54 → 16, parts 19 → 4; words 36–40 → 11–18, parts 17 → 8 or 9 |
| Messages on day 1 | 11 → 1 |
| A script that sees only the plaque, the flame and the key shown, and plays with real keys and mouse in fresh worlds | reached level 3 in 12 of 12 worlds, after 2 to 5 minutes, in four of them with the help of "Back to the fire"; the first growth of the fire after 19–37 s, the workbench after 25–35 s, the house after 35–107 s |
| House, market, first customers, sleep, day 2, by script in two worlds | runs through, no error |
| Every kind of object (328) touched, opened and taken down, without helping it along | no error |
| Worlds packed with the published version and opened with this one (3) | not one cell changed; everything open; 240 barrels and crates without a list before, none now |
| Phone upright and on its side (360 to 844 px), 1280×720; keyboard, simulated pad, simulated touch | no part lies over another but the day beside its button on a phone upright; all steps can be done |
| Unit tests (all 100 files) | 1099 of 1099, 11 of them new |
| `npm run smoke` | 16 of 16 |
| Type check and build | clean; the sandbox's file is 753 kB, not loaded at the title; the built version starts a new world, no missing file |
| Speed at 4× CPU slowdown, measured alone | beside the published version, in turns on the same machine, twice each: picture 3.6–6.6 ms on average against 4.0–7.4 ms; update in steady play 0.6 ms, as before. The machine was slower that day than when T-176 was measured |

## Known limits

* **No newcomer has tried it yet.** A script that follows the flame shows that the way can be walked, not that it is fun, nor
  that a child understands the pictures. Watching one play for ten minutes without helping is the next real test.
* From level 4 on, the line of aims is proven on paper (the test) and in parts, not played through in one go.
* Not tried on a real phone, a real gamepad or in the installed Windows game.
