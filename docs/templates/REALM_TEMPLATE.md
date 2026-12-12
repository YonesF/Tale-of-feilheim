# Realm template

Copy this to `docs/design/realms/<REALM_ID>.md` and fill in every section. The framework and the required components
are defined in [../design/REALM_DESIGN.md](../design/REALM_DESIGN.md). Get the owner's approval of sections 1–3
before building anything.

---

## 1. Identity

- **Id and name:** `realm-id` · *Name* (kingdoms end in *-heim*, see STORY_AND_LORE)
- **Kind:** full realm / memory realm
- **Tier:** n (sets the item level and the enemy stat tier; no scaling to the player, R-D2)
- **One-line pitch:**
- **What makes it unique (R-W1):** its palette, a mechanic of its own, and an enemy family. It must not be a recolour.
- **Status:** `[PROPOSED]` / `[APPROVED]` (D-###)

## 2. Place in the world and the story

- **Reached from:** (road, memory, depth) and what unlocks it
- **Unlocks:** (next realm, memory, hub service)
- **Main story beat it carries** (link to STORY_AND_LORE):
- **Its mystery, and what the player learns:**
- **Reasons to come back later (R-W2):**

## 3. Layout

| Area | Kind (settlement, wilds, dungeon) | Width in columns | Regions | Shrines |
| --- | --- | --- | --- | --- |
| | | | | |

- A sketch of the route, with an ASCII map like the one in WORLD_BUILDING.
- Areas may be taller than 15 rows (T-053, D-046). Give each spawn in a tall area a `spawnRows` entry, so it looks
  for its floor below that row. The tiles are painted in chunks near the view (T-054, D-047), so one canvas no longer
  limits an area's size.

## 4. Components checklist (REALM_DESIGN)

- [ ] Settlement and NPCs (with their purpose):
- [ ] Merchants and stock:
- [ ] Blacksmith or upgrade service:
- [ ] Enemy family (3 or more, one ENEMY_TEMPLATE each):
- [ ] Elite modifiers used:
- [ ] Mini-boss:
- [ ] Boss (BOSS_TEMPLATE):
- [ ] Side quests (3 or more, QUEST_TEMPLATE):
- [ ] Secrets (3 or more, each with its in-world hint):
- [ ] Dungeon or descent chamber pools:
- [ ] Material and themed gear set:
- [ ] Hazards and its own mechanic:
- [ ] Music moods and ambience:

## 5. Art and audio

- **Palette:** a new palette file, its base colours, what each colour means. Keep the shared colour language.
- **Tiles, backdrop layers, ambient life:**
- **Sound and music moods:**

## 6. Balance

- **Target times and deaths** for this tier (DIFFICULTY_AND_BALANCE):
- **Soul income per crossing and per descent; sinks offered here:**

## 7. Technical

- **Realm module:** what it adds behind the realm interface (D-015): state, update hooks, render hooks, lazy assets
- **New entity kinds, tiles, `World` API calls:** each needs a registry entry, not a `switch` case
- **Save:** new flags and ids (CODING_STANDARDS: ids are save data)

## 8. Acceptance criteria

- [ ] Every component in section 4 is built, or recorded as cut in DECISION_LOG.md
- [ ] Every foe and boss passes R-C1–R-C6, with tests
- [ ] Every respawn point is safe (test)
- [ ] It meets the performance budget in its heaviest scene
- [ ] Playtest: the target times hold; the deaths read as fair
- [ ] Docs updated: WORLD_BUILDING atlas, REALM_DESIGN roster, STATUS, CHANGELOG
