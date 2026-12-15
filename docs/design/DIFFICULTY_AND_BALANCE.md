# Difficulty and balance

Single source of truth for formulas, curves, balance targets, the tuning method and difficulty options. The current
numbers per system live in their own docs: player in [COMBAT_SYSTEM.md](COMBAT_SYSTEM.md), enemies in
[ENEMY_DESIGN.md](ENEMY_DESIGN.md), bosses in [BOSS_DESIGN.md](BOSS_DESIGN.md), drops in
[ITEMIZATION_AND_LOOT.md](ITEMIZATION_AND_LOOT.md). Rules: R-D1–R-D4.

## Today `[IMPLEMENTED]`

- **Hand-tuned constants** live in deep-frozen tables under `src/game/data/` (TD-002 paid in T-004), pinned by
  `tests/balance.test.ts` and `npm run measure`. There is no difficulty setting. Reduced motion only removes screen
  shake.
- **Later tables:** `FLOW` in `data/player.ts` (T-095), `data/vesper.ts`, `data/casts.ts` (T-093, T-094), `data/armor.ts`
  and `data/set-boons.ts` (T-107 to T-109), and `data/stjernheim.ts` (T-111). The armour and set tables are not
  deep-frozen. Of these, `tests/balance.test.ts` pins only XP values; feature tests cover the behaviour.
- **Tuning evidence in the code:**
  - King Aldric was tuned with playtest bots playing as a careful player, a masher, an idle player and an evader;
    a careful player reaches his final threshold in about a minute.
  - The fairness tests pin hit boxes, the Guardian's charge, checkpoints and physics.
- **Derived numbers** (computed from the docs above):

  | Measure | Value |
  | --- | --- |
  | Hits to kill, base / with Bloodstone | Crow 1/1 · Skeleton 3/2 · Archer 3/2 · Swordsman 4/2 · Sentinel 5/3 (from behind or in a recovery) · Champion 9/5 · Guardian 24/12 · Aldric to his final threshold 35/18, counting only hits that land (his aegis and his ward turn others aside) |
  | Hits to die | 5 regular hits (6 with Emberheart, +1 with the ward). The Guardian's slam and charge deal 2, so 3 heavy hits kill |
  | Soul income | A crypt descent 19–39 (plus 30 once for the Guardian); Aurelheim 62 ([ECONOMY_AND_MERCHANTS.md](ECONOMY_AND_MERCHANTS.md)) |

## Balance targets `[PROPOSED]` (`[VALIDATE]` in M2 playtests)

| Measure | Target |
| --- | --- |
| Regular foe, time to kill at the intended gear for its tier | 2–4 hits |
| Elite | 6–10 hits, and at least one of its attack cycles seen |
| Mini-boss | 45–90 s for a careful player |
| Realm boss | 90–180 s for a careful player; 2–6 deaths on a first attempt is fine |
| Player hits to die, regular attacks of the current tier | 4–6 |
| A boss's heaviest attack | At most 40% of max health; never a one-hit kill from full health |
| Descent length | 20–40 minutes |
| Levelling | One Kindling per 1–2 descents in a new realm; slower in realms you have outgrown |

## Proposed curves

`[PROPOSED]` All constants below are **placeholders**, to be tuned in M2 and M3. Each formula will live in
`src/game/data/` (where T-004 landed the base tables), with its unit and a note on how it was tuned.

- **Number scale (D-010):** multiply all internal health and damage by 10. The player's base blade damage is 10 and
  one heart is 10 HP. The first realm then feels exactly as it does today, and modifiers can be as fine as ±1 (10%
  of a base hit).
- **Enemy tiers:** `hp(tier) = baseHp × (1 + 0.6 × (tier − 1))` and `damage(tier) = baseDamage × (1 + 0.35 × (tier − 1))`.
  Each new realm must also add new **behaviour**, never only a higher tier (R-D1). Earlier tiers do not rise when the
  player grows (R-D2).
- **Kindling cost:** `souls(level) = round(30 × 1.13^(level − 1))`. The first levels cost about one descent's income;
  level 20 costs about 300.
- **Attribute effects** (soft-capped, so no single stat dominates; R-P3):

  | Attribute | Effect per point |
  | --- | --- |
  | Vigor | +5 max HP (half a heart). Soft cap at 20 points |
  | Might | +4% weapon damage × the weapon's scaling grade (S 1.4, A 1.2, B 1.0, C 0.7). Soft cap at 25 |
  | Grace | −1.5% dash cooldown and +1% attack speed. Hard cap at 30% |
  | Ember | +5 ember capacity and +3% ember-art power. Soft cap at 25 |

- **Upgrade cost:** `souls(+n) = tierBase × n²` and `material(+n) = n`, with a milestone property at +3 and +6
  ([CRAFTING_AND_UPGRADES.md](CRAFTING_AND_UPGRADES.md)).
- **Drops:** probabilities sit in loot tables, never in code. Bad-luck protection is "a guaranteed Rare after 8 gear
  drops without one" (placeholder).

## Configuration `[IMPLEMENTED]`

Documented combat, movement, relic, blessing, foe, boss and drop balance numbers live in typed, deep-frozen,
unit-commented tables under `src/game/data/` with no browser globals (so Node tests import them directly). Level-trap
timings (timed spikes, crumbling slabs, pendulum defaults) live in `src/game/systems/traps.ts` (TD-026), arena gate
shake (`0.2`) and victory slow motion (`0.9 s` at `0.35`) live in `src/game/systems/arena.ts` (TD-027), hollow-wall
hitstop (`0.05 s`) and shakes (`0.15` and `0.4`) live in `src/game/systems/area.ts` (TD-028), and other visual/feel
hitstop and screen-shake values live in `src/game/game.ts`, `src/game/systems/combat.ts` (TD-024) and
`src/game/systems/pickups.ts` (TD-025) (matching TD-002):

| File | Tables | Scope |
| --- | --- | --- |
| `src/game/data/freeze.ts` | `deepFreeze()` | Recursive `Object.freeze` helper shared by every table |
| `src/game/data/player.ts` | `PHYS`, `PLAYER_BODY`, `PLAYER_MOVEMENT`, `BLADE`, `DASH`, `PLAYER_HEALTH` | Movement (`PHYS` re-exported from `engine/physics.ts`), blade swings, dash, health, damage, shove, hazards |
| `src/game/data/relics.ts` | `RELICS`, `RELIC_IDS`, `BLESSINGS`, `BLESSING_LIST` | Relic and blessing effects plus verbatim player-facing names and texts |
| `src/game/data/drops.ts` | `DROPS` | Drop cap (40), urn/chest drop rates and pickup magnet/bounce physics |
| `src/game/data/feilheim.ts` | `SKELETON`, `CROW`, `GUARDIAN`, `DUMMY` | Feilheim foes, Forgotten Guardian stats/timings/shockwave and training dummy |
| `src/game/data/aurelheim.ts` | `ROYAL_SWORDSMAN`, `ROYAL_SENTINEL`, `DAWN_ARCHER`, `GILDED_CHAMPION`, `ALDRIC`, `AURELHEIM_COMBAT` | Aurelheim foes, King Aldric (`ALDRIC_*` re-exported from `aurelheim/aldric.ts`) and Aurelheim projectiles/beams/runes/barricades/timed gate. **Lazy-loaded:** imported only from `src/game/aurelheim/*` (and exposed to `Game` on `AurelheimBundle`) so Vite keeps Aurelheim in its own chunk |

- T-004 moved every value in **unchanged**, pinned by `tests/balance.test.ts` and verified bit-for-bit against
  `tests/balance-baseline.json` with `npm run measure`.
- D-010 (the ×10 number scale) is still **Proposed** (Q-005), not approved; none of the values have been rescaled.
- `[PROPOSED]` A **difficulty profile** layer (assists, Oaths) will multiply a chosen few values at runtime while the
  base tables stay untouched.

## Difficulty options `[OPEN]` (Q-015)

- **The base game is the designed experience.** Making it harder is the player's choice, through Oaths in descents
  and New Game Plus ([ENDGAME.md](ENDGAME.md)).
- **Accessibility assists** are an open question: a slower game speed, longer invulnerability, more forgiving damage
  in the persistent world. The recommendation is to offer them in the settings, labelled plainly, without locking
  any content or achievement. That needs the owner's approval.

## Tuning method

1. Change the value in data, never in logic.
2. Run the tests, including the fairness tests.
3. Play the change: with the harness for exact situations, then by hand.
4. **Record what was measured** in the session's notes: time to kill, deaths per region and their causes, soul income
   against spending.
5. From M2 on, collect playtest metrics automatically in dev builds: deaths per region and attack, time per region,
   souls in and out.
