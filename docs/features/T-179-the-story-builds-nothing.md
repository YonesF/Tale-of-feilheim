# T-179 The story builds nothing

Decision: [D-148](../DECISION_LOG.md). Code: `src/game/game.ts`, `src/game/systems/equipment.ts`, `src/game/world/`.
Tests: `tests/story-unbuilt.test.ts`, `tests/equipment.test.ts`.

The owner, on 2026-12-25: "remove the build option from the East road and well, the building etc should only be available
in the Hearthwild, meaning you also have to remove the option to go down the well from the feilheim city. Nothing with
building should be in it".

## What left the story

| Gone | What is there now |
| --- | --- |
| Digging and setting down blocks on the East Road and under the city | The ground is fixed everywhere in the story |
| The way down the Well, and the Undercroft below it | The Well stands in the square as scenery: no prompt, no name, no door |
| The hotbar, the right mouse button, the wheel, F and 1–9 | Nothing happens on them. Left click strikes as before |
| The bag, crafting, the workbench, furnace and anvil | I (right stick on a gamepad) opens the [equipment screen](#the-equipment-screen) |
| Twigs, stones and ore to gather, and their experience | They stay as part of the painted land. No experience from digging |
| Picks and blocks on the shelves of the gate towns | Markets sell relics, smiths sell their works |
| The Undercroft and the Well on the world map, in travel and in the help | The map's inset shows the crypt and its road alone |
| `tile` messages in the online test | Nobody can change the ground for anybody |

The Hearthwild keeps all of it: digging, building, the hotbar, the bag and the workshop. Nothing in `src/game/hearth/`
was changed.

## The equipment screen

What the bag screen held about the wanderer, on a page of its own: the portrait, helm and cape, the souls, the skills and
the tree, four pieces of armour, the relics, and the pages Stats, Skills and Sets. A line along the foot names whatever is
pointed at or focused. It works with mouse, keyboard, touch and gamepad, and fits without scrolling from 390 × 844 to
1920 × 1080; on a phone held sideways (844 × 390) it scrolls a little.

## Saves

The save stays at version 3 and keeps its shape. An old journey's bag, gathered finds, edited ground and dropped items are
read, checked and written back as they were, though the story no longer shows them; a test holds this. Nothing is turned
into souls. Whoever stood in the Undercroft wakes in the city, as everybody does. Experience already earned stays.

## What stays in the code, and why

- `src/game/data/catalogue.ts` with `items-rare.ts` and `items-misc.ts`: the Hearthwild takes its icons from it.
- The actions `use`, `slotNext`, `slotPrev` and `hotbar` in the key layout: the Hearthwild uses them. The key editor marks
  them "Hearthwild".
- The painted sheets (`dig.png`, the item icons): the first holds the Well and the road's ground, the second the
  Hearthwild's things.
- `src/game/world/paint.ts`: it paints the East Road.

Removed, and recoverable from `5f033a3`: `systems/hand.ts`, `dig.ts`, `edits.ts`, `craft.ts`, `bag-ui.ts`, `bag-hero.ts`,
`world/undercroft.ts`, `world/well.ts`, and the tests that covered only them.

## Playing together

The room's `PROTOCOL` was raised to 2 (it is 3 since [T-180](T-180-playing-together.md)), so a game from before this change cannot join one from after it. Otherwise one of the two
could still dig where the other could not.

## Checked

Type check, 1067 unit tests, the build, smoke 16/16 and the online test 12/12 with four games. Played in the running game
with an old save: the Well offers nothing, no key or button changes the ground of the East Road, the towns' counters, the
map, the help and the equipment screen work by mouse, keyboard and gamepad, and the save keeps what it held. In the
Hearthwild a tile was dug and set down again with the mouse, and the hotbar and bag look as before.

The balance script's measurements were taken before and after the change, 4213 values of movement, fights, drops and
drawing: one differs, the city's list of things, where the Well is no longer a door. `npm run measure` itself stops at a
check of Aurelheim's foreground, on `5f033a3` just the same, so for this comparison that one check was skipped in two
throwaway copies.

Not tried: the installed Windows game, a real phone, a real controller.
