# The skill tree (step C): the four new abilities, their effects and the second slot

## Summary

- **Task:** T-077 · **Milestone:** M2 · **Priority:** P1
- **Status:** done 2026-12-13 (uncommitted; the owner commits)
- **Owning docs:** [Skill tree](../design/SKILL_TREE.md#4-original-tier-four-abilities-4-implemented-t-077) (the spec, §3 slots, §4
  abilities, build order C)
- **Approval:** [D-058](../DECISION_LOG.md#d-058-growth-by-xp-and-levels-and-the-skill-tree-owner-2026-12-12). This is
  step C of three; step A was T-075 and step B T-076.

## 1. The existing system

After T-076 the tree had 32 nodes, but the four tier-4 abilities (Iron Gyre, Lingering Shade, Kindling Pillar,
Warding Bell) were shown as sealed "Coming soon" tablets and could not be learned. There was one slot (R / LB / the
touch Skill pad) with one cooldown on `PlayerController`, RB was a second dash, and Ward Riposte's pulse was drawn
with the Shield Bash's `fx.ward.2` as a placeholder.

## 2. What was built

- **Ability data** `[IMPLEMENTED]`: `src/game/data/abilities.ts` (new, deep-frozen) holds every number from spec §4:
  `IRON_GYRE`, `LINGERING_SHADE`, `KINDLING_PILLAR`, `WARDING_BELL`, `SLOT_RULES` (buffer 0.12 s, 2 slots), the
  `ABILITIES` map, `ActionId` (a class skill or an ability) and `actionInfo()`. `data/tree.ts` no longer marks the four
  nodes `soon`; `mods.ts` gives every ability its own cooldown (7, 8, 6, 9 s) and hit (Gyre 1, Pillar 2, Bell 1, all
  + Kindled Will; the shade's damage is the blade's), with the 2 s floor.
- **The abilities in play** `[IMPLEMENTED]`: `src/game/systems/abilities.ts` (new) resolves and draws them; `ClassSkills`
  hands an ability in flight to it and calls its `update`, `draw`, `glows`, `addLights`, `guard` and `clear`, so Game
  and the renderer reach both alike. Damage goes only through `strike()` (boss cap 3).
  - **Iron Gyre**: planted wind-up 0–0.14 s, spin to 0.50 s at 45 % of the run (also in the air, falling at most
    120 px/s), recovery to 0.62 s; pulses at 0.16 and 0.34 s strike every foe in the ring once each (urns and walls
    too); pulse 2 throws non-bosses outward at 140 px/s (Exposed). Hitstop 0.04 s a pulse, shake 0.15. A dash cancels
    it from pulse 1 on. Light r 24 s 0.5.
  - **Lingering Shade**: wind-up 0.10 s (the wanderer flickers teal), then a shade stands where you stood when you
    cast, for 3.0 s or 4 mirrored swings. Each swing you start (chain and Third Cut) is repeated 0.06 s later from the
    shade with your own box moved there (the crescent's box for a Third Cut), for that swing's blade damage (base,
    Keen Edge, Bloodstone), none of Edge, Exposed (Opening Strike) or Drawing Cut. It is untargetable. Its body is the
    hero frames in `PHANTOM_TINT` at alpha 0.6, its slash `fx.slash` / `fx.arc` in the same tint; it dissolves 0.6 →
    0.4 → 0.2 over 0.18 s.
  - **Kindling Pillar**: aimed 64 px ahead (or at the face of a wall closer than that), on the first floor from 16 px
    above the feet to 48 px below (feet height if none); planted wind-up 0.16 s, then you are free; erupts at 0.32 s,
    burns to 0.56 s; 2 (+ Kindled Will) once a foe, Scorch sets it burning, non-bosses are launched (vy −200, Exposed).
    It hits with the foe's own facing as `dir` (struck from below, so a front guard cannot turn it). A wind-up cut
    short calls no pillar. Light r 32 s 0.8, 8 rising embers.
  - **Warding Bell**: wind-up 0.10 s, hold to 0.70 s, planted (you can turn); its slot pressed again after 0.25 s rings
    it early; recovery 0.18 s. Every blow that reaches `hurtPlayer` in the hold is turned aside from any side: +1 Toll
    (max 2), 0.05 s hitstop, the new `toll` sfx, and Ward Riposte answers it as a guard. A blow of 2 or more cracks
    it: 1 damage lands and the bell ends unrung. The ring (72 × 16 on the feet) deals 1 + Toll (+ Kindled Will),
    stuns non-bosses 0.8 s and grants a ward heart for a Toll. Toll pips are two 3 × 3 `fillRect`s above the dome.
- **Two slots** `[IMPLEMENTED]`: a new action `skill2` on Q (`KeyQ`, not used in play before; in the tree screen Q/E
  still jump branches) and pad RB (RT and B keep the dash; the pad's dash text now reads "B or RT"). `PlayerController`
  keeps a cooldown per skill or ability (`cds`), so each slot shows its own and a swap never resets one; `skillCd` /
  `skillCd2` read and set the slotted ones; each slot has its own 0.12 s buffer; one skill or ability is in flight at a
  time. `systems/tree.ts` gained `slot2Skill`, `slotOf`, `assignSlot` (swaps; slot 1 is never left empty), `autoSlot`
  (a skill or ability just learned fills an empty slot 2) and `normalizeSlots`; a respec resets the slots to
  [class skill, empty].
- **HUD and touch** `[IMPLEMENTED]`: a second HUD chip (`.g-skill[data-slot="2"]`, Q / RB, hidden while slot 2 is
  empty) and a touch button in the actions grid's free top-left cell (`data-t="skill2"`, hidden while empty).
- **Tree screen** `[IMPLEMENTED]`: the abilities show their own icons; a slotted node carries a painted "1" or "2" tab;
  the head shows both slots' chips; the info pane has a button per slot ("Set as slot 1 / 2", "In slot N"); `2` and pad
  Y put the focused node in slot 2 (`1` / X slot 1); learning one into an empty slot 2 says "It is in slot 2."
- **Controls**: new rows "Q" / "RB" / "The button above Skill" for slot 2; the slot-1 row no longer promises "five
  seconds or less".
- **Art** `[IMPLEMENTED]`: `scripts/art/ability-fx.ts` (new) paints 24 frames on its own sheet with its own count pin:
  `fx.gyre.0–3` (60 × 30, the ring in front of the body), `fx.gyreback.1–3` (60 × 30, its dimmed half behind the body,
  drawn before the wanderer by `ClassSkills.drawBack` so the ring passes behind the head), `fx.shade.0–2` (22 × 26),
  `fx.pillar.0–3` (20 × 56), `fx.bell.0–2` (40 × 36), `fx.knell.0–1` (72 × 16), the icons `skill.iron-gyre`,
  `skill.lingering-shade`, `skill.kindling-pillar`, `skill.warding-bell` (12 × 12 on `icon()`'s plate) and
  `tnode.tag.slot2` (7 × 9). Packed after the tree's sheet; the atlas grew from 512 × 648 to 512 × 736; none of the 280
  earlier frames moved.
- **Ward Riposte** now draws its pulse with the knell (`drawKnell`, `fx.knell`) instead of `fx.ward.2`, fading over
  the pulse's own 0.16 s (`drawKnell`'s `show`).

## 3. Calls made in this step

- **Cooldowns belong to the ability, not the slot** (`PlayerController.cds`), so moving an ability between slots can
  neither reset nor share a cooldown; Close Call and Anvil Strike cut every cooldown.
- **The class skill cannot leave slot 1 for an empty slot 2** (`assignSlot` → "Slot 1 always holds a skill"), so
  slot 1 is never empty. Slot 1 still stores the class's own skill as `null`.
- **The bell's crack is decided by the blow's damage (≥ 2)**: today only the Guardian's slam and charge deal 2. One blow
  counted twice within 0.25 s is one Toll (`tollGap`); the toll flash lasts 0.1 s.
- **A dash cancels the bell's hold and the planted wind-ups**, as it does the class skills; the gyre only from pulse 1;
  the travelling skills still cannot be dashed out of.
- **The pillar's base flare is 18 px** (the spec said 20) so the box is exactly the painted 18 × 56 (R-C3). It does not
  strike urns or walls. Its floor search starts 16 px above the feet, so it stands on a step up as well as down.
- **The gyre's box is 56 × 24** (spec: "about 56 × 26"), the measured bounds of `fx.gyre.2`, centred on the body.
- **The shade's Third Cut uses the crescent's own box**, moved to the shade, as the wanderer's does.
- **The shade casts at 35 % of the run** (`castRun`), like the other short casts that let you step.
- **No new tint**: the shade's teal is `PHANTOM_TINT`, already pre-warmed in `HIT_TINTS`.
- **Sounds**: one new sfx, `toll`; the gyre uses `charge`, the pillar `kindle` / `flare`, the shade `gust`, the bell's
  ring `bell` and its crack `break`.
- **In the air the bell and the pillar wind-up move like the other planted skills** (planted on the ground only).
- **Empty slot 2 shows nothing**: no HUD chip, no touch button; the tree's head shows "2 —".

## 3a. The review's findings (2026-12-13) and what was done

Three reviews (rules, art, playtest) read the change. Their findings and the outcome of each:

- **Fixed: Ward Riposte's knell cut out at about 27 % alpha.** `drawKnell` faded over the bell's 0.22 s while the pulse
  is dropped at 0.16 s. It now takes the length it is shown (`show`, the bell's by default); Ward Riposte passes
  `TREE_FX.wardRiposte.show`. Test: a knell's alpha reaches 0 at the end of either length.
- **Fixed (art), each checked against a pixel dump and the enlarged sheet:**
  - Iron Gyre: the ring is split into `fx.gyre` (the half in front, θ ≥ 0) and `fx.gyreback.1–3` (the half behind,
    gold3 and gold1 through a 50 % Bayer), drawn before the wanderer, so the head shows over the far side and the band
    passes in front of the legs. f2's white head is in front (a turn on from f1) and shorter, with steel6 and gold4
    trailing it; its sparks moved clear of the band (46, 3), (54, 24), (8, 25). f0's dotted quarter is one dot every
    2 px of arc and keeps clear of the glint. Test: the front frames paint nothing above the body's centre, the back
    frames nothing below. The box is unchanged (56 × 24, the union of both halves of f2).
  - Lingering Shade: the wisps stand on the flanks (x 0–3 and 18–21), outside the body, so they show; in f2 only the
    part above each root lifts (the root stretches to meet it) and only the top third thins. f0's core is 2 px, centred,
    and its ends narrow to 2 px of #8fd6c8 and #b8ece0; the lone #4f9e94 flank pixels are gone.
  - Kindling Pillar: each side of the column wavers on its own phase, with a fire3 rim on every row, so it no longer
    reads as beads; no fire6 in the tip or the 6 rows under it, the tip's rim cools to fire2. f1's base flare is fire3
    with a fire2 rim (whole on the ground row). f2's tongues lean out from the rim a pixel every two rows, in fire3 with
    a fire2 tip, only where the column is not. f3's top narrows and dissolves over rows 20–28 with nothing above, and
    four small fire1 / fire0 puffs replace the smoke lid.
  - Warding Bell: f0's apex sits on the dome's own top row (y 2); the pane is painted after mirroring across the full
    width (no seam) and keeps a pixel clear of the band; f2's rivets moved to (2, 11) and (9, 3), 2 px clear.
  - Knell f0: its last 6 px each end dissolve through the dither and its one-row ends are #9cc4ec.
  - Icons: the gyre's is a closed ring round an upright sword (far arc behind the blade, near arc in front, no guard);
    the shade's two figures have heads, shoulders and legs, the shade a step up and behind; the pillar's has uneven
    tongues, a white-hot heart only low down and a flared foot; the bell's is a bell (crown, body, lip, clapper) on a
    shield, clear of its rim. The slot-2 tab's "2" is rounded (`scripts/art/tree-fx.ts`).
- **Not fixed here, a T-076 item: High Crescent II's launch lifts only skeletons**, and at rank II the Arc's 3 kills a
  skeleton first; every other foe (Aurelheim's too) is staggered, which already Exposes it. Confirmed again in a rerun of
  the review's playtest (`Arc launch (HC II) skel vy min 0 exposed false hp 0/3`). Making it lift other foes changes the
  `Foe` base and Aurelheim's foes, outside this step; proposed as T-080. The pillar has the same limit.
- **Not changed, now decided: the bell turns hazards too** (the owner, D-059). A spike pit's or timed spike's blow reaches
  `hurtPlayer`, so it is turned aside for a Toll and the ring grants a ward heart. Spec §4D says "every blow that reaches
  hurtPlayer", so the code follows it. The owner kept it (Q-018 answered by D-059).
- **Not changed, as specified: R and Q on the same frame cast slot 1 only.** One in flight and a 0.12 s buffer (spec §3)
  means the Q press runs out while the Arc is still going.
- **Not changed: a pillar called just before death still erupts during the death fade.** Every in-flight effect behaves
  so (the bolts too: `skills.update` runs while dying); `clear()` runs on the respawn's area entry.
- **Fun notes, no change:** the L10-A gyre leaves a skeleton on 1 HP 32 px out, so the follow-up Opening Strike lands
  only when the foe is still Exposed; a bell that turns no blow deals 1 on a 9 s cooldown. Both are for T-079's pass.

## 4. Verification

Run on 2026-12-13, after the review's fixes (the last code change):

- `npm run art`: 11 images, 236.0 KiB, atlas 512 × 736; 304 frames, the 280 at HEAD in the same place (every rect
  compared with HEAD's `atlas.ts`; no painter of a HEAD frame changed).
- `npm run check`: no errors.
- `npm test`: 376 tests, 376 pass, 0 fail. New `tests/abilities.test.ts` (20): the pins; Kindled Will and the floor;
  the gyre's pulses, throw and cooldown, on the Guardian (4 with Kindled Will, never thrown), its dash cancel and 45 %
  walk; the shade's position, four mirrored swings dealing 1, 2, 1, 2 with Keen Edge I, its 3 s life and dissolve, no
  Opening Strike bonus; the pillar's spot, eruption at 0.32 s, 2 damage once, launch and Exposed, the wall face, a
  cancelled wind-up, Scorch's Burn, the Guardian (3 with Kindled Will, struck with its own facing, never Exposed); the
  bell's Tolls from both sides (max 2, one per blow), ring for 1 + 2, stun, ward heart, early ring, crack (1 lands, no
  ring), on the Guardian with Ward Riposte; the slots (auto-slot, swap, "only", respec); two slots in play (one in
  flight, the 0.12 s buffer, cooldowns that follow a swap); the R-C3 boxes for the gyre (both halves of f2), the pillar
  and the knell; the 24-frame sheet after the tree's; at most 8 particles a burst; the gyre's front frames below the
  body's centre and its back frames above; a knell fading to nothing over the bell's and Ward Riposte's lengths.
  Updated: `tests/tree.test.ts` (the abilities are learnable), `tests/gamepad.test.ts` (RB → `skill2`),
  `tests/prompts.test.ts` (rows and "B or RT").
- `npm run build`: built.
- `npm run measure`: the same two values differed as in the build, `browser.renderTrace.overlaysAndBlink[0].ops` and
  `[1].ops` (op counts 89 and 84 unchanged, new hashes). Both record the tinted copy of the whole atlas (the hurt tint):
  `[0]` hashes its pixels, `[1]` names its size. Probe: with `abilityFxSprites()` left out of `build-art.ts` (atlas
  512 × 648) and every code change in, `measure` gave exactly HEAD's values (`89#38c4d9fd8c5f4c45`,
  `84#95b94bd4a63c9f99`), so the drift is the new atlas pixels only. The probe was reverted (`build-art.ts` byte-equal
  to before), the art rebuilt, the two values re-recorded with `npm run measure -- --update`, and `npm run measure`
  then matched exactly (11.2 s).
- `npm run smoke`: 13/13 (25.0 s). Step 13 also checks slot 2: no chip and no touch button while empty; with Iron Gyre
  in it the chip reads "Iron Gyre ready (Q)", "RB" on a pad, the touch button reads "Gyre", Q casts it and slot 2
  recharges while slot 1 stays ready; the six touch buttons fit at 360 × 640 and 640 × 360.
- A headless playtest (Chrome over CDP via `withBrowserSession`, sound off, a blade wanderer at level 40, the game loop
  stopped and stepped at 1/60 s, the script kept outside the project). In the tree screen each ability was learned by
  clicking up its branch: Iron Gyre went into the empty slot 2 by itself ("Learned Iron Gyre. It is in slot 2."), the
  other three did not displace it; `1` on the gyre swapped it with the Rising Arc (chips "1 Gyre | 2 Arc"); `2` on the
  bell put it in slot 2 ("1 Gyre | 2 Bell"). In the crypt: the gyre (pictured at 0.08, 0.22, 0.30 and 0.45 s) killed a
  skeleton on each side (2 a pulse with Kindled Will I), slot 1 then read 6.23 s, the HUD "Iron Gyre recharging |
  Warding Bell ready (Q)"; on the Guardian 4 (24 → 20), no stun. The shade, the wanderer 60 px away, struck a skeleton
  1, 1, 1 (3 → 0). The pillar killed a skeleton; on the Guardian 3 (24 → 21), Scorch's Burn to 19, never launched. The
  bell turned a blow (Toll 1, hearts 6/6), rang and killed the skeleton, granted a ward heart, slot 2 then 8.30 s; a
  2-damage blow cracked it (6 → 5); on the Guardian it rang for 2 (24 → 22), no stun. No console errors. Screenshots
  (outside the project, `scratchpad\shotsUI\`): `t077-final-gyre-f0…f3.png`, `t077-final-shade-f0…f2.png`,
  `t077-final-pillar-f0…f3.png`, `t077-final-bell-f0…f2.png`, `t077-final-knell-f0.png`, `t077-final-knell-f1.png`
  (the ring's 0.08 s freeze holds it on f0), `t077-final-hud-two-chips.png`, `t077-final-tree.png`,
  `t077-final-tree-zoom.png`, `t077-final-tree-slotted.png`, and every frame of the sheet enlarged in
  `t077-final-sheet.png`.
- The review's three playtest scripts, rerun on the fixed build (same harness): the results the review reported
  (the seven builds' points clean; the per-build damage table; no single cast over 7 on the Guardian, no hit over 3;
  the bell's Tolls, early ring and clean-ups; the slots, Q in the tree and pause screens; area entry and death). Reduced
  motion: peak particles over the baseline 11 normally, 7 reduced (the review saw 19 and 7; a peak count, not a
  per-burst one). A 20 s seeded stress bot (R, Q, attack, dash, jump,
  6 skeletons and the Guardian, all 8 skills rotated through the slots): every skill ended (longest 0.62 s), update +
  render p50 0.30 ms, p99 0.80 ms, max 1.90 ms. No console errors.

**Not done here:** the playtest-bot pass on the Guardian's and Aldric's fight times against the 90–180 s target (build
order C) was not run (T-079). How the effects read in motion was judged from stills and the enlarged sheet only.

## 5. Docs updated

design/SKILL_TREE.md (tags, §3 slots, §4 as built), CHANGELOG.md, CURRENT_TASKS.md (T-077 done, T-079, T-080),
DEVELOPMENT_STATUS.md, DECISION_LOG.md (Q-018), production/ART_DIRECTION.md (the ability sheet),
production/UI_UX_GUIDELINES.md (slot 2, the chips), and the T-076 feature doc (the placeholder note and its
`[VALIDATE]` list, checked in the review's playtest).

## 6. Next logical task

T-079, the fight-time bot pass for the Guardian and Aldric with the abilities (build order C's last line), then T-078 (the
tree's painted art) or the P0 polish tasks T-070 and T-071 above it in the queue.
