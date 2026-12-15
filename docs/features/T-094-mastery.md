# T-094 · Tier-five abilities

[IMPLEMENTED] 2026-12-14 · D-072 · [Tree rules](../design/SKILL_TREE.md)

The right side of the final row holds an active skill for each branch. Five distinct skills
in the branch unlock both final choices. Each costs three points. You can own both and equip
the ability in either slot. All older IDs, saves, cooldowns and XP sources stay unchanged.

| Branch | Ability | Active frames at 30 fps, starting from zero | Base cooldown |
| --- | --- | --- | --- |
| Blade | Crownfall | 8–11. A falling blade strikes 36 px ahead for 2, or 3 against targets at or below half health. | 7 s |
| Wind | Echo Wing | 4–9 outbound from 8 to 64 px, 10–14 returning to 8 px. Deals 1 once per target per pass. | 6 s |
| Ember | Pyre Heart | 4–9 with 42 px reach on either side. 10–12 with 18 px reach. Each wave deals 1 and uses Ember hit and kill rules. | 8 s |
| Bulwark | Star Aegis | 4–10. Hits within 34 px on both sides for 2. Throws susceptible survivors outward at 220 px/s and triggers Exposed. | 9 s |

Frames and hit areas share the release origin and wall limits. Echo Wing uses maximum outbound
reach for clipping both passes. Dash cancels the move. Bosses retain their damage cap and resist throws.

## Artwork

The new sigils in `scripts/art/skill-tree.ts` supply the 16 px tree art and 12 px HUD crops.
Run `npm run art` to rebuild the atlas. The new animations occupy rows 13–16 of the
1536 × 1024 sheet, with sixteen 96 × 64 frames per row. To edit, use the PixelFX core painter
in `scripts/bake-skill-casts.mjs` with the sibling PixelFX checkout and run
`node scripts/bake-skill-casts.mjs`. An optional output path adds a contact sheet.
No preset effects or runtime PixelFX dependency are used.

## Verification

- Learn five distinct nodes, buy a final ability and equip it in slot two. Reload and check the
  icon and selection. Repeat in each branch. The browser check used a separate build for each cast.
- Frame tests cover the delayed hit, half-health threshold, return pass, walls, narrower second
  pulse and outward throws. Save tests cover gates, price, persistence and HUD frames.
- Type check and build passed. 464 tests and 15 browser smoke checks passed. The board fit at
  1280 × 720. Compact boards retain scrolling. A diagnostic reconstruction of the earlier
  atlas reproduced both previous hurt-flash hashes. Only those two hashes changed and the
  final measurement matched. A repeat bake produced an identical PNG.
- [VALIDATE] Full-run difficulty and input feel on physical controllers and touch devices.
