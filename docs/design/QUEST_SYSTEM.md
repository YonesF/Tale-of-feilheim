# Quest system

Single source of truth for quests, NPC dialogue and world flags. Story content: [STORY_AND_LORE.md](STORY_AND_LORE.md).
New quest: copy [../templates/QUEST_TEMPLATE.md](../templates/QUEST_TEMPLATE.md).

## Today `[IMPLEMENTED]`

- **Dialogue:** `GameUI.say(speaker, lines, done)` shows linear lines that the player advances or skips. There are no
  choices, conditions or portraits. NPCs, signs, tablets, the crow, the memory wisp and keepsake chests all use it.
- **Barks:** Aurelheim's knights call out loyalist lines over their heads ("His Majesty brings peace.", "Doubt is
  corruption."), and King Aldric barks during the fight. Both go through `World.bark()`.
- **Title cards:** region names and story beats ("Rest now, Guardian", "The memory fades.").
- **Persistent flags:** a few booleans and lists in the save: `chests`, `read`, `guardian`, `ossuary`,
  `aurelheimEntered`, `aurelheimCompleted`.
- **Guild contracts (T-113).** The [gate towns](../features/T-113-gate-towns.md) track nine
  contracts in Save v3. The shared ledger shows objectives, acceptance and payout. Old
  records retains the former case studies.

## Proposed design `[PROPOSED]`

### Quest model (data-driven, M2)

```ts
interface QuestDef {
  id: string;                          // kebab-case, saved
  realm: string; giver: string;        // NPC id
  kind: 'main' | 'side' | 'bounty';
  requires?: Condition[];              // flags, beaten bosses, items
  stages: Array<{ id: string; objective: Objective; text: string /* string-table key */; onComplete?: Effect[] }>;
  rewards: Reward[];                   // souls, items, flags, services unlocked
}
type Objective =
  | { type: 'defeat'; foe: FoeKind | string; count: number; where?: string }
  | { type: 'find'; item: string } | { type: 'reach'; area: string; spawn?: string }
  | { type: 'talk'; npc: string } | { type: 'flag'; flag: string };
```

- **State in save v1:** `quests: Record<id, { stage: string; progress: number; done: boolean }>` plus
  `flags: Record<string, boolean>`. The existing booleans become flags (D-016).
- **Events:** systems emit events (`foe-defeated`, `item-found`, `area-entered`, `npc-talked`). The quest system
  listens to them, and no other system knows about quests.

### Dialogue upgrades (M2)

- **Conditions:** an NPC's lines depend on flags and quest stages. Their lines change after a boss, for instance.
- **Choices:** at most 2 or 3 options, used sparingly. One example: accept or decline, give the item or keep it.
  These are not a dialogue tree.
- **Speaker portraits** are optional, P3.
- All text goes into string tables (TD-007).

### Quest types

| Type | Purpose | Example (placeholder) |
| --- | --- | --- |
| Main | Moves the story of memory and false light | Learn what the Ember Order guarded |
| Side (3–5 per realm) | Characters, world and secrets; rewards gear and services | Help the Blacksmith relight the forge (unlocks upgrades) |
| Task (the Guild) | Jobs from the Guild's board that send the wanderer into the world to find, dig, build, clear or escort; each pays once and opens something (D-045, R-E5) | "Light the old well shaft so the miners dare go down" |
| Bounty (the Guild, M5) | Repeatable descent contracts with a modifier and a reward, once the descents exist | "Clear the Bone Corridor without resting" |

### Rules

- No fetch quest without a story reason. Every quest changes something in the world (R-W2).
- The quest log names the place and the next step, but never draws a waypoint through secrets.
- A quest can never become impossible. Quest items cannot be sold or dropped, and quest foes respawn until the quest
  is done.

## Dependencies

Save v1 (flags and quest state), the event hooks that come with the `game.ts` split, string tables, UI components
for the quest log, and the town's services (D-045). The Guild's tasks also need digging and building (T-055) and
homes.
