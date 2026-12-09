# UI and UX guidelines

Single source of truth for the interface: layout, typography, components, input prompts, menus and accessibility.
Visual rules for the world: [ART_DIRECTION.md](ART_DIRECTION.md).

## Today `[IMPLEMENTED]`

### Layout (`GameUI` in `src/game/systems/ui.ts`)

| Element | Where | Content |
| --- | --- | --- |
| Area name | Top left | Kicker ("Adventure Mode", portfolio heritage) and the area name |
| Buttons | Top right | Map (M), sound toggle, help (H), "Return to title" |
| HUD | Top left, under the area name | Hearts (a ward heart in pale gold), soul count, relic icons, boss bar |
| Minimap | Top, outdoor areas only | A track with landmarks and the player marker |
| Title card | Centre | Area and region names, story beats, relic names |
| Hint bar | Bottom | The interaction prompt ("Talk", "Open", "Rest"), one-time control tips |
| Dialogue box | Bottom, framed | Speaker, line, a "next" marker |
| Panel | Centre, gold frame | Content, map, help; content scrolls inside the frame while the last top-level action row stays visible as a fixed footer (D-033); pauses the game |
| Touch controls | Bottom corners, on coarse pointers | Left and right; interact, dash, strike, jump |
| Toasts | Corner (`[data-toasts]` in `index.html`) | "Achievement unlocked"; renders above the game (`--z-toast: 150`) with pass-through clicks/taps (`pointer-events: none`) |

### Typography

| Use | Font | Token |
| --- | --- | --- |
| Display, titles | Jersey 10 (pixel) | `--font-display` |
| Labels, buttons, HUD | Pixel Operator (pixel; 400 and 700) | `--font-pixel` |
| Reading text (dialogue, panels) | Alegreya Sans (400, 400 italic, 700) | `--font-body` |

The sizes are tokens in `src/styles/tokens.css` (`--fs-label` 14 px, `--fs-meta` 15 px, `--fs-h2` clamped 44–64 px,
and others).

### Components

- **Frames:** `frame`, `frame--gold`, and the stone and gold frame images (`public/art/frame-stone.png`,
  `frame-gold.png`).
- **Panel footer (D-033):** `GameUI.openPanel()` moves a panel's last top-level action row
  (`:scope > .g-actions:last-child`) out of `.g-panel-body` into `.g-panel-foot`, keeping it visible outside the scroll
  area (`grid-template-rows: minmax(0, 1fr) auto`). Nested `.g-actions` rows (such as inside a quest's `<details>`) and
  earlier top-level `.g-actions` rows (such as Contact's first button row) remain inside the scrolling body.
- **Buttons:** `btn`, with the modifiers `btn--sm`, `btn--icon`, `btn--primary`, `btn--ghost` and `btn--ember`.
- **Icons:** the UI icon sprite (`src/generated/ui-icons.ts`, injected by `src/main.ts`).

### Behaviour

- Panels, the map and help **pause the game**. Esc, the close button or clicking the backdrop closes them; M and H
  toggle their own panel.
- Touch pads (`.g-touch`) hide while a panel is open (`.g-panel:not([hidden]) ~ .g-touch { display: none; }`),
  `GameUI.openPanel()` cancels any held touch pad (`pointercancel`) so pressed states clear immediately, and a
  `touchend` listener on `.g-touch` prevents a touch that starts on a pad from clicking the panel that opens under the
  finger (D-033).
- Focus is trapped inside the game (`trapFocus()`). `.g-panel-body` carries `tabindex="0"` so keyboard users can Tab
  into it (showing a `:focus-visible` ring, without a ring on mouse click) and scroll with `ArrowUp`/`ArrowDown`,
  `PageUp`/`PageDown`, `Home` and `End`. `[LIMITATION]` Space does not scroll `.g-panel-body`, because `Input` in
  `src/game/engine/core.ts` forwards Space as `jump` whenever focus is not on a button or link. Every button has an
  `aria-label`, and the sound toggle exposes `aria-pressed`.
- Tips appear once per session and hide when the move has been used (R-X3).
- Reduced motion: no screen shake; the UI respects `prefers-reduced-motion`.

### Known problems

- **BUG-001** *(fixed 2026-12-09, T-007, D-033)*: panels now scroll inside the gold frame with a fixed footer,
  `[data-quest]` links scroll `.g-panel-body` without scrolling `.g-root`, and touch pads hide while a panel is open.
- **BUG-002** *(fixed 2026-12-09, T-008)*: achievement toasts now render above the game overlay (`--z-toast: 150`) and
  let clicks and taps pass through. `[LIMITATION]` On touch, toasts visually cover the bottom touch pads for a few
  seconds per unlock (taps still pass through; tracked in TD-032).
- **Portfolio leftovers:** the "Adventure Mode" kicker, and panel buttons linking to the website (TD-008).
- **Missing:** controller navigation, input glyphs other than keyboard, a pause menu, settings, a main menu, save
  slots, text scaling.

## Principles `[PROPOSED]`

1. **Diegetic first.** Prompts and hints come from inside the world wherever possible (R-W3). The HUD stays small:
   hearts, souls, relics or equipment, and the boss bar.
2. **One visual language.** Stone panels, gold frames, parchment text, pixel labels and Alegreya for reading. No
   generic web-style controls.
3. **Controller-first, mouse-friendly.**
   - Every screen works with a gamepad alone: focus rings, a grid, shoulder buttons for tabs.
   - The same screens work with mouse, keyboard and touch.
   - Prompts show the glyph of the device used last.
4. **Pause means pause.** Every menu pauses the game (R-X2). Leaving a menu never eats the input that closed it.
5. **Readable at a distance.** Steam Deck and TV play: the smallest text is about 14 px at 800p `[VALIDATE]` on the
   device, and a text scale setting exists.
6. **Danger is never colour alone.** Telegraphs pair colour with pose and sound (R-C1). Check new colour signals
   for colour-blind readability.

## Screens to build `[PROPOSED]`

| Screen | Milestone | Notes |
| --- | --- | --- |
| Pause menu | M1 (T-009) | Resume · Settings · Controls · Return to title |
| Settings | M1 basic, M8 full | Audio volumes; screen shake on/off; reduced motion override; text size. Later: display, resolution, fullscreen (desktop), key rebinding |
| Main menu | M2 | Continue · New game · Save slots · Settings · Credits. It replaces the single Begin button |
| Inventory and equipment | M2 | [../design/INVENTORY_SYSTEM.md](../design/INVENTORY_SYSTEM.md) |
| Shop, Blacksmith | M2 | Buy, sell, upgrade, compare |
| Quest log | M2 | [../design/QUEST_SYSTEM.md](../design/QUEST_SYSTEM.md) |
| Character and skill tree | M3 | Attributes, nodes, respec |
| Achievements list | M8 | Reuse the dialog pattern in `scripts/achievements.ts` (unused today, TD-014) |
| Credits | M8 | Including font and asset licences |

**Implementation:** small DOM components (list, grid, tabs, a slider, focus navigation) built once with the pause
menu, then reused (TD-010). Keep the panel HTML escaping rule (`esc()`).
