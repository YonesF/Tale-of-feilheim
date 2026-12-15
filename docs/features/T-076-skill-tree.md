# The skill tree (step B): data, modifiers, nodes, keywords and the tree screen

## Summary

- **Task:** T-076 · **Milestone:** M2 · **Priority:** P1
- **Status:** done 2026-12-13 (uncommitted; the owner commits)
- **Owning docs:** [Skill tree](../design/SKILL_TREE.md#the-tree-final-spec-embers-of-craft-d-058) (the spec, step B)
- **Approval:** [D-058](../DECISION_LOG.md#d-058-growth-by-xp-and-levels-and-the-skill-tree-owner-2026-12-12). This is
  step B of three; step A was T-075, and T-077 (the four new abilities and the second slot) follows.

## T-078 · Shrine artwork, 2026-12-14

The later art pass uses the responsive T-092 board. Blade overlooks a citadel, Wind a moonlit
forest, Ember volcanic ruins and Bulwark a winter watch. The branch backdrop brightens with
ownership. Every new skill lights a candle. Every learned rank triggers a short flash and
sparks on its icon, subject to reduced motion. Refunds and slot changes skip that effect.
Hybrid labels underline each satisfied branch. The details still show exact requirements.

Run `npm run art` to rebuild the original art in `scripts/art/skill-tree.ts`. The 32 distinct
16 × 16 sigils and point gem follow the combat art in the atlas. The four 112 × 240
backgrounds and five 24 × 24 frames are separate PNGs. Only the skill screen uses these
frames and backgrounds. The in-game HUD retains its combat icons.

## T-092 · Readability update, 2026-12-14

The current layout supersedes the fixed dimensions and touch instructions below. All 32 names
stay visible on the board. Affordable ranks have a plus badge. The detail pane shows Learn,
Rank up or Take back when allowed. On touch, tap the node to inspect and the action to spend.
Compact layouts add branch shortcuts and independent board and detail scrolling.

Browser checks covered all 32 selections from 320 × 568 through 1920 × 1080, a mouse purchase,
rank increase and refund, and simulated touch preview and learning. The full board fit at
1280 × 720 without scrolling. TypeScript, build, 455 tests and 15 smoke checks passed.
Physical touch hardware remains [VALIDATE].

## 1. The existing system

After T-075 the wanderer earned XP, levels and skill points, but nothing spent them: `character.tree` held empty ranks,
the HUD pip said the tree "comes soon", and every system read relics, the blessing and the class lean through its
own inline checks (TD-016).

## 2. What was built

- **Tree data** `[IMPLEMENTED]`: `src/game/data/tree.ts` holds the 32 nodes in focus order (four columns of seven, then
  the four hybrids), `TREE_RULES` (boss hit cap 3, ability cooldown floor 2 s, dash cooldown floor 0.30 s, a foreign
  root costs 2, one ward heart from the tree at a time), the respec price (`RESPEC`, `respecCost`), the tuning of every
  keyword and node (`TREE_FX`) and the info pane's display HP. Deep-frozen, unit-commented, pinned in tests. The four
  new abilities (Iron Gyre, Lingering Shade, Kindling Pillar, Warding Bell) are in the table with `soon: true`: shown,
  locked as "Coming soon", never learnable, and ignored by the aggregate and on load.
- **The aggregate** `[IMPLEMENTED]` (TD-016, first slice): `src/game/systems/mods.ts` `computeMods()` adds up relics,
  the Blessing of Wind, the class lean and the tree's ranks into one `Mods` record. The player, the blade, the class
  skills and `Game` (max hearts, run speed, dash cooldown and shield, air dashes, swing damage, skill damage and
  cooldowns, bash stun, the phantom's travel, rules) read it through an optional `mods()` host getter; a host without
  one gets the old values from `hostMods()`. On a fresh save it is the identity of the old checks, in the old order of
  operations (`tests/mods.test.ts` checks every class × every relic set × the blessing). Bloodstone is now
  `bladeBonus: 1` (+1 blade damage), which gives the same 2 as before. `Game` caches the record and rebuilds it when
  the relics, the blessing, the class or the tree change.
- **Every node but the four abilities** `[IMPLEMENTED]` (`src/game/systems/keywords.ts`, `player.ts`, `combat.ts`,
  `skills.ts`): roots (the own root free and held; a foreign root costs 2 and goes into slot 1 with `1` / X), Keen
  Edge, High Crescent (with the Arc's launch), Opening Strike, Third Cut (a third chain swing, drawn with `fx.arc`),
  Duelist's Oath (Edge, drawn as up to three gold pips over the head), Fleet Foot, Long Shadow (the echo strikes
  twice), Close Call, Second Wind, Gale Dancer, Kindled Will, Twin Bolt (splash, then a second bolt), Scorch, Cinder
  Feast (a mote that heals), Wildfire, Stout Heart (a heart learned comes full; taken back this visit, it goes again), Iron Bash (bash through), Aegis Flask,
  Ward Riposte, Last Stand (recharged by a shrine rest and a level-up) and the four hybrids (Drawing Cut, Cinder Wake,
  Hearth Ward, Anvil Strike).
  Checked by a test or the playtest: the roots and slot 1, Keen Edge, High Crescent's and Kindled Will's numbers,
  Third Cut's chain, Opening Strike, Edge, Fleet Foot's and Gale Dancer's dash cooldowns, Second Wind's count,
  Close Call, Scorch, Burn and Wildfire's ticks, Stout Heart, Iron Bash I, Long Shadow I, Ward Riposte, Last Stand and
  the boss cap. Checked later in T-077's review playtest (headless, rerun on the fixed build): Long Shadow II (2),
  Twin Bolt II (4 and a 1 splash behind), Cinder Feast's mote (heals), Wildfire's spread, Iron Bash II (two foes hit and
  stunned), Aegis Flask (a ward heart), Gale Dancer's dash hit (1, then 0 within 1 s), and the four hybrids (Drawing Cut
  3 against a blade of 2, Cinder Wake's Burn, Hearth Ward's ward on an Ember kill, Anvil Strike's stun and cooldown
  cut). `[PARTIAL]`: the Arc's launch at High Crescent II lifts only skeletons, which the Arc's 3 kills first, and
  staggers every other foe (T-080 `[PROPOSED]`). `[VALIDATE]`: how Edge's pips and the Burn and Exposed marks read in
  motion (seen in stills only).
- **Keywords** `[IMPLEMENTED]`: Burn (1 a second for 2 ticks, 3 with Wildfire, through `hit()`, reapplied it starts
  over; `fx.burn`, 2 frames, over the foe), Exposed (stunned non-bosses, 0.5 s after a launch or throw, and every foe on
  screen after a Close Call; a gold glint), the boss hit cap (`capped()` / `strike()`; every tree hit goes through it,
  Aurelheim's foes only through `hit()`'s `dmg`, rule 6). Damage is an integer everywhere.
- **The tree screen** `[IMPLEMENTED]` (`src/game/systems/tree-ui.ts`, `.g-tree` / `.g-tnode` in `game.css`): P, LS on a
  pad and a "Skills" entry in the pause menu (the way in on touch) open it; P, LS, Esc, B or Menu close it. Four branch
  columns, each headed by its root skill's icon, with 2-px connectors over a 1-px shadow, the hybrid row, an info pane
  (name, kind, branch, rank, cost, now and next, a breakpoint line such as "Skeleton: 3→2 hits" for a foe you have
  killed, what it needs, its line, a status, and a "Set as slot 1" button on a learned root not in the slot), the foot
  with the controls, the respec and Close. ↑ ↓ walk the DOM order; ← → step to the nearest node beside
  (`nearestNode`); Q/E on the keyboard and LB/RB on a pad jump between the branches' first nodes. Hovering a node
  focuses it, so the pane, the focus ring and `1` always mean the same node. Enter / A / a click learns the next rank
  while one can be learned, then takes back every rank learned this visit (`pressNode`, see the call below); `1`, X
  or the pane's button put a learned root in slot 1. A node's state never rests on colour alone: a lock glyph when
  gated, a sealed tablet with a "?" when not built yet, a dimmed glyph when you can't afford it yet, filled or hollow
  rank pips, a painted NEW tag on the top edge while pending, a painted "1" tab on the slotted root's lower corner, and
  an ember focus ring outside the slot (inside it on the octagonal keystones). Text is 14 px or more. 12 node glyphs,
  4 hybrid glyphs, a lock, the sealed tablet and the two tags are painted by `scripts/art/tree-fx.ts` below every
  existing frame (none moved; the atlas stays 512 × 648). The text is in the first string table,
  `src/content/strings.ts` (TD-007).
- **Respec** `[PARTIAL]`: at a shrine (the player standing by one) for souls, 20 × 1.8ⁿ to 300; every point back, slot 1
  back to the class skill, hearts clamped; the counter drops one per level gained. The first press only arms it (the
  button reads "Press again: respec for N souls" and takes the focus); the second spends. Away from a shrine the button
  reads "Respec: at a shrine". The Library Archivist's respec is not built (spec §5 leaves its price to the owner).
- **The HUD** `[IMPLEMENTED]`: the first level ever reads "Skill point! Press P" ("Press LS" on a pad, "Pause, then
  Skills" on touch); "+1 · P" (or "· LS", "+1" on touch) stands beside the pip while points wait.
- **Controls:** `KeyP` and pad LS are the new `'tree'` action (both meta lists in `core.ts`); RB stays a dash. The
  controls rows name P, the left stick and Skills in the pause menu; SKILL_ROW now speaks of slot 1.
- **Sounds:** `learn` and `bell` (Last Stand).

## 3. Calls made in this step

- **Pressing a node again** (changed after the review): a press learns the next rank while one can be learned; once
  none can (the last rank, or too few points), a press on a node learned this visit takes back every rank learned this
  visit (`pressNode` in `systems/tree.ts`). So a 1-rank node toggles, and a 2-rank node with points to spare goes
  0 → 1 → 2 → 0: rank 2 is reachable in one visit and a misclick is always undone by pressing on. The info pane says
  which comes next ("choose it again for rank 2, once more to take it all back"). The spec's "selecting one again
  refunds it" would make rank 2 unreachable in one visit.
- **Edge:** a hit's damage reads Edge as that swing will leave it, so the +1 lands from the fourth rhythmic hit.
- **High Crescent's launch** lifts only the Skeleton; other foes (Aurelheim's among them) are staggered instead, so
  `aurelheim/*` gains no new code path. (T-077's review: at rank II the Arc deals 3 and kills a skeleton before the lift
  shows, so in play the rank adds only its cooldown; T-080 `[PROPOSED]`.)
- **Last Stand's charge** lives in memory: a reload recharges it. `[LIMITATION]`
- **Ward Riposte's pulse** is drawn with the existing `fx.ward.2` as a placeholder until T-077's bell art. (T-077:
  it is now the knell, `fx.knell`.)
- **Bloodstone's text** still says "double damage"; the number is the same today (2). Left for the owner.
- **Hearts when the tree changes** (after the review, `heartsAfter`): a heart learned comes full, a heart taken back
  this visit is taken away again (never below 1), and a respec only clamps, so learning and taking back never heals.
- **Node sizes** are 52 px (stats, upgrades, notables) and 60 px (roots, abilities, keystones) rather than the spec's
  44 / 52, so a 36-px glyph sits inside with room for the pips and tags; it still fits without scrolling.
- **Not built from §6/§7:** the learn flash (plate, connector `steps(3)`, keystone column), the `steps(2)` blink on an
  affordable node (an affordable node has the gold edge; one you can't afford is dimmed), auto-slotting a learned ability (T-077 with slot 2). The screen has no animation, so reduced motion
  needs no rule there.
- Cosmetic embers of a Burn tick use `Math.random()` like the game's other particles; nothing draws on a fresh save.

## 3a. The review (2026-12-13) and what came of it

Two reviews (the rules, and the screen as a player and a pixel-art UI designer) found these; each was checked against
the code before it was fixed.

- **Fixed: a free heal.** Learning and taking back Stout Heart gave +1 heart each time (a learn added the heart, a
  take-back only clamped); Duelist's Oath and a respec did the same the other way. Now `heartsAfter` (above); tested.
- **Fixed: a rank 1 could not be taken back while rank 2 was affordable** (the press learned first). Now `pressNode`
  (above); tested.
- **Fixed: Iron Bash II stopped on the first foe after breaking an urn,** because the pass-through counted `hit`, which
  also holds urns, the cracked wall and barricades. The bash now counts foes apart (`PlayerSkill.foes`); a test breaks
  an urn first.
- **Fixed: the focus ring vanished** on affordable, owned and pending nodes (the state rules came later in the CSS).
  Focus is now an ember outline outside the slot, after every state rule (inside the slot on keystones, whose octagon
  clips outside).
- **Fixed: touch could not fill slot 1** (the "tap twice" hint had no code). A "Set as slot 1" button in the info pane
  works on every device; the hints no longer mention a double tap.
- **Fixed: text under 14 px.** The head, info pane, hybrids, note, foot and the HUD's "+1 · P" are 14 px; the 9–10 px
  words inside nodes are gone: NEW and the slot "1" are painted tags, "Coming soon" is the sealed tablet glyph.
- **Fixed: can't afford looked like owned.** Such a node's glyph is dimmed (in colour; locked keeps grey and the lock),
  and its label says "costs N points, not enough points".
- **Fixed: "(T-077)" in player text** (the four "soon" lines); a test now keeps task ids out of the node text.
- **Fixed: locked and not-built shared the padlock.** Not built is the sealed tablet.
- **Fixed: the pane and `1` could mean different nodes** (hover filled the pane, `1` used the DOM focus). Hover now
  focuses the node.
- **Fixed: the achievement toast covered Respec and Close.** While the tree is open toasts come in at the bottom left,
  over the key hints.
- **Fixed: slow keyboard moves.** ← → go to the nearest node beside, Q/E jump branches.
- **Fixed: a one-press respec.** It now asks for a second press.
- **Fixed: the nits.** The own root's cost reads "Free (class skill)" (one line); the foot says "1: set slot".
- **Fixed: the docs** (spec §5 and §6, UI_UX_GUIDELINES.md).
- **Taken in part: the visual direction.** Done now: each column's header carries its root skill's icon as a crest,
  connectors sit over a 1-px shadow, and the tags and tablet are painted. Proposed as T-078 `[PROPOSED]`: a painted
  16 × 16 icon of its own for every node (today a shape per kind in the branch's ramp), painted 9-slice slot frames
  per state, a carved keystone frame, a dithered branch backdrop per column, and the HUD's bar frame and a point gem
  in the head. They need new atlas rows and the owner's eye on the art, so they were not slipped into this fix.

## 4. Verification

Run on 2026-12-13:

- `npm run art`: 11 images, atlas 512 × 648; `fx.burn.0–1`, `tnode.<branch>.<stat|notable|keystone>`,
  `tnode.hybrid.<id>` and `tnode.lock` at y 608 after `fx.kindleup`; 258 frames before, 277 after, none moved
  (compared frame by frame).
- `npm run check`: no errors.
- `npm test`: 353 tests, 353 pass, 0 fail. New: `tests/tree.test.ts` (12: the nodes and order, the pins, the "soon"
  abilities, the respec price and its decay, learning and gates, growth's points, take-backs, slot 1, cleaning a saved
  tree, the string table, the display HP against the foe tables, the art frames), `tests/mods.test.ts` (4: the identity
  across 4 classes × 16 relic sets × the blessing, Bloodstone, every stat and its floors, the boss cap),
  `tests/keywords.test.ts` (10: Keen Edge 3 → 2 cuts on a real skeleton, the Third Cut chain 1-2-3-1, Burn ticks and
  Wildfire on a boss, Scorch, the Opening Strike and Exposed, Edge, Close Call, Ward Riposte, Last Stand, Stout Heart
  and the cap). Updated: `tests/gamepad.test.ts` (LS = tree, RB still dash), `tests/prompts.test.ts`,
  `tests/balance.test.ts` (Bloodstone's `bladeBonus`).
- `npm run build`: built.
- `npm run measure`: one value differed, `browser.renderTrace.overlaysAndBlink[0].ops`, the hash of the hurt-tinted
  atlas copy's pixels. Probe: with the tree's art left out of the art build (and every code change in), measure
  matched the old baseline exactly, so no rule or draw changed on a fresh save. The probe was reverted, the art
  rebuilt, the baseline re-recorded with `npm run measure -- --update` (that one value), and `npm run measure` then
  matched exactly.
- `npm run smoke`: 13/13. `scripts/smoke.ts` was updated for the new pause entry (the walk is now Skills, Settings,
  Controls, Title, Resume; the pad and keyboard steps take one more ↓), the pad's controls rows, and LS: it now opens
  the tree (asserted) and closes it again.
- A headless playtest (Chrome over CDP via `withBrowserSession`, sound off, the script kept outside the project): with
  no tree a crypt skeleton fell in 3 cuts; level 2 showed "Skill point! Press P" and "+1 · P"; P opened the tree with
  focus on Keen Edge; the panel body's `scrollHeight` equalled its `clientHeight` (592) at 1280 × 720 and at 1920 × 1080
  (frame 1060 × 640), and 597 / 597 mid-build; Enter learned Keen Edge, Enter again took it back, Enter learned it
  again; P closed; a skeleton then fell in 2 cuts. At level 12 the pad API learned across branches (LS opened, RB to
  Phantom Step, A, RB RB to Shield Bash, A, ↓ to Stout Heart, A: hearts 5/5 → 6/6), clicks learned Ember Bolt, Kindled
  Will and Scorch, X put Ember Bolt in slot 1 (the chip read "1 Bolt"); the info pane showed Keen Edge's ranks and
  "Skeleton: 3→2 hits" before it was learned; away from a shrine the respec read "Respec: at a shrine" (disabled). The
  slotted bolt hit a skeleton (9 → 6, its HP raised for the test) and set it burning: ticks 6 → 5 and 5 → 4 one second
  apart, then no more. At the crypt's first shrine with 100 souls the respec read "Respec · 20 souls"; it returned all
  11 points, emptied the ranks and slot 1, set the counter to 1, left 80 souls and 5/5 hearts, and the save held the
  empty tree. No console errors. Screenshots (outside the project): `t076-tree-fresh.png`, `t076-tree-fresh-1080.png`,
  `t076-tree-mid-build.png`, `t076-info-pane.png`, `t076-respec.png`, `t076-burn-foe.png`, `t076-hud-first-level.png`,
  `t076-glyphs.png`.

After the review (2026-12-13, after the last code change):

- `npm run art`: 11 images, atlas still 512 × 648; 3 more frames (`tnode.soon` 12 × 12, `tnode.tag.new` 18 × 9,
  `tnode.tag.slot` 7 × 9) at y 608 after `tnode.lock`; 258 frames at HEAD, 280 now, none moved (compared frame by
  frame).
- `npm run check`: no errors. `npm test`: 356 tests, 356 pass, 0 fail (new: the press cycle and the hearts rule in
  `tests/tree.test.ts`, now 14; Iron Bash II through an urn in `tests/skills.test.ts`; the art pin is 22 frames).
- `npm run build`: built.
- `npm run measure`: the same one value differed (the hurt-tinted atlas copy's pixel hash). Probe: with the three new
  frames left out of the art build and every code change in, measure matched exactly; the probe was reverted, the
  baseline re-recorded (only that value changed) and `npm run measure` then matched exactly.
- `npm run smoke`: 13/13 (24.9 s).
- A headless playtest (sound off; the script kept outside the project): no scroll at 1280 × 720 and 1920 × 1080
  (594 / 594), 600 / 600 mid-build and with 0 points; every one of the 32 nodes' info panes filled without the body or
  the pane overflowing; the focused node showed the 2-px ember outline; with 1 point Enter learned Keen Edge and Enter
  again took it back; with points to spare three presses went 1 → 2 → 0; at 2/5 hearts Stout Heart learned twice and
  taken back went 3/6, 4/7, 2/5; E went to Wind, Q back to Blade, → from the Blade root to the Wind root, → from Keen
  Edge to High Crescent; hovering Ember Bolt focused it and `1` put it in slot 1; the pane's button put Phantom Step
  there; with 0 points ten nodes showed the dimmed can't-afford state; at the crypt shrine the first press read "Press
  again: respec for 20 souls" with the focus on it and spent nothing, Enter then spent 20 souls and returned 13 points;
  toasts sat at the bottom left while the tree was open and back at the bottom right after. No console errors.
  Screenshots (outside the project): `t076-final-tree-fresh.png`, `t076-final-tree-fresh-1080.png`,
  `t076-final-tree-mid-build.png`, `t076-final-tree-poor.png`, `t076-final-info-pane.png`, `t076-final-glyphs.png`,
  `t076-final-respec-armed.png`, `t076-final-respec.png`.

## 5. Docs updated

design/SKILL_TREE.md (tags), CHANGELOG.md, CURRENT_TASKS.md, TECHNICAL_DEBT.md (TD-016 partly paid; TD-007 and
TD-010 notes), production/UI_UX_GUIDELINES.md, DEVELOPMENT_STATUS.md; after the review, design/SKILL_TREE.md §5 and §6,
UI_UX_GUIDELINES.md, CHANGELOG.md, CURRENT_TASKS.md (T-078 proposed) and DEVELOPMENT_STATUS.md again.

## 6. Next logical task

T-077: the second slot (Q, RB, a touch cell, a second chip), the four new abilities and their effects, and the bell art
for Ward Riposte.
