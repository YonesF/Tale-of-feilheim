# Core design rules

The rules every feature must follow. A change that breaks one needs a `D-###` entry in
[DECISION_LOG.md](DECISION_LOG.md) and the owner's approval first.

The tag says where each rule comes from:

- `[IMPLEMENTED]`: the code or a test already enforces it.
- `[APPROVED]`: the owner's directive sets it.
- `[PROPOSED]`: recommended, not yet approved. Follow it until the owner decides otherwise.

## 1. Combat is readable and fair

| ID | Rule | Source |
| --- | --- | --- |
| R-C1 | Every enemy attack passes through a readable wind-up (a pose, a sound, a glint or tint) before it can hurt | `[IMPLEMENTED]` header of `src/game/combat/foes.ts`, followed by every foe in both realms |
| R-C2 | Every enemy attack leaves a window to strike back afterwards | `[IMPLEMENTED]` same header; tests on the Gilded Champion and the Sentinel |
| R-C3 | Attack boxes match what is drawn: the blade, the lunge, the arrow | `[IMPLEMENTED]` tests "attack boxes end where the drawn weapon does" and "…hitboxes align tightly with their drawn sprites" |
| R-C4 | No softlocks. A boss always ends, and evading forever is not a trap | `[IMPLEMENTED]` Aldric's phase and patience tests; the Guardian's charge always ends at a wall |
| R-C5 | Respawn points stand on solid ground, clear of waking foes | `[IMPLEMENTED]` test "every crypt checkpoint is a spawn point on solid ground…" and the Aurelheim checkpoint test |
| R-C6 | No body is ever left inside a wall | `[IMPLEMENTED]` physics tests for both realms |
| R-C7 | Taking a hit gives 1 s of invulnerability and cancels your swing and dash. Dying ends anything you had in flight | `[IMPLEMENTED]` `PlayerCombat.hurtPlayer()`, `PlayerCombat.die()` |
| R-C8 | Scripted moments clear active hazards first, so nobody is hit while reading | `[IMPLEMENTED]` `Game.onAldricPhase2()` |
| R-C9 | A new attack, foe or hazard ships with a test or a written playtest case proving R-C1–R-C6 | `[PROPOSED]` |

## 2. Difficulty comes from mechanics

| ID | Rule | Source |
| --- | --- | --- |
| R-D1 | Difficulty grows through enemy mechanics, combinations, aggression and the environment, not mainly through bigger health and damage numbers | `[APPROVED]` |
| R-D2 | No global scaling of enemies to the player's level. Earlier places get easier as the player grows; new places bring new challenges | `[APPROVED]` |
| R-D3 | Balance values live in configuration with documented formulas, not as literals in the logic | `[IMPLEMENTED]` (2026-12-08, T-004: typed deep-frozen tables in `src/game/data/`, pinned by `tests/balance.test.ts` and `npm run measure`; borderline trap timings remain in `game.ts`, and planned M2+ curves stay `[PROPOSED]`) |
| R-D4 | Optional challenge modifiers make the game harder by choice; the base game stays fair | `[APPROVED]` |

## 3. Progression means something

| ID | Rule | Source |
| --- | --- | --- |
| R-P1 | No attribute, currency, stat or item category without a clear gameplay purpose the player can understand | `[APPROVED]` |
| R-P2 | A higher rarity brings new properties or build options, not only bigger numbers | `[APPROVED]` |
| R-P3 | No build is better than all the others. Each one has a trade-off | `[APPROVED]` |
| R-P4 | Every currency has sinks for its whole lifetime. No inflation, no exploit loops, no grinding requirements | `[APPROVED]` |
| R-P5 | Growing stronger shows in how you play (new moves, new routes), not only in the HUD | `[PROPOSED]` |

## 4. Randomness serves replay, never the story

| ID | Rule | Source |
| --- | --- | --- |
| R-R1 | Randomness must not break the story, fairness or meaningful progression | `[APPROVED]` |
| R-R2 | The world (towns, story areas, key items, bosses, the terrain itself) is handcrafted and the same in every game. Randomness lives in descents, loot and events | `[APPROVED]` (D-043: one handcrafted world first) |
| R-R3 | Randomness picks from handcrafted pieces (chambers, encounter groups, blessings); it never builds geometry tile by tile | `[PROPOSED]`. Extends today's random spawn `groups` |
| R-R4 | Random content runs on a seeded generator, so any run can be replayed for testing | `[IMPLEMENTED]` for today's content (T-011, D-014: one seeded gameplay stream per game in `src/game/engine/rng.ts`); per-descent seeds arrive with the descents in M5 (TD-035) |
| R-R5 | A run can never become unwinnable. Every random layout keeps a path to the exit and safe respawn points (R-C5) | `[PROPOSED]` |

## 5. Every realm is a destination

Under D-043 the realms are the regions and strata of one far larger Feilheim; these rules apply to each of them.

| ID | Rule | Source |
| --- | --- | --- |
| R-W1 | Each realm has its own palette, tiles, enemies, music, boss and at least one mechanic of its own. No recolours | `[APPROVED]`. Aurelheim already does this (its own palette, foes, music, barricades and pressure-plate gate) |
| R-W2 | Realms visited earlier stay worth returning to (secrets, quests, merchants, challenges) | `[APPROVED]` |
| R-W3 | Hints come from inside the world (crows, tablets, signposts), not from the interface | `[IMPLEMENTED]` pattern |
| R-W4 | Fast travel never skips a realm's first full crossing | `[PROPOSED]`. The map offers the Vesperfen crossing after the Guardian, the Stjernheim crossing after Maera and the Aurelheim crossing after Sorenna |

## 6. Tone and writing

| ID | Rule | Source |
| --- | --- | --- |
| R-T1 | The voice is melancholic, dignified and sparse. A dialogue line is at most two short sentences | `[PROPOSED]`, drawn from the existing writing |
| R-T2 | Enemies and bosses have reasons. Tragedy over evil for its own sake | `[PROPOSED]` (the Guardian; Aldric's loyalists) |
| R-T3 | No fourth-wall jokes. The existing meta lines are portfolio heritage (Q-002) | `[PROPOSED]` |
| R-T4 | Game text uses British English spelling, as it already does ("Fortune favours the curious") | `[PROPOSED]` |
| R-T5 | Player-facing text goes into string tables once they exist (TD-007) | `[PROPOSED]` |

## 7. Presentation

| ID | Rule | Source |
| --- | --- | --- |
| R-V1 | Pixel-perfect integer scaling. No smoothing, no sub-pixel art | `[IMPLEMENTED]` `Renderer`; `[LIMITATION]` a fixed Resolution (D-061) in a window that is not a whole multiple of it adds a fractional nearest-neighbour scale on top (uneven 3/4-pixel runs, no blending), accepted by the owner (Q-019, 2026-12-14); Auto keeps R-V1 exactly. |
| R-V2 | One controlled palette per realm. New colours go through the palette files | `[IMPLEMENTED]` `scripts/art/palette.ts`, `scripts/art/aurelheim-palette.ts` |
| R-V3 | UI uses the stone and gold frames, pixel fonts for labels, Alegreya Sans for reading text | `[IMPLEMENTED]` |
| R-V4 | Reduced motion (from the device setting or the Settings override) is respected: no screen shake, and Screen shake can also be turned off on its own; hitstop and slow motion stay because they carry no motion | `[IMPLEMENTED]` `scripts/settings.ts` (`shakeAllowed()`), `engine/feel.ts` |
| R-V5 | Every action works from the keyboard and from a standard gamepad (T-010, D-035); touch buttons are labelled; prompts name the device used last | `[IMPLEMENTED]` `engine/core.ts`, `engine/gamepad.ts`, `systems/prompts.ts` |

## 8. Respect the player

| ID | Rule | Source |
| --- | --- | --- |
| R-X1 | A player never loses progress to an update, a crash or a corrupted save | `[PARTIAL]` The versioned save (`src/game/systems/save.ts`; v1 in T-003, D-016; v2 in T-056, D-049) migrates and backs up saves, keeping a copy of each older version once, but a crash can still lose up to 1 s of debounced progress and a corrupted save's contents survive only as a backup. A relic is saved with the chest or Guardian it comes from (T-019, BUG-005 fixed) |
| R-X2 | Menus and panels pause the game, and so does a hidden tab | `[IMPLEMENTED]` |
| R-X3 | Teach by doing: a control tip appears once and disappears when the move has been used | `[IMPLEMENTED]` the `tip` with its `done()` check in `game.ts` |
| R-X4 | Loading and failures are visible and recoverable. A load error offers a way back | `[IMPLEMENTED]` `src/main.ts` |

## 9. The open world

The rules of a world that is explored (D-043). They were written for one that is also dug into and built on (D-044); since
D-148 the story is not, so where a rule speaks of digging, building or placed light it concerns no story place. Details:
[design/EXPLORATION.md](design/EXPLORATION.md) and [design/DIGGING_AND_BUILDING.md](design/DIGGING_AND_BUILDING.md).

| ID | Rule | Source |
| --- | --- | --- |
| R-E1 | Every gate has more than one key: a technique or tool, digging or building, or knowledge. Only the story's wards have one key, and the world names it | `[PROPOSED]` (D-043; the directive's player freedom) |
| R-E2 | No self-trap: from anywhere the wanderer can dig or build out, or return to the last shrine | `[PROPOSED]` (D-044) |
| R-E3 | The story's places are warded: shrines and their ground, boss arenas, doors, memories, the old town's buildings and the story's set pieces are never dug or built into | `[PROPOSED]` (D-044) |
| R-E4 | Every screen gives the eye something: a reward, a hint, or a view of somewhere not yet reached | `[PROPOSED]` (the directive's exploration and curiosity) |
| R-E5 | No upgrade needs repeated content: rewards are placed by hand and finite | `[PROPOSED]`, extends R-P4 |
| R-E6 | The map shows only what the wanderer has seen, and travel reaches only kindled shrines. Tightens R-W4 | `[PROPOSED]` (D-043) |
| R-E7 | Foes of the dark wake only in the dark, and light the player places stays lit, so a lit place is safe | `[PROPOSED]` (D-044) |
