# Item template

One per handcrafted item (uniques, relics, set pieces, key items) or per item **base** (a weapon family's base item).
Random rolls are defined in the loot tables, not here. The rules are in
[../design/ITEMIZATION_AND_LOOT.md](../design/ITEMIZATION_AND_LOOT.md); slots in
[../design/WEAPONS_AND_ARMOR.md](../design/WEAPONS_AND_ARMOR.md).

---

## Identity

- **Id** (kebab-case, saved, never renamed without a migration): `item-id`
- **Name and one-line flavour** (British spelling, R-T4):
- **Category:** weapon / armour / trinket / relic / consumable / material / key
- **Family** (weapons): sword / greatsword / daggers / spear / bow / staff
- **Rarity:** Common / Uncommon / Rare / Epic / Legendary / Mythic
- **Tier** (the realm it belongs to):

## What it does

- **Effects**, written in the shared effect model (`{ stat | rule, value, condition }`):
- **The build idea it opens** (R-P2: a rarity above Uncommon must add a property, not only numbers):
- **Its trade-off, if any** (R-P3):
- **Scaling** (weapons): Might / Grace / Ember grades

## Where it comes from

- **Source:** a fixed chest, a boss's first kill, a merchant, a quest, a loot table
- **Price** (if sold), and sell value (20–25% of the price):
- **Upgrade path and milestone properties** (+3, +6):

## Presentation

- **Icon frame** (16×16) and the in-world sprite, if any
- **Visible on the hero?** (weapons and armour)
- **Text keys** for the name, description and lore (string tables, TD-007)

## Checks

- [ ] It does not make another item at the same rarity and tier strictly worse
- [ ] Its effect is readable in one line
- [ ] Its save data (instance fields) is covered by the current save version
- [ ] Balance: noted in DIFFICULTY_AND_BALANCE if it changes a curve
