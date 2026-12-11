# Capes bought with souls

## Summary

- **Task:** T-046 · **Milestone:** M1 · **Priority:** P1
- **Status:** done 2026-12-11
- **Owning doc:** [UI and UX guidelines](../production/UI_UX_GUIDELINES.md#the-cloakwrights-stall-t-046-d-038)
- **Approval:** D-036 set that capes stay locked until bought with souls. On 2026-12-11 the owner chose where they are
  sold, "a little stand in the city", and that bought capes are kept through a New game
  ([D-038](../DECISION_LOG.md#d-038-the-cloakwrights-stall-t-046)).

## 1. The existing system

T-044 painted six capes (one is "No cape") as hero layers, with prices in `CAPES` (`src/game/data/looks.ts`). The
creator (T-045) offered no cape, and souls had nothing to buy (ECONOMY_AND_MERCHANTS.md: "no sink at all").

## 2. Intended improvement

A stall in Feilheim where souls buy capes, the wanderer wears one at once, and the creator offers the capes bought.

## 3. Acceptance criteria

- [x] The Cloakwright's stall stands at the east end of the Smith's row, on level ground and clear of its neighbours;
      `E`, `A` or a tap opens it ("Browse capes"), and the map can travel there.
- [x] Its panel shows the wanderer, the souls carried and the five capes with what pressing each does: wear, take
      off, buy and wear at its price, or the price alone when it is too dear (marked `aria-disabled`; pressing it
      names the shortfall and changes nothing).
- [x] Buying takes exactly the price, keeps the cape and wears it; the souls, the cape and the look are written at
      once, not on the save's debounce. Wearing or taking off an owned cape is free.
- [x] The wanderer in the world is repainted with the cape at once; moving over a cape in the panel previews it.
- [x] Bought capes live in `yf:capes`, outside the journey: a New game starts with no souls but the creator offers
      every cape bought. The others show their price and stay locked to click, arrows and gamepad.
- [x] On a phone the stall's rows wrap; nothing scrolls sideways.
- [x] Required checks pass; the balance baseline changes only where the kingdom's entities are recorded.

## 4. Dependencies and risks

- **Needs:** T-044's cape layers and `paintHeroAtlas()`, T-045's creator, Save v1 (D-016).
- **Ownership outside the save:** a cape bought is the player's, like an achievement. Clearing site data loses both.
- **Seeded randomness:** every entity rolls an idle phase when its area is built. The stall never animates, so it
  rolls none; a roll would shift every seeded number after the kingdom's build (crypt groups, foes, drops) in play and
  in `npm run measure`.
- **Atlas:** the stall's frame gets its own row at the bottom of `public/art/atlas.png`, so no other frame moves.
- **Scope:** the stall sells capes only. Merchants, stock and the wider economy stay in M2 (D-011, D-012).

## 5. Plan

1. The stall's art (`scripts/art/cloakwright.ts`) and its row in the atlas; the stall in `world/areas.ts`.
2. `systems/wardrobe.ts` (owned capes, rows, presses, the panel) and the game's wiring: open, buy, wear, repaint.
3. The creator's Cape choice with locked options (`widgets.ts` skips `aria-disabled` options).
4. Unit tests (`tests/wardrobe.test.ts`), smoke step 12, the re-recorded baseline; then the docs.

## 6. Verification

- `npm run check`: clean. `npm test`: 182/182 pass (8 new in `tests/wardrobe.test.ts`). `npm run build`: clean
  (art 11 images, 175.1 KiB, atlas 512 × 550).
- `npm run smoke`: 12/12 pass in about 22 s. Step 12 walks to the stall, refuses a cape too dear, buys one (souls,
  key, save and repaint), takes it off and wears it again for free, checks the panel at 360 × 640 and 640 × 360,
  then starts a New game whose creator offers the cape and skips the locked ones. Step 6 sweeps the stall's panel too.
- `npm run measure`: `npm run measure -- --update` changed exactly five values: `browser.areaTrace.builds.kingdom`
  (one more entity) and `browser.renderTrace` `entitiesAndCulling` 3–4 and `overlaysAndBlink` 0–1 (frames that
  draw the stall or the moved signpost). Then an exact match. `npm run perf`: every scene within budget.
- The 18 breaks `W1`–`W9` (unit), `S1`–`S8` (smoke) and `B1` (measure) each fail a check.
- Inspected at 1280 × 720 and 390 × 844: the stall in the town, its panel after a purchase, the cape worn in the world
  and the creator's capes. The phone shot found rows that pushed the panel sideways; they wrap now, and step 12 checks.
- `[LIMITATION]` The HUD's soul counter behind the open panel catches up when it closes (TD-037).

## 7. Docs updated

UI and UX guidelines, D-038 (and D-036's consequences), economy and merchants, art direction, technical architecture,
system dependencies, testing and QA, technical debt, development status, the task queue, the changelog, the roadmap,
the reading roadmap, the T-045 feature doc and CLAUDE.md.

## 8. Next logical task

None queued in M1: T-014 waits on Q-013 and T-017 on the owner (TD-014). The stall is a first step towards D-012's
merchants in M2.
