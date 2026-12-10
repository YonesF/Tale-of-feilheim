# Roguelike systems

Single source of truth for death and respawn, descents (runs), blessings and curses, randomness, and what persists
across runs. Genre position: [../PROJECT_VISION.md](../PROJECT_VISION.md#genre-position-proposed-d-008-waiting-for-approval).
Rules: R-R1–R-R5 in [../CORE_DESIGN_RULES.md](../CORE_DESIGN_RULES.md#4-randomness-serves-replay-never-the-story).

## Today `[IMPLEMENTED]`

### A descent into the Hollow Crypt

- **It starts** when you enter the crypt from another area. Health is refilled, any blessing and ward are cleared,
  and the respawn point moves to the crypt's entry.
- **Random spawn groups** are rolled every time the area is built, on each entry and each respawn:
  - `bones` keeps 3 of its 4 skeletons and `cloister` 1 of its 2;
  - `crows` keeps 2 of its 3 crows;
  - `urns-a` keeps 3 of its 5 urns and `urns-b` 2 of its 3.
- **The blessing:**
  - The first rest at the Shrine of the First Flame (`shrine1`) grants one of three at random:

    | Blessing | Effect |
    | --- | --- |
    | Blessing of Embers (`ward`) | A ward heart, restored at shrines and on respawn |
    | Blessing of Wind (`wind`) | Dash cooldown ×0.5 |
    | Blessing of Souls (`souls`) | Soul drops ×2 |

  - Only one blessing per descent.
  - It lasts until you leave the crypt.
- **Relics** come out in a random order; see [PLAYER_PROGRESSION.md](PLAYER_PROGRESSION.md).

### Death

1. The death message: "The ember gutters… and is rekindled where you last rested". Slow motion; anything in flight
   is cancelled.
2. After 2.3 s you respawn at the last shrine you rested at in this realm (`checkpoint`). On the first descent that
   is the crypt's entry.
3. **Kept:** souls, relics, opened chests, beaten bosses, the blessing (and its ward heart).
4. **Reset:** health is refilled. Foes, urns and traps reset, and the spawn groups are rolled again.
5. **Spike pits** deal 1 damage and put you back on the last safe ground without killing you, unless that hit is
   fatal.
6. **In Aurelheim,** shrines are respawn points in the same way, but losing to King Aldric always plays the scripted
   defeat and you wake in Feilheim.

Today **death costs only time**. There is nothing at risk, so there is little tension and no risk-versus-reward
choice.

### What is random, what is not

| Random | Handcrafted and fixed |
| --- | --- |
| Which members of each spawn group appear | All geometry, all areas, all shrines and chests |
| The blessing | Bosses and their arenas |
| The order relics come in | Lore, NPCs, story beats |
| Soul amounts, flask drops, foe idle phases | Secrets and their hints |

All of it rolls from one seeded stream per game (`src/game/engine/rng.ts`, T-011, D-014), so the same seed and the same
play give the same game. Particles, sound and props' idle animation stay on `Math.random()`.

## Proposed design `[PROPOSED]` (D-008, D-009, D-014)

### Two layers

| Layer | What it is | Randomness | Death |
| --- | --- | --- | --- |
| **Persistent world** | Towns, wilds, story areas, memories | None (R-R2) | Respawn at the last shrine; **nothing lost** (today's rule, kept) |
| **Descents** | Each realm's dungeon, run from its first shrine to its boss chamber | Seeded: chambers, encounters, elites, blessings, events, loot | Defined below (D-009, waiting for Q-004) |

### Building a descent (M2 v1, M5 depth)

- **The chamber is the unit:** a handcrafted room 1–3 screens wide and 15 rows tall (until Q-008), with marked
  entry and exit connectors, spawn groups and optional reward slots. Chambers come in pools: combat, trap, treasure,
  shrine, event, elite.
- **Fixed anchors:**
  - a start sanctuary;
  - a mid-descent shrine;
  - a boss antechamber and the boss chamber, which are always the same handcrafted rooms;
  - the realm's story set-pieces, also always the same.
- **Route choices:** at forks, two doors each show the kind of reward beyond them (gear, material, blessing, shrine).
  This is the risk-versus-reward the directive asks for.
- **Assembly:** a seeded generator picks chambers from the pools. Rules (not tile-by-tile generation, R-R3) guarantee
  a path, a shrine within N chambers, and no two elite chambers in a row (R-R5). Tests run thousands of seeds to
  check these guarantees.
- **The crypt as the first case:** its seven handcrafted regions become the first chamber set. Today's fixed layout
  stays available as the story descent.

### Run modifiers

| Modifier | Proposal |
| --- | --- |
| **Blessings** | Choose 1 of 3 at the first shrine, instead of getting one at random. Later shrines offer upgrades. The pool grows from 3 to about 15 by M5; each blessing is a rule change, not just a stat (R-P5) |
| **Curses** | Optional, offered in exchange for a better reward: "foes leave embers that burn" for a guaranteed Rare. The player decides |
| **Events** | The Old Wanderer as a travelling merchant; a wounded knight to escort; a lore memory; a gamble shrine |
| **Oaths** (challenge modifiers, R-D4) | Taken at the descent's start for higher reward tiers: no flasks, faster foes, one heart |

### Death in a descent (D-009, waiting for Q-004)

| Lost | Kept |
| --- | --- |
| The descent itself: you wake at the realm's entry shrine | Character levels, attributes, skills |
| Blessings, curses and run relics | Equipped gear and secured items |
| **Unsecured** items found since the last shrine | Secured souls, quests, beaten persistent bosses |
| **Unsecured souls**, under one of the options below | Meta unlocks (new chambers, blessings, stock) |

- **Securing:** resting at a shrine inside a descent secures everything found so far. Each shrine therefore asks the
  player to bank the loot or push on.
- **Option A, Ember Remnant** (Souls-like): unsecured souls fall where you died and can be recovered on the next
  descent at that depth. Dying again before you get there loses them.
- **Option B, Share lost** (roguelite): a fixed share of unsecured souls (for example 50%) is lost, with nothing to
  recover.
- Leaning towards A, because it fits the ember motif and creates a goal for the next run. B is simpler to build.
  **The owner decides (Q-004).**

### Meta-progression

The Guild's bounties and boss kills unlock new chamber pools, blessings, curses with better rewards, and merchant
stock. There is **no permanent stat creep from meta-progression** beyond normal character progression, so descents
stay challenging (R-D2).

### Seeds (D-014)

`[PARTIAL]` Today every game rolls a 32-bit seed (`src/game/engine/rng.ts`, T-011): dev builds can replay one with
`?seed=`, and `window.__game.seed` shows it. A seed per descent, shown on the end screen and recorded in bug reports,
comes with M2's descents (TD-035). A seed you can type in yourself, and daily seeds, stay P4.

## Dependencies

Seeded RNG is done (T-011, D-014; a stream per descent is TD-035). Still needed: registries (TD-004), the realm module
interface (D-015), the item model and inventory (for unsecured items), and save v1 (to record descent state for resuming
after a crash).
