# Project vision

Single source of truth for the mission, the game's identity, the design pillars and the genre position.
How the systems realise this: [GAME_DESIGN_DOCUMENT.md](GAME_DESIGN_DOCUMENT.md). What exists today:
[PROJECT_AUDIT.md](PROJECT_AUDIT.md).

## Mission `[APPROVED]`

From the owner's directive (2026-12-07): turn Tale of Feiliheim into a large, polished, commercially viable roguelite
RPG adventure for an eventual release on Steam. It should have meaningful progression, exploration, combat,
world-building, loot and long-term replayability: a game players spend dozens to hundreds of hours in. This is a
long-term commercial indie project, not a prototype. It grows step by step from the existing game.

The owner's open-world directive (2026-12-12) set the shape of that game: a deeply immersive, rewarding 2D pixel-art
open-world adventure that players want to return to. It draws on atmospheric Metroidvanias, open-world sandbox
adventures and exploration-driven indie games, with an identity of its own; genuine enjoyment and intrinsic
motivation come before retention tricks, and quality before quantity. In a quiz the owner chose one far larger
Feilheim to explore, dig into and build on (D-043, D-044). On 2026-12-25 the owner parted the two: the story is explored
and fought through, and digging and building belong to the Hearthwild alone (D-145, D-148).

## The game today `[IMPLEMENTED]`

A 2D side-scrolling pixel-art action-platformer. A wanderer wakes in the moonlit kingdom of **Feilheim** and walks its
town. Below the mausoleum lies the optional **Hollow Crypt**: shrines, traps, skeletons, cursed crows and the
**Forgotten Guardian**. Past the Guardian, Maera in Vesperfen and Sorenna in Stjernheim, a golden memory leads into **Aurelheim**, a sunlit kingdom before its fall.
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

The open-world directive (2026-12-12) gives thirteen design philosophies. They replace the pillars of 2026-12-07,
which they include. What each means for this game, and what already serves it; the gaps are tracked in the roadmap.

| Philosophy | In Tale of Feiliheim | Already there |
| --- | --- | --- |
| Exploration and curiosity | Every screen holds something to notice; landmarks seen from afar pull the player on; secrets reward a second look | The illusory wall, the hollow wall, the crow's hint |
| Meaningful progression | Growth shows in how you move and fight: techniques, tools, a brighter lantern, relics | Four relics, a skill for each class |
| Player freedom | More than one key to every lock: a technique or knowledge | Four classes, each with its own skill |
| Rewarding gameplay loops | Short (a find), medium (a shrine, a shortcut, a task) and long (Feilheim restored, the memories recovered) | Shrines, chests, souls, capes |
| Atmosphere and identity | The moonlit present over the buried past; ember against false light; all of it painted by code | Strong: two realms with their own palettes, light and sound |
| Discovery and unpredictability | Wanderers, rare foes, crimson tides and secrets in layers, seeded and never against the story | Random spawn groups, the blessing |
| Satisfying game feel | Tight movement, readable hits; in the Hearthwild, digging that feels good | Hitstop, shake, slow motion, particles, coyote time, a jump buffer |
| Challenge and mastery | Fair, readable foes; harder optional places and bosses; assists for access | The fairness rules (R-C1–R-C9), two bosses |
| World depth | Every stratum an era with its own history, people and secrets | Tablets, decrees, the medallion, the Guardian's tragedy |
| Organic progression | Growth from what you find and master, never from grinding | — |
| Emotional investment | Townsfolk you bring home, a town that changes, a past you remember | The Guardian, Aldric, the medallion |
| Replayability | Classes, routes, secrets, New Game Plus and the Gate Below's descents | Four classes, random spawn groups |
| Quality over quantity | One world, built and proven in slices before it grows | The polish of the existing feel |

## Genre position `[APPROVED]` (D-043, D-044)

**An open-world Metroidvania, with sandbox worlds of its own beside it.**

- **One far larger Feilheim.** A handcrafted, interconnected world, the same for every player, opened by remembered
  techniques and by knowledge ([design/EXPLORATION.md](design/EXPLORATION.md)).
- **Dig and build in the Hearthwild.** Worlds behind a line of their own in the main menu
  ([features/T-176-the-hearthwild.md](features/T-176-the-hearthwild.md)). The story's land is fixed (D-148).
- **Descents later.** Seeded, replayable descents stay as an optional layer behind the Gate Below, reached late in
  the game ([design/ROGUELIKE_SYSTEMS.md](design/ROGUELIKE_SYSTEMS.md)).
- **Why:** it keeps what the game already is (handcrafted areas, scripted story moments, shrines, readable combat),
  and gives exploring and freedom the room the directive asks for; the Hearthwild turns the ember that lights the dark
  into something one builds with.
- **Replaced:** D-008's position of 2026-12-07, an action-platformer RPG with roguelite descents at its centre.

## Player fantasy `[PROPOSED]`

You wake with no past in a dark, half-buried kingdom. With a lantern and a blade you go down through its layers of
history, face what was left there, and remember who you were. The deeper you go, the older the memory.

## Audience and platform `[PROPOSED]`

- **Platform:** PC on Steam, keyboard and mouse or controller. Steam Deck is a target device `[VALIDATE]` (input,
  performance, text size).
- **Players:** fans of 2D Souls-like action games, metroidvanias and sandbox games who like readable, skill-based
  combat, finding things out for themselves, and making a place their own.
- **Session shape:** an outing from Feilheim and back fits in 20–60 minutes `[VALIDATE]` in vertical-slice
  playtests.
- **Language:** English at launch, with the text kept localisation-ready (Q-009).

## Non-goals `[PROPOSED]`

- No online services beyond Steam achievements and Steam Cloud, and no play among strangers. Friends can play the whole
  story and the Hearthwild together, up to four, in the desktop game: the owner's wish after trying the online test
  ([T-180](features/T-180-playing-together.md), D-149).
- No switch to another engine or to 3D (D-007).
- No random overworld. The world is the same for every player (R-R2); random generation stays inside descents.
- No survival meters: no hunger, thirst or tool wear. Darkness is the only pressure, and light answers it.
- No growth by grinding: no upgrade needs repeated content (R-E5).
- No monetisation beyond the purchase price.
- No attribute, currency or item category without a clear gameplay purpose. This is the directive's own rule.

## Technical vision `[PROPOSED]`

Details and reasons: [TECHNICAL_ARCHITECTURE.md](TECHNICAL_ARCHITECTURE.md#target-architecture-proposed).

- Keep TypeScript, Canvas 2D and Vite (D-007). The code works, iteration is fast and the build is small.
- Content as typed data: areas, foes, items, quests and realms live in data modules and are looked up in registries,
  not hard-coded `switch` statements.
- Each realm is a lazily loaded module behind one realm interface, as Aurelheim already almost is.
- An open-world engine: a vertical camera, a chunked and editable tile world, a light grid, and saves that keep the
  player's changes (D-044, [TECHNICAL_ARCHITECTURE.md](TECHNICAL_ARCHITECTURE.md#open-world-engine-proposed-d-044)).
- A seeded random number generator for descents, so runs can be reproduced, shared and tested.
- Versioned saves with migrations, behind a storage adapter: localStorage now, files and Steam Cloud later.
- A desktop wrapper and Steamworks only in Phase 9, with a packaging spike in M3 to retire the risk early.

## How we will know it works `[PROPOSED]`

- **Vertical slice (M2):** playtesters leave the main path by choice, come home to Feilheim to spend and build, and
  want to keep playing without being asked. They describe deaths as fair. Measures are defined in M2's acceptance
  criteria and in [design/EXPLORATION.md](design/EXPLORATION.md#how-we-will-know-it-works-validate).
- **Every milestone:** it holds 60 fps on the target hardware ([production/PERFORMANCE_STANDARDS.md](production/PERFORMANCE_STANDARDS.md))
  and no save is ever lost.
