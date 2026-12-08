# Enemy template

One per enemy type. When it ships, add a row to the roster in [../design/ENEMY_DESIGN.md](../design/ENEMY_DESIGN.md).
The rules are R-C1–R-C6 in [../CORE_DESIGN_RULES.md](../CORE_DESIGN_RULES.md).

---

## Identity

- **Kind id** (`FoeKind`, open string id in area data, verified by `tests/foe-registry.test.ts`): `kind`
- **Name:**
- **Realm and family:** (for example, the Royal Order)
- **Role in the family:** grunt / blocker / ranged / elite / flyer / other
- **The lesson it teaches:** what the player learns by fighting it
- **Look:** silhouette, size relative to the hero (20×24), palette accents, what makes its wind-up visible

## Behaviour (state machine)

| State | Enters when | Lasts | Can hurt the player? | Can be hit? |
| --- | --- | --- | --- | --- |
| patrol | | | No | Yes |
| windup | | ≥ s (readable) | No | Yes |
| attack | | | Yes (`attackBox`) | |
| recover | | ≥ s (punish window) | No | Yes |
| hurt / dying | | | No | |

- **Telegraph (R-C1):** the pose, the sound (`sfx` name) and the glint or tint
- **Punish window (R-C2):** how long it lasts, and where the player should be
- **Counterplay** in one sentence:
- **Reduced motion:** what is skipped (shudder or shake)

## Numbers (data in `src/game/data/`, not code)

| Field | Value |
| --- | --- |
| HP | |
| Damage | |
| Souls (min–max) | |
| Flask chance | |
| Other drops | |
| Tier | |

## Technical

- **Class:** `extends Foe` in the realm's `foes.ts`; only `World` API calls (no `Game` imports)
- **Atlas frames:** `group.state.frame` keys
- **Registry entry:** stateless `{ def: { kind }, create(x, y, ctx) }` entry in the realm's `*_FOES` list (`FEILHEIM_FOES` in `combat/foes.ts`, `AURELHEIM_FOES` in `aurelheim/foes.ts`; D-025)
- **Projectiles or effects:** which `World` calls it uses

## Tests (required)

- [ ] `attackBox()` matches the drawn weapon or effect in every attack frame (R-C3)
- [ ] The wind-up comes before any damage frame; the recovery opens a window (R-C1, R-C2)
- [ ] It never ends up inside a wall (R-C6)
- [ ] It cannot hurt the player from an unreadable state, such as off-screen or mid-spawn

## Playtest notes

Date · tester · times hit and how · did it read as fair?
