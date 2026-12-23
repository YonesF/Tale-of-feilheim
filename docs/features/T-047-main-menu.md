# The main menu

## Summary

- **Task:** T-047 · **Milestone:** M1 (brought forward from M2) · **Priority:** P1
- **Status:** done 2026-12-11
- **Owning doc:** [UI and UX guidelines](../production/UI_UX_GUIDELINES.md#main-menu-t-047-d-037)
- **Approval:** the owner asked on 2026-12-11 to "fix the main menu, follow the MD files", and chose every item the
  docs name except save slots, which stay in M2 ([D-037](../DECISION_LOG.md#d-037-the-main-menu-t-047)).

## Title artwork (T-090, 2026-12-14)

The knight and high keep in `scripts/art/title.ts` and the lettering in `scripts/art/wordmark.ts` are
painted offline by the art build. The scene replaces the scrolling landscape on the title only.
The menu still uses the same buttons, journey summary, focus handlers and confirmation flow.
Check fresh and returning layouts at 1280 × 720, 390 × 844 and 568 × 320. Focus should move with
the arrows, and reduced motion should leave the scene still.

Since [T-110](T-110-living-title.md) (2026-12-15) a living scene is drawn over this painting, which stays as the backdrop
if that scene fails. The menu's stones, the wordmark and the backdrop were made anew in
[T-167](T-167-the-vigil.md) (2026-12-23).

## 1. The existing system

The title screen had one Begin button. It opened the creator on a fresh adventure (T-045) and resumed any other save.
There was no way to start over, to change settings before playing, or to read the credits.

## 2. Intended improvement

The menu the docs describe (GAME_DESIGN_DOCUMENT, UI_UX_GUIDELINES, STEAM_RELEASE_CHECKLIST): Continue · New game ·
Settings · Credits, in the game's stone and gold, with save slots left for M2.

## 3. Acceptance criteria

- [x] With no journey, New game leads and opens the creator; there is no Continue.
- [x] With a journey, Continue leads, with a one-line summary (class, souls, relics, the day it was saved), and New
      game follows it.
- [x] New game over a journey asks first, with keeping it focused; nothing changes until Begin on the creator, and the
      creator's Back keeps the journey.
- [x] Begin copies the old journey to a `yf:adventure:backup:replaced:<ISO>` key before it writes the new one, and
      never overwrites a journey it could not copy. Achievements and settings stay.
- [x] Settings open from the title with the pause menu's controls and persist.
- [x] Credits name the game's maker and every font with its licence, and link the licence texts that ship with it.
- [x] Mouse, keyboard (arrows, Enter, Esc) and gamepad (d-pad, `A`, `B`, `Menu`, `LB`/`RB`) reach everything.
- [x] Required checks pass and the balance baseline stays unchanged.

## 4. Dependencies and risks

- **Needs:** T-045's creator, T-009's settings panel and widgets, and Save v1's store and backups (D-016).
- **Save safety:** `startOver()` in `systems/save.ts` is the only new write. Reading the menu's state only parses.
- **Harnesses:** `[data-start]` stays the leading button (Continue, else New game), so every script that starts from
  the title still works unchanged.
- **Scope:** save slots (M2), a credits screen with every asset's provenance (M8), and a way to restore a replaced
  journey (none yet: the backup is for support and recovery by hand).

## 5. Plan

1. `startOver()` and the `replaced` backup in `systems/save.ts`; `systems/title.ts` for the menu's state and panels.
2. The menu in `index.html`, `src/main.ts` and `src/styles/base.css`; title Settings through `renderSettings()`.
3. Unit tests (`tests/title.test.ts`) and smoke step 11; then the docs.

## 6. Verification

- `npm run check`: clean. `npm test`: 174/174 pass (10 new in `tests/title.test.ts`). `npm run build`: clean.
- `npm run smoke`: 11/11 pass in about 22 s. Step 11 checks the fresh and saved menus, Credits and its licence link,
  title Settings, Keep my journey, the creator's Back, and a new game that backs the old journey up once.
- `npm run measure`: exact match with the unchanged baseline. `npm run perf`: every scene within budget.
- The 12 breaks `M1`–`M7` (unit) and `S1`–`S5` (smoke) each fail a check. `S5` came from the first real run:
  `.btn` sets `display`, which overrode `[hidden]` and drew a second New game on a fresh title. A
  `.title-menu [hidden]` rule fixes it, and smoke step 11 now checks what is drawn, not the attribute.
- Inspected at 1280 × 720 and 360 × 640: the menu, its summary line, the New game question, Credits and Settings.
- `[VALIDATE]` A physical controller, by the owner.

## 7. Docs updated

UI and UX guidelines, D-037, the game design document, technical architecture, system dependencies, testing and QA,
development status, the task queue, the changelog, the roadmap, the Steam release checklist, the project audit, the
reading roadmap, README.md and CLAUDE.md.

## 8. Next logical task

T-046: capes bought with souls. Save slots stay in M2, on top of `titleState()` and `startOver()`.
