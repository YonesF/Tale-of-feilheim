# Boss template

One per boss or mini-boss. When it ships, add its section to [../design/BOSS_DESIGN.md](../design/BOSS_DESIGN.md).
It must meet the boss rules B-1–B-9 there.

---

## Identity and story

- **Name, realm, kind:** boss / mini-boss
- **Who they are, and why they fight** (R-T2, no evil for its own sake):
- **What changes in the world when they fall (B-6):**
- **Look:** silhouette, scale against the hero, palette, how their phases show visually

## Arena (B-5)

- **Location and columns; trigger x; gate columns and rows** (`AreaDef.arena`)
- **Hazards, and how they clear before dialogue (R-C8):**
- **How the player gets back in after a death:** the nearest shrine, the walk back

## Kit

| Attack | Range | Telegraph (pose, sound, ground sign) | Damage | Punish window | Phase |
| --- | --- | --- | --- | --- | --- |
| | | | | | |

- **Pattern rules,** for example "never the same attack three times in a row" (as the Guardian does)
- **Phase triggers** (HP thresholds as named constants) and **what changes**: new attacks, tempo, hazards (B-3)
- **Anti-softlock rules (B-4):** what happens if the player only evades or hides; no double phase triggers

## Numbers (data)

HP · thresholds · damage per attack · tempo multipliers · rewards

## Rewards (B-7)

- **First kill:** a fixed unique (Legendary or relic), materials, a flag, an achievement
- **Repeat kills:** the loot table
- **Story or progression unlock:**

## Tests and playtests (B-9)

- [ ] Every attack box matches its art (R-C3)
- [ ] Phases progress cleanly with no double trigger; an evading-only player is not trapped (R-C4)
- [ ] The arena's respawn and re-entry are safe (R-C5)
- [ ] Playtest record: time to kill and deaths for a careful player and a mashing one; the causes of death; did
      every death read as fair?
