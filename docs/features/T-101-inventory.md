# T-101 · Inventory and equipment

[IMPLEMENTED] 2026-12-15 · D-079

Open the bag with I or its binding. Crafting sits beside the character, stats and backpack.
Health uses current hearts and max hearts. XP shows progress toward the next level. Ward is
separate. Blade damage shows the first normal swing before conditional bonuses. Mining power
comes from the held pick. Speed combines class, relic, tree and armor multipliers. The Skills page
lists assigned abilities, cooldowns, air dashes and points. Skill icons open the skill tree.

Select the helm to toggle it, or the cape to cycle owned styles. Both persist through the
existing character look. The hand shows the held hotbar item. Relics activate on acquisition.
[Armor](T-107-armor.md) has four additional slots. An equipped helmet takes visual priority.

The nine hotbar slots precede the storage grid. Select an item to move it to a slot, or use
a bound hotbar key while pointing. Select a held item and an empty bag cell to unhold it.
Choose the bin twice to discard one unit. The bin restores the last discarded item until the
bag closes or another discard replaces it. The operation uses the normal bag counts and save hooks.

The original rim, grain and socket marks come from `scripts/art/inventory.ts` via `npm run art`.
The equipment view in `systems/bag-hero.ts` shares the wardrobe renderer. `systems/bag-ui.ts`
owns the station, storage, confirmation and undo views. Armor uses the optional character armor field.

Verified crafting, cosmetic changes, Skills, tree access, discard and undo in Chrome. Checked
eight viewport sizes from 320 × 568 through 1348 × 636. Narrow layouts scroll with section
shortcuts. Type check, build, 511 tests, 15 browser smoke checks and balance measurements passed.

## Inventory pause (T-102)

D-080 · The first open stops the game loop and fades out wind and the realm score.
“Where the Lantern Rests” is an original 80-second loop at 60 BPM for felt piano,
choir and harp. It loads through the music player and respects Master, Music and mute.
The frozen viewport softens over 480 ms and clears in 180 ms. Reduced motion skips both ramps.

Closing restores the interrupted realm at the beginning of its bar. Aurelheim instead
restores its own mood and step, including during boss phases. Other boss fights return
to their usual absence of music. No save data changes.

Check with I during movement, refresh the bag by changing equipment, then close with
I or Escape. Check that the game stops, the music continues across redraws, and the
viewport clears on return. Repeat with mute and rapid toggles.
