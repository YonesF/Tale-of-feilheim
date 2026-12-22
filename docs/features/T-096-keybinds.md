# T-096 · Keyboard bindings

[IMPLEMENTED] 2026-12-14 · D-074

Select a key in Settings → Controls, then press a replacement. To swap with another action,
press its key twice. Holding it does not confirm. Escape cancels capture. Tab or clicking away
also cancels. Select Restore defaults twice to reset only the keyboard. Pause → Controls links
to the same tab and retains device-specific help.

The editor uses physical keyboard positions and US key labels. Letter and number keys,
arrows, Shift, Space, Enter, common punctuation, navigation and keypad keys are supported.
Escape, Tab, menu navigation and film shortcuts retain their original roles. Controller
and touch bindings are unchanged.

- `engine/keybinds.ts` indexes all 35 key slots, including alternates and nine hotbar keys.
  Preserve slot order for the v1 array. Malformed, duplicate or unsupported codes restore
  the default layout on load. Storage uses `yf:keyboard-v1` independently of adventure saves (since T-166, BUG-024:
  `yf:keyboard-v2`, only the changed slots by slot id; a v1 array is still read, and removed at the next save).
  If storage is blocked the layout lasts for the current page only.
- `systems/key-editor.ts` handles scoped key capture and conflict confirmation. Both menus
  dispose listeners through their existing abort signals. The input engine and gameplay
  hotbar read the same live map as the skill HUD, prompts and help.
- Verified in Chrome with a Jump/Map swap, movement on V after reload, Escape cancellation,
  pause rebinding, reset and Rising Arc on T with the matching HUD label. The title controls
  tab also fit at 360 × 640. Type check, build, 472 tests, all 15 smoke scenarios and
  unchanged balance measurements passed.
