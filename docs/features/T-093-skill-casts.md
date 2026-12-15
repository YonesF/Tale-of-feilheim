# T-093 · Four more abilities

[IMPLEMENTED] 2026-12-14 · D-071 · [Tree rules](../design/SKILL_TREE.md)

Each branch has two independent tier-four choices. Each costs two points once three different
skills are owned in that branch. Both can be learned and equipped together. Investing a second
rank does not increase the owned count. Save v3 retains the same IDs for all older skills.

| Branch | New ability | Base effect | Cooldown |
| --- | --- | --- | --- |
| Blade | Rift Cross | Two intersecting cuts 24 px ahead. Each can hit each target once for 1. | 5 s |
| Wind | Gale Snare | A vortex 34 px ahead deals 1. Foes that can be staggered are drawn toward the caster and Exposed. | 6 s |
| Ember | Ash Comet | A low piercing shot travels from 8 to 86 px ahead with a 10 px half-width. Deals 2 once per target and triggers Ember effects. | 7 s |
| Bulwark | Frostwake | A 76 px spread centred at the feet deals 1 and stuns ordinary foes for one second. | 8 s |

The new casts lock their position when started. A dash cancels the cast and leaves the cooldown spent.
At 30 animation frames per second, frame 4 releases each ability. Rift Cross resets its hit list
at frame 9. Damage ends after frame 11, or 13 for Ash Comet. The last two frames are always
recovery. Combat and rendering share the cast offset, clock and wall limits. Bosses resist control
and use the existing per-hit damage cap. The original eight actions keep their combat timing.

## Art workflow

Use PixelFX core to draw every new skill effect from scratch. The owner requested original effects,
so do not import catalogue effects or use a recoloured preset. The source is
`scripts/bake-skill-casts.mjs`. Place the PixelFX checkout next to the game as `../pixelfx`
and run `node scripts/bake-skill-casts.mjs preview.png` to bake the sheet and an optional contact
sheet. Inspect the release and recovery at game scale. The baker checks every frame for visible
ink and every end time for a clear frame. The MIT notice is in `public/licenses/pixelfx.txt`.

The 1536 × 768 sheet in `src/game/world/skill-casts.png` contains twelve rows of sixteen 96 × 64
frames. The first eight provide cast effects over the earlier combat art. Rows nine through twelve are the
tier-four skills' full effects. [T-094](T-094-mastery.md) adds rows thirteen through sixteen. The build uses this sheet directly. The renderer draws one mirrored
frame per active cast without loading the PixelFX runtime. Run `npm run art` to regenerate HUD
and skill icons separately. Keep row order in `src/game/data/casts.ts` synchronized with the bake.

## Verification

- Learn the third distinct skill in a branch, buy either tier-four option and inspect its refund.
  The preview must never clear an equipped ability. Test both slots, cancel with a dash and reload.
- Tests cover the new gates, HUD icons, save round trips, casts, repeated hits, wall stops,
  crowd control and boss resistance. Browser checks equipped and cast all four new skills.
- Two hurt-flash draw-operation hashes changed because the canvas cache hashes the whole tinted
  atlas. A diagnostic run restoring the old 512 × 736 extent and masking only the appended
  icons matched the prior baseline exactly. Only those two hashes were updated.
- [VALIDATE] Human balance testing across classes, physical touch controls and gamepad feel.
