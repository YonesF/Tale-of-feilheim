# UI and UX guidelines

Single source of truth for the interface: layout, typography, components, input prompts, menus and accessibility.
Visual rules for the world: [ART_DIRECTION.md](ART_DIRECTION.md).
How every part is drawn since T-174: [the interface, remade](../features/T-174-the-reliquary.md).

## Today `[IMPLEMENTED]`

### Main menu (T-047, D-037)

The title screen's menu, in `index.html`, `src/main.ts` and `src/game/systems/title.ts`:

| Item | Shown | Does |
| --- | --- | --- |
| Continue | A journey is stored, or one was played this visit | Plays it. A line under it names the class, souls, relics and the day it was saved |
| New game | Always (it leads when there is no journey) | Opens the creator. Over a journey it asks first; Begin backs the old journey up, then starts anew |
| Settings | Always | The pause menu's Settings (volumes, screen shake, reduced motion), under the game's name |
| Watch the opening | Always | Plays the opening film over the title (T-082), then returns to the menu with focus on this item. It does not start a game, and it counts the film as seen |
| Credits | Always | The game's maker, the fonts and their licences, the opening film's works by others (T-082), and a link to `licenses/`. Its panel is wider than the others (1,060 px), so the list fits without scrolling at 1280 × 720 and up |

The leading item is `[data-start]` and has focus. Settings, Credits and the New game question open in the game's
panel frame over the title, with the menu inert behind them; Esc, gamepad `B` and Back close them and return focus.
The arrows and the d-pad walk the menu, Enter and `A` choose, and `Menu` presses the leading item. Save slots wait
for M2. Feature criteria and checks: [T-047](../features/T-047-main-menu.md).

### The opening film (T-082, D-060) `[IMPLEMENTED]`

"The Fall of the Golden Crown" plays once, between the creator's Begin and the first frame of a new adventure, and
from the title's "Watch the opening" (`src/game/systems/opening.ts`). It is letterboxed on the stage's black at any
window size. Its captions are the game's own: Alegreya Sans 700 in cream with a dark outline, centred low on the
picture, 4.8 % of its height and never under 14 px, at most two lines (on by default; C or the Captions button, kept in
`yf:opening`; a film that starts without sound shows them whatever C last chose). A line the film shows as its own
burned-in title (a cue whose identifier ends in `:title`, as "Aurelheim.") is never captioned over the picture; the
text mode shows it. A small control bar in the HUD's
plate style (Pause or Play, Mute, Captions, Skip, and the keys for the device used last) shows at the top right of the
picture a second in, on any input, and hides after 2.5 s without one. Esc, gamepad `B` or Skip skip; Space, P or
Enter on the film, gamepad `Menu`, and media keys or the system's media controls pause into "Paused" with Resume
focused; leaving the window or tab pauses, and only the player resumes. M mutes this viewing only. With reduced
motion, or when the browser will not start the film, a "Watch the opening" or "Skip" choice comes first. When the film
cannot play, its words carry on over the dimmed poster on the captions' own timings. On a screen taller than wide the
control bar sits in the black band above the picture, not on its top edge, so it never covers the film's title. The
real film is in place (2026-12-14); with sound on, on real hardware, in Safari and Firefox and on a real phone it is
`[VALIDATE]`. Feature doc: [T-082](../features/T-082-opening-film.md).

### Create your wanderer (T-098, D-076)

The title's New game opens `src/game/systems/creator.ts` on a fresh adventure. Choose Blade, Wind, Ember or
Bulwark from a row of four tiles, each with its pixel glyph; the caption beside the preview gives the class's story,
its small stat lean and its skill. Then hair style and colour, skin tone, face, the class helm and a cape. The
enlarged pixel preview uses the same recoloured hero layers as play. A helm covers hair and face; their choices
are kept when it is toggled. The Cape choice offers "No cape" and every cape bought at the Cloakwright's stall; the
others show a padlock and their price and stay locked (T-046).

[The moon chapel](../features/T-098-moon-chapel.md) opens with the helm off. Offer a name, eyes and outfit
dye independently of class. Random look and Undo affect appearance only. Keep the live preview visible
during customization with a sticky miniature on narrow screens. Show all choices together at 1280 × 720.
Keep Back and Begin journey reachable while scrolling. Back, Escape and gamepad B leave without saving.

### The Cloakwright's stall (T-046, D-038)

A stall at the east end of the Smith's row in Feilheim. Its panel (`src/game/systems/wardrobe.ts`) shows the
wanderer, the souls carried and one row per cape, each saying what pressing it does: Wear, Take off, "Buy and wear ·
30 souls", or the price alone when it is too dear. A cape too dear stays focusable so its price can be read, but is
`aria-disabled`; pressing it names the shortfall. Moving over a cape previews it. A purchase is one press, with no
confirmation: souls are the only cost and a cape is kept for good. On a phone the rows wrap. Feature criteria and
checks: [T-046](../features/T-046-capes.md).

### Inventory and equipment (T-101, D-079)

- Keep the [four armor sockets](../features/T-107-armor.md) below the character.
  Sets previews all classes without changing the hero. Enable whole-set swaps only when all four pieces are owned.
  Show rarity by text and color, display penalties alongside bonuses and confirm soul purchases.

- Keep the bag sharp. Blur and desaturate only the frozen viewport. Reduced motion skips
  the transition. Keep the inventory music running across redraws until panel close (T-102, D-080).

- [The bag screen](../features/T-101-inventory.md) groups crafting, the character, statistics and inventory in
  wood and bronze panels. At compact sizes use the sticky navigation to reach each section.
- Keep the nine hotbar slots separate from the discard button. Use a gold outline for the held slot
  and orange for the item being moved. Empty bag cells return a selected hotbar item to storage.
  Point at an item and press a bound hotbar key to assign it. Confirm before discarding one unit.
- Use the live character layers, modifiers and skills. The two gauges show health and level progress.
- **Crafting:** a tab per place (by hand, workbench, furnace, anvil; a station not near is greyed, an ember dot marks
  a tab with something that can be made now), recipes as an icon grid (greyed when they cannot be made), and the
  chosen recipe: its icon, name and note, each need with have/need in green or red, and a Craft button. It opens on
  the station stood by.
- The HUD hotbar hides while any panel is open.

### The skill tree (T-076, D-058)

- T-078 and T-092 through T-094 give each branch a painted shrine and visible labels for all 40 skills. Each candle counts one owned skill including the free root.

- One window, nothing to scroll at 1280 × 720 and up (`renderTree()` in `src/game/systems/tree-ui.ts`, styles under
  `.g-tree` and `.g-tnode` in `src/game/game.css`), in the bag's pixel style: bevelled node slots on dark wells,
  Jersey 10 titles, Pixel Operator text. Its words come from `src/content/strings.ts`.
- On smaller frames, use the branch shortcuts above the scrolling board. The details stay beside it
  or below on narrow screens. Page Up and Page Down scroll long descriptions. Touch selects a skill
  without spending points. Learn, Rank up and Take back appear in the details when available.
- Opened by P, LS on a pad, or Skills in the pause menu (the way in on touch); closed by the same key, Esc, B or Menu.
- Four branch columns (Blade, Wind, Ember, Bulwark) with 2-px connectors lit in the branch colour, the hybrids in a row
  under them, an info pane on the right (name, kind, rank, cost, now and next, a breakpoint line, what it needs), and
  the foot: the controls for the device used last, the respec ("Respec: at a shrine" away from one) and Close.
- A state is never told by colour alone: a lock glyph on a locked node, a sealed tablet with a "?" on a node not
  built yet (none since T-077), a dimmed glyph on one you can't afford yet, filled or hollow rank pips, a painted NEW tag and
  an ember edge on a rank learned this visit, a painted "1" or "2" tab on a slotted skill or ability (T-077). Each node's `aria-label` names its
  state in words. Text is 14 px or more; anything smaller inside a node is painted, never set in the font.
- Focus is an ember outline outside the slot and shows on every state. ↑ ↓ walk the DOM order (a branch top to bottom,
  then the next, the hybrids, the foot); ← → step to the nearest node beside; Q/E or LB/RB jump between branches;
  hovering a node focuses it. Enter, A or a click learns the next rank while one can be learned, then takes back every
  rank learned this visit; `1` / X or `2` / Y, or the info pane's "Set as slot 1 / 2", put a learned skill or ability in that slot (one in the
  other slot trades places; the class skill never leaves slot 1 empty). The head shows both slots' chips ("2 —" while
  slot 2 is empty). The respec asks for
  a second press. While the tree is open, achievement toasts come in at the bottom left, clear of its buttons.
- The HUD pip reads "+1 · P" ("· LS" on a pad, "+1" on touch) while points wait; the first level ever reads
  "Skill point! Press P".

### The class skill (T-048, D-039)

- **Ability slots (`.g-skill` in `.g-dock`, T-141):** centred along the bottom in every area, with the hotbar beside
  them where it shows; interaction hints and boss bars sit above. Each holds the 12 × 12 icon at 3×, its key on the
  device used last (`R`, or `LB` on a gamepad; none on touch), and a shade that drains from the top over the
  5 s cooldown. Its `aria-label` reads "Rising Arc ready (R)" or "Rising Arc recharging".
- **Slot 2 (T-077):** a second chip after the first (`.g-skill[data-slot="2"]`), the same shape, with `Q` (`RB` on a
  gamepad); while empty it keeps its place and its key. Each chip drains over its own skill's or ability's cooldown.
- **Touch:** the touch buttons stand in for the slots. A Skill pad named after the skill (Arc, Step, Bolt, Bash) sits left of Strike; it dims while the skill
  recharges. The actions are a 3 × 2 grid; below 420 px wide the pads shrink so the walk pad and the actions fit.
  Slot 2's pad, named after what it holds (Gyre, Shade, Pillar, Bell, or a class skill), takes the free top-left cell
  above Skill and is hidden while slot 2 is empty (T-077).
- **Prompts:** the Controls lists have a row for the skill (`R`, `LB`, Skill) and one for slot 2 (`Q`, `RB`, the button above
  Skill; T-077), and the fight tips end with the skill. RB casts slot 2, so the pad's dash reads "B or RT". Since
  T-055 they also list the hand: strike with left click, use the held item (the right mouse button or F; LT aimed with the right stick), choose a
  hotbar slot (1–9 or the wheel; the D-pad's ↑ and ↓) and the bag (I; a press of the right stick) (D-048).
- **The hotbar** (T-055): nine slots centred along the bottom, each with its key number, the item's icon and its count;
  the slot in hand has a gold edge. It shows in an editable area or once something is carried, and is hidden on touch
  for now (TD-041).
- **Creator:** the class caption names its skill.

Existing saves enter play directly, including saves from before appearance choices existed. The start route
only reads storage; migrations, corrupted-save backups and newer-save protection remain in `SaveManager`.
The look is saved through the existing optional `character.look`, and survives reload. If storage cannot write,
the chosen look is kept for this visit. Feature criteria and checks: [T-045](../features/T-045-character-creator.md).

### The world map (T-091, D-068) `[IMPLEMENTED]`

- M, the map button or the gamepad's View opens one screen, nothing to scroll: a parchment map of the world painted
  in the game's pixel style, the places as pixel-icon markers (where you wake, town, service, rest point, boss, way
  down, portal, landmark), names lettered on the map, haze marked "Unexplored" over regions not yet reached, a
  pulsing "You" marker, and a ring on the next step.
- The side card (under the map on a phone held upright) opens on where you are; hover or focus names a marker, and a
  click, Enter or A fills the card, with **Travel here** where fast travel goes. A legend and "Places found" sit under
  it, and "Return to the title screen" stays.
- The wheel, + and −, drag and pinch zoom and pan (the whole map to 4×); markers keep their size, and ones too close
  fold into one with a "+n" badge until zoomed. Arrow keys step to the nearest marker; the d-pad walks the markers west
  to east. [Feature doc](../features/T-091-world-map.md).

### Layout (`GameUI` in `src/game/systems/ui.ts`)

| Element | Where | Content |
| --- | --- | --- |
| Area name | Top left | Kicker ("Adventure Mode", portfolio heritage) and the area name |
| Buttons | Top right | Map (M), help (H), Menu (Esc; label hidden on narrow screens `≤ 760 px`) |
| HUD | Top left, under the area name | Hearts (a ward heart in pale gold), the class skill's chip (where foes are), soul count, relic icons, boss bar |
| Minimap | Top, outdoor areas only | A track with landmarks and the player marker |
| Title card | Centre | Area and region names, story beats, relic names |
| Hint bar | Bottom | The interaction prompt ("Talk", "Open", "Rest"), one-time control tips |
| Dialogue box | Bottom, framed | Speaker, line, a "next" marker |
| Panel | Centre, gold frame | Content, map, help, pause menu (Resume, Settings, Controls, Return to title); content scrolls inside the frame while the last top-level action row stays visible as a fixed footer (D-033); pauses the game |
| Touch controls | Bottom corners, on coarse pointers | Left and right; interact, dash, the class skill, strike, jump |
| Toasts | Corner (`[data-toasts]` in `index.html`) | "Achievement unlocked"; renders above the game (`--z-toast: 150`) with pass-through clicks/taps (`pointer-events: none`) |

### Typography

| Use | Font | Token |
| --- | --- | --- |
| Display, titles, buttons | Oathstone, this project's own pixel face since T-174 (D-143): 16, 24, 32, 48 or 64 px | `--font-display` |
| Labels, HUD | Pixel Operator (pixel; 400 and 700) | `--font-pixel` |
| Reading text (dialogue, panels) | Pixel Operator too, since T-070 (D-055); Alegreya Sans still ships for the credits but is unused | `--font-body` |

The sizes are tokens in `src/styles/tokens.css` (`--fs-label` 14 px, `--fs-meta` 15 px, `--fs-h2` clamped 44–64 px,
and others).

The title shows the living scene of [T-167](../features/T-167-the-vigil.md) behind the menu; reduced motion holds it on
one still frame, and a painted dusk is the backdrop if that scene fails. The menu is a carved stone with one course per
item, laid out in the scene's own pixel (`--dot`). New game or Continue leads in crimson and bronze. A hovered or
focused course lights up, and a bronze blade beside it marks focus. The logo is art; the heading keeps its HTML text.

### Components

- **Frames, slots, bars, tabs, keys:** the kit in `src/styles/kit.css` (T-174), one nine-slice each. A new screen takes
  its parts from there and never draws a box of its own in CSS. `--kc` is the size of one cell.
- **Panel footer (D-033):** `GameUI.openPanel()` moves a panel's last top-level action row
  (`:scope > .g-actions:last-child`) out of `.g-panel-body` into `.g-panel-foot`, keeping it visible outside the scroll
  area (`grid-template-rows: minmax(0, 1fr) auto`). Nested `.g-actions` rows (such as inside a quest's `<details>`) and
  earlier top-level `.g-actions` rows (such as Contact's first button row) remain inside the scrolling body.
- **Menu components (`src/game/systems/widgets.ts`):** reusable DOM helpers built in T-009 (D-034) — vertical list,
  range slider, switch, radio choice group, tabs, and keyboard focus navigation (`moveFocus()`, `stepControl()`,
  `stepTabs()`). Driven by a gamepad through `GameUI.padNav()` (T-010, D-035); a grid component waits for M2's
  inventory (TD-010).
- **Pause menu (`src/game/systems/pause.ts`):** three views — main list (`Resume`, `Settings`, `Controls`, `Return to
  title`), `Settings` (`Sound` and `Display` tabs), and `Controls` — rendered inside `GameUI`'s panel via
  `replacePanel()`.
- **Buttons** ([their states](../features/T-174-the-reliquary.md#4-states)): `btn`, with the modifiers `btn--sm`, `btn--icon`, `btn--primary`, `btn--ghost` and `btn--ember`.
- **A shape for each role** ([the table](../features/T-175-the-reliquary-second-pass.md#1-a-shape-for-each-role), T-175):
  pick the part by what the control does. Two controls that do different things do not share a plate.
- **Icons:** items through `itemIcon` sheets, everything else through `signIcon()` (`src/game/systems/signs.ts`, T-175). The
  one-colour sprite (`src/generated/ui-icons.ts`, injected by `src/main.ts`) is for small marks inside buttons.
- **Sound and motion** ([timings and ranks](../features/T-175-the-reliquary-second-pass.md#4-motion)): `voiceMenus()` gives a menu
  its sounds. For what a press led to, call `sfx()` once; for what cannot be done, `refuse(element)`. Nothing may wait
  for an animation.

### Behaviour

- Panels, the map, help and the pause menu **pause the game**. Esc closes a content, map or help panel, or opens the
  pause menu when no panel is open (except during the portal transition or King Aldric's defeat sequence); the Menu
  button opens the pause menu even over a dialogue (resuming returns to the same dialogue). Inside the pause menu, Esc
  steps back from Settings and Controls, and resumes from the main list. The close button or clicking the backdrop
  closes panels; M and H toggle their own panel. Held Esc, M and H keys (`e.repeat`) are ignored so panels and the pause
  menu do not flicker.
- Touch pads (`.g-touch`) hide while a panel is open (`.g-panel:not([hidden]) ~ .g-touch { display: none; }`),
  `GameUI.openPanel()` cancels any held touch pad (`pointercancel`) so pressed states clear immediately, and a
  `touchend` listener on `.g-touch` prevents a touch that starts on a pad from clicking the panel that opens under the
  finger (D-033).
- Focus is trapped inside the game (`trapFocus()`). `.g-panel-body` carries `tabindex="0"` so keyboard users can Tab
  into it (showing a `:focus-visible` ring, without a ring on mouse click) and scroll with `Space`,
  `ArrowUp`/`ArrowDown`, `PageUp`/`PageDown`, `Home` and `End`; `Enter` and `Space` toggle a quest's `<summary>` from
  the keyboard (TD-031 paid in T-009). In menu views (`widgets.ts`), `ArrowUp`/`ArrowDown` walk controls and
  `ArrowLeft`/`ArrowRight` change sliders, switches, radio choices and tabs; sliders also take `Home`, `End`, `PageUp`
  and `PageDown`. Chosen tabs, chosen radio options and switches that are on also show the focus ring from the keyboard
  as well as from a gamepad (T-010). Every button has an
  `aria-label`, sliders expose `aria-valuetext`, switches use `role="switch"` / `aria-checked`, choices use
  `role="radiogroup"` / `role="radio"`, and tabs use `role="tablist"` / `role="tab"`.
- **Gamepad (`src/game/engine/gamepad.ts`, `GameUI.padNav()`, D-035):** standard-mapping pads play (`X` strike, `A`
  jump, `B`/`RB`/`RT` dash, `Y` interact, left stick or d-pad walk, `View` map, `Menu` pause — over a dialogue too — or
  close an open panel) and work every menu (`A` choose, `B` acts as `Esc` — steps back from Settings/Controls, closes
  panels, ends dialogue — `LB`/`RB` switch tabs, d-pad or left stick moves focus with auto-repeat, `◀ ▶` change the
  focused control in menu views, right stick scrolls `.g-panel-body`). Disconnecting the last pad while it is in use
  pauses the game. While a gamepad was used last, `Input.usingPad` toggles `<html data-pad>` so focus rings stay
  visible on script-driven focus moves even after a mouse click (where Chrome hides `:focus-visible` until a key is
  pressed), and prompts (hint bar, one-time tips, Controls/Help, the three control-teaching lines, and the round `Y`
  prompt image over interactables) name the pad's Xbox buttons (`src/game/systems/prompts.ts`).
- Tips appear once per session and hide when the move has been used (R-X3).
- Reduced motion: respects `prefers-reduced-motion` by default and can be overridden live in Settings (`System`, `On`,
  `Off`, via `data-motion` on `<html>`). Screen shake is suppressed whenever Screen shake is off or motion is reduced,
  checked live every frame (R-V4); hitstop and slow motion stay.

### Known problems

- **BUG-001** *(fixed 2026-12-09, T-007, D-033)*: panels now scroll inside the gold frame with a fixed footer,
  `[data-quest]` links scroll `.g-panel-body` without scrolling `.g-root`, and touch pads hide while a panel is open.
- **BUG-002** *(fixed 2026-12-09, T-008)*: achievement toasts now render above the game overlay (`--z-toast: 150`) and
  let clicks and taps pass through. `[LIMITATION]` On touch, toasts visually cover the bottom touch pads for a few
  seconds per unlock (taps still pass through; tracked in TD-032).
- **Portfolio leftovers:** the "Adventure Mode" kicker, and panel buttons linking to the website (TD-008).
- **Missing:** button glyphs (Steam Input, M8; the gamepad gets Xbox names in text), save slots, text scaling.

## Principles `[PROPOSED]`

1. **Diegetic first.** Prompts and hints come from inside the world wherever possible (R-W3). The HUD stays small:
   hearts, souls, relics or equipment, and the boss bar.
2. **One visual language.** Dark stone and leather in bronze frames, parchment text, pixel labels and pixel reading text
   (D-055, D-143). No generic web-style controls.
3. **Controller-first, mouse-friendly.**
   - Every screen works with a gamepad alone: focus rings and shoulder buttons for tabs are met (T-010, D-035); a grid
     component waits for M2's inventory (TD-010).
   - The same screens work with mouse, keyboard and touch.
   - Prompts follow the device used last (met in T-010 with Xbox button names and the round `Y` prompt); per-controller
     button glyphs wait for Steam Input in M8.
4. **Pause means pause.** Every menu pauses the game (R-X2). Leaving a menu never eats the input that closed it.
5. **Readable at a distance.** Steam Deck and TV play: the smallest text is about 14 px at 800p `[VALIDATE]` on the
   device, and a text scale setting exists.
6. **Danger is never colour alone.** Telegraphs pair colour with pose and sound (R-C1). Check new colour signals
   for colour-blind readability.

## Screens to build `[PROPOSED]`

| Screen | Milestone | Notes |
| --- | --- | --- |
| Create your wanderer | M1 (T-045, T-098) `[IMPLEMENTED]` | Class and appearance choices with an enlarged preview; first adventure only (D-036) |
| Pause menu | M1 (T-009) `[IMPLEMENTED]` | Resume · Settings · Controls · Return to title (D-034) |
| Settings | M1 basic `[IMPLEMENTED]` (T-009, T-083), M8 full | M1: four audio volumes, screen shake on/off and the reduced motion override (`System` / `On` / `Off`) (D-034); in the browser, Fullscreen (live, never stored) and Resolution (Auto · 1280 × 720 · 1600 × 900 · 1920 × 1080; Auto only on touch) (T-083, D-061). Later (M8): text size, key rebinding; native window modes in the desktop wrapper (D-013) |
| Main menu | M1 (T-047) `[IMPLEMENTED]`, slots M2 | Continue · New game · Settings · Watch the opening · Credits replace the single Begin button (D-037; the film's item T-082); save slots in M2 |
| Inventory and equipment | M2 | [../design/INVENTORY_SYSTEM.md](../design/INVENTORY_SYSTEM.md) |
| Shop, Blacksmith | M2 | Buy, sell, upgrade, compare |
| Quest log | M2 | [../design/QUEST_SYSTEM.md](../design/QUEST_SYSTEM.md) |
| Character and skill tree | M3 | Attributes, nodes, respec |
| Achievements list | M8 | Reuse the dialog pattern in `scripts/achievements.ts` (unused today, TD-014) |
| Credits | M1 basic `[IMPLEMENTED]` (T-047), M8 full | M1: the maker, the font licences and the opening film's works (T-082) on the main menu. M8: every asset's provenance |

**Implementation:** `src/game/systems/widgets.ts` provides list, slider, switch, choice, tabs and focus navigation
(`moveFocus()`, `stepControl()`, `stepTabs()`), built with the pause menu and ready to reuse; a grid component is still
to come for M2's inventory (TD-010). Keep the panel HTML escaping rule (`esc()`).

### Keyboard settings (T-096)

Settings → Controls edits gameplay keys on title and pause. Pause → Controls keeps device help
and links to the editor. Use the live key names for gameplay hints and the HUD. Keep Escape,
panel navigation and film controls independent. See [keyboard bindings](../features/T-096-keybinds.md).

### Realm HUD (T-097)

Use the [outdoor compass](../features/T-097-realm-hud.md#outdoor-compass-t-106) for horizontal
landmark positions. Keep the teal player marker on the scale and landmarks above it.

Keep the area name readable against the sky and put gameplay status below the artwork.
Match the banner to the active location title. Reserve the right edge for the landmark.
Keep the teal experience gauge and level badge consistent across biomes (T-105).
Use the [realm HUD layout](../features/T-097-realm-hud.md) for both combat and exploration.
Panel controls must remain above HUD buttons when the two share screen space.
