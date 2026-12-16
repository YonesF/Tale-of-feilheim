# Economy and merchants

Single source of truth for currencies, sources and sinks, merchants and services. Prices and curves:
[DIFFICULTY_AND_BALANCE.md](DIFFICULTY_AND_BALANCE.md). Drops: [ITEMIZATION_AND_LOOT.md](ITEMIZATION_AND_LOOT.md).

## Today `[IMPLEMENTED]`

- **Souls are the only currency.** Foes, urns and chests drop them; within 80 px they fly to the player after
  0.45 s (`DROPS.pickup` in `src/game/data/drops.ts`). They are stored in `save.character.souls` and written by
  `SaveManager` on a 1 s debounce (flushed immediately on area change, exit and page hide; T-003). They are kept on
  death. The HUD shows the count.
- **Capes, armour and respecs.** In the bag a missing Common armour piece costs 180 souls and an Uncommon one 480 (T-142); rarer
  pieces are only found (T-107). A respec at a shrine also costs souls (T-076). The Cloakwright's stall in Feilheim sells five capes for 30–220 souls (T-046,
  D-038); a cape bought is kept for good, even through a New game. R-P4 is still only
  partly met.
- **Yield per run,** from the area data on 2026-12-07:
  - **A crypt descent:** random groups spawn 4 skeletons, 2 crows and 5 urns, worth 19–39 souls. The Guardian adds 30
    once, since it stays beaten. The Blessing of Souls doubles all of it.
  - **Aurelheim:** 6 Swordsmen, 2 Sentinels, 3 Archers, the Champion and the keepsake chest give 62 souls.
- **Farming:** foes respawn on every area entry and every respawn, so souls can be farmed without limit. Farming remains a tuning risk.
- **[Gate towns](../features/T-113-gate-towns.md).** Four markets sell materials and stations.
  They are also the only source of relics, 650–2,000 souls (T-142). Smiths offer five permanent works each, 250–3,200
  souls, and picks. Nine contracts pay souls once each.

## Proposed economy `[PROPOSED]` (D-011)

### Currencies: few, each with sinks

| Currency | Earned from | Spent on | Why it exists |
| --- | --- | --- | --- |
| **Souls** (primary) | Every foe, urns, chests, quests, selling | Kindling (levels, D-022), gear and consumables, upgrades, repairs to the hub's services, respec | One resource for everything, with real trade-offs |
| **Realm materials** (one per realm) | Elites, mini-bosses, descents, salvaging | Upgrading and crafting that realm's gear | Ties gear progress to exploring each realm, and keeps old realms relevant (R-W2) |
| **Memory shards** (rare; placeholder name) | Bosses, memories, deep descents, rare secrets | Legendary upgrades, unlocking relic slots, rerolling a major property | Long-term goals without inflating souls |

No other currencies without an entry in DECISION_LOG.md (R-P1).

### Sinks (from early game to late)

Kindling (an escalating cost) · gear and consumables · upgrades (escalating) · enchanting and rerolls · restoring
Feilheim's services (one-time, large) · storage and satchel expansions · respec · cosmetic and fun purchases in the
endgame.

### Anti-exploit rules

- **Diminishing yield:** a foe's soul drop shrinks with every kill of that same placement within one in-game day.
  The alternative is a cap on soul income per descent `[VALIDATE]` in M2. Either one makes farming slower than
  playing new content.
- **Selling is cheap:** items sell for 20–25% of their buy price, and the buyback price equals the sale price, so
  buying and reselling never makes a profit.
- **Stock is fixed per realm,** with one rotating rare slot that refreshes per descent, not per area entry.

## Merchants and services `[APPROVED]` (D-045), details `[PROPOSED]`

The owner approved turning Feilheim's buildings into services: "change the buildings into stores, quest where you get
tasks, etc" (D-045, answering Q-002). The places and faces stay; what they offer changes, and the portfolio panels go.

| Today (portfolio) | Service | Offers |
| --- | --- | --- |
| Blacksmith (arsenal panel) | **The Smithy** | Pick tiers, weapons and armour; upgrades; salvage |
| Guild Hall, Guild Master, quest board (case studies) | **The Guild** | Tasks from the board ([QUEST_SYSTEM.md](QUEST_SYSTEM.md)); descent bounties later (M5) |
| Ancient Library, Archivist, 6 lecterns (skills) | **The Archive** | Region maps, lore, training; later an ember-arts trainer |
| Hall of Memories, memory wisp, portrait (About) | **Memories** | Memories replayed (boss rematches, P3), keepsakes, the journal of the main story |
| The Bonfire (contact panel) | **The Bonfire** | Rest; lost embers raise its light (Kindling only if Q-016 keeps it) |
| The Cloakwright's stall | **Capes** | As today (D-038) |
| The Old Wanderer | **Travelling merchant** | Rare stock that rotates with your progress; later also inside the descents |
| — (new) | **The store** | Everyday goods, building pieces, satchel upgrades, storage; run by the first townsperson brought home |

Townsfolk brought home open more services, each in a home the player builds
([DIGGING_AND_BUILDING.md](DIGGING_AND_BUILDING.md#homes-and-feilheims-restoration-proposed)). Stock unlocks with
progress (the directive's "progression-based shop unlocks"): each stratum brings new materials and goods.

## Death and the economy

What is lost on death (unsecured souls, unsecured items) is defined in [ROGUELIKE_SYSTEMS.md](ROGUELIKE_SYSTEMS.md)
(D-009). The economy assumes the souls you have secured are safe. In the open world, carried souls may fall as an
Ember Remnant (Q-004, [ROGUELIKE_SYSTEMS.md](ROGUELIKE_SYSTEMS.md#death-in-the-open-world-proposed-q-004)); souls
already spent are never at risk.

## Open questions

- D-011: approval of the three currencies.
- The services' details, the store's stock and its prices (D-045 approved the conversion).
- Q-016: whether souls also buy levels (Kindling), or only goods, upgrades and services.
- The choice of anti-farming rule, to be validated in M2.
