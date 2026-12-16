# Weapons and armour

Single source of truth for equipment slots, weapon families and armour. Rarity, modifiers and drops:
[ITEMIZATION_AND_LOOT.md](ITEMIZATION_AND_LOOT.md). Storage: [INVENTORY_SYSTEM.md](INVENTORY_SYSTEM.md). Upgrades:
[CRAFTING_AND_UPGRADES.md](CRAFTING_AND_UPGRADES.md).

## Today `[IMPLEMENTED]`

Since T-107 (D-085 to D-087) the hero wears a helmet, chestplate, leggings and boots, drawn on the sprite: 24 suits of four
pieces, six for each class including one [keeper suit](../features/T-137-keeper-roads.md) per class, spanning from Common to Legendary. Any class can wear any piece. Four matching pieces give a set
bonus, and the legendary suits add a power to skill casts. Numbers, drops and prices:
[T-107](../features/T-107-armor.md). This replaces the single body slot proposed below.

There are still no weapon items or trinkets. The wanderer carries one implicit blade with fixed timings (a 30×27 px box, 1 damage; see
[COMBAT_SYSTEM.md](COMBAT_SYSTEM.md)).

The Blacksmith in Feilheim shares Hartgate's first tempering upgrade and pick.
The former arsenal remains available through Old records. See [T-113](../features/T-113-gate-towns.md).

Since T-065 (D-050) the item catalogue lists weapons and armour as `planned` data with icons, nothing more: no stats,
movesets or slots, and nothing gives them out ([feature doc](../features/T-065-item-catalogue.md)). Every one of the
twelve material tiers has a sword, spear, bow, hammer, arrows and shield, and every tier but timber a helm, cuirass and
greaves, all crafted (`src/game/data/catalogue.ts`). 53 named rare weapons, in fifteen families (dagger, greatsword,
rapier, scythe, sickle, staff, wand, crossbow, flail, mace, halberd, glaive, twinblades, tome, orb), come only from
dungeons and bosses and are never crafted (`src/game/data/items-rare.ts`); their names and lore are Claude's, for the
owner to confirm. The families below stay proposals.

## Constraints that shape the design

- The hero is a **20×24 px** sprite. Helmets, gloves and boots as separate visible slots would be nearly invisible,
  and each would need its own sprite variants.
- Every new **weapon family** needs its own hero attack frames (and hit boxes matched to the art, R-C3), so families
  are expensive and must each earn their place.
- The directive: "Only introduce equipment categories that fit the existing gameplay and technical foundation."

## Proposed slots `[PROPOSED]` (D-021)

| Slot | Count | Purpose | Shown on the sprite |
| --- | ---: | --- | --- |
| Weapon | 1 | Sets the moveset, the reach and the speed | Yes: the weapon's silhouette and slash shape |
| Armour (body) | 1 | Hearts or defence against mobility; resistances later | Yes: a palette or outline variant of the hero |
| Trinkets (rings, amulets) | 2 | Small rule changes and stats | No |
| Relics | 2, later 3 | Build-defining passives (the existing four plus more) | No |
| Consumables (belt) | 3 | Flasks and realm consumables (D-009, Q-004) | No |

The directive's helmet, gloves, legs and boots are folded into **Armour**. Shields come in as a weapon family's
off-hand behaviour, not as a slot.

## Weapon families `[PROPOSED]`

A family changes **how you fight**. Items within a family change the numbers and add properties.

| Family | Moveset | Scales with | Status |
| --- | --- | --- | --- |
| **Sword** | Today's two-swing chain; a balanced heavy strike | Might, Grace | Baseline (exists as the implicit blade) |
| **Greatsword / hammer** | One slow, wide swing that staggers, with a long wind-up; the heavy strike breaks guards | Might | M2 candidate: the second family, to prove the system |
| **Daggers** | A fast three-hit chain with short reach and stronger positional crits | Grace | M3 |
| **Spear** | Long reach with a narrow box; the heavy strike is a lunge | Might, Grace | M3 or M4 |
| **Bow** | A ranged basic attack; a melee kick at close range | Grace | M4, if the Dawn Archer's projectile tech carries over to the player |
| **Staff** | A weak melee swing; boosts ember arts and adds a cast | Ember | M3, with the Ember branch |

- **Size limit:** at most 6 families at 1.0. Each needs art, hit-box tests and an enemy-side counterpart to be
  balanced against.
- **Shields:** the Royal Sentinel shows the readable block language (it blocks frontal hits, so flanking or a recovery
  punish gets through). A player shield could be the off-hand of the Sword family in M4, if the perfect dash does
  not already cover defence.

## Armour `[PROPOSED]`

- **Weight trade-off:** heavier armour gives more hearts or defence but a longer dash cooldown; lighter armour the
  opposite. This ties armour to the existing dash economy instead of adding a stamina bar.
- **Resistances** arrive only with status effects (Burn, Radiance; see COMBAT_SYSTEM).
- **Realm sets:** each realm adds a themed set (for example, the Ember Order's vestments from the crypt, the Royal
  Order's plate from Aurelheim). A 2-piece bonus (armour plus a trinket) is optional, P3.

## Item stats (per item, data-driven)

```ts
interface WeaponDef {
  id: string; family: 'sword' | 'greatsword' | 'daggers' | 'spear' | 'bow' | 'staff';
  tier: number;                       // realm tier, not player level (R-D2)
  damage: number; stagger: number;    // on the D-010 scale
  timings?: Partial<SwingTimings>;    // family defaults otherwise
  scaling: Partial<Record<'might' | 'grace' | 'ember', 'S' | 'A' | 'B' | 'C'>>;
  effects: EffectRef[];               // shared effect model
  sprite: string;                     // atlas frame prefix
}
```

## Dependencies and order

1. The item and effect model, save v1 and the inventory.
2. In M2: the Sword as an item, plus one more family (greatsword) and a few armour pieces.
3. In M3: the remaining families, the scaling and the realm sets.

## Open questions

- D-021: approval of the slot set and of relic slots.
- Whether the bow family is in scope at all.
- Visible armour variants: palette swaps alone, or new outlines (art budget, Q-012).
