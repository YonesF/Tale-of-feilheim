# Crafting and upgrades

Single source of truth for upgrading gear, enchanting, crafting and salvaging. Currencies:
[ECONOMY_AND_MERCHANTS.md](ECONOMY_AND_MERCHANTS.md). Items: [ITEMIZATION_AND_LOOT.md](ITEMIZATION_AND_LOOT.md).

## Today `[IMPLEMENTED]`

Crafting by hand, since T-055 (D-048): the bag makes a stone pick from 3 sticks and 3 stones, and 2 planks from a
stick (`src/game/systems/craft.ts`, [DIGGING_AND_BUILDING.md](DIGGING_AND_BUILDING.md)). The owner's direction is that
tools, blocks and items are made from gathered materials, and rare weapons are found in dungeons. Benches and more
recipes are T-063. Gear is not upgraded yet: the Blacksmith NPC exists in Feilheim (at the `smith` landmark), but only
opens the portfolio arsenal panel, and relics cannot be improved.

Since T-065 (D-050) the recipes are data in the item catalogue (`CATALOGUE_RECIPES` in `src/game/data/catalogue.ts`,
[feature doc](../features/T-065-item-catalogue.md)): 324 recipes, 3 by hand, 249 at a workbench, 6 at a furnace and 66
at an anvil. A bar takes two ore at a furnace; a metal tier's tools, weapons and armour are made from bars (and sticks
for hafts) at an anvil; everything else from the material (a metal tier's bars) at a workbench. The bag offers only the
hand recipes whose output is live, which today are the stone pick (recipe id `pick`) and planks; the third hand recipe,
the timber workbench, and every station recipe stay `planned` until the stations come in T-063. Every tier crafts a
sword, spear, bow and hammer; the 53 rare weapons have no recipe.


## Proposed design `[PROPOSED]`

### Upgrading at the Blacksmith (M2 minimum, M3 full)

- Weapons and armour go from **+0 to +N**. N is capped by the item's realm tier (for example +3 for tier 1 items,
  +6 for tier 2). Higher-tier gear then stays worth finding, and old gear cannot be pushed past new content (R-D2).
- **Cost:** souls plus that realm's material, escalating ([DIFFICULTY_AND_BALANCE.md](DIFFICULTY_AND_BALANCE.md#proposed-curves)).
- **Milestones change the item** (R-P5): at +3 and +6 a weapon gains a property of its family. Examples: the
  Sword's heavy strike gains a second hit; the greatsword's swing staggers Sentinels through their guard. In between,
  an upgrade adds damage or defence modestly.
- **Never destructive:** no failure chance, no item loss.

### Enchanting (M3)

- Infuse an item with **one** element or status from the realms visited: ember (Burn), radiance, and later others.
- Costs a realm material and memory shards. Enchanting again replaces the infusion, so the cost of changing a build
  is bounded.
- Only available once status effects exist ([COMBAT_SYSTEM.md](COMBAT_SYSTEM.md)).

### Crafting (M3, deliberately narrow)

- **Consumables:** flask variants (larger heal, heal over time, a ward flask) and throwables, from materials.
- **Realm sets:** one themed set per realm, crafted from its materials once its boss is beaten. This is a
  progression reward, not a loot grind.
- **No crafting of random gear:** random gear comes from drops; crafting is deterministic.

### Salvaging (M2)

- Break gear into realm materials (more for higher rarity). This is the sink for duplicates and old gear, so a full
  satchel always has an answer.

### Data (recipes as data)

```ts
interface Recipe { id: string; station: 'blacksmith' | 'alchemist' | 'enchanter'; inputs: Record<string, number>; souls: number; output: { def: string; count: number }; unlock?: string /* flag */ }
interface UpgradeStep { tier: number; level: number; souls: number; material: string; amount: number; grants?: EffectRef[] }
```

## Dependencies

The item model and inventory (M2), realm materials (economy), status effects (M3 combat), and the Smithy service
in the hub (D-045).

## Open questions

- Is a separate alchemist or enchanter needed, or does the Blacksmith plus the Library cover it? The proposal keeps
  NPC count low at first.
- The upgrade caps per tier `[VALIDATE]` in M2 and M3 playtests.
