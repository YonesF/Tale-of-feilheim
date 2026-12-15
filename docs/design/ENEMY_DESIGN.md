# Enemy design

Single source of truth for the enemy roster, enemy stats and behaviour rules, and elites. Bosses:
[BOSS_DESIGN.md](BOSS_DESIGN.md). New enemy: copy [../templates/ENEMY_TEMPLATE.md](../templates/ENEMY_TEMPLATE.md).

## Rules every enemy follows

- `[IMPLEMENTED]` R-C1–R-C6 ([../CORE_DESIGN_RULES.md](../CORE_DESIGN_RULES.md)):
  - a readable wind-up (pose, sound, glint or tint) before every attack;
  - a punish window after it;
  - hit boxes that match the art;
  - safe spawns;
  - no body left in a wall.
- `[IMPLEMENTED]` Every enemy is a `Foe` subclass: a small state machine with `hurtbox()`, `attackBox()`,
  `update()`, `draw()` and `hit()`. It talks to the game only through the `World` API.
- `[PROPOSED]` Each enemy has **one clear counterplay** a player can learn by watching: flank it, punish its
  recovery, close the distance, and so on.
- `[PROPOSED]` Each realm introduces a **family** of 3 or more enemies that share a look and a theme. Difficulty
  comes from new behaviours and combinations first (R-D1).

## Roster `[IMPLEMENTED]`

Values live in `src/game/data/feilheim.ts` and `src/game/data/aurelheim.ts` (moved unchanged in T-004). Damage is 1
unless stated otherwise.

This table covers the crypt and Aurelheim. The other foes are in their feature docs: the East Road
([T-099](../features/T-099-long-road.md)), Vesperfen ([T-085](../features/T-085-vesperfen.md)) and Stjernheim
([T-111](../features/T-111-stjernheim.md)), whose six foes each have an elite form with twice the health.

| Enemy | Realm | HP | Behaviour (states) | Counterplay | Drops |
| --- | --- | ---: | --- | --- | --- |
| **Restless Skeleton** | Crypt | 3 | Lies dormant, then rises; can be hit once its bones gather (0.35 s into the rise). Patrols or chases, winds up, lunges, recovers | Strike it while it rises, or after the lunge. Do not stand in its reach (tested) | 3–5 souls, flask 25% |
| **Cursed Crow** | Crypt | 1 | Perches, takes off, hovers inside ±7 tiles of its post, flashes red, dives, recovers | Watch for the red tint, step or dash aside, strike during the recovery | 1–2 souls, flask 10% |
| **Training dummy** | Feilheim | 9999 | Idle | Practice | — |
| **Royal Swordsman** | Aurelheim | 4 | Patrols, approaches carefully, slashes after a wind-up, recovers, takes a short guard step. Barks loyalist lines | Bait the slash, punish the recovery | 3 souls, flask 28% |
| **Royal Sentinel** | Aurelheim | 5 | Marches slowly behind a tower shield that **blocks frontal hits**, bashes after a wind-up, recovers | Hit it from behind, or during its wind-up or recovery (tested) | 5 souls, flask 35% |
| **Dawn Archer** | Aurelheim | 3 | Watches, draws (telegraphed), fires a visible arrow (1 damage), backsteps when approached | Close in through the arrow gaps; dash through the shots | 4 souls, flask 30% |
| **Gilded Champion** (elite) | Aurelheim | 9 | Patrols, engages, and after a wind-up attacks with a **two-hit golden combo**, then recovers with a fair punish window. Raises its guard briefly after taking damage | Wait out the combo, punish the recovery (tested) | 10 souls, flask 75% |

- **Placements:**
  - The crypt places 6 skeletons, 3 crows and the Guardian. Random spawn groups keep 4 skeletons and 2 crows each
    descent.
  - Aurelheim places 6 Swordsmen, 2 Sentinels, 3 Archers, 1 Champion and King Aldric.
- **Gaps:**
  - Feilheim's own realm has only two enemy types, and no elites or mini-boss.
  - The Gilded Champion is the only elite-like foe, and it is a separate class, not a modifier.
  - Enemy stats live in `src/game/data/` (T-004) and enemy spawning runs through `FoeRegistry` (T-005, D-025); boss
    hook wiring (`Game.wireBoss()`) still lives in `Game` until realm modules (TD-005).

## Proposed `[PROPOSED]`

### Elite modifiers (M2)

Elites are regular enemies with **one** extra behaviour plus a visual marker (a glow, a palette accent). They add no
new art. Examples:

| Modifier | Effect | Counter |
| --- | --- | --- |
| Kindled | Leaves a burning patch where it lunges | Do not follow it in |
| Warded | The first hit is absorbed (like Aldric's Divine Protection) | Hit it twice quickly |
| Relentless | A shorter recovery, but a longer wind-up | Read and wait |
| Hollow | Rises again once unless the killing blow is a heavy strike or ember art | Finish it properly |

Elites have more HP and guaranteed material drops, and are rarer in the persistent world than in descents.

### Mini-bosses (M2)

One per realm: a named, stronger variant of the family with one signature attack and a small arena. Feilheim's
candidate is a **Bone Warden**: a skeleton captain whose lunges reach further and who raises the fallen. This is a
placeholder name and design.

### Enemy data and registry (M1)

**`[IMPLEMENTED]` (T-004, T-005, D-025):**

```ts
// src/game/combat/registry.ts (no browser globals)
interface FoeSpawnContext { readonly tileSize: number; readonly flags: Readonly<Record<string, boolean>>; readonly rng: Rng }
interface FoeDef { readonly kind: FoeKind }                         // stats stay in src/game/data/
interface FoeRegistryEntry { readonly def: FoeDef; create(x: number, y: number, ctx: FoeSpawnContext): Foe }
// FoeRegistry maps open string FoeKind ids → stateless entries; unknown kinds spawn nothing.
```

- Feilheim's entries live in `FEILHEIM_FOES` (`src/game/combat/foes.ts`); Aurelheim's live in `AURELHEIM_FOES`
  (`src/game/aurelheim/foes.ts`) and are exposed on `AurelheimBundle.foes`, registered idempotently whenever `Game`
  attaches the bundle.
- `FoeKind` (`src/game/world/types.ts`) is an open `string`; `tests/foe-registry.test.ts` checks that every foe placed
  in `buildWorld()` or `buildAurelheim()` has a registered entry.
- **How to add a new foe** (art and level placement aside):
  1. Add its frozen stats table in `src/game/data/feilheim.ts` or `src/game/data/aurelheim.ts` (and pin it in
     `tests/balance.test.ts`).
  2. Implement the `Foe` subclass in the realm's `foes.ts` (talking only through the `World` API).
  3. Add one stateless `{ def: { kind }, create(x, y, ctx) }` entry to `FEILHEIM_FOES` or `AURELHEIM_FOES`. No edits to
     `Game` or `world/types.ts` are needed.
  4. When placing the foe in an area, that area's spawn snapshot (and the seeded random `phase` values of foes spawned
     after it) changes, and placing a foe in the crypt also shifts every later roll in `browser.seedTrace`, so
     `npm run measure` will fail until you run `npm run measure -- --update`. Verify that only
     `browser.spawns.<area>` and, for the crypt, `browser.seedTrace` changed in `tests/balance-baseline.json`, then
     commit the refreshed baseline together with the placement.

**`[PROPOSED]` (M2+):**

- Additional descriptor metadata on `FoeDef` (such as `tier` and `family` for descent spawning and elites), without
  duplicating stats out of `src/game/data/`.
- Moving boss hook wiring (`Game.wireBoss()`) into realm modules (D-015, TD-005).

### Families for future realms

New realms bring their own families ([REALM_DESIGN.md](REALM_DESIGN.md)). The Royal Order shows the pattern: a
grunt, a blocker, a ranged foe and an elite, each teaching one lesson.

## Testing

Every enemy gets tests that its attack boxes match its art, and that its telegraph and punish window exist (see the
Sentinel, Archer and Champion tests in `tests/aurelheim.test.ts`). It is also checked in a playtest
([../production/TESTING_AND_QA.md](../production/TESTING_AND_QA.md)).
