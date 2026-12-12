# Skill tree

Single source of truth for abilities, skill branches and how skills are unlocked.

## Today `[IMPLEMENTED]`

There is no skill tree. Every class has the blade chain, the dash, jumping and interacting
([COMBAT_SYSTEM.md](COMBAT_SYSTEM.md)), plus one signature skill of its own (below). Relics are the only modifiers.

The Ancient Library has six lecterns, the "Six tomes for six branches of craft". They show the developer's
professional skills (portfolio content), not game skills. They become the Archive's training once the portfolio
panels go (D-045).

### Classes `[IMPLEMENTED]` (D-036, T-044)

The wanderer picks one of four classes at the start, named for the branches below: Blade, Wind, Ember or Bulwark. A
class sets the outfit and helm and a small lean (`CLASS_LEANS` in `src/game/data/looks.ts`): Wind dashes recover
20% faster, Ember flasks heal one more heart, the Bulwark has one more heart and runs 6% slower, and the Blade plays as
the wanderer always has. The branches stay open to every class once the skill tree exists.

### Class skills `[IMPLEMENTED]` (D-039, T-048)

Each class has one signature skill, cast with `R`, `LB` or `LT`, or the Skill touch pad. Every skill recharges
for 5 s from the cast and is ready from the start; a press up to 0.12 s early is kept. Values live in
`src/game/data/skills.ts`; `ClassSkills` (`src/game/systems/skills.ts`) resolves them.

| Class | Skill | How it plays | Damage |
| --- | --- | --- | --- |
| Blade | **Rising Arc** | 0.14 s wind-up, planted; a crescent from in front up over the head (box 35 px ahead, 8 behind, 24 above the head) until 0.26 s. Survivors are thrown back (170 px/s) | 2 to every foe touched, once each |
| Wind | **Phantom Step** | A 0.22 s dash at 330 px/s (about 72 px), untouchable for 0.34 s; 0.08 s later the phantom cuts the whole path | 1 to every foe passed |
| Ember | **Ember Bolt** | 0.12 s wind-up, planted; a bolt at 240 px/s that bursts on the first foe or wall, or burns out after 1.6 s | 2 to the first foe |
| Bulwark | **Shield Bash** | A 0.24 s charge at 200 px/s behind the shield, which turns aside blows from the front; the first foe met stops the charge and the Bulwark recoils | 1, and a 1.2 s stun |

Bosses take full damage but are never thrown back or stunned. A wall ends the Phantom Step and the Shield Bash. The
skills are a first step: the tree below can add slots and more skills per branch.

### Class skills as tools `[PROPOSED]` (D-043)

In the open world each signature skill also opens the way, so each class finds its own shortcuts and a few secrets of
its own. No required path needs a class skill (R-E1); the techniques are in
[EXPLORATION.md](EXPLORATION.md#remembered-techniques-proposed).

| Class | Skill | Also a tool for |
| --- | --- | --- |
| Blade | Rising Arc | Striking switches and cracked stone overhead |
| Wind | Phantom Step | Slipping through spectral bars, which stop everything else |
| Ember | Ember Bolt | Lighting far braziers and torches, and burning ropes |
| Bulwark | Shield Bash | Breaking cracked walls and shoving heavy blocks |

## Proposed design `[PROPOSED]`

### Goals

- Several viable playstyles, chosen by the player and changeable at a cost (R-P3).
- Nodes that change **how you play**: new moves, new rules, synergies. Not mainly +x% steps (R-P5).
- Built only on systems that exist by then: the ember resource, ember arts, the heavy strike, the perfect dash, and
  positional crits ([COMBAT_SYSTEM.md](COMBAT_SYSTEM.md#proposed-expansions-proposed)).

### Four branches, drawn from the existing kit and lore

| Branch | Fantasy (directive mapping) | Builds on | Example nodes |
| --- | --- | --- | --- |
| **Blade** | Warrior, melee | The blade chain, the heavy strike | A third chain swing; a heavy strike that breaks guards (Sentinels); "Riposte": strikes in a punish window crit |
| **Wind** | Rogue, assassin | The dash, air control, Phantom Sigil | A second air dash; the perfect dash leaves a phantom that strikes; dash cancels out of a swing's recovery |
| **Ember** | Mage, elemental, ranged | The ember resource and ember arts | Ember bolt (ranged); Burn on the heavy strike; overflowing ember heals at shrines |
| **Bulwark** | Tank, survival | Hearts, ward, flasks | A ward heart at each shrine (the Blessing of Embers made permanent but weaker); flasks also grant a brief shield; parry window on the perfect dash |

- **Hybrid builds** come from cross-branch **keystones** that need points in two branches. One example is "Ember
  Wind", where dashing through foes leaves burning embers (Wind and Ember).
- **Node types:**
  - *active*: an ember art, put in one of two ability slots;
  - *passive*: a rule change or a modest stat;
  - *keystone*: build-defining, at most one per branch, sometimes with a drawback.
- **Points:** one skill point per level; the level comes from Kindling (D-022). Points are earned, never bought
  directly.
- **Respec:** free in Feilheim's Library (the Archivist), or for souls elsewhere. To be decided with the economy.
- **Size:**
  - M3 ships about 6 nodes per branch plus 2 keystones (about 26 nodes) to validate the system.
  - It grows by about 4 nodes per branch per new realm, and realms can add nodes found as relics or quest rewards.

### Data model (sketch)

```ts
interface SkillNode {
  id: string;                    // kebab-case, saved
  branch: 'blade' | 'wind' | 'ember' | 'bulwark';
  kind: 'active' | 'passive' | 'keystone';
  requires: string[];            // prerequisite node ids
  cost: number;                  // skill points
  effects: EffectRef[];          // the same effect model as items (ITEMIZATION_AND_LOOT)
  text: string;                  // string-table key (TD-007)
}
```

Skills and items share one effect and modifier model, so relics, gear, blessings and skills compose the same way
(TD-016).

### Rules

- No node that is simply better than another at the same cost.
- Every active ember art has a readable wind-up of its own, because enemies and other players need to see it too.
- At most two ability slots, so the controller layout stays simple. The heavy strike is a held attack.

## Dependencies

The ember resource and ember arts (D-020), the level and attribute decision (D-022), the effect model (TD-016),
UI components for the tree screen (TD-010) and save v1. Planned for M3 ([../DEVELOPMENT_ROADMAP.md](../DEVELOPMENT_ROADMAP.md)).

## Open questions

- D-022: where skill points come from. Q-016 asks whether growth comes from discovery instead, which would make the
  tree the place to spend found growth rather than levels.
- The respec cost.
- Whether Ranged deserves a fifth branch, or stays inside Ember and the bow weapon family.
