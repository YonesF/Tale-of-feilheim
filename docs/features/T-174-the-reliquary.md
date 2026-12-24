# T-174: The interface, remade

## Summary

- **Task:** T-174 · **Priority:** P0 (the owner's request, 2026-12-23) · **Decision:** D-143
- **Status:** done, not yet judged by the owner
- **Owning doc:** this file for how the interface is drawn; [UI and UX guidelines](../production/UI_UX_GUIDELINES.md) for
  what each screen holds and how it behaves

The owner's brief: one premium, dark, Gothic language for every screen, weathered metal and engraved borders with little
light, nothing that looks like a web page, and no change to how the game plays.

## 1. What must not change

What a button does, which keys reach it, the order of focus, what is saved, every number, and the time a foe or a blow
takes. No screen waits longer than it did: every animation here plays over something that already works.

## 2. The kit

Everything is put together from one set of drawn parts, `scripts/art/ui-kit.ts`, painted by `npm run art` with the relief
sculptor of the world's stonework (`scripts/art/relief.ts`), so the interface is lit from the same side as the scenery.
The parts are small PNGs in `src/generated/kit/`, named in `src/generated/kit.css` and used by `src/styles/kit.css`.

| Part | Used for |
| --- | --- |
| `panel`, `slim`, `steel`, `well` | The great bronze frame, the thin one, the steel one of notices, and a sunken field |
| `crest`, `rule`, `plaque`, `skull` | The horned ember over a window, the rule under a title, a name's plate, death |
| `btn-*`, `sign-*`, `tab*` | Buttons, round signs and tabs, each idle, lit, pressed and off |
| `slot-*`, `keycap*`, `keylet` | Sockets for items and skills, and keys as they look on a keyboard |
| `trough*`, `fills`, `boss*` | Bars and what fills them |
| `lamp-*`, `handle*`, `thumb*`, `pointer*`, `focus` | Switches, sliders, scroll bars, the cursor and the mark of focus |

**A frame is a nine-slice.** `border: 0 solid transparent; border-image: var(--kit-x) … fill / … / 0 stretch`. A bar whose
fill is a share of its length gets a real transparent border as wide as the trough's ends, so 100 % is the inner length.

**One cell is `--kc`:** 2 px, 3 px from 1700 × 900 and 4 px from 2400 × 1300. The type grows with it. A window of words is
laid out for the first step and zoomed as one piece (`--step`, at the end of `tokens.css`), so its small print grows too.
Inside such a window a `cq` length is zoomed as well: divide a share of the frame by `--inz`.

## 3. The typeface

Titles, names and buttons are set in **Oathstone**, a black-letter-touched pixel face of this project's own. Its letters
are drawn as rows of cells in `scripts/art/typeface.ts` and packed to WOFF2 by `scripts/lib/font.ts`, without a new
package. It has 16 cells to an em: set it at 16, 32, 48 or 64 px. Text for reading stays in Pixel Operator.

## 4. States

| State | How it is told, never by colour alone |
| --- | --- |
| Leads | Crimson plate with a star |
| Under the mouse | The plate is lit |
| In focus | Four bronze corners stand off the button, or off a slider's whole row. They are set out with the border image's outset, so they never make a window scroll |
| Pressed | The plate sinks by a cell |
| Chosen | Gilded plate, and `aria-checked` or `aria-selected` |
| Off | A dull plate without rivets, dim words |
| Destroys something | Crimson, and asked again first |

## 5. Screens

- **HUD:** one plate at the top left holds the place, hearts, souls and the way to the next level. It steps back while
  somebody speaks. Souls flash when gained, hearts beat when few are left, and a slot flares as its skill returns.
- **Champions:** a long bar under the ground with the name over it, split into name and title. A notch and a skull stand
  where the fight will turn, read from the same number the fight reads. The key tips go up out of the way.
- **Bag:** crafting, the wanderer, stats and the inventory on one screen. The item pointed at is shown large. A piece of
  armour says what would change if it were worn.
- **The Cloakwright** shows each cape on the wanderer. **Counters** give each ware a socket and a price.
- **Speech** stands at the head of the picture with the speaker's face and name.
- **Title cards** are calm for a place, gilded under a crest for a victory and red under a skull for a death.
- **Reduced motion:** a title card stands still for as long as it would have been readable. Until now it was gone at once.
- **Touch** buttons are the same plates, large enough for a thumb.
- **The map** keeps its parchment; its names moved off the peaks they lay on.

## 6. Icons

Of the 530 item icons, the weakest templates are drawn anew: sword, axe, spear, wand, key, chain, soul shard, greaves and
block. They have a broader silhouette and a clear lit edge. Basalt and obsidian were too dark to tell from a socket and
have wider ramps. The other templates stayed.

## 7. Verification

Looked at in the running game at 1280 × 720, 1920 × 1080, 2560 × 1440, 1024 × 768, and phone sizes both ways: every
screen, bar and message, with mouse, keyboard, gamepad and touch states. `npm test` 1025/1025, smoke 16/16, type check
and build.

Cost at a quarter of the processor's speed, in milliseconds (budget: update 3, render 6):

| Scene | Update before | after | Render before | after |
| --- | ---: | ---: | ---: | ---: |
| The town | 1.41 | 1.43 | 2.95 | 2.47 |
| The Broken Cloister | 1.63 | 1.44 | 5.15 | 4.39 |
| The Guardian, phase two | 1.80 | 1.83 | 4.77 | 4.29 |
| The Silent Kingdom | 1.88 | 1.66 | 2.36 | 2.04 |
| Aldric, phase two | 1.58 | 1.68 | 2.37 | 2.18 |

The computer was busier for the second set, so both versions were also run in turn, twice each, in two scenes: 68 frames
dropped with the old interface and 56 with the new, and the same cost per frame within the spread.

What smoke caught and why: windows open with a slide of 6 px (it was 12), so that a tall one never starts outside the
screen; the corners of focus no longer count as something to scroll to; and the smoke test knows a slider's mark is on
its row.

Not yet seen: the installed Windows game, a real phone, a controller in the hand, Firefox and Safari.
