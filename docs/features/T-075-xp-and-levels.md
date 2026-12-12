# XP, levels and Save v3 (the skill tree, step A)

## Summary

- **Task:** T-075 · **Milestone:** M2 · **Priority:** P1
- **Status:** done 2026-12-12
- **Owning docs:** [Skill tree](../design/SKILL_TREE.md#the-tree-final-spec-embers-of-craft-d-058) (the spec, step A),
  [Player progression](../design/PLAYER_PROGRESSION.md#xp-and-levels-implemented-d-058-t-075),
  [Technical architecture](../TECHNICAL_ARCHITECTURE.md#save-v3-implemented-d-058-t-075) (Save v3)
- **Approval:** the owner answered a quiz on 2026-12-12 and approved the final spec
  ([D-058](../DECISION_LOG.md#d-058-growth-by-xp-and-levels-and-the-skill-tree-owner-2026-12-12), which supersedes D-022
  and answers Q-016). This task is step A of three; T-076 (the tree) and T-077 (the new abilities) follow.

## 1. The existing system

The wanderer grew only through four relics. Souls bought capes; nothing counted experience. D-022 (Kindling, souls
spent on attributes) and Q-016 (growth from discovery) were both open.

## 2. Intended improvement

XP from foes, digging ore and discoveries fills a bar; each level gives a skill point (and the Guardian and King Aldric
one more each) for the tree T-076 builds. A level-up is a small moment that never interrupts play.

## 3. Acceptance criteria

- [x] `src/game/data/xp.ts`: the curve (`xpToNext(L) = round(20 + 12(L−1) + 1.5(L−1)²)`), `levelFromTotal`, the cap
      of 30, kill XP keyed by foe `kind` strings, the first-kill bonus (8), the ledger rule (kills 1–3 of a kind in an
      area full, 4–6 half rounded up, then 0, cleared on every level-up), dig XP (bone 1, copper 2, iron 4, silver 6,
      ember ore 10; 0 for every `PLACEABLE` tile and forage), discovery XP, and the bosses' lump XP and bonus points.
      Pinned in `tests/balance.test.ts`.
- [x] Save v3: `progress.xp = { total, ledger, firstKills, seenRegions }` and
      `character.tree = { ranks, slots, respecs, bonusPoints }`; `migrate()` v0 → v1 → v2 → v3;
      `SAVE_BACKUP_V2_KEY`; each new field cleaned on its own; TD-044 paid (the `well` drops moved 2,496 px east).
- [x] The hooks: one scan for kills after the foe loop (a `WeakSet` of foes paid; foes built already dead are marked
      in `spawnFoe`), the hand's `broke` hook, and the discoveries (first chest open, milestone read, relic claimed,
      the ossuary and illusory walls, Aurelheim's first entry, each region title once).
- [x] A pure module, `src/game/systems/growth.ts`: `grant()` returns `{ gained, levelsUp, level }`;
      points = (level − 1) + bonus − spent. No `Math.random()` in any of it.
- [x] The level-up: `fx.kindleup` (3 frames, 24 × 40, from a new painter `scripts/art/growth-fx.ts`, packed after the
      class skills' frames with no existing frame moved; the class-skill sheet's pin of 26 is unchanged and the new
      sheet has its own), drawn at the feet with a light disc (r 28, 0.3 s) and 6 embers (3 with reduced motion), a new
      `levelup` sound, +1 heart, and the ledger cleared. No hitstop, shake or pause.
- [x] The HUD: an XP bar (64 × 4 px) in the place plate, shown whenever `xp.total > 0`, filling in `steps(4)`,
      flashing on a level-up, the level beside it with a stamp, the line "Level N · a skill point" for 2.5 s, a pip
      while points are unspent, and the motion rules under reduced motion. No `toast()`.

## 4. Dependencies and risks

- **Save v3** (CLAUDE.md rule 5): covered by new tests in `tests/save.test.ts` (below).
- **The measure baseline** changed, as the spec foresaw (risk 1): re-recorded once, every change traced to a cause
  (section 6).
- `[LIMITATION]` A save from before v3 starts at 0 XP; nothing is paid back for chests, relics or a Guardian beaten
  earlier. King Aldric's XP and point are paid on the next completion of the memory (guarded by `bonusPoints`).
- `[LIMITATION]` The TD-044 shift applies to every v2 save's `well` items, including one written after T-059. The game
  has never shipped, so no player's save is affected.
- **Not done in step A** (left to T-076): the first level's "Skill point! Press P", the pip's "+1 · P" text (P does not
  exist yet; the pip's tooltip says the tree comes soon), respec's counter decay on a level-up, Last Stand's recharge.
  TD-038 (a render-trace segment for the skills' effects) stays open.

## 5. Plan

1. The tables and the pure growth module, with tests.
2. Save v3 and its migration, with tests; TD-044.
3. The grant hooks in `Game`; the optional `LootHost.relicClaimed` and `ArenaHost.bossWon` hooks.
4. `fx.kindleup`, its drawing and light in `WorldRenderer`, the sound, the embers and the heart.
5. The HUD's XP row and its CSS.
6. Verify, re-record `measure`, write the docs.

## 6. Verification

Run on 2026-12-12:

- `npm run art`: 11 images, atlas 512 × 648 (was 512 × 620); the new frames are `fx.kindleup.0–2` at y 608.
- `npm run check`: no errors.
- `npm test`: 327 tests, 327 pass, 0 fail. New: `tests/growth.test.ts` (kills and the first-kill bonus, the ledger,
  the ledger cleared on a level-up, dig XP, discoveries once, bosses and points, progress and the cap, a multi-level
  grant, and the `fx.kindleup` sheet), new pins in `tests/balance.test.ts` (the XP tables, the curve's table,
  `xpForLevel` and `levelFromTotal` at the edges, dig XP 0 for every placeable and loose tile), a kindleup test in
  `tests/render.test.ts`, and in `tests/save.test.ts`: the shift equals `UNDERCROFT_OFFSET × 16`, v2 → v3 with
  `backup:v2` and no second shift on reload, the TD-044 shift (only `well`, order kept), a failed v2 backup retried,
  damaged XP and tree cleaned, XP and tree kept through a round trip, a newer version left alone, and pruning keeping
  the v2 copy. Every older save test now expects v3.
- `npm run build`: built.
- `npm run measure`: before re-recording, 659 values differed. With every XP grant turned off (`Game.grantXp()`
  returning at once) and the old atlas (the kindleup frames left out of the art build), it matched the old baseline
  exactly. With XP off and the new atlas, only `browser.renderTrace.overlaysAndBlink[0–1].ops` differed (2 values: the
  tinted atlas copies are named by their size). A probe showed that the render trace enters Aurelheim with 40 XP and a
  level-up 0.27 s old when it stops stepping the game, so `fx.kindleup.0` and its light are drawn in every later traced
  frame. Each probe was reverted. The baseline was then re-recorded with `npm run measure -- --update`, and a
  following `npm run measure` matched exactly. The changed values by field are listed in D-058.
- `npm run smoke`: 13/13 passed (the title lines and the saved Bulwark among them).
- A headless playtest (Chrome over CDP through `withBrowserSession`, sound off, 1280 × 720; the script is kept outside
  the project): a fresh game showed no XP bar; the first skeleton killed in the crypt paid 13 (5 + 8 first kill;
  ledger `crypt:skeleton: 1`), the second 5 (total 18, bar 57 of 64 px); digging copper in the Wildlands with a stone
  pick paid 2, and the first sight of Frostfell 10 (total 30, level 2, the ledger cleared, the pip shown); breaking soil
  paid nothing. A forced level-up (XP set just short of level 3, a heart down, a milestone granted) gave level 3,
  restored one heart (3 → 4 of 5), showed "Level 3 · a skill point", which was hidden 2.7 s later, and the save written
  was version 3 with the XP and an empty tree. No console errors. Screenshots (outside the project):
  `t075-hud-bar.png`, `t075-hud-levelup.png`, `t075-kindleup-0/1/2.png`, `t075-kindleup-wilds-1.png`,
  `t075-levelup-crypt.png`.

### After review (2026-12-12)

Two reviews found five points; four were fixed and one was kept as it is:

- **Fixed:** `bonusPoints()` used `in`, so a damaged save holding `"toString"` in `tree.bonusPoints` gave `NaN`
  points. It now uses `Object.hasOwn`; `tests/growth.test.ts` pushes `toString`, `constructor` and `__proto__`
  and expects the same points.
- **Fixed:** `role="img"` sat on the whole `.g-xp` row, which made its `role="status"` level-up line presentational.
  The role and the label are now on `.g-xp-bar`, and the level digit is `aria-hidden` (the label names the level).
  Checked headless (Chrome over CDP, `Accessibility.getFullAXTree`): after a forced level-up the tree held an image
  "Level 2, 25% to the next, a skill point waiting for the skill tree" and a status node, the `.g-xp-note` span, whose
  child reads "Level 2 · a skill point". No console errors.
- **Fixed:** the stamp ran `steps(2, end)` from -1 px to 0, passing -0.5 px. It is now `steps(1, end)` with the
  keyframes -1 px and 0 at 50%; read headless from the paused animation: -1 px at 0, 50 and 99 ms, `none` from 101 ms.
- **Kept:** the fill's `width 240ms steps(4)` can pass fractional widths (0 → 57 px goes through 14.25 px). Not
  changed: a box's background is painted to whole device pixels, so this moves the edge by whole pixels rather than
  blurring it. Not checked by a screenshot `[VALIDATE]`.
- **Fixed:** the render trace kept a level-up frozen 0.27 s in, so `fx.kindleup.0` and its light were in its later
  frames. `scripts/measure.ts` now clears `levelUpT` in `resetRenderSeg` and after Aurelheim's entry. Before the
  re-record `measure` differed in 42 values, all in `browser.renderTrace` (32 `ops` and 6 `lighting` each one
  fewer, and the 4 pixel hashes); after `npm run measure -- --update`, `npm run measure` matched exactly.
- **Fixed (docs and comments):** `grantXp()`'s comment said it drew no `Math.random()`; it now names the level-up's
  cosmetic embers. SKILL_TREE.md §7 now tags the Last Stand recharge `[APPROVED]` (T-076).

Rerun after the fixes: `npm run check` clean; `npm test` 327/327; `npm run build` built; `npm run measure` as above;
`npm run smoke` 13/13.

## 7. Docs updated

DECISION_LOG (D-058; D-022 superseded; Q-016 answered), design/SKILL_TREE.md (the final spec), design/PLAYER_PROGRESSION.md,
TECHNICAL_ARCHITECTURE.md (Save v3), TECHNICAL_DEBT.md (TD-044 paid; TD-038 noted), SYSTEM_DEPENDENCIES.md,
READING_ROADMAP.md, CLAUDE.md, CURRENT_TASKS.md, DEVELOPMENT_STATUS.md, CHANGELOG.md.

## 8. Next logical task

T-076: the tree's data, `treeMods`, the stat and keystone nodes, the tree screen on P / LS and respec for souls.
