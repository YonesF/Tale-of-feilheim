# A skill for each class

## Summary

- **Task:** T-048 · **Milestone:** M1 · **Priority:** P1
- **Status:** done 2026-12-11
- **Owning doc:** [Skill tree](../design/SKILL_TREE.md#class-skills-implemented-d-039-t-048)
- **Approval:** D-036 gave the classes a look and a small lean, and left their skills to the skill tree. On
  2026-12-11 the owner asked for each class to have its own skill, chose each one and how it plays, and asked that the
  effects follow pixelfx's principles ([D-039](../DECISION_LOG.md#d-039-a-signature-skill-for-each-class-t-048)).

## 1. The existing system

Every class played the same kit: the two-swing blade chain, the dash, jumping and interacting
([COMBAT_SYSTEM.md](../design/COMBAT_SYSTEM.md)). Classes differed only by a lean (`CLASS_LEANS`).

## 2. Intended improvement

One signature skill per class, on `R` (keyboard), `LB` or `LT` (gamepad) or a Skill pad (touch), ready from the
start, on a five-second cooldown, with effects in the class's own colours.

## 3. Acceptance criteria

- [x] Blade, **Rising Arc:** after a short wind-up a crescent sweeps from in front up over the head; 2 damage to every
      foe it touches (once each), including flyers above; foes that survive are thrown back. The box is exactly the
      painted crescent.
- [x] Wind, **Phantom Step:** a long dash (about 4½ tiles) that nothing can touch; the phantom left behind cuts every
      foe passed for 1. A wall ends it early.
- [x] Ember, **Ember Bolt:** a bolt leaves after a short wind-up, flies straight until it meets the first foe (2
      damage) or a wall, and bursts; it burns out after 1.6 s or off screen.
- [x] Bulwark, **Shield Bash:** a short charge behind the shield that turns aside blows from the front; the first foe
      met takes 1 and is stunned for 1.2 s (it neither moves nor attacks), and the Bulwark recoils.
- [x] Skills do full damage to bosses, but never stagger or stun them.
- [x] The cooldown is 5 s for every skill and starts at the cast. Saves from before have no look, so they cast the
      Blade's Rising Arc; a skill is ready on every new start and after death.
- [x] The HUD shows the skill's icon where foes are, with its key (`R` or `LB`) and the cooldown draining;
      the touch Skill pad is named after the skill and dims while it recharges. The controls lists and fight tips name it.
- [x] On a 360 px phone the five touch actions and the walk pad fit side by side.
- [x] Required checks pass; the balance baseline changes only where the hurt-tinted atlas copy is named.

## 4. Dependencies and risks

- **Needs:** T-044's classes (`heroLook.cls`), `PlayerController` and `PlayerCombat`, the Foe base, the atlas build.
- **Feel:** each skill follows pixelfx's acts (wind-up, release, a freeze on hit, recovery) with seeded or no
  randomness; the effects are new art painted here, nothing copied.
- **Atlas:** the 26 effect frames get rows below the Cloakwright's stall, so no frame moves. The atlas grows from
  512 × 550 to 512 × 620, which renames the tinted atlas copy in two recorded frames of `npm run measure`.
- **Scope:** one fixed skill per class. Slots, more skills and points stay with the skill tree in M3 (D-020, D-022).

## 5. Plan

1. `src/game/data/skills.ts` (the table) and `scripts/art/skill-fx.ts` (the effects and icons), packed by `build-art.ts`.
2. `PlayerController`: casting, the buffer and cooldown, the phantom's and the bash's movement, poses.
3. `src/game/systems/skills.ts` (`ClassSkills`): hits, bolts, the phantom's cut, the guard and stun; drawing and light.
4. Wiring: `R`, `LB`/`LT`, the Skill pad, the HUD chip, controls rows and tips, foes' `stagger` and `stunT`.
5. Unit tests (`tests/skills.test.ts`), smoke step 13, the re-recorded baseline; then the docs.

## 6. Verification

- `npm run check`: clean. `npm test`: 194/194 pass (12 new in `tests/skills.test.ts`). `npm run build`: clean
  (art 11 images, 178.4 KiB, atlas 512 × 620).
- `npm run smoke`: 13/13 pass in about 23 s. Step 13 starts from a save without a look (Rising Arc), presses the real
  `R` key, cuts a skeleton and the crow over the head, checks the cooldown and the touch pad's label, then switches
  class: the Phantom Step cuts two skeletons, the Ember Bolt waits for its wind-up and bursts on a skeleton seven tiles
  away, and the Shield Bash turns a blow aside and stuns a skeleton, which then holds still. In the crypt it checks the
  HUD chip (icon, aria-label, `R`/`LB`, cooldown) and the touch pads at 360 × 640 and 640 × 360.
- `npm run measure`: `npm run measure -- --update` changed exactly two values, `browser.renderTrace.overlaysAndBlink`
  0 and 1 (the hurt-tinted atlas copy is named by its size, 512 × 620 now). Then an exact match. `npm run perf`:
  every scene within budget.
- The 20 breaks `K1`–`K12` (unit and art), `K13`–`K19` (smoke) and `K20` (measure) each fail a check.
- Inspected at 1280 × 720 and 390 × 844, each skill frozen mid-effect in the crypt, plus the HUD chip and the creator's
  class cards. The first shots found the crescent too thin, the burst's glow too wide, the crescent shrinking during
  the hit's freeze and the stun stars too small; all were fixed before these checks.
- `[LIMITATION]` No automated check sees the skills' effects drawn (TD-038).

## 7. Docs updated

Skill tree, combat system, D-039 (and D-036's consequences), UI and UX guidelines, art direction, technical
architecture, system dependencies, testing and QA, technical debt, development status, the task queue, the changelog,
the roadmap, the reading roadmap and CLAUDE.md.

## 8. Next logical task

None queued in M1: T-014 waits on Q-013 and T-017 on the owner (TD-014). The skill tree (M3) can grow from these four
skills: slots, more skills per branch and points.
