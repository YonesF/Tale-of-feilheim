# Endgame

Single source of truth for what players do after the main story, and for long-term replayability. Phase 7 in the
roadmap. The directive: endgame builds on the core game and never stands in for an unfinished one.

## Today `[IMPLEMENTED]`

After Aurelheim you wake in Feilheim.

- **Still available:** everything, through the map's fast travel. The crypt can be replayed: foes, urns and spawn
  groups reset and a new blessing is granted. Aurelheim can be replayed through the portal.
- **Not available:**
  - the Guardian cannot be fought again (`save.progress.flags.guardian` keeps it at rest);
  - nothing new unlocks;
  - souls pile up with no use.
- There is no endgame content.

## Entry criteria for Phase 7 `[APPROVED]` (directive)

Endgame work starts only when:

- the main story is complete;
- at least the 1.0 realms are finished (Q-011);
- the core loop has been validated in playtests (M2 and M5 acceptance).

Until then, ideas collect here. Nothing gets built.

## Candidate systems `[PROPOSED]`

| System | Builds on | Design | Priority |
| --- | --- | --- | --- |
| **The Endless Gate** | Descent assembly, the seeded RNG, the Gate Below seed ([REALM_DESIGN.md](REALM_DESIGN.md)) | Keep descending past the gate the Ember Order held: chambers from every realm, rising tiers, a leaderboard of your own best depth | P3 |
| **Rekindled (New Game Plus)** | All realms, gear tiers | Start again with your character and gear. Every foe carries an elite modifier, a new top item tier (Mythic) appears, and bosses gain one new attack each | P3 |
| **Memory trials** | The Hall of Memories, bosses | Refight bosses with modifiers for mastery rewards and cosmetics; "superboss" versions with new patterns | P3 |
| **Oaths** | Run modifiers ([ROGUELIKE_SYSTEMS.md](ROGUELIKE_SYSTEMS.md)) | Challenge runs with self-chosen restrictions, for better reward tiers | P3 |
| **Secret bosses and areas** | Late-game abilities (a second air dash, ember arts) | Areas earlier realms hint at, reachable only with late abilities | P4 |
| **Legendary hunting and Mythic crafting** | Itemization | Mythic items: a Legendary's power with a drawback; chase specific uniques | P4 |
| **Seeded challenges** | Seeds | Daily or weekly seeds; Steam leaderboards are a platform integration (M9 or later) | P4 |
| **World events** | Quests, flags | Rare events in visited realms (the travelling merchant, a crimson incursion) that bring new reasons to return | P4 |

## Rules

- Endgame content must use the same fairness rules (R-C1–R-C6). Difficulty comes from mechanics and combinations,
  not only bigger numbers (R-D1).
- No endgame system may require grinding the same content without meaningful variation (R-P4).
- Every endgame reward must be visible as a goal: the player knows what they are chasing.
