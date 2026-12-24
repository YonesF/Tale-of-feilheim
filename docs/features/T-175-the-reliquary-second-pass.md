# T-175: The interface, second pass

## Summary

- **Task:** T-175 · **Priority:** P0 (the owner's request, 2026-12-23) · **Decision:** D-144
- **Status:** done, not yet judged by the owner
- **Owning doc:** this file for the shapes, icons, motion and sounds added here; [T-174](T-174-the-reliquary.md) for the
  kit they belong to

The owner's four briefs asked for components that differ by shape and not only by colour, every icon redrawn, short and
purposeful motion with restrained sound, and a review of every screen by a demanding art director. Nothing about how the
game plays was to change, and nothing has: no number, key, order of focus or save.

## 1. A shape for each role

| Role | Shape | Used for |
| --- | --- | --- |
| The deed that leads | Crimson plate with claws at its corners | Begin, Learn, Resume, and whatever cannot be undone |
| An ordinary deed | Iron plate, cut corners | Back, Close, Join |
| A line in a menu | Slat with a round boss at its head and a point at its tail | Pause |
| A page | Tab, open towards what it shows | Settings, stats, stations, titles |
| One of a few | A sunken channel; the chosen one is a gilded plate in it | Display choices, hair, controls |
| On or off | A bolt that slides, with its word beside it | Switches |
| One of many things | A card with a bracket in each corner | Classes at the gong, capes, titles |
| A thing owned | A row on a plate of its rank | Armour, sets, wares |
| A place for a thing | A carved socket | Slots, relics, skills |
| A step | A small stud with an arrow | ◀ ▶ |
| Words you write | A field between two rods | Names, codes |

Each has its own idle, lit, pressed, chosen and dull painting (`scripts/art/ui-parts.ts`). Focus is still four corners
standing off the thing itself.

## 2. Icons

`scripts/art/icons/` is a small sculptor for icons. A shape is laid in a space of 24 units and lit from the upper left;
its material decides how it takes the light. The same drawing is cut at the size it is shown at:

| Sheet | Cell | Shown |
| --- | --- | --- |
| `item-icons.png` | 24 × 24 | Slots, wares, finds |
| `item-icons-large.png` | 48 × 48 | The thing pointed at in the bag |
| `item-icons-world.png` | 16 × 16 | In the hand and on the ground |
| `signs.png`, `signs-small.png` | 24 and 16 | Skills, relics, blessings, currencies, classes, medals, tools of the trade |

- All 530 items are redrawn. Rank shows in the work: a common blade is plain, a legendary one has a drawn guard, runes
  and a stone. No icon has a coloured ground, a glow or a frame of its own.
- The pieces of armour are the wanderer's own, painted finer by the figure sculptor's `zoom`.
- The old SVG seals, the 16 × 16 tool icons and the plain diamonds are no longer shown. `items.png` is still built.
- **Capes** were painted behind the coat and could not be seen. They now lie over the back, and the five kinds differ in
  cloth, cut and trim (`lookLayers()` in `src/game/systems/look.ts`).

## 3. The Colosseum's cards

The fronts still showed the foes as they were before T-172, some of them stretched to twice their pixels.
`scripts/film-cast.ts` now films every champion alone in the running game; the three small ones are sculpted larger
(`larger()` in `scripts/lib/figure.ts`). `scripts/bake-cards.mjs` prints from that, at one art pixel to a card's pixel.
**Run both again when a foe is redrawn.**

## 4. Motion

| What | How | Time |
| --- | --- | ---: |
| A window opens or closes | Fades. When closing it takes no input from the first frame | 130 ms |
| A page of a window turns | Fades in from 4 px below | 140 ms |
| A thing in a socket | Rises one cell under the pointer | 80 ms |
| Something is put in its place | Drops and settles | 190 ms |
| Something cannot be done | The thing itself shakes its head, twice | 210 ms |
| Souls | Swell when gained, sink when spent | — |

All of it is CSS over something that already works, so no press waits for it, and reduced motion turns all of it off.

## 5. Sound

One press has one voice. `src/scripts/sound.ts` ranks the interface's sounds, and within 90 ms a lesser one stays quiet:
moving, then choosing and closing, then opening, turning a page, a switch or a slider's notch, then what the press led
to (paid, worn, learnt, refused, turned to ash). `voiceMenus()` in `src/game/systems/feel.ts` gives every menu the same
sounds, so a new screen needs none of its own. Moving sounds only from keyboard and gamepad, never from the mouse.

## 6. What the review found and changed

- The bag on a phone laid the hotbar over the heading and the text beside it; the parts now stand under each other, and
  the close button is whole.
- The hero's part of the bag grew out of its frame on tablets.
- The creator's class tiles were cut on phones: the emblem now stands over the name.
- The scroll bar lay on the frame's rail; it has a lane of its own.
- Text fields of Play together were plain boxes.
- Pieces of a set were drawn at three quarters of their size and lost pixels.

## 7. Verification

Looked at in the running game at 1280 × 720 and 1920 × 1080, on a phone's sizes both ways and on a tablet, against the
same screens before. `npm test` 1026/1026, smoke 16/16, type check and build. A script pressed its way through the menus,
the bag and the shops, and heard one sound for each press.

Cost at a quarter of the processor's speed, in milliseconds (budget: update 3, render 6):

| Scene | Update before | after | Render before | after |
| --- | ---: | ---: | ---: | ---: |
| The town | 1.43 | 1.38 | 2.47 | 2.71 |
| The Broken Cloister (two runs) | 1.44 | 1.73, 1.41 | 4.39 | 5.16, 4.63 |
| The Guardian, phase two | 1.83 | 1.55 | 4.29 | 4.27 |
| The Silent Kingdom | 1.66 | 1.98 | 2.04 | 2.43 |
| Aldric, phase two | 1.68 | 1.53 | 2.18 | 2.17 |

The worst frame was 20 ms (budget 33). The differences are within the spread between two runs.

What smoke caught: a window of the title that fades is still in the page for 130 ms, so opening the same one at once put
two there. A new one now clears the fading one first.

Not yet seen or heard: the installed Windows game, a real phone, a controller in the hand, Firefox and Safari. The sounds
were checked by their number and pitch; nobody has listened to them.
