# Project vision

Single source of truth for the mission, the game's identity, the design pillars and the genre position.
How the systems realise this: [GAME_DESIGN_DOCUMENT.md](GAME_DESIGN_DOCUMENT.md). What exists today:
[PROJECT_AUDIT.md](PROJECT_AUDIT.md).

## Mission `[APPROVED]`

From the owner's directive (2026-12-07): turn Tale of Feiliheim into a large, polished, commercially viable roguelite
RPG adventure for an eventual release on Steam. It should have meaningful progression, exploration, combat,
world-building, loot and long-term replayability: a game players spend dozens to hundreds of hours in. This is a
long-term commercial indie project, not a prototype. It grows step by step from the existing game.

## The game today `[IMPLEMENTED]`

A 2D side-scrolling pixel-art action-platformer. A wanderer wakes in the moonlit kingdom of **Feilheim** and walks its
town. Below the mausoleum lies the optional **Hollow Crypt**: shrines, traps, skeletons, cursed crows and the
**Forgotten Guardian**. Past the Guardian, a golden memory leads into **Aurelheim**, a sunlit kingdom before its fall.
The journey ends in a scripted defeat by **King Aldric the Radiant**, and the wanderer wakes again in Feilheim.

The game started as the "Adventure Mode" of a developer portfolio. Its town still presents that portfolio: the
buildings open panels about the developer's projects, skills and CV (see [PROJECT_AUDIT.md](PROJECT_AUDIT.md#portfolio-heritage)
and Q-002). Nobody has measured a full playthrough yet `[VALIDATE]`.

## Identity to preserve

Every point below is drawn from content that already exists. Future work extends these motifs; it does not replace
them.

| Motif | Where it lives today | What it should keep meaning |
| --- | --- | --- |
| **The ember** | You die with "The ember gutters… and is rekindled where you last rested"; shrines and bonfires rekindle you; ember flasks heal; the Ember Order held the gate below | Life, persistence and quiet hope. It is the natural home for the player's resources and progression (proposals in [design/PLAYER_PROGRESSION.md](design/PLAYER_PROGRESSION.md)) |
| **Memory** | Aurelheim is a remembered kingdom. You find your own sun-medallion and learn you were a captain who refused to kneel. "The memory fades. But the darkness remains." "Wake up." | The thread of the main story: a wanderer who has forgotten, rebuilding the past one realm at a time |
| **False light, honest flame** | Aldric's radiant gold hides crimson eyes and crimson-tainted magic; the Ember Order's dim fire kept faith | The central conflict. Shown in art, enemies and writing, not just stated (see [design/STORY_AND_LORE.md](design/STORY_AND_LORE.md)) |
| **Tragic foes** | "The Guardian … does not hate you. It simply no longer remembers how to stop." | Enemies are fallen people and orders, not just monsters. Every boss has a reason |
| **Readable, fair, fast combat** | Short blade swings, a dash that shields you, every attack wound up and punishable, fairness rules checked by tests | The heart of the feel. Never trade it for spectacle ([CORE_DESIGN_RULES.md](CORE_DESIGN_RULES.md)) |
| **Small discoverable secrets** | The illusory wall, the hollow wall with its hidden ossuary, the crow's hint | Exploration is rewarded with lore, loot and shortcuts, and the hints come from inside the world |
| **Hand-made-by-code look** | Pixel art painted by TypeScript; dithered lantern light in the dark; a moonlit palette against Aurelheim's sunlit one | Low resolution, a controlled palette, one look per realm ([production/ART_DIRECTION.md](production/ART_DIRECTION.md)) |

## Design pillars `[APPROVED]`

These are the directive's pillars, and what each means for this game. The gaps are tracked in the roadmap.

| Pillar | In Tale of Feiliheim | Already there |
| --- | --- | --- |
| Deep, rewarding RPG progression | Builds come from equipment, abilities and relics. You can see that you grew stronger in how you fight, not only in the numbers | Four relics. Nothing else persists |
| Meaningful roguelite replayability | Descents (dungeon runs) change on every run: encounters, boons, layouts and rewards | Random spawn groups, a random blessing and a random relic order per descent |
| Progressive, interconnected world | Realms are reached through Feilheim and through memories. Each one changes what you know about the others | Feilheim → Crypt → Aurelheim (a memory) → back to Feilheim |
| Challenging but fair combat | Every attack has a readable wind-up and a punish window. Difficulty grows through mechanics, not just bigger numbers | A rule in `src/game/combat/foes.ts`, enforced by the tests |
| Rewarding exploration | Secrets, shortcuts, lore and loot off the main path | The illusory wall, the hollow wall, relic chests, lore tablets |
| Equipment and customisation | Gear and abilities that change how you play, not only your stats | None |
| Unique environments, enemies, bosses | Each realm has its own palette, tiles, enemies, music and boss | The crypt against Aurelheim; the Guardian against Aldric |
| Atmosphere and visual consistency | One art direction with a palette per realm, dithered light, procedural sound | Strong. See the production docs |
| Long-term engagement | Endgame and replay modes on top of a complete core game | None |
| Commercial quality | Steam features, settings, controller support, stability | The feel is polished; platform features are missing |
| Player freedom, build diversity | Several viable builds, chosen and changed in the world | None |

## Genre position `[PROPOSED]` (D-008, waiting for approval)

**An action-platformer RPG with roguelite descents.**

- **Persistent, handcrafted world.** Towns, NPCs, quests, story progress and character progression persist. Death
  sends you back to your last shrine, as it already does.
- **Roguelite descents.** Each realm has a dungeon assembled from handcrafted chambers. Its encounters, blessings and
  curses and its rewards vary per run, and it asks for risk-versus-reward choices. What a descent loses on death is
  defined in [design/ROGUELIKE_SYSTEMS.md](design/ROGUELIKE_SYSTEMS.md).
- **Why:** it keeps what the game already is (handcrafted areas, scripted story moments, respawning at checkpoints).
  It puts randomness where it costs the story least, and builds on the descent rules that already exist (a fresh
  blessing and re-rolled spawn groups on every descent).
- **Rejected:** a pure roguelike (permadeath, procedural world), because it throws away the handcrafted world and the
  story. A linear RPG, because it fails the replayability pillar.

## Player fantasy `[PROPOSED]`

You are a wanderer who has forgotten who they were. You rekindle what others let go out: your own past, the faith of
a broken town, and the memories of the kingdoms that fell before it. One descent at a time, you grow from a lone
ember into the flame that holds the gate.

## Audience and platform `[PROPOSED]`

- **Platform:** PC on Steam, keyboard and mouse or controller. Steam Deck is a target device `[VALIDATE]` (input,
  performance, text size).
- **Players:** fans of 2D Souls-like action games, metroidvanias and action roguelites who like readable, skill-based
  combat and building a character.
- **Session shape:** a descent fits in 20–40 minutes; a realm takes a few hours `[VALIDATE]` in vertical-slice
  playtests.
- **Language:** English at launch, with the text kept localisation-ready (Q-009).

## Non-goals `[PROPOSED]`

- No multiplayer or online services beyond Steam achievements and Steam Cloud.
- No switch to another engine or to 3D (D-007).
- No procedural overworld. Procedural generation stays inside descents.
- No monetisation beyond the purchase price.
- No attribute, currency or item category without a clear gameplay purpose. This is the directive's own rule.

## Technical vision `[PROPOSED]`

Details and reasons: [TECHNICAL_ARCHITECTURE.md](TECHNICAL_ARCHITECTURE.md#target-architecture-proposed).

- Keep TypeScript, Canvas 2D and Vite (D-007). The code works, iteration is fast and the build is small.
- Content as typed data: areas, foes, items, quests and realms live in data modules and are looked up in registries,
  not hard-coded `switch` statements.
- Each realm is a lazily loaded module behind one realm interface, as Aurelheim already almost is.
- A seeded random number generator for descents, so runs can be reproduced, shared and tested.
- Versioned saves with migrations, behind a storage adapter: localStorage now, files and Steam Cloud later.
- A desktop wrapper and Steamworks only in Phase 9, with a packaging spike in M3 to retire the risk early.

## How we will know it works `[PROPOSED]`

- **Vertical slice (M2):** playtesters finish the Feilheim realm loop and choose to start another descent without
  being asked. They describe deaths as fair. Measures are defined in M2's acceptance criteria.
- **Every milestone:** it holds 60 fps on the target hardware ([production/PERFORMANCE_STANDARDS.md](production/PERFORMANCE_STANDARDS.md))
  and no save is ever lost.
