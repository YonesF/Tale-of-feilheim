# Vesperfen · Realm II

Since [T-111](T-111-stjernheim.md) (D-089), Maera's portal leads to Stjernheim, and Aurelheim also needs Sorenna beaten.
The passages below that send the wanderer straight on to the memory describe T-085 as first built.

[IMPLEMENTED] 2026-12-14 · T-085 · [D-062](../DECISION_LOG.md). A warded crossing from the Hollow Crypt
to the first golden memory. There is no second town or crafting tier.

## The last ferry

Maera's bells once called the drowned home. When the king demanded the dead return to war, she cut
the rope and lost her choir beneath the flood. The ferry's passengers left coins beside empty suits
of armour. One brought the memory of the golden kingdom. Now the broken bell hangs over its last keeper.

The signs at columns 7 and 90 teach the attacks. The keepsakes tell the passengers' side. The
120 × 15 map uses 16 px tiles, with column numbers starting at zero. Enter at 4, leave at 2.
Take the upper planks starting at 11 to the tithe at 25. Rest at Reed Chapel (39).
Cross the stone loft or double back from its east lip through the reeds to a chest at 46.
The upper route continues to a relic at 61. Both other chests use the keepsake payout.
Rest at Last Ferry (87) before the seals at 91 and 117. Maera wakes past the trigger at 94.
Shrines heal and set a death checkpoint for the current session. As in the crypt, continuing
a save starts in town. Return via the map.

## Encounters

- Skiff bearers (22 and 69) have four HP. They approach at 56 px/s and commit their facing
  within 54 px. The pole tilts before a 0.46 s rush at 180 px/s. Jump over or dash through. They alternate this with Ferryman's Sweep.
  At 33 px they brace for 0.58 s before sweeping 33 px to both sides for 0.20 s. Jump or back off.
- Cantors (32, 59 and 79) have three HP. They mark a 30 px column at the player's current
  centre, then strike there. Move after the mark appears. A solid loft roof blocks targeting below it.
  They alternate with Marshlight, opening with it beyond 54 px. The jade orb locks direction for
  0.70 s and travels low for 0.64 s up to 126 px. Masonry shortens the path. Jump or use a plank.
- Both wake within 104 px, deal one heart per hit and leave 0.90 s to counter. Each drops seven souls
  with a 25% flask chance. Base XP is seven for the bearer and six for the cantor before the existing ledger.
- Reed vents (14, 49 on the loft, 62) telegraph a 15 px rising hazard. Jump or take the bridges.
  They trigger within 72 px, warn for 0.72 s, recover for 1.40 s and have no hurtbox or payout.

## Maera

Two seals fall behind the title. Maera has 28 HP, deals one heart per hit and opens with a 1.65 s entrance.
The first phrase is low toll, Bellfall, rush, Undertow, pillar, Lantern Crossing. At 14 HP she cancels the current attack
and drifts 104 px toward open ground during a protected 1.3 s dirge. Five bells orbit her red mantle.
The second phrase is choir and answer, Lantern Crossing, Undertow, Bellfall, rush, low toll. A distant rush becomes a pillar.
The basic warning drops from 0.72 to 0.56 s and ordinary recovery from 0.90 to 0.68 s.

| Tell | Move and response |
| --- | --- |
| Sparks rise across the floor | Jump the 15 px toll. Being above it at the end of its 0.22 s pulse silences Maera for 1.55 s. |
| Chain rattles and a bell hangs between two sparks | Bellfall locks 40 px at the player's position for 0.94 s. The bell falls 52 px over 0.24 s and rests on the ground for 0.16 s. Bait it over Maera's centre and sidestep to earn a 1.85 s stagger. |
| Gold chevrons turn white in the rush direction | Dash through the 0.46 s rush or jump over it. |
| Inward arrows and two crests | Undertow warns for 0.68 s. Two 16 × 14 px crests travel 94 px inward over 0.58 s. Jump just before they meet, or dash through one toward the outside. |
| One marked column | Leave the 30 px pillar before it strikes for 0.22 s. |
| Jade lights and directional arrows | Lantern Crossing sends Marshlights in both open directions. Jump the outbound pass. They rise harmlessly for 0.55 s and return at 40 px above the floor, leaving standing room underneath. |
| Three marked columns, then ascending chimes | Move into a 42 px gap. The choir's answer marks four lanes offset by half a step, without retargeting. Return to a jade mark within 0.64 s. Each pulse lasts 0.22 s. |

The first hit during any warning or strike lands and raises a gold ward for the
rest of that cast, including the answer or return. The ring vanishes on recovery. A bowed mask with three jade
lights marks extended recovery. Blows during ordinary recovery remain unrestricted. High damage can
end a phase before the whole phrase plays. No change to the save, rewards or combat inputs.

On defeat the bells sink in a burst of bronze and jade, the seals lift and the portal forms at 114.
Victory grants 160 XP and one bonus skill point once per save. There is no repeat fight on that save.

## Integration and artwork

- `world/vesper.ts` authors the grid, encounters and unlock predicate. `world/areas.ts` and
  `world/types.ts` include the new area. Existing cave collision and lighting work without terrain edits.
- `game.ts` checks entry, handles portal interactions and map destinations, and connects the shared
  arena, death scan, HUD and save manager. The crypt portal requires `guardian`. The memory portal
  and direct Aurelheim entry require both `guardian` and `maera`. Existing saves retain previous memory
  rewards but need to defeat Maera. Save v3 already preserves extra boolean flags. The boss XP ledger
  independently prevents duplicate payout. Victory flushes the save immediately.
- `combat/vesper.ts` registers four kinds with the existing registry. `combat/foes.ts` accepts an
  optional target rectangle for separated strikes. The warning and damage use the same zone builder.
  `data/vesper.ts` and `data/xp.ts` hold balance. `systems/ui.ts` shows the new realm number.
- `scripts/art/vesper.ts` paints the estuary and the stonework into two 240 px bands of
  `public/art/vesper.png` at build time. The lower band follows the collision grid. The upper band
  carries the moon, towers and tidal reflections. The 215 KiB sheet loads alongside the main artwork.
  `world/fen-art.ts` draws the crowned mask, pleated robes, bells, hand poses and water at logical resolution
  through `systems/render.ts`. The palette pairs oxidised jade water and dark slate with split bronze
  bells. Distant towers move at 0.33 camera speed. Causeway tiles are culled horizontally.
  The painter builds native poses around the feet, 26 px high for the drowned and 47 for Maera before
  ornaments. Warning lifts the shoulders, recovery lowers them, and death sinks and fades over 0.94 s.
  Reduced motion freezes decorative cycles. The existing effects bus plays two new inharmonic bells
  in `scripts/sound.ts` under src. Wind continues beneath them.
- `scripts/measure.ts` sets both unlocks in isolated Aurelheim fixtures. `scripts/perf.ts` enters
  through the new memory landing. The baseline JSON is unchanged. Since T-111 both also set `sorenna`, and
  `scripts/perf.ts` goes in from Stjernheim's `memory` landing.

## Validation

Run `node --test tests/vesper-art.test.ts` for reproducible painting and surface coverage.
Run `node --test tests/vesper.test.ts` for save round trips, reward replay, shrine clearance, gates,
passage, aim lock, damage windows and phases. Registry coverage and XP pins live in
`tests/foe-registry.test.ts` and `tests/balance.test.ts`.

2026-12-14: type check and production build passed, 425 Node tests and all 15 smoke steps passed.
The balance comparison matched exactly. A short Aldric performance run at 1× and 4× CPU throttle
held 60 fps. A separate 100-render Vesperfen spot check averaged under 1 ms per render in headless
Chrome on the development PC. This is not a low-end frame pacing benchmark.

In an isolated muted dev build, try the locked route, trigger the Guardian victory handler, visit the
crypt portal, cross the loft with movement and attack inputs, then lose at the seals. Check the return
both without a shrine and after resting at Last Ferry. Retry, jump the toll, strike during openings,
enter Aurelheim and reload. In the scripted browser runs both respawns worked, the fight ended, the
memory loaded, and the reload had one portal, no Maera and one bonus entry per defeated boss.
T-086 scripted browser comparison (five starting hearts, Blade, muted, 60 updates/s, one run each).
The pursuing player pressing attack every five ticks died at 16.05 s to Bellfall after taking hits
from toll, Bellfall, the choir answer and Undertow. The player who sidestepped, jumped and attacked
in openings won in 15.47 s without taking damage. Times include entry. These are harness checks.

T-087 · PixelFX pass. Tested sweep reach, orb wall stops, alternating casts, high and low collisions
and cancellation on death. A scripted Blade run reached victory at 18.5 s with one hit from the
outbound lights. Attack spam fell to Undertow at 17.88 s. The game ran muted. See
[asset provenance](../production/ASSET_MANAGEMENT.md#vesperfen-combat-effects) for the bake process.

T-088 · With the same scripted Blade inputs, continuous pursuit and attacks lost to the choir answer
at 12.23 s. Timed movement and counters won at 20.05 s with one hit from the outbound lights.
Regression tests cover the vent trigger at base running speed and ward release on short casts.

[VALIDATE] Human difficulty across classes, live audio balance and physical touch/gamepad play.
