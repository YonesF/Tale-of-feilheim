# Economy and merchants

Single source of truth for currencies, sources and sinks, merchants and services. Prices and curves:
[DIFFICULTY_AND_BALANCE.md](DIFFICULTY_AND_BALANCE.md). Drops: [ITEMIZATION_AND_LOOT.md](ITEMIZATION_AND_LOOT.md).

## Today `[IMPLEMENTED]`

- **Souls are the only currency.** Foes, urns and chests drop them; within 80 px they fly to the player after
  0.45 s (`DROPS.pickup` in `src/game/data/drops.ts`). They are stored in `save.character.souls` and written by
  `SaveManager` on a 1 s debounce (flushed immediately on area change, exit and page hide; T-003). They are kept on
  death. The HUD shows the count.
- **Capes are the only thing to buy.** The Cloakwright's stall in Feilheim sells five capes for 30–220 souls (T-046,
  D-038); a cape bought is kept for good, even through a New game. Nothing else spends souls yet, so R-P4 is still
  only partly met.
- **Yield per run,** from the area data on 2026-12-07:
  - **A crypt descent:** random groups spawn 4 skeletons, 2 crows and 5 urns, worth 19–39 souls. The Guardian adds 30
    once, since it stays beaten. The Blessing of Souls doubles all of it.
  - **Aurelheim:** 6 Swordsmen, 2 Sentinels, 3 Archers, the Champion and the keepsake chest give 62 souls.
- **Farming:** foes respawn on every area entry and every respawn, so souls can be farmed without limit. That does no
  harm while souls have no use, but becomes an exploit once they buy things (see the rules below).
- **No merchants besides the stall.** The Blacksmith, Archivist and Guild Master open portfolio panels.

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

## Merchants and services `[PROPOSED]` (D-012, depends on Q-002)

Feilheim's existing buildings and characters turn into services. The places and faces stay; what they offer changes.

| Today (portfolio) | Proposed service | Offers |
| --- | --- | --- |
| Blacksmith (arsenal panel) | **Blacksmith** | Weapons and armour of the realm tier; upgrades; salvage |
| Guild Hall, Guild Master, quest board (case studies) | **Guild** | Quests and repeatable descent bounties (contracts) |
| Ancient Library, Archivist, 6 lecterns (skills) | **Library** | Skill respec; lore archive; later an ember-arts trainer |
| Hall of Memories, memory wisp, portrait (About) | **Hall of Memories** | Memories replayed (boss rematches, P3); the journal of the main story |
| The Bonfire (contact panel) | **Bonfire** | Kindling (levels); rest |
| The Old Wanderer | **Travelling merchant** | Rare stock that rotates with your progress; also appears inside descents |
| — (new) | **General store** in town | Consumables, satchel upgrades, storage |

Other realms bring their own merchants with realm inventories and shop unlocks tied to progress (the directive's
"progression-based shop unlocks").

## Death and the economy

What is lost on death (unsecured souls, unsecured items) is defined in [ROGUELIKE_SYSTEMS.md](ROGUELIKE_SYSTEMS.md)
(D-009). The economy assumes the souls you have secured are safe.

## Open questions

- D-011: approval of the three currencies.
- D-012 and Q-002: approval of the hub conversion.
- The choice of anti-farming rule, to be validated in M2.
