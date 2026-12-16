# Itemization and loot

Single source of truth for item categories, rarity, modifiers, drop sources and loot tables.

## Today `[IMPLEMENTED]`

Armour is the first loot with rarity (T-107, T-108): a newly opened chest or a beaten boss rolls one missing piece from a
five-rank table in `src/game/data/armor.ts` (`findArmor()`). Rare and better rolls favour the current class. Odds and
sources: [T-107](../features/T-107-armor.md#sources-and-rarity). Other items have no rarity or modifiers yet.

Drop values live in `src/game/data/drops.ts`, `src/game/data/feilheim.ts` and `src/game/data/aurelheim.ts` (T-004).
Pickup state, drops (`drop()`, `relicFrom()`), relic grants (`grant()`, `claim()`, `reveal()`), pickup
updates/rendering/lights and breakable urns (`strikeUrns()`) live in `src/game/systems/pickups.ts` (`Loot`, T-024,
D-028).

Since T-142 every flask chance below 100% is multiplied by 0.3 (`DROPS.scarcity`), and nothing drops a relic: they are
bought, and the Guardian pays 110 souls instead.

| Source | Drops | Data / code |
| --- | --- | --- |
| Restless Skeleton | 3–5 souls; ember flask 25% | `SKELETON.drops` (`data/feilheim.ts`), `Skeleton` |
| Cursed Crow | 1–2 souls; flask 10% | `CROW.drops` (`data/feilheim.ts`), `Crow` |
| Forgotten Guardian | 30 souls; flask 100%; plus a hoard of 110 souls on its defeat | `GUARDIAN.drops` (`data/feilheim.ts`), `Guardian`, `BossArena.winBoss()` (`systems/arena.ts`) → `Loot.hoard()` |
| Royal Swordsman | 3 souls; flask 28% | `ROYAL_SWORDSMAN.drops` (`data/aurelheim.ts`), `aurelheim/foes.ts` |
| Royal Sentinel | 5 souls; flask 35% | `ROYAL_SENTINEL.drops` (`data/aurelheim.ts`), " |
| Dawn Archer | 4 souls; flask 30% | `DAWN_ARCHER.drops` (`data/aurelheim.ts`), " |
| Gilded Champion | 10 souls; flask 75% | `GILDED_CHAMPION.drops` (`data/aurelheim.ts`), " |
| Urn | 1–3 souls; flask 18% | `DROPS.urn` (`data/drops.ts`), `Loot.strikeUrns()` (`systems/pickups.ts`) |
| Relic chest (3) | A random relic the player lacks, otherwise 12 souls and a flask at 50% | `DROPS.relicChestFallback` (`data/drops.ts`), `Loot.relicFrom()` (`systems/pickups.ts`) |
| Keepsake chest with lore | 12 souls, a flask, then its lines | `DROPS.keepsakeChest` (`data/drops.ts`), `Game.interact()` → `Loot.drop()` |
| Content chest (`secret`, `hill`) | Opens a portfolio "loot" panel (the `hill` chest holds the CV) | `Game.interact()` |

- The Blessing of Souls doubles soul drops. One drop is capped at 40 souls.
- A relic is saved as it appears, in the same write as its opened chest or the Guardian's defeat. The relic then
  flies to the player after 0.9 s, only to show it: leaving the area or closing the game first no longer loses it
  (BUG-005, fixed in T-019).

There are no item instances, rarity, modifiers or loot tables yet.

Since T-065 (D-050) the item catalogue (`src/game/data/catalogue.ts`, with `items-rare.ts` and `items-misc.ts`;
[feature doc](../features/T-065-item-catalogue.md)) defines 530 items, each with a use, a family, a source (gather 32,
craft 392, dungeon 66, boss 21, merchant 5, drop 14), a stack, a note and an icon. Only 5 are `live` (stick, stone,
soil, plank, the stone pick); the other 525 are `planned` and nothing drops or sells them yet. Named and rare weapons
come only from dungeons and bosses, never from a recipe. The catalogue has no rarity, modifiers or loot tables.

## Item categories `[PROPOSED]`

| Category | Examples | Owner doc |
| --- | --- | --- |
| Weapons, armour, trinkets | Sword, greatsword, vestments, rings | [WEAPONS_AND_ARMOR.md](WEAPONS_AND_ARMOR.md) |
| Relics | Emberheart, Phantom Sigil, Bloodstone, Wanderer's Grace, and new ones per realm | [PLAYER_PROGRESSION.md](PLAYER_PROGRESSION.md) |
| Consumables | Ember flask variants, throwables, realm tonics | [CRAFTING_AND_UPGRADES.md](CRAFTING_AND_UPGRADES.md) |
| Materials | One per realm (e.g., ember ash, gilded fragments) and the rare currency | [ECONOMY_AND_MERCHANTS.md](ECONOMY_AND_MERCHANTS.md) |
| Key and lore items | The sun-medallion, keys, quest items: never sold, never dropped | [QUEST_SYSTEM.md](QUEST_SYSTEM.md) |

## Rarity `[PROPOSED]` (R-P2: rarity means new properties, not just bigger numbers)

| Tier | Meaning | Properties |
| --- | --- | --- |
| Common | A base item of its family | The family's base effect only |
| Uncommon | A tuned base | +1 minor property (a stat) |
| Rare | Opens a build idea | +1 minor, +1 major property (a rule change: "dash leaves embers") |
| Epic | A strong build piece | +2 minor, +1 major, and room for one enchantment |
| Legendary | Unique, named, fixed | One build-defining effect plus lore. Never random |
| Mythic | A Legendary with a price | A stronger unique effect bound to a drawback or curse (endgame, P4) |

These are the directive's six tiers. Merging Epic into Rare is a fallback if six turns out to be too many to read
`[VALIDATE]` in M3.

## Modifiers `[PROPOSED]`

- **Curated pools per slot and family,** about 10–15 minor and 6–10 major properties each at M3. No property that
  cannot be explained in one line.
- **Item level is the realm tier** where the item dropped, never the player's level (R-D2). Higher tiers widen the
  value ranges and unlock new major properties.
- **One effect model** shared with relics, blessings and skills (TD-016): `{ stat | rule, value, condition }`.

## Loot sources and rules `[PROPOSED]`

| Source | Rule |
| --- | --- |
| Regular foes | Souls, rarely a consumable or a material. Gear seldom |
| Elites | Guaranteed material plus a chance of gear, Uncommon or better |
| Mini-bosses | One gear item, Rare or better, plus material |
| Bosses | A **fixed** unique (a Legendary or a relic) on the first kill, plus a choice of 1 of 3 rewards. Repeat kills (descents, endgame) roll from the boss table |
| Chests in the persistent world | Handcrafted and fixed: the same item for every player (R-R2) |
| Chests in descents | Rolled from the realm's loot table, with a seeded generator (R-R4) |
| Merchants | Fixed stock per realm, plus a rotating rare slot |
| Quests | Fixed rewards |

- **Duplicates:** never drop a duplicate unique. This generalises today's "a relic you do not have yet".
- **Bad-luck protection:** each table guarantees a Rare after N gear drops without one.
- **Loot tables are data** (`src/game/data/loot/*.ts`) and are tested for expected value and for "no unwinnable
  run" (R-R5).

## Data model (sketch)

```ts
interface ItemDef { id: string; category: Category; rarity: Rarity; tier: number; effects: EffectRef[]; sprite: string; text: string }
interface ItemInstance { uid: string; def: string; rolled: EffectRoll[]; upgrade: number; seed: number }  // saved
```

## Open questions

- Six tiers or five (validate in M3).
- Whether drops are shown as world sprites or as icons.
- Auto-pickup versus pressing interact for gear.
