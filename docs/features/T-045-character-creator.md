# Start your adventure

## Summary

- **Task:** T-045 · **Milestone:** M1 · **Priority:** P1
- **Status:** done 2026-12-11
- **Owning doc:** [UI and UX guidelines](../production/UI_UX_GUIDELINES.md)
- **Approval:** the owner's request and [D-036](../DECISION_LOG.md#d-036-classes-and-the-wanderers-look-t-044).

## 1. The existing system

`src/main.ts` starts the game from a single Begin button. T-044 already supplies the four classes, their small
stat leans, the appearance data, the layered hero sheet, and an optional saved `character.look`. Existing saves
without a look use the original Blade wanderer. The creator uses that data and the existing widget navigation.

## 2. Intended improvement

A first-time player chooses their class, hair style and colour, face, skin tone and helm before entering the
world. The enlarged preview shows the same layers that the game draws, in the game's stone, gold and ember style.

## 3. Acceptance criteria

- [x] A fresh adventure opens the creator; existing saves, including saves without a look, enter play directly.
- [x] All four classes show their description and small stat lean, and update the preview and outfit.
- [x] Hair, colour, skin, face and helm update the enlarged pixel preview; helm hiding the head is explained.
- [x] Back, Escape and gamepad B return to the title without saving or unlocking The Awakening.
- [x] Begin uses and persists the chosen look, including Bulwark's extra heart; reload keeps it.
- [x] Mouse, keyboard, touch and gamepad can reach the controls; small screens scroll within a fixed footer.
- [x] Old saves retain progress; newer or corrupted saves still go through the existing protected load path.
- [x] Required checks pass and the default-class balance baseline stays unchanged.

## 4. Dependencies and risks

- **Needs:** T-044's `data/looks.ts`, `systems/look.ts`, `generated/hero-look.ts`, and `GameOptions.look`.
- **Affects:** `main.ts` start/quit, the widgets/gamepad listener lifecycle, and browser scripts that press Begin.
- **Save safety:** choose the route with a read-only parse, recheck at Begin, and let `SaveManager` own every write,
  migration and backup. No new save fields. Keep a chosen look in memory for this visit if storage cannot write.
- **Input safety:** tear down creator listeners before starting the game; a held pad press must not accept two screens.
- **Rendering:** reuse the real layer compositor; never repaint the source assets or allocate a sheet per frame.
- **Scope:** cape purchases and a wardrobe were left to T-046 (done 2026-12-11): the creator now offers the capes
  bought and locks the rest.

## 5. Plan

1. Build the creator and responsive style on existing class/look data and widget navigation.
2. Add the first-start route and lifecycle cleanup to the title screen.
3. Extend browser smoke coverage and adapt the balance/performance harness start flow.
4. Run checks, inspect the running UI and update the owning docs and task queue.

## 6. Verification

- `npm run check`: clean. `npm test`: 164/164 pass (the creator adds no unit tests; its logic is the T-044 data).
- `npm run smoke`: 10/10 pass in about 21 s. Step 2 makes a wanderer with every class and appearance control at
  three viewport sizes, checks Back, and reloads a saved Bulwark with six hearts; step 9 drives the creator by
  gamepad with a focus ring; step 10 resumes v1, v0, newer and corrupted saves without the creator, and keeps a
  save that appears while the creator is open. Headless Edge gives a page no window focus before real input, so
  step 9 turns on `Emulation.setFocusEmulationEnabled` (the focus ring's `:focus` never matched without it).
- `npm run measure`: exact match with the unchanged baseline; `npm run perf`: every scene within budget. Both start
  through `beginFromTitle()` in `scripts/lib/cdp.ts`, which accepts the default wanderer on a fresh save.
- Inspected at 1280 × 720: the class cards, the enlarged preview and the swatches in the game's stone and gold.
- `[VALIDATE]` A physical controller and the Steam Deck, by the owner.

## 7. Docs updated

UI and UX guidelines, technical architecture, system dependencies, testing and QA, development status, the task
queue, the changelog, D-036, the roadmap, the reading roadmap and CLAUDE.md.

## 8. Next logical task

T-046: capes bought with souls, locked on the creator until owned, and a wardrobe to buy and wear them later (done
2026-12-11, [feature doc](T-046-capes.md)).
