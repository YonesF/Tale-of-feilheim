# Boss design

Single source of truth for the bosses and the rules every boss follows. Regular enemies:
[ENEMY_DESIGN.md](ENEMY_DESIGN.md). New boss: copy [../templates/BOSS_TEMPLATE.md](../templates/BOSS_TEMPLATE.md).

## Boss rules

| ID | Rule | Status |
| --- | --- | --- |
| B-1 | A unique silhouette, palette and fighting identity. A boss is never a scaled-up regular enemy | `[IMPLEMENTED]` (the Guardian, Aldric) |
| B-2 | Every attack is telegraphed and leaves a punish window (R-C1, R-C2). No attack repeats a third time in a row | `[IMPLEMENTED]` (Guardian: `choose()`) |
| B-3 | Phases change behaviour, not just numbers: new attacks, a faster tempo, new hazards | `[IMPLEMENTED]` |
| B-4 | No softlocks. Evading forever ends the fight; a phase never triggers twice; hazards clear before dialogue (R-C4, R-C8) | `[IMPLEMENTED]` (Aldric tests) |
| B-5 | An arena with a clear in and out: gates close on entry and open on victory | `[IMPLEMENTED]` (`arena` in `AreaDef`) |
| B-6 | It matters to the story: something changes in the world afterwards | `[IMPLEMENTED]` (the portal opens; you wake in Feilheim) |
| B-7 | A meaningful reward: a unique item or relic on the first kill, plus progress | `[PARTIAL]` The Guardian grants a hoard of souls (T-142); Aldric grants story and an achievement |
| B-8 | Tests the player's knowledge, positioning and timing, not their gear alone | `[PROPOSED]` as a review criterion |
| B-9 | Every boss has a playtest record: time to kill, deaths and causes, for a careful player and a mashing one | `[PROPOSED]`. Aldric's tuning comment shows this was done with playtest bots |

## The Forgotten Guardian `[IMPLEMENTED]` (Realm I, the Hollow Crypt)

The last of the Ember Order. "It does not hate you. It simply no longer remembers how to stop."

| Aspect | Detail |
| --- | --- |
| Arena | The Guardian's Chamber (crypt columns 239–271, 31 interior tiles with twin flank ledges). Portcullises close when you cross the trigger |
| Health | 40 (`GUARDIAN` in `src/game/data/feilheim.ts`). Phase two at 20 or less (half) |
| Sweep | A quick close-range cut (under 44 px) with a baked `guardSweep` arc. 1 damage |
| Slam | An overhead strike at mid range (under 74 px) with a baked `guardSlam` shock burst. 2 damage |
| Charge | From range (over 120 px), a running charge trailing `guardCharge` embers. 2 damage. It **always ends against a wall**, and the impact staggers the Guardian for a free punish (tested) |
| Ember Leap Slam | Locks player X inside the arena with a pulsing `craterMark` telegraph, vaults overhead, and slams down into an `emberCrater` detonation (2 damage). Phase II adds twin ground shockwaves |
| Ashfall Pillars | Raises its greatsword to mark floor columns (`ashRune`, guaranteed safe dodge gaps `>= 72 px`) that erupt into towering `pyrePillar` fire columns (3 in P1, 1 damage). Phase II summons 4 pillars followed immediately by a shifted second wave into the previous gaps |
| Crucible Nova | Draws the wanderer gently inward (`cruciblePull`, slower than player run speed and wall-safe) before detonating `cinderNova` (radius 66 px, 2 damage). Phase II launches 3 wall-stopped `emberShard` projectiles (1 damage each) |
| Pattern | Picks across all 6 moves by distance using seeded RNG; never the same attack three times in a row; clears active hazards cleanly on Phase II roar and death (R-C8) |
| Phase two | A roaring shockwave (`guardRoar`) that **shoves** the player away (no damage) and clears hazards. Faster tempo (×0.74), faster walk/charge (255 vs 225 px/s), twin shockwaves on both Slam and Ember Leap, two-wave Ashfall Pillars, and Crucible Nova ember shards |
| Reduced motion | No shudder on the wind-ups; floor runes, rings and lights carry every telegraph clearly |
| Reward | 50 souls, an ember flask, a hoard of 110 souls (a relic until T-142), 120 XP + 1 skill point, the `guardian` achievement. The exit gates open and, after a beat, the bell ferry to Vesperfen appears |
| Persistence | `save.progress.flags.guardian`: later visits find it at rest and the arena open |

## Maera, Last Cantor of the Flood [IMPLEMENTED]

Jump the low toll or bait Bellfall onto Maera for an extended opening. Undertow converges on a locked
point. At half health the choir sings twice, attacking its previous gaps. Lantern Crossing sends a low pair of lights out and recalls them overhead. The golden ward limits hits
during these longer casts and drops on recovery.
[Attacks, tells, balance and reward](../features/T-085-vesperfen.md#maera).

## Sorenna, Keeper of the Stopped Sky `[IMPLEMENTED]`

Six verses in three phases, each with its own answer: stand between the stars, dash through noon, run from the eclipse
and back when it rings twice. Her longest opening follows the Fallen Moon.
[Attacks, tells, balance and reward](../features/T-111-stjernheim.md#sorenna-keeper-of-the-stopped-sky-srcgamecombatsorennats).

## King Aldric the Radiant `[IMPLEMENTED]` (Realm IV, Aurelheim, a memory)

A noble, composed elderly king whose golden light hides crimson corruption. The fight is **a scripted defeat**: the
memory shows how Aurelheim fell.

| Aspect | Detail |
| --- | --- |
| Arena | The Sunlit Court (columns 254–279); a golden light barrier closes it |
| Health | 44. Phase II at 27 or less; the final threshold at 9 or less (`ALDRIC` in `src/game/data/aurelheim.ts`, re-exported as `ALDRIC_*` from `aurelheim/aldric.ts`) |
| Attacks | Sovereign's Blade (a golden slash with a wide crescent), Royal Judgment (telegraphed pillars of light over the player), Crown of Radiance (a spaced fan of orbs), Sacred Dominion (floor runes that glow, then erupt) |
| Defence | Radiant Aegis: while he stands or walks, his light turns a blade aside with a clang and pushes the player back. He can be hurt while he winds up or recovers from an attack. Divine Protection (Phase I, once he is below 40 health): a ward that absorbs one hit |
| Phase I | Calm and fair |
| Phase II | Crimson eyes flare and the magic shows crimson streaks. Hazards clear before he speaks: "Enough." / "You still believe this is a battle you can win." The music shifts |
| Ending | A player who reaches the final threshold triggers his overwhelming judgment, earning `radiant-defiance` and his bark "You fight well. Now see what you were fighting." Losing at any phase also leads into the cinematic defeat ("You cannot save a kingdom that does not wish to be saved." / "Let history remember me as its light."). Safety nets prevent endless stalls: Phase I advances to Phase II after 42 s (`ALDRIC.phase1StallLimit`), and if a player only evades in Phase II, after 55 s (`ALDRIC_PATIENCE`) he ends the duel himself, without the recognition |
| Aftermath | "Wake up." You wake at the Awakening Grounds: "The memory fades. But the darkness remains." Sets `save.progress.flags.aurelheimCompleted` and the `forgotten-memory` achievement |
| Tuning | Tuned with playtest bots (careful, masher, idle, evader). A careful player sees his whole kit and reaches the final threshold in about a minute |
| Known issue | None. The header comment named the old thresholds 16 and 5 until T-013 (BUG-003); `tests/balance.test.ts` now checks it against `ALDRIC_PHASE2_HP` (27) and `ALDRIC_FINAL_HP` (9) |

## Proposed `[PROPOSED]`

- **A boss per realm,** plus one mini-boss per full realm ([REALM_DESIGN.md](REALM_DESIGN.md)).
- **Rewards (B-7):** each boss drops a fixed Legendary or relic tied to its identity on the first kill, plus a choice
  of 1 of 3 rewards. Aldric, a scripted loss, could leave a keepsake when you wake: a relic shard or a memory shard.
  That needs the owner's approval because it changes the Aurelheim ending (Q-007).
- **Rematches:** the Hall of Memories lets you refight beaten bosses for mastery rewards and cosmetics (P3). Today
  the Guardian stays at rest forever after one kill.
- **Telegraph language:** keep the established one. Wind-up pose plus sound plus glint, a red tint for danger, a gold
  glow on the ground before light from above, and floor runes before an eruption. A new boss reuses the vocabulary
  before inventing new signs.
