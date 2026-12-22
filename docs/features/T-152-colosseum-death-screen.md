# The Colosseum's death screen

- **Task:** T-152 · **Decision:** D-129 · **Status:** `[IMPLEMENTED]` 2026-12-18 · `[VALIDATE]` the lines and the timing: no person has fallen to them yet

The owner asked for a screen when you die in the Colosseum, with a message of its own for each boss ("You got eaten by ......").
Elsewhere a death still shows the ember's title card.

## What you see

| When | What |
| --- | --- |
| The blow | One warm flash, and the sand sinks into a dark red veil |
| 0.15 s | **YOU DIED**, growing into place |
| 0.75 s | The champion's own line |
| 1.15 s | The ring and the bout, and the cards the house takes back |
| 1.2 s | The hint bar offers to rise: Space / E, A / Y on a gamepad, the Jump pad on touch. A key pressed earlier is ignored, so the keys of the fight cannot skip it unread |
| 5 s | You rise at the gate by yourself, whole |

- **With others** (T-143): who falls while the company fights on sees a light veil high up, the same line, and "Your company fights on · You rise if they win". A win lifts it. When all have fallen it becomes the full screen and holds 5 s from then.
- Esc still opens the pause menu over it. Alone, the pause stops its clock; online the world goes on, as it did.
- When the run ends, 17 skeletons in occupied seats take turns pelting the sand with tomatoes. The first splat lands before the Rise prompt. Pulp and seeds remain until the defeat screen clears. A party member waiting for others does not trigger the volley.
- Two low boos and two scattered yells follow individual throws on the effects channel. Rising early fades them out. The music level stays unchanged.
- Reduced motion skips the throws, their calls and the flash, and the lines appear at once.
- The pause menu's song plays under it (T-154), and the ring's comes back as you rise.
- The numbers are `COLOSSEUM.fallen` (`hold` 5, `early` 1.2) in `data/colosseum.ts`.

## The lines

`death` on each bout in `src/game/data/colosseum.ts`. Each is written from what the champion does in its own code (T-151). Poison and fire never take the last heart, so no line blames them; the pit can land the last blow, so a line belongs to the bout and not to one attack. At most 70 characters. The owner may reword any of them there.

| Bout | Champion | Line |
| ---: | --- | --- |
| 1 | The Cellar Ghoul | You were held fast and kept for winter by the Cellar Ghoul. |
| 2 | The Hollow Hart | You were trampled by the herd that died with the Hollow Hart. |
| 3 | The Knife Behind You | You never saw the Knife Behind You. |
| 4 | The Ninth King’s Lantern | You found no gap in the vigil of the Ninth King’s Lantern. |
| 5 | The Moor King | You were crowned with grave lights by the Moor King. |
| 6 | The Headsman | The Headsman’s cleaver came back. You did not. |
| 7 | The Widow of Rime | You were frozen stiff by the Widow of Rime. |
| 8 | The Forgotten Guardian | You were put to the sword by the Forgotten Guardian. |
| 9 | The Bone Colossus | You were crushed in the Bone Colossus’s ribs. |
| 10 | The Briar Maw | You were eaten by the Briar Maw. Its tongue fetched you. |
| 11 | The Cinder Wyrm | You were taken from below by the Cinder Wyrm. The ash cracked first. |
| 12 | Maera, Last Cantor | You were rung home by Maera. The drowned made room. |
| 13 | The Eyeless Sun | You looked at the Eyeless Sun. It looked back. |
| 14 | The Drowned Bride | You caught the Drowned Bride’s bouquet. You were next. |
| 15 | The Gallows King | You were hanged by the Gallows King. The crowd went quiet. |
| 16 | Sorenna, Keeper of the Sky | You were cut down by Sorenna’s crescent. Her eyes never opened. |
| 17 | The Choir of Glass | You were sung to death by the Choir of Glass. The hymn goes on. |
| 18 | The Marrow Queen | You were fed to the orchard by the Marrow Queen. |
| 19 | The Devoured God | You were swallowed by the Devoured God, like the sun before you. |
| 20 | The Screaming Cricket | You were stamped flat by the Screaming Cricket. |
| 21 | The Widow of Hooks | You were reeled in by the Widow of Hooks. She wears your face now. |
| 22 | The Maggot Bishop | You joined the Maggot Bishop’s congregation. |
| 23 | The Lord of Flies | You were softened by the Lord of Flies. Then he drank. |
| 24 | The Thousand-Legged King | You were run down by the Thousand-Legged King. |
| 25 | King Aldric | King Aldric told you to kneel. You knelt. |

## Code

`systems/colosseum.ts` `fallenText()` (the words, no DOM); `systems/ui.ts` `showFallen()`, `hideFallen()` and `.g-fallen` after the HUD, so the hint bar, the panels and the touch pads stay over it; `game.css`; `game.ts`: `fall()` from the combat host's death hook when the bout is in its intro or fight, `showFallen()`, `mayRise()`, `rise()`, and the respawn clock in `update`. The champion leaves the sand as before, under the flash.

## Checks

- `tests/tomatoes.test.ts` checks seat selection, landing bounds and timing. `world/tomatoes.ts` samples the local defeat clock, with no damage, collision or network messages.
- `tests/colosseum.test.ts`: every line names its champion, fits, and is said once; the screen's words alone, with cards, and waiting.
- `npm run smoke` step 16: a fall to the Briar Maw, its line, a key pressed at once ignored, up by Space, the sand cleared.
- `npm run online-smoke` step 10: the waiting screen for the fallen, gone with the win; both fallen see the king's line.
- In the running game, headless and silent: a fall to each of the 25 at 1280 × 720, and at 765 × 374 and 1920 × 1080; the first two seconds sampled with and without reduced motion.

Not checked: a person reading them, a real touch device or controller, a screen reader.
