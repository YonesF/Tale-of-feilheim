# Inventory system

T-137 shows all eight passive relics in two rows. The set gallery lists six suits per class and the [road](../features/T-137-keeper-roads.md) where each keeper suit can be completed.

Single source of truth for how items are stored, shown and managed. What items are:
[ITEMIZATION_AND_LOOT.md](ITEMIZATION_AND_LOOT.md). Equipment slots: [WEAPONS_AND_ARMOR.md](WEAPONS_AND_ARMOR.md).

## Today `[IMPLEMENTED]`

The save keeps three plain lists: `relics` (ids), `chests` (opened) and `read` (lore). The HUD shows owned relics as
icons. Flasks heal the moment they are picked up, and souls are a counter.

Since T-055 (D-048) there is a **bag** of materials and tools with a 9-slot **hotbar** (`Bag` in
`src/game/systems/craft.ts`): stacks of 99, the pick alone in its slot, the first empty slot taking a new item, and
1–9, the wheel or the D-pad choosing the slot in hand. The bag panel (I) lists what is carried and crafts. Since T-056
(Save v2, D-049) the save keeps it as `character.bag`: the counts by item id, the 9 hotbar slots and the slot in hand.
Ids are plain strings, so new items need no save change; an unknown id is dropped and a count cut to its stack on load.
Relics, souls and flasks stay outside it.

Since T-065 (D-050) the items are the item catalogue's (`src/game/data/catalogue.ts`,
[feature doc](../features/T-065-item-catalogue.md)): each has an id, a name, a use, a family, a stack, a source, a
status (`live` or `planned`), a note for the bag and a 16 × 16 icon. Blocks and materials now stack to 999 (the 99
above was T-055's), and tools, weapons (arrows excepted), armour, trinkets and keys to 1. The bag, the hotbar and
items lying draw their icons from `public/art/item-icons.png`. A renamed id loads as its new item (`ITEM_ALIASES`:
the T-055 `pick` is the `stone-pick`).

Since T-063 (D-052) each item in the bag has a **"To slot N" button** (`Bag.hold()`), which puts it in the hotbar slot
in hand, so a new pick can be held even when all nine slots are full; an item already in the hotbar swaps places. The
bag lists the recipes by hand and by station, greying those of a station that is not near.

Since T-067 (D-053) the bag is **one screen with nothing to scroll**, in the pixel style the owner asked for: the
hotbar is the bag's first row and a 10 × 4 grid holds the rest; an item is held by clicking it and then a hotbar slot,
or by pointing at it and pressing 1–9, and a held item goes back to the bag by clicking it and then an empty slot
(`Bag.unhold()`). The "To slot N" buttons are gone. Crafting sits beside it, a tab per place with its recipes as
icons and the chosen recipe's needs and a Craft button (`renderBag()`, `wireBag()` in `systems/bag-ui.ts`).

Since T-101 (D-079) the bag also shows the character, with pages for Stats, Skills and Sets, and the helm and cape can be
changed on the portrait. The nine hotbar slots sit before the storage grid. A bin discards one unit after a second press
and can restore the last one while the bag is open. The bag has its own music (T-102). Armour has four slots of its own,
saved in `character.armor`, and takes no bag space. See [T-101](../features/T-101-inventory.md) and
[T-107](../features/T-107-armor.md).

## Proposed design `[PROPOSED]`

### Structure

| Part | Holds | Capacity | Rules |
| --- | --- | --- | --- |
| **Equipped** | Weapon, armour, 2 trinkets, 2–3 relics, 3 belt consumables | Fixed slots | Change only out of combat: at shrines, in menus while paused, in the hub |
| **Satchel** | Gear, consumables, materials | 30 gear slots; materials and consumables stack (99) | Grows with upgrades bought in Feilheim |
| **Key items** | Quest and lore items | Unlimited, separate tab | Never sold, never dropped |
| **Storage** (hub) | Anything | Large (e.g. 120) | In Feilheim only |

- **Nothing is ever destroyed silently.** If the satchel is full, new gear goes to a "lost and found" chest in
  Feilheim (R-X1). Selling or salvaging asks for confirmation, and the last sold item can be bought back until you
  leave the shop.
- **Descents:** items found during a descent are marked *unsecured* until the descent ends or you reach a shrine.
  What happens to them on death is defined in [ROGUELIKE_SYSTEMS.md](ROGUELIKE_SYSTEMS.md) (D-009).

### Screens

- A **grid** with a details pane, filters (all, weapons, armour, trinkets, relics, consumables, materials) and
  sorting (newest, rarity, type).
- **Comparison:** the selected item against the one equipped, with the differences in colour and a plain-language
  description of any rule change.
- **Controller-first:**
  - every action has a button prompt;
  - focus moves on a grid;
  - shoulder buttons switch tabs.
  - Mouse and touch work too.
- Opening the inventory **pauses the game**, as panels already do (R-X2), and follows the stone and gold frame style
  ([../production/UI_UX_GUIDELINES.md](../production/UI_UX_GUIDELINES.md)).

### Data and save (with save v1)

```ts
interface InventoryState {
  equipped: { weapon?: string; armour?: string; trinkets: (string | null)[]; relics: (string | null)[]; belt: (string | null)[] }; // ItemInstance uids
  satchel: ItemInstance[];
  stacks: Record<string, number>;      // materials and consumables by def id
  keyItems: string[];
  storage: ItemInstance[];
  lostAndFound: ItemInstance[];
}
```

**Migration from save version 0:** the existing `relics` list becomes relic instances, all equipped while slots
allow. Owners of all four relics keep all four equipped: the slot count starts at 4 for existing saves, or relic
slots ship with 4. This must be decided before D-021 is implemented.

## Dependencies

The item model (TD-016), save v1 (T-003), UI components (TD-010), input with gamepad focus (T-010), and seeded rolls
for item instances (D-014).

## Open questions

- The capacity numbers. Tune them in M2 playtests `[VALIDATE]`.
- Whether materials take up satchel space. The proposal says no: they are stacks.
