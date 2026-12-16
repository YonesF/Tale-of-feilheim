# Realm design

As of T-137 each town leads through a [keeper road](../features/T-137-keeper-roads.md) before the main realm. Its optional caches and permanent seals determine the return shortcut.

Single source of truth for the reusable realm framework, the realm roster and how complete each realm is. Where
realms sit in the world: [WORLD_BUILDING.md](WORLD_BUILDING.md). For a new realm, copy
[../templates/REALM_TEMPLATE.md](../templates/REALM_TEMPLATE.md).

## Realm framework `[APPROVED]` (directive), adapted `[PROPOSED]`

A **realm** is a themed region with a settlement, wilds, a dungeon and a boss. A **memory realm** (like Aurelheim) is
a shorter, story-led variant without a settlement economy.

Under D-043 and D-044 the realms become the regions and strata of one far larger Feilheim
([WORLD_BUILDING.md](WORLD_BUILDING.md#target-world-feilheim-far-larger-approved-direction-d-043-d-044-details-proposed)).
[T-113](../features/T-113-gate-towns.md) adds local services before each realm under D-090.
Hartgate serves the Crypt, Lastbell Wharf serves Vesperfen and Meridian Reach serves Stjernheim.
The Gilded Vigil is outside Aurelheim. The memory retains its original story and economy.

### Required components

| Component | Full realm | Memory realm | Notes |
| --- | --- | --- | --- |
| Settlement or hub | Required | — | Merchants, a blacksmith or upgrade service, quest givers |
| Environmental identity | Required | Required | Its own palette, tiles, backdrop, ambient life (R-W1) |
| Lore and storyline | Required | Required | Advances the main story ([STORY_AND_LORE.md](STORY_AND_LORE.md)) |
| NPCs | 4 or more | Optional (barks, tablets) | Each with a purpose: service, quest or story |
| Merchants and stores | 1 or more, with a realm inventory | — | [ECONOMY_AND_MERCHANTS.md](ECONOMY_AND_MERCHANTS.md) |
| Unique enemy family | 3 or more types | 2 or more | Each with its own counterplay ([ENEMY_DESIGN.md](ENEMY_DESIGN.md)) |
| Elites | Modifiers on the family | Optional | |
| Mini-boss | 1 | Optional | |
| Realm boss | 1 | 1 | [BOSS_DESIGN.md](BOSS_DESIGN.md) |
| Side quests | 3 or more | — | [QUEST_SYSTEM.md](QUEST_SYSTEM.md) |
| Secrets | 3 or more | 1 or more | Hinted from inside the world (W-3) |
| Dungeon or descent | 1 | — | [ROGUELIKE_SYSTEMS.md](ROGUELIKE_SYSTEMS.md) |
| Material and gear | 1 material, 1 themed gear set | 1 keepsake | [CRAFTING_AND_UPGRADES.md](CRAFTING_AND_UPGRADES.md), [WEAPONS_AND_ARMOR.md](WEAPONS_AND_ARMOR.md) |
| Hazard or mechanic | 1 or more of its own | 1 or more | Crypt: spikes, slabs, pendulum. Aurelheim: barricades, the pressure-plate gate |
| Music and ambience | Required | Required | [../production/AUDIO_DIRECTION.md](../production/AUDIO_DIRECTION.md) |
| Progression gate and reward | Required | Required | What it needs to enter, and what it unlocks |

### Realm loop

The directive's loop, used as a framework, not a formula:

1. Arrive.
2. Find the settlement.
3. Meet its people.
4. Equip and upgrade.
5. Explore the wilds.
6. Take on quests.
7. Find the dungeon and secrets.
8. Beat elites and the mini-boss.
9. Improve your build.
10. Face the boss.
11. The story moves on.
12. The next realm opens.

Every realm changes at least one beat. Examples: the settlement is besieged, the boss is met early and escapes, or the
dungeon comes before the town.

### Difficulty across realms

Each realm brings **new mechanics** first and higher numbers second (R-D1). Each realm has a tier that sets its item
level and its enemies' stat tier ([DIFFICULTY_AND_BALANCE.md](DIFFICULTY_AND_BALANCE.md)). The tier is fixed per
realm: enemies do not scale to the player (R-D2).

## Realm roster

### Realm I: Feilheim and the Hollow Crypt `[PARTIAL]`

The vertical slice (D-019). Under D-043 the slice is Feilheim above and below: the town, its surface and the
Undercroft around the crypt.

| Component | State |
| --- | --- |
| Settlement | `[PARTIAL]` The Guild and smith share Hartgate services. Other legacy town rooms retain their records |
| Identity | `[IMPLEMENTED]` Moonlit dark fantasy, fog, parallax, dithered crypt light |
| Lore | `[IMPLEMENTED]` The Ember Order and the Guardian (7 tablets and 2 keepsake notes) |
| Enemies | `[IMPLEMENTED]` 5 types: Restless Skeleton, Cursed Crow, Ashen Acolyte, Crypt Wraith, and Oathbound Sentinel (elite), plus the training dummy |
| Mini-boss | Missing |
| Boss | `[IMPLEMENTED]` The Forgotten Guardian (40 HP, 6-move PixelFX kit across two phases) |
| Side quests | `[IMPLEMENTED]` Three Hartgate contracts |
| Secrets | `[IMPLEMENTED]` The illusory wall with the `secret` chest; the hollow wall to the ossuary (relic); high rafter `charnel` chest; high alcove `oathbound` chest |
| Dungeon | `[IMPLEMENTED]` The Hollow Crypt (288 × 15 tiles): 10 regions (including the Cinder Nave, Charnel Pit, and Hall of the Oathbound), 4 shrines, random spawn groups, a blessing |
| Material and gear | `[PARTIAL]` 4 relics; since T-063 and T-059 the Undercroft's ores (bone, copper, iron, silver, emberstone), bars, picks and bricks are crafted at stations (D-052); no gear yet |
| Hazards | `[IMPLEMENTED]` Spikes, timed spikes, crumbling slabs, twin pendulums, a breakable wall |
| Music | `[IMPLEMENTED]` *Embers of Feilheim* above ground, and the same theme from below in the crypt and caves (T-089); wind ambience outdoors |
| Gate and reward | `[IMPLEMENTED]` Beating the Guardian opens the bell ferry to Vesperfen |

### Realm II: Vesperfen [IMPLEMENTED]

A warded bell sanctuary between the crypt and the memory. Two shrines, two drowned enemy types, rising reeds,
a concealed passage and an upper relic route lead to Maera. See [T-085](../features/T-085-vesperfen.md).

### Realm III: Stjernheim `[IMPLEMENTED]`

An observatory above the clouds, built around a court with three wings the player takes in any order. Star wells in
place of ladders, six foes with elites, three optional trials, twelve shards. See [T-111](../features/T-111-stjernheim.md).

### Realm IV: Aurelheim (a memory) `[IMPLEMENTED]`, as a memory realm

| Component | State |
| --- | --- |
| Identity | `[IMPLEMENTED]` Sunlit light fantasy with its own palette, tiles, parallax and ambient life |
| Lore | `[IMPLEMENTED]` 8 tablets, loyalist barks, the medallion chest, the boss dialogue |
| Enemies | `[IMPLEMENTED]` The Corrupted Royal Order: Swordsman, Sentinel, Dawn Archer, and the Gilded Champion as an elite |
| Boss | `[IMPLEMENTED]` King Aldric, ending in a scripted defeat |
| Mechanics | `[IMPLEMENTED]` Breakable barricades, a pressure-plate timed gate |
| Music | `[IMPLEMENTED]` 6 moods |
| Reward | `[PARTIAL]` An achievement and story only. It feeds no progression |
| Open | Q-007: does Aurelheim stay a one-time memory (prologue or flashback), and does a present-day Aurelheim come later? |

### Future realm seeds `[PROPOSED]` (names are placeholders)

These seeds come from hooks already in the game. None of them is approved content. Under D-043 each has a place in
the one world `[PROPOSED]`: the Gate Below is the deepest stratum, the land beyond the Forgotten Road is the Barrow
Moor, and the Crimson Court's question, where the corruption came from, is answered in the Gate Below.

| Seed | Hook in the existing game | Kind |
| --- | --- | --- |
| **The Gate Below** | The Ember Order "swore to hold the gate below until the last flame went out", and "they are holding the gate still" | A present-day depth realm under the crypt; the natural home of endless descents ([ENDGAME.md](ENDGAME.md)) |
| **Beyond the Forgotten Road** | The signpost at column 190: "the end of the road — for now" | A present-day realm east of Feilheim with its own settlement |
| **The Crimson Court** | Aldric's crimson-tainted light; "The memory fades. But the darkness remains." | Where the corruption came from. A later realm or memory that answers the false-light mystery |

## Producing a realm `[PROPOSED]`

1. Fill in REALM_TEMPLATE.md and get the owner's approval for the concept.
2. Set up the palette and tiles, then make a blockout in ASCII tiles and playtest the traversal.
3. Design the enemy family with ENEMY_TEMPLATE.md, building and testing one foe at a time against R-C1–R-C6.
4. Add the settlement, NPCs, quests and merchants as data.
5. Build the boss with BOSS_TEMPLATE.md.
6. Add the secrets, lore, gear and material.
7. Add music and ambience, then polish.
8. Run a playtest pass against the realm's acceptance criteria.

The realm ships as a lazily loaded module behind the realm interface (D-015), as Aurelheim's bundle does today.
