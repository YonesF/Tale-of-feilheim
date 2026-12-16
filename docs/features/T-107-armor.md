# T-107 · Armor

[IMPLEMENTED] 2026-12-15 · D-085 · T-108 / D-086

## Wearing gear

Open Inventory and choose Helmet, Chestplate, Leggings or Boots under the portrait.
Select Equip to swap, or Remove on the worn item. Stats and Skills return to the normal
pages. The character wears the same pieces in the portrait, at the Cloakwright and in play.
Removing a helmet restores the previous class helm or uncovered face. Capes remain cosmetic.

Each class starts with four pieces in its collection, all unequipped. Any class can wear
any combination. Each matching ★ piece provides one extra percentage point of skill haste.
The list includes this bonus in its numbers. Haste cuts the base recovery time after
other adjustments, respecting the ability cooldown floor. Run percentages add across
the four slots, then multiply the character's other movement modifiers. Plate can cost
speed. Protection increases maximum health. Rest to fill extra hearts. Removing an item
can lower current HP to the new maximum. Equipping an item never heals. Blade damage
bonuses still respect the boss hit cap.

## Class sets (T-108)

Inventory → Sets opens on the current class. Cycle through classes to see their five
outfits, highest rarity first. Previews hide the cape to expose the shoulders and
leave worn gear untouched. Equip set requires all four pieces and changes every
slot together. It preserves the character's class and cosmetic choices.

Common gear uses muted cloth and simple metal edges. Higher ranks add sculpted
visors, contrasting inlays and layered skirts. Epic and Legendary shoulders move
with the scarf pose. At Legendary, Blade wears the crimson plume of the Blood Regent,
Bulwark carries the gilded spires of the Hollow Saint, Ember wears the flame crown
of the Lost Sovereign and Wind bears the turquoise feathers of the Storm Harrier.

## Full-set bonuses (T-109, D-087)

Four owned, equipped pieces from the same suit activate its bonus on any class.
The cape has no effect. Stats shows the active bonus name. Sets distinguishes
owned from worn pieces, lists the modifiers and explains the legendary power.
The bonus is recomputed on load and swaps. It needs no separate save flag.

`src/game/data/set-boons.ts` defines the twenty bonuses. Health, blade, speed
and haste combine with the pieces. Other modifiers affect the opening cut,
follow-up cuts, skill damage, dash cooldown or dash protection. Normal damage
caps and cooldown floors apply. Extra health capacity grants no free healing.

Both skill slots trigger a legendary rite on a successful cast, using the slot's
normal cooldown. The rite starts where the cast began, facing the same direction.

| Suit | Passive | On cast |
| --- | --- | --- |
| Blood Regent | Blood Oath, +1 blade and +1 first cut | Crimson Tithe crosses two cuts in front, each dealing 2 damage. |
| Storm Harrier | Skybound, +10% run and 20% shorter dash cooldown | Tempest Wings refreshes dash and the base air dash, dealing 2 damage with knockback on both sides. |
| Lost Sovereign | Solar Throne, +2 skill damage and +10% haste | Crown of Dawn raises a 4-damage fire pillar ahead. |
| Hollow Saint | Hallowed Ground, +3 max HP and 100 ms extra dash protection | Vesper Halo grants one ward up to cap and pushes back nearby foes for 1 damage. |

Rites use flat damage through `strike`. Bosses resist the push. The cast samples
side walls at torso height and the ceiling above its centre or fire column.
`systems/rites.ts` clips the sprite and hit area together. Area cleanup, death
and armor changes cancel pending strikes. A ward already granted follows normal
ward rules. Pausing and hitstop hold the effect on the simulation clock.

Rebuild the original art with `node scripts/bake-rites.mjs preview.png` and a
sibling PixelFX checkout at `../pixelfx`. Commit the resulting `src/game/world/rites.png`.
The normal build uses this sheet directly. Four rows of 24 frames at 112 × 80
play at 30 fps. Frame 5 strikes and Crimson Tithe crosses back at frame 12
(zero-based). The baker checks all painted frames and a transparent ending.

Run `node --test tests/armor.test.ts tests/skills.test.ts` to check full and mixed
sets, combat timing, cancellation and ward/dash effects. In a dev save, equip
each legendary suit from Sets, check its Active label and cast near a wall.
Swap one piece and check that the next cast has only the normal skill.

## Sources and rarity

| Rank | Sets | Chest | Boss | Price per piece |
| --- | --- | ---: | ---: | ---: |
| Common | Old Watch, Reedrunner, Kiln Keeper, Iron Pilgrim | 72% | 35% | 35 souls |
| Uncommon | Thorn Knight, Mist Veil, Ash Cantor, Bell Vigil | 24% | 55% | 95 souls |
| Rare | Ashen Wolf, Raven Spy, Frost Oracle, Ossuary Guard | 3.4% | 7.5% | Loot only |
| Epic | Briar Baron, Eclipse, Black Pyre, Grave Bastion | 0.5% | 2% | Loot only |
| Legendary | Blood Regent, Storm Harrier, Lost Sovereign, Hollow Saint | 0.1% | 0.5% | Loot only |

Since T-142 armour is found at all only 7% of the time from a chest, 12% from a roaming boss and 35% from a story boss
(`DROPS.armor`); the table above then picks the rank. The two grades for sale cost 180 and 480 souls.

One roll per newly recorded chest, Guardian victory, first Maera victory or defeated
East Road boss. The scripted Aldric loss and absent rare bosses give no armor.
The roll uses a separate seeded stream. Rare and higher rolls first choose uniformly
among missing pieces for the current class in that tier. When complete, or for lower
ranks, the pool includes all missing pieces in the tier. An exhausted tier falls back to lower tiers, then awards no armor
if all are exhausted. Existing loot stays intact. The two purchasable grades require
a second press to pay and equip. No equipment uses backpack capacity.

Stjernheim adds rolls (T-111). At the boss odds: the first win over Sorenna, the star chart's twelfth shard, and a relic
reward once every relic is held. At the chest odds: the first win of each trial.

## Implementation and checks

- `src/game/data/armor.ts` owns the catalog, rolls, validation and item effects.
  Save v3 optionally stores `character.armor` with owned IDs and slot assignments.
  Older characters get their class kit. Invalid assignments and duplicates are dropped.
- `systems/armory.ts` and `systems/bag-hero.ts` render the slots and comparisons.
  `game.ts` updates the cached modifiers, save, hero atlas and hit tints on a swap.
- `npm run art` builds the 16 × 16 item icons and adds 80 layers to the pose sheet.
  The sprite painter passes body parts and offsets into the armor painter for each pose.
  The head replaces hair or class helm. Other pieces sit above cloth and below the raised blade.
- Run `tests/armor.test.ts` and `tests/looks.test.ts` for slots, class kits, malformed saves,
  stat reversibility, odds boundaries, layers and icons. In Chrome, inspect all four slots,
  try a purchase, reload with mixed gear, remove it and verify HP. Check chest re-entry
  and the boss death path with a controlled roll. Review idle and strike poses for all sets.
  Check narrow layouts, including the gear shortcut and scrollable list.
  In Sets, cycle all four classes, verify five previews per class and try a full starter swap.
  Verify incomplete sets cannot overwrite a mixed loadout.
