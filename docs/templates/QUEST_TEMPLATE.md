# Quest template

One per quest. The model and the rules are in [../design/QUEST_SYSTEM.md](../design/QUEST_SYSTEM.md); the voice in
[../design/STORY_AND_LORE.md](../design/STORY_AND_LORE.md).

---

## Identity

- **Id** (kebab-case, saved): `quest-id`
- **Title:**
- **Kind:** main / side / bounty
- **Realm and giver** (NPC id):
- **Requires** (flags, beaten bosses, items):

## Why it exists

- **The story reason** (no fetch quest without one):
- **What it changes in the world** when done (R-W2): an NPC, a service, a shortcut, a new line of dialogue

## Stages

| Stage id | Objective (defeat, find, reach, talk, flag) | Journal text (string key) | On complete |
| --- | --- | --- | --- |
| | | | |

## Dialogue

- **The giver's lines** before, during and after (at most two short sentences per line, R-T1)
- **Choices,** if any (2–3 options at most) and what each sets

## Rewards

Souls · items (fixed) · flags · services unlocked

## Safety checks

- [ ] It can never become impossible: quest items cannot be sold or dropped, and quest foes respawn until it is done
- [ ] Every flag it reads or writes is documented in QUEST_SYSTEM
- [ ] It works when visited out of order and after a reload
- [ ] The journal names the place and the next step without spoiling secrets
