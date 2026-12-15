# T-097 · Realm HUD

[IMPLEMENTED] 2026-12-15 · D-075

The location plaque uses a crowned steel visor, a miniature scene for the current place, and a bronze rim with stepped corners. The lower rows group combat and inventory
above the level, XP and unspent skill points. Full hearts are red, lost hearts are dim
violet and ward hearts are gold. Skill keys and cooldowns still follow the live slots.

## Location artwork and XP (T-105, D-083)

Run `npm run art` to bake the HUD images from `scripts/art/realm-hud.ts` and
`scripts/art/hud-scenes.ts`. The crest is 29 × 32, the frame 23 × 23 with ten-pixel
slices and the heart strip 33 × 10. The main atlas is unchanged.

The 94 × 1026 panorama strip has 38 rows of 94 × 27, the last eight for Stjernheim (T-111). The Awakening Grounds keeps
its original sunset and serves as the fallback. Add new names to
`src/game/data/hud-scenes.ts` and paint their landmarks in the corresponding switch.
`GameUI.setArea` updates the CSS row only on a title change, including region boxes
and return trips. The location, biome and quest logic remain with the existing triggers.

XP keeps its existing 64 steps. Bronze fittings flank the ten divisions, a bright
edge marks the fill and the level sits in a separate badge. The progress bar exposes
its percentage, level and waiting skill points to assistive technology.

Checked the eight East Road scenes and the return to the Reach in Chrome. Reviewed
both large and compact displays, including the 320 and 390 px phone layouts.

Check an empty Awakening Grounds HUD and a fully equipped Hollow Crypt HUD. At 960 px
wide or less, or 580 px high or less, the compact layout reduces the art. Through 540 px
wide the buttons share the top row with the name. Check that closing an open panel
takes priority over those buttons. Below 380 px the crest yields to the name.

Chrome checks covered twelve layouts from 320 × 568 to 1920 × 1080 with sample HUD
states including a ward, missing health and both skills. The art tests verify source
dimensions, transparency, deterministic sky and the three heart silhouettes.

## Outdoor compass (T-106)

D-084 · Feilheim, the East Road and Aurelheim share a bronze scale. The teal gem tracks
the player in half-tile increments. The nearest landmark is selected by horizontal
distance. Hovering a marker previews it until the pointer leaves. At the destination
only the name remains. Distances ignore elevation and obstacles.

The 9 × 225 sheet comes from `scripts/art/compass.ts`. Register new labels in
`src/game/systems/compass.ts` and paint a 9 × 9 glyph. Unknown labels use a star.
The scale uses smaller icons when space is limited and gold ticks at its narrowest.
It stays hidden indoors and at frame widths of 760 px or less. The map button and
bindings are unchanged.

Verify the Well and Hall separately, hover Smith, then move off it. On the East Road
check the gate and distant biome markers. Check a narrow window and a phone layout.
`tests/compass.test.ts` covers bearings, ties, marker coverage and sprite uniqueness.
