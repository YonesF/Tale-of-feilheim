# Combat system

Single source of truth for the player's moves, timings, damage and hit rules, and for the "feel" layer. Enemies:
[ENEMY_DESIGN.md](ENEMY_DESIGN.md). Bosses: [BOSS_DESIGN.md](BOSS_DESIGN.md). Formulas and tuning:
[DIFFICULTY_AND_BALANCE.md](DIFFICULTY_AND_BALANCE.md). Rules: [../CORE_DESIGN_RULES.md](../CORE_DESIGN_RULES.md#1-combat-is-readable-and-fair).

## Player kit `[IMPLEMENTED]`

All values live in `src/game/data/player.ts` and `src/game/data/relics.ts` (moved unchanged in T-004, pinned by
`tests/balance.test.ts` and `npm run measure`). Player movement, jump/coyote/buffer, dash, swing state and
`bladeBox()`, afterimages, animation selection and drawing live in `src/game/systems/player.ts` (`PlayerController`,
T-006, D-026). Player health, ward, invulnerability, stun, flash, death state, `vulnerable`, `hurtBox()`,
`hurtPlayer()`, `shove()`, `die()`, `resolveBlade()` (against foes) and `impact()` live in `src/game/systems/combat.ts`
(`PlayerCombat`, T-023, D-027); non-foe breakables dispatch through `Game.strikeBreakables()` — urns live in
`src/game/systems/pickups.ts` (`Loot.strikeUrns()`, T-024, D-028), the hollow wall lives in `src/game/systems/area.ts`
(`AreaGrid.strikeHollowWall()`, T-027, D-031), and only Aurelheim barricades stay in `src/game/game.ts` (TD-023).

### Movement (`PHYS` in `src/game/data/player.ts`, re-exported from `src/game/engine/physics.ts`)

| Value | Number | Meaning |
| --- | ---: | --- |
| `gravity` | 900 px/s² | |
| `maxFall` | 360 px/s | Terminal fall speed |
| `run` | 92 px/s | Top speed; ×1.15 with Wanderer's Grace |
| `accel` / `decel` | 900 / 1300 px/s² | On the ground |
| `airControl` | 0.65 | Share of the ground acceleration available in the air |
| `jump` | 282 px/s | Take-off speed |
| `jumpCut` | 110 px/s | Upward speed is capped to this when jump is released early (variable height) |
| `coyote` | 0.1 s | Grace period to jump after leaving a ledge |
| `buffer` | 0.12 s | A jump pressed this early before landing still happens |

`FLOW` in the same file (T-095) brakes a reversal at 2100 px/s² on the ground and 1500 in the air, clears up to 3 px of
ceiling corner while rising, and adds 60 px/s to a forward jump out of a ground dash. The skill tree has 16 slottable
actions (T-077, T-093, T-094). Armour and full sets change hearts, speed, damage, cooldowns and the dash
([T-107](../features/T-107-armor.md)).

The body is 10×22 px. Its hurt box is inset by 1 px at the sides and 3 px at the top.

### Blade (`BLADE` in `src/game/data/player.ts`)

| Value | Number |
| --- | --- |
| Active window | 0.05–0.14 s after the swing starts |
| Chain | A second swing can start from 0.2 s |
| Swing ends | 0.27 s |
| Attack buffer | 0.16 s |
| Blade box | 30×27 px in front of the spine, matching the drawn crescent (R-C3) |
| Damage | 1, or 2 with Bloodstone |
| Hits per swing | One per target (`hit` set) |
| Other targets | The blade also breaks urns, the crypt's cracked wall (3 hits) and Aurelheim's wooden barricades (2 hits) |

Each impact applies hitstop (0.035 s + 0.045 s × weight), shake (0.08 + 0.16 × weight), sparks and a small
recoil (30 px/s) when grounded.

### Dash (`DASH` in `src/game/data/player.ts`)

| Value | Number |
| --- | --- |
| Duration | 0.16 s at 265 px/s |
| Cooldown | 0.45 s; 0.28 s with Phantom Sigil; halved by the Blessing of Wind. Hitting a solid wall mid-dash cancels the dash with a flat 0.3 s cooldown (`DASH.wallBounceCooldown`) |
| Shield | The dash time + 0.04 s; + 0.12 s with Phantom Sigil. Untouchable while it lasts |
| Air dashes | One per airtime, reset on landing |
| Buffer | 0.12 s |
| Other effects | A dash cancels the swing; afterimages are drawn |

### Class skills (`src/game/data/skills.ts`, T-048)

One per class, on `R`, `LB`/`LT` or the Skill pad, with a 5 s cooldown: Rising Arc (Blade), Phantom Step (Wind),
Ember Bolt (Ember) and Shield Bash (Bulwark). Values and how each plays:
[SKILL_TREE.md](SKILL_TREE.md#class-skills-implemented-d-039-t-048). A skill cancels the swing and cannot start mid-dash;
the planted skills can be dashed out of, the moving ones cannot. A stunned foe neither moves nor attacks. Each skill
follows the same acts as the blade: wind-up, release, hitstop on a hit, recovery.

### Taking damage (`PLAYER_HEALTH` in `src/game/data/player.ts`)

| Value | Number |
| --- | --- |
| Health | 5 hearts (+1 with Emberheart). A Blessing of Embers adds a ward heart, which is lost first |
| On hit | Invulnerable for 1.0 s, hurt pose for 0.24 s, knocked back (150 px/s sideways, 170 px/s up), hitstop 0.09 s, shake 0.42, red flash |
| Shove | The Guardian's roar (220 px/s), Royal Sentinel's frontal block (95 px/s) and Aldric's Radiant Aegis (80 px/s) push without damage (only within 90 px, and not while dashing or in a Phantom Step; 0.3 s stun). The Shield Bash's guard turns aside any blow from the front while it charges |
| Healing | An ember flask restores 2 hearts (picked up, used at once). Shrines restore all |
| Hazards | Spikes and the pendulum deal 1. A spike pit also returns you to the last safe ground; timed spikes bounce you upward (230 px/s) |

## Directive checklist

| Mechanic | State |
| --- | --- |
| Basic attacks | `[IMPLEMENTED]` A two-swing chain |
| Dodging | `[IMPLEMENTED]` A dash that shields you |
| Telegraphs | `[IMPLEMENTED]` R-C1 |
| Cooldowns | `[IMPLEMENTED]` On the dash and the class skills (5 s) |
| Feedback and impact | `[IMPLEMENTED]` Hitstop, shake, sparks, flashes, sound |
| Meaningful enemy behaviour | `[IMPLEMENTED]` State machines with counterplay |
| Heavy attacks | Missing |
| Special abilities | `[PARTIAL]` One signature skill per class (T-048) |
| Blocking | `[PARTIAL]` The Shield Bash guards from the front while it charges; the Royal Sentinel blocks |
| Parrying | Missing |
| Critical hits | Missing |
| Status effects | `[PARTIAL]` The Shield Bash's stun |
| Elemental damage | Missing |
| Damage over time | Missing |

## Proposed expansions `[PROPOSED]`

The order follows the build order in [../SYSTEM_DEPENDENCIES.md](../SYSTEM_DEPENDENCIES.md). Each expansion keeps the
current feel. Nothing replaces the blade chain or the dash.

| # | Expansion | Design | Why it fits |
| ---: | --- | --- | --- |
| 1 | **Ember** resource (D-020) | A small meter filled by landing hits and kindled at shrines, spent on abilities | The ember is the game's core motif, and the meter rewards aggression inside fair windows |
| 2 | **Ember arts** (1–2 ability slots) | Short, readable abilities: an ember bolt (ranged), a flame cleave, a ward. They come from the skill tree and equipment | Gives build variety without new buttons for every skill |
| 3 | **Heavy strike** | Hold attack: a slower swing with a longer wind-up that staggers. Weapon families shape it | A choice between speed and stagger |
| 4 | **Perfect dash** | Dashing through an attack in its last frames refunds ember and opens a short counter window | Rewards reading telegraphs; skill instead of a block button |
| 5 | **Positional crits** | Hits on a flank or in a punish window deal more damage. The Sentinel already uses facing | Fair and readable; random crit chance stays an option (Q-005) |
| 6 | **A few status effects** | At most 3 at first, each tied to a realm: Burn (ember, damage over time), Radiance (blinding light, from Aurelheim) and one for the next realm | The directive's status and elemental damage, kept few so they stay readable |

- **Input budget** `[PROPOSED]`: the 11 current actions plus `ability1`, `ability2` and `heal`. A heavy strike is a
  held attack, not a new button. Flasks as a carried consumable are part of D-009 and Q-004; today they heal on
  pickup.
- **Number scale** `[PROPOSED]` (D-010, Q-005): integers this small (1–2 damage, 3–44 HP) leave no room for modifiers.
  The proposal multiplies every internal value by 10, keeps hearts in the UI (1 heart = 10 HP), and is balanced to
  feel the same at the start.

## Open questions

- Q-005: the number scale, and whether there is a random crit chance.
- Q-004: carried flasks versus healing on pickup.
