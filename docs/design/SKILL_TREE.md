# Skill tree

Single source of truth for abilities, skill branches and how skills are unlocked.

## Today `[IMPLEMENTED]`

There is no skill tree yet: since T-075 the wanderer earns XP and levels, and each level (and each boss) banks a
skill point for the tree below, which T-076 builds. Every class has the blade chain, the dash, jumping and interacting
([COMBAT_SYSTEM.md](COMBAT_SYSTEM.md)), plus one signature skill of its own (below). Relics are the only modifiers.

The Ancient Library has six lecterns, the "Six tomes for six branches of craft". They show the developer's
professional skills (portfolio content), not game skills. They become the Archive's training once the portfolio
panels go (D-045).

### Classes `[IMPLEMENTED]` (D-036, T-044)

The wanderer picks one of four classes at the start, named for the branches below: Blade, Wind, Ember or Bulwark. A
class sets the outfit and helm and a small lean (`CLASS_LEANS` in `src/game/data/looks.ts`): Wind dashes recover
20% faster, Ember flasks heal one more heart, the Bulwark has one more heart and runs 6% slower, and the Blade plays as
the wanderer always has. The branches stay open to every class once the skill tree exists.

### Class skills `[IMPLEMENTED]` (D-039, T-048)

Each class has one signature skill, cast with `R`, `LB` or `LT`, or the Skill touch pad. Every skill recharges
for 5 s from the cast and is ready from the start; a press up to 0.12 s early is kept. Values live in
`src/game/data/skills.ts`; `ClassSkills` (`src/game/systems/skills.ts`) resolves them.

| Class | Skill | How it plays | Damage |
| --- | --- | --- | --- |
| Blade | **Rising Arc** | 0.14 s wind-up, planted; a crescent from in front up over the head (box 35 px ahead, 8 behind, 24 above the head) until 0.26 s. Survivors are thrown back (170 px/s) | 2 to every foe touched, once each |
| Wind | **Phantom Step** | A 0.22 s dash at 330 px/s (about 72 px), untouchable for 0.34 s; 0.08 s later the phantom cuts the whole path | 1 to every foe passed |
| Ember | **Ember Bolt** | 0.12 s wind-up, planted; a bolt at 240 px/s that bursts on the first foe or wall, or burns out after 1.6 s | 2 to the first foe |
| Bulwark | **Shield Bash** | A 0.24 s charge at 200 px/s behind the shield, which turns aside blows from the front; the first foe met stops the charge and the Bulwark recoils | 1, and a 1.2 s stun |

Bosses take full damage but are never thrown back or stunned. A wall ends the Phantom Step and the Shield Bash. The
skills are a first step: they are the roots of the tree below (D-058).

### Class skills as tools `[PROPOSED]` (D-043)

In the open world each signature skill also opens the way, so each class finds its own shortcuts and a few secrets of
its own. No required path needs a class skill (R-E1); the techniques are in
[EXPLORATION.md](EXPLORATION.md#remembered-techniques-proposed).

| Class | Skill | Also a tool for |
| --- | --- | --- |
| Blade | Rising Arc | Striking switches and cracked stone overhead |
| Wind | Phantom Step | Slipping through spectral bars, which stop everything else |
| Ember | Ember Bolt | Lighting far braziers and torches, and burning ropes |
| Bulwark | Shield Bash | Breaking cracked walls and shoving heavy blocks |

## The tree: final spec ("Embers of Craft") (D-058)

The owner chose this design on 2026-12-12 (D-058, in the owner's words there): skill points from XP and levels, the
four class skills as the roots, respec for souls, effects by pixelfx's principles, and a tree that is clean, fun and
addicting, with stats like damage and HP. It is built in three steps (the build order at the end): **A is
`[IMPLEMENTED]`** (T-075), **B is `[IMPLEMENTED]`** (T-076, with the gaps its sections name; [feature doc](../features/T-076-skill-tree.md)),
and **C is `[IMPLEMENTED]`** (T-077, [feature doc](../features/T-077-abilities.md); its fight-time bot pass is T-079).
Section tags say which parts exist.

All numbers live in deep-frozen tables:
- `src/game/data/xp.ts`: the curve, XP sources and ledger.
- `src/game/data/tree.ts`: nodes, abilities and respec.

**The aggregate** `[IMPLEMENTED]` (T-076). Effects are entries in one pure aggregate that combines relics, the class lean and tree nodes. This is the first slice of TD-016. As built it is `computeMods({ relics, lean, ranks, windBlessing }) → Mods` in `src/game/systems/mods.ts` (the Blessing of Wind is in it too), read through each host's `mods()` getter.
- On a fresh save the aggregate must be the identity, so `g.maxHp` and damage are unchanged.
- Bloodstone changes from "set blade damage to 2" to "+1 blade damage", which gives the same result today.

**Damage rules.**
- All damage is an integer.
- The boss hit cap applies: `TREE_RULES.bossHitCap = 3`, so one hit on a boss deals at most 3.
- Damage reaches `aurelheim/*` only through the `dmg` argument (rule 6).

### 1. Core loop and why it pulls `[APPROVED]`; the curve and points `[IMPLEMENTED]` (T-075)

```
fight / dig ore / discover -> XP bar fills in steps -> LEVEL (ember column, chime, +1 heart)
      ^                                                        |
      |                         +1 point -> P / LS -> learn anywhere (the panel pauses the game)
      +-- the next fight shows the change (one hit fewer, a new move, a longer stun)
```

| Hook | Lever |
|---|---|
| Quick first win | Level 2 at about 2 min, level 3 at about 5, then a point every 5–12 min until level 10 |
| Visible payoff | Rank 1 of each stat changes a common hits-to-kill. For example, Keen Edge I takes a skeleton from 3 hits to 2 |
| Spend at once | Learn anywhere. Points spent this visit stay pending and refund free until the screen closes |
| Theorycraft | 4 keywords (Exposed, Burn, Stun, Ward) chain across branches. 4 hybrid keystones each pair two branches |
| Anti-grind as exploration | Each area's kill XP runs dry. A level-up refreshes every area at once |
| Scarcity | About 71 points of content against 31 points at level 30. You commit to roughly two branches, and respec stays cheap |
| A level-up mid-fight saves you | It restores 1 heart |

**Curve** (level cap 30). Store only `xp.total`; the level is derived from it.

`xpToNext(L) = Math.round(20 + 12·(L−1) + 1.5·(L−1)²)`

**Points** = (level − 1) + boss bonus points (Guardian +1, Aldric +1, each once per save) − points spent.

The table assumes these XP rates (estimates; validate in playtests). The Guardian's and Aldric's lump XP sits on top of them.

| Levels | XP per minute |
|---|---:|
| 1–3 | 10 |
| 4–6 | 14 |
| 7–10 | 18 |
| 11–20 | 26 |
| 21+ | 34 |

| L→L+1 | XP | Total | Min for this level | Total min |
|---|---:|---:|---:|---:|
| 1→2 | 20 | 20 | 2.0 | 2 |
| 2→3 | 34 | 54 | 3.4 | 5 |
| 3→4 | 50 | 104 | 5.0 | 10 |
| 4→5 | 70 | 174 | 5.0 | 15 |
| 5→6 | 92 | 266 | 6.6 | 22 |
| 6→7 | 118 | 384 | 8.4 | 30 |
| 7→8 | 146 | 530 | 8.1 | 39 |
| 8→9 | 178 | 708 | 9.9 | 48 |
| 9→10 | 212 | 920 | 11.8 | 60 |
| 10→11 | 250 | 1170 | 13.9 | 74 |
| 11→12 | 290 | 1460 | 11.2 | 85 |
| 12→13 | 334 | 1794 | 12.8 | 98 |
| 13→14 | 380 | 2174 | 14.6 | 113 |
| 14→15 | 430 | 2604 | 16.5 | 129 |
| 15→16 | 482 | 3086 | 18.5 | 148 |
| 16→17 | 538 | 3624 | 20.7 | 168 |
| 17→18 | 596 | 4220 | 22.9 | 191 |
| 18→19 | 658 | 4878 | 25.3 | 217 |
| 19→20 | 722 | 5600 | 27.8 | 244 |
| 20→21 | 790 | 6390 | 30.4 | 275 |
| 21→22 | 860 | 7250 | 25.3 | 300 |
| 22→23 | 934 | 8184 | 27.5 | 328 |
| 23→24 | 1010 | 9194 | 29.7 | 357 |
| 24→25 | 1090 | 10284 | 32.1 | 389 |
| 25→26 | 1172 | 11456 | 34.5 | 424 |
| 26→27 | 1258 | 12714 | 37.0 | 461 |
| 27→28 | 1346 | 14060 | 39.6 | 500 |
| 28→29 | 1438 | 15498 | 42.3 | 543 |
| 29→30 | 1532 | 17030 | 45.1 | 588 |

- XP keeps counting at the cap, so the cap can be raised later.
- XP is never lost on death.

### 2. XP sources (`data/xp.ts`) `[IMPLEMENTED]` (T-075)

#### Kills

**Where it is granted:** one scan in `Game.update`, after the foe loop.
- The condition is `f.dead && !rewarded.has(f)`, where `rewarded` is a WeakSet.
- Foes that spawn already dead are added to the set in `spawnFoe`.
- The table is keyed by the `kind` string, so this code never imports `data/aurelheim.ts`.

| Foe | XP |
|---|---:|
| crow | 2 |
| skeleton | 5 |
| archer | 6 |
| swordsman | 7 |
| sentinel | 9 |
| champion | 16 |
| dummy | 0 |
| Guardian | 120 + 1 bonus point, once per save, on `BossArena.winBoss` (0 if it spawned already defeated) |
| Aldric | 200 + 1 bonus point, once per save, on `flags.aurelheimCompleted` (he never sets `dead`) |

**First kill of a kind:** +8 XP, once per save (`xp.firstKills: string[]`).

**Anti-grind ledger.** `xp.ledger: Record<"areaId:kind", number>`, saved.
- Kills 1–3 of a kind in an area give full XP.
- Kills 4–6 give `Math.ceil(xp / 2)`.
- Kill 7 and later give 0.
- **The whole ledger is cleared on every level-up.**
- Bosses are not in the ledger.
- The rule is deterministic and uses no rng.
- Looping one crypt room yields at most about 30 XP per level.

#### Digging

Granted in the hand's `broke` hook, keyed by the tile character. It is **0 for every tile in `PLACEABLE` and for forage**, checked twice.

| Tile | XP |
|---|---:|
| k bone | 1 |
| u copper | 2 |
| i iron | 4 |
| v silver | 6 |
| e ember ore | 10 |
| everything else | 0 |

Ore comes from a fixed seed and stays dug, so dig XP is finite.

#### Discoveries

Each is granted once per save.

| Discovery | XP |
|---|---:|
| First open of a chest (`persist('chests')`) | 15 |
| Milestone read | 10 |
| Relic claimed (`Loot.claim` returns true) | 30 |
| Ossuary wall broken | 25 |
| Illusory wall found (new persisted flag) | 15 |
| Aurelheim entered | 40 |
| Region title first seen (`xp.seenRegions`) | 10 |

**Never grant XP from achievements:** they are stored per browser and shared with Portfolio Mode.

### 3. Tree layout `[IMPLEMENTED]` (T-076; slot 2 and the T4 abilities T-077)

#### Rules

**Roots and points**
- Your class's root is owned for free and starts in slot 1. Any other root costs **2**.
- Every branch is open to every class.

**Owned count.** It is the number of distinct nodes in the branch with at least one rank, and the root counts.

**Tier gates**

| Tier | Contents | Requirement |
|---|---|---|
| T1 | Root | None |
| T2 | Stat node and root upgrade | Root owned |
| T3 | Two notables | 2 owned |
| T4 | New ability | 3 owned |
| T5 | Keystone | 5 owned |
| Hybrid | One per branch pair | 3 owned in **each** of its two branches |

**Costs**

| Node | Cost |
|---|---|
| Stat | 1 then 2 |
| Root upgrade | 1 then 1 |
| Notable | 1 or 2 (per table) |
| Ability | 2 |
| Keystone | 3 |
| Hybrid | 3 |

**Size.** 28 branch nodes plus 4 hybrids make **32 nodes**. Full cost is Blade 14, Wind 13, Ember 13, Bulwark 13, hybrids 12 and two foreign roots 4, about 69–71 in all.

**Slots**
- Slot 1 is `R` / `LB` / the existing touch Skill pad.
- Slot 2 is `Q` / `RB` / the free top-left touch cell. RB was a duplicate dash before T-077; B and RT keep dashing.
- Each slot has its own cooldown.
- Only one ability is in flight at a time. A press of the other slot is buffered for 0.12 s.
- Ability cooldowns never go below 2.0 s. The dash cooldown never goes below 0.30 s.
- A newly learned ability or foreign root fills an empty slot automatically.

**As built (T-077).** Cooldowns belong to each skill or ability, not the slot, so a swap never resets one. A
slotted node is put in slot 1 or 2 with `1` / `2`, X / Y on a pad, or the info pane's buttons; one already in the other
slot trades places. Slot 1 is never empty: the class skill cannot leave it for an empty slot 2. An empty slot 2 shows
no HUD chip and no touch button. A respec resets the slots to [class skill, empty].

#### Keywords

**Exposed.** A foe is Exposed when:
- it is stunned (non-bosses only);
- it is a non-boss in the 0.5 s after it is launched or thrown back;
- it is any foe, bosses included, during a Close Call window.

Exposed foes show the existing `fx.glint` above them, but only if you own `opening-strike` or `anvil-strike`.

**Burn.**
- 1 damage at 1.0 s and 1 more at 2.0 s (2 in total).
- Reapplying it refreshes it; it never stacks.
- Bosses burn too.
- Each tick is `f.hit(1, 0, w)`, so Aldric's ward or aegis, or the Guardian's roar, swallows it.
- Each tick emits 1 ember particle.

**Ember kill.** A death caused by `ember-bolt`, its splash or second bolt, `kindling-pillar`, or a Burn tick.

**Ward.** The existing ward heart. Every source shares one cap of 1.

#### BLADE (steel + gold): melee punisher

| # | id | Name | Kind | Ranks | Cost | Needs | Effect | Line |
|---|---|---|---|---|---|---|---|---|
| 1 | `rising-arc` | Rising Arc | ability (root) | 1 | 0 / 2 | – | As today: 2 damage, cooldown 5 s | The crescent over your head. |
| 2 | `keen-edge` | Keen Edge | stat | 2 | 1, 2 | root | R1: chain swing 2 +1. R2: swing 1 +1 as well (every chain swing +1) | Skeletons fall in two cuts. |
| 3 | `high-crescent` | High Crescent | upgrade | 2 | 1, 1 | root | R1: Arc damage 2 → 3. R2: Arc cooldown 5 → 3.5 s, and it launches non-bosses (vy −180), which Exposes them | Cut them into the air. |
| 4 | `opening-strike` | Opening Strike | notable | 1 | 2 | 2 owned | Blade hits on an Exposed foe deal +1, with a gold flash and +0.03 s hitstop | Strike where the guard fell. |
| 5 | `third-cut` | Third Cut | notable | 1 | 2 | 2 owned | A third chain swing (details below the table) | Two cuts, then the hammer. |
| 6 | `iron-gyre` | Iron Gyre | ability | 1 | 2 | 3 owned | §4A | A spinning ring of steel. |
| 7 | `duelists-oath` | Duelist's Oath | keystone | 1 | 3 | 5 owned | Edge (details below the table). **Drawback: −1 max heart** | Keep the rhythm. |

**Third Cut timing and art.**
- It can start from 0.2 s after swing 2 starts. Active 0.06–0.16 s; done at 0.32 s.
- Damage is the swing-2 value + 1.
- It throws non-bosses back at 160 px/s, which Exposes them.
- Art: `fx.arc` frames played 2→1→0. Hitbox: the arc's own box.

**Duelist's Oath: Edge.**
- A blade hit within 1.5 s of your last blade hit raises Edge by 1, up to 3.
- At Edge 3, blade hits deal +1.
- Taking damage clears Edge.
- Edge is shown as 3 gold4 2×2 `fillRect` pips above the hero.

#### WIND (teal): mobility and evasion

| # | id | Name | Kind | Ranks | Cost | Needs | Effect | Line |
|---|---|---|---|---|---|---|---|---|
| 1 | `phantom-step` | Phantom Step | ability (root) | 1 | 0 / 2 | – | As today: 1 damage to each foe passed, 5 s | The phantom cuts your path. |
| 2 | `fleet-foot` | Fleet Foot | stat | 2 | 1, 2 | root | Per rank: run speed ×1.05 and dash cooldown ×0.85 (floor 0.30 s) | Faster feet, sooner dashes. |
| 3 | `long-shadow` | Long Shadow | upgrade | 2 | 1, 1 | root | R1: Phantom Step lasts 0.29 s (about 96 px instead of 72). R2: the phantom cuts the path again 0.15 s later, +1 hit per foe | The echo strikes twice. |
| 4 | `close-call` | Close Call | notable | 1 | 2 | 2 owned | A blow that touches you during the dash shield or Phantom Step, checked in `hurtPlayer` **before** the invulnerability early return, does three things (listed below the table). At most once per dash | Dodge late, strike true. |
| 5 | `second-wind` | Second Wind | notable | 1 | 1 | 2 owned | +1 air dash per airtime | Dash twice in the air. |
| 6 | `lingering-shade` | Lingering Shade | ability | 1 | 2 | 3 owned | §4B | A shade fights beside you. |
| 7 | `gale-dancer` | Gale Dancer | keystone | 1 | 3 | 5 owned | Your dash deals 1 to every foe it passes, at most once per foe per 1.0 s. Bosses too, within the cap. **Drawback: dash cooldown +0.15 s** | Your dash is a blade. |

**Close Call, when it triggers:**
- both slot cooldowns drop by 1.5 s;
- every foe on screen, bosses included, is Exposed for 1.0 s;
- a teal flash plays.

#### EMBER (flame): ranged and Burn

| # | id | Name | Kind | Ranks | Cost | Needs | Effect | Line |
|---|---|---|---|---|---|---|---|---|
| 1 | `ember-bolt` | Ember Bolt | ability (root) | 1 | 0 / 2 | – | As today: 2 damage, 5 s | A bolt that bursts. |
| 2 | `kindled-will` | Kindled Will | stat | 2 | 1, 2 | root | R1: every ability hit, any branch and roots included, deals +1. It does not apply to Burn, blade swings, or "flat" splashes. R2: every ability cooldown −1 s (floor 2 s) | Every art burns hotter. |
| 3 | `twin-bolt` | Twin Bolt | upgrade | 2 | 1, 1 | root | R1: the bolt's burst deals 1 (flat) to other foes within 20 px. R2: a second bolt follows 0.14 s later, 4 px higher, 1 damage (flat), using the existing bolt sprite | Two embers, one breath. |
| 4 | `scorch` | Scorch | notable | 1 | 2 | 2 owned | Every Ember hit (bolt, splash, second bolt, pillar) applies Burn | Fire that lingers. |
| 5 | `cinder-feast` | Cinder Feast | notable | 1 | 1 | 2 owned | An Ember kill leaves a mote (the existing `fx.kindle` frame). Picking it up heals 1 heart, at most once per 20 s | Feed on the flame. |
| 6 | `kindling-pillar` | Kindling Pillar | ability | 1 | 2 | 3 owned | §4C | Fire from the floor. |
| 7 | `wildfire` | Wildfire | keystone | 1 | 3 | 5 owned | An Ember kill spreads Burn to every foe within 56 px. This works even without Scorch, so the node is never dead. Your Burn deals 3 ticks (3 in total). **Drawback: every ability cooldown +1 s** | One spark takes the room. |

#### BULWARK (ward blue): survival and stun

| # | id | Name | Kind | Ranks | Cost | Needs | Effect | Line |
|---|---|---|---|---|---|---|---|---|
| 1 | `shield-bash` | Shield Bash | ability (root) | 1 | 0 / 2 | – | As today: 1 damage, 1.2 s stun, 5 s | Charge behind the shield. |
| 2 | `stout-heart` | Stout Heart | stat | 2 | 1, 2 | root | +1 max heart per rank, through the Mods `maxHp`. The new heart arrives full. A respec clamps HP to the new maximum | One more heart. |
| 3 | `iron-bash` | Iron Bash | upgrade | 2 | 1, 1 | root | R1: stun 1.2 → 1.8 s. R2: the charge carries through the first foe and stops on the second; both are hit and stunned | Through the line. |
| 4 | `aegis-flask` | Aegis Flask | notable | 1 | 1 | 2 owned | Picking up an ember flask also grants a ward heart | Every flask a shield. |
| 5 | `ward-riposte` | Ward Riposte | notable | 1 | 2 | 2 owned | When a guard (Shield Bash or Warding Bell) or a ward heart takes a blow, a ward pulse fires: box 72×16 centred on you, drawn with `fx.knell` f0–f1. It deals 1 and stuns non-bosses for 0.6 s. At most once per 1.0 s | The shield answers. |
| 6 | `warding-bell` | Warding Bell | ability | 1 | 2 | 3 owned | §4D | Ring the blows back. |
| 7 | `last-stand` | Last Stand | keystone | 1 | 3 | 5 owned | Details below the table. **Drawback: run speed ×0.95** | Not yet. |

**Last Stand.**
- A blow that would take your last heart leaves you at 1 heart instead.
- It stuns every non-boss within 72 px for 1.5 s, gives +1.0 s of invulnerability and plays a bell sfx.
- One charge. It **recharges on a shrine rest or a level-up**, not on area entry, so it cannot be farmed.

#### HYBRID KEYSTONES (cost 3; 3 owned in each of the two branches)

| id | Name | Pair | Effect | Line |
|---|---|---|---|---|
| `drawing-cut` | Drawing Cut | Blade + Wind | The first blade swing started within 0.4 s after a dash or Phantom Step ends deals +1. Once per dash. It never refreshes the dash | Strike out of the wind. |
| `cinder-wake` | Cinder Wake | Wind + Ember | Dashes and Phantom Step leave burning ground for 1.2 s, drawn as an `fx.kindle` tile every 16 px, at most 8 tiles. A foe that touches it gets Burn, once per foe per trail | Your path catches fire. |
| `anvil-strike` | Anvil Strike | Blade + Bulwark | A blade hit on a stunned foe adds 0.4 s to the stun (once per stun) and takes 0.5 s off both slot cooldowns | Bash, then hammer. |
| `hearth-ward` | Hearth Ward | Ember + Bulwark | An Ember kill grants a ward heart. At most once per 12 s | Burning foes shield you. |

**No dead nodes.**
- Opening Strike's Exposed sources inside Blade: High Crescent R2, Third Cut and Iron Gyre.
- Cinder Feast, Wildfire and Hearth Ward key on "Ember kill", which every Ember build has.
- Ward Riposte is fed by Shield Bash, the bell and wards.

**Data model**

```ts
interface TreeNode {
  id: string;
  branch: 'blade' | 'wind' | 'ember' | 'bulwark' | 'hybrid';
  kind: 'ability' | 'stat' | 'upgrade' | 'notable' | 'keystone';
  tier: 1 | 2 | 3 | 4 | 5;
  ranks: number;
  cost: number[];
  needsOwned: Partial<Record<Branch, number>>;
  root?: SkillId;
  effects: ModEffect[][];   // one list per rank
  text: StringKey;          // new string table, TD-007
}
```

### 4. New abilities (4) `[IMPLEMENTED]` (T-077)

**As built (T-077; [feature doc](../features/T-077-abilities.md)).** Every number below is in
`src/game/data/abilities.ts`; the code is `src/game/systems/abilities.ts` and the art `scripts/art/ability-fx.ts` (24
frames on their own sheet with their own count pin, after the tree's: the 18 below, the 4 icons, the slot-2 tab and,
after the review, `fx.gyreback.1–3`, the gyre's dimmed half behind the body, drawn before the wanderer so the ring
passes behind the head; the palette ramps were not added to `palette.ts`, the painter holds its colours). Differences from the text below: the gyre's box is 56 × 24 (`fx.gyre.2`'s bounds); the
pillar's base flare is 18 px so its box is the painted 18 × 56; the pillar finds its floor from 16 px above the feet to
48 px below and does not strike urns; the shade's Third Cut uses the crescent's box; the bell cracks on a blow of 2 or
more and counts one blow once within 0.25 s; a dash cancels the bell's hold and the planted wind-ups. Ward Riposte's
pulse is now the knell, fading over its own 0.16 s. The bell turns hazards' blows too (spikes reach `hurtPlayer`), as
the text says; whether they should count is Q-018. The fight-time bot pass (build order C) is T-079.

**Shared rules**
- Any owned ability goes in either slot.
- Bosses take full damage, within the cap of 3, and are never launched, thrown or stunned.
- Hitbox = the painted opaque bounds (R-C3), pinned by a test like the Rising Arc one.
- Each ability uses at most 8 particles, through `burst()` (halved under reduced motion).
- Shake goes through `feel`. Effects face right; the renderer mirrors them.
- Paint them in a new `scripts/art/tree-fx.ts`, packed in the below-the-stall rows. (As built: `scripts/art/ability-fx.ts`.)
- Use a **separate sheet with its own count pin**, so the `sprites.length === 26` pin in skills.test stays untouched.
- Ramps are added to `palette.ts`:

| Ramp | Colours, lightest first |
|---|---|
| Steel | par4 #F6F1E6, steel6, gold4, gold3 |
| Teal | #e6fbf5, #b8ece0, #8fd6c8, #4f9e94, #2f6466 |
| Flame | fire6 #fff6dc, fire5, fire4, fire3, fire2, fire1 |
| Ward | #e8f3ff, #9cc4ec, #5b8fc9, #36598a |

- **Never use #C45A47.**
- Icons: 12×12 `skill.<id>` on the `icon()` plate.

#### A. Iron Gyre (`iron-gyre`, Blade)

**Cooldown:** 7 s.

**Timing**
- Wind-up 0–0.14 s, planted.
- Active 0.14–0.50 s, a spin. You move at 45% of run speed. In the air, fall speed is capped at 120 px/s.
- Recovery 0.50–0.62 s.
- A dash can cancel it after pulse 1.

**Damage**
- Two pulses, at 0.16 s and 0.34 s. Each deals 1 (+Kindled Will) to each foe once.
- Pulse 2 throws non-bosses outward at 140 px/s, which Exposes them.
- Hitstop 0.04 s per pulse; shake 0.15.

**Hitbox:** the opaque bounds of f2, about 56×26, centred on the body. It also strikes breakables.

**Effect `fx.gyre`:** 4 frames, 60×30.

| Frame | When | What it shows |
|---|---|---|
| f0 | wind-up | A 5-px gold4 glint low behind the hero, plus a dotted 1-px steel6 quarter-arc |
| f1 | 0.14–0.26 s | The front half of an ellipse band (rx 28, ry 12, 3 px thick). The leading edge is par4 at front-right, trailing gold4 → gold3. The back half is Bayer-dithered (<0.5) |
| f2 | 0.26–0.42 s | The full ring, 4-px band, with the par4 edge now back-left and 3 gold3 rim sparks |
| f3 | 0.42–0.56 s | The band thins to 1–2 px, dissolved where Bayer < 0.55; gold3 and steel6 only |

- Light: a disc, r 24, strength 0.5.
- 6 steel sparks.
- Icon: a gold ring around an upright sword.

#### B. Lingering Shade (`lingering-shade`, Wind)

**Cooldown:** 8 s.

**Timing**
- Wind-up 0–0.10 s; the hero flickers with `PHANTOM_TINT`.
- The shade appears where you stood.
- Recovery 0.12 s.

**Behaviour**
- The shade lasts 3.0 s or 4 mirrored swings, whichever comes first.
- Each blade swing you start (chain swings and Third Cut included) is repeated by the shade 0.06 s later. It uses your `bladeBox()` moved to the shade's position, facing your current facing.

**Damage**
- The shade deals the same swing's blade damage: base, Keen Edge and Bloodstone.
- It gets **none** of Edge, Exposed or Drawing Cut.
- Bosses take it within the cap.
- The shade cannot be hurt and is not a target.

**Art**
- The body is the `hero.*` frames tinted `PHANTOM_TINT` at alpha 0.6.
- The slash is `fx.slash` tinted teal; pre-warm it in `HIT_TINTS`.

**New `fx.shade`:** 3 frames, 22×26.

| Frame | When | What it shows |
|---|---|---|
| f0 | arrival | A tear: a 2-px #e6fbf5 core column 26 px tall, with #b8ece0 and #8fd6c8 flanks dithered outward |
| f1–f2 | while it lives, looping at 8 fps | 4 wisps rising off a 20-px #4f9e94 foot line. f2 is shifted 1 px up and sparser |

- Dissolve: alpha steps 0.6 → 0.4 → 0.2 over 0.18 s.
- Icon: two overlapping teal silhouettes.

#### C. Kindling Pillar (`kindling-pillar`, Ember)

**Cooldown:** 6 s.

**Target**
- 64 px ahead, snapped down to the first solid floor within 48 px.
- If a wall is closer than 64 px, the pillar goes at the wall face instead.

**Timing**
- Wind-up 0–0.16 s, planted; then you are free.
- The pillar erupts at 0.32 s and is active 0.32–0.56 s.

**Damage**
- 2 (+Kindled Will), once per foe.
- Non-bosses are launched at vy −200, which Exposes them.
- With Scorch it applies Burn.
- It is struck from below: it passes the foe's own back-facing `dir` to `hit()`, so the Sentinel's front block does not apply.

**Hitbox:** 18×56, standing on the floor.

**Effect `fx.pillar`:** 4 frames, 20×56, anchored to the ground.

| Frame | When | What it shows |
|---|---|---|
| f0 | wind-up target marker | The bottom 6 rows only: a fire3–fire5 spark row with a 2-px fire6 centre |
| f1 | eruption | A 10-px column at full height: 2-px fire6 core, fire5 and fire4 bands, Bayer-tapered tip, 20-px base flare |
| f2 | full | A 14-px column with 3 side tongues |
| f3 | collapse | The top half dissolved (Bayer > 0.5), with a fire1 smoke cap |

- Light: r 32, strength 0.8.
- 8 kind-0 embers.
- Icon: a flame column.

#### D. Warding Bell (`warding-bell`, Bulwark)

**Cooldown:** 9 s.

**Timing**
- Wind-up 0–0.10 s (shield up, glint).
- Hold 0.10–0.70 s, planted. You can turn but not move.
- Press the slot again after 0.25 s to ring early.
- Recovery 0.18 s after the ring.

**During the hold**
- Every blow that reaches `hurtPlayer`, from **any side**, is turned aside through `guard()` with no facing check.
- Each turned blow adds 1 Toll (max 2), with 0.05 s hitstop and a tick sfx.
- **Boss blows of 2 or more damage crack the bell:** you take 1, the bell ends, and there is no ring.

**Ring**
- Box 72×16 centred on your feet.
- Damage 1 + Toll (+Kindled Will).
- Non-bosses are stunned for 0.8 s.
- If Toll ≥ 1, you gain a ward heart.

**Effects**

`fx.bell`: 3 frames, 40×36, ground-centred, symmetric so it never flips.

| Frame | What it shows |
|---|---|
| f0 rise | The lower half of the dome arc, 1-px #9cc4ec, with an #e8f3ff apex |
| f1 hold | The full dome, a 2-px band (#e8f3ff outer, #9cc4ec inner) and a 12% Bayer pane of #5b8fc9 |
| f2 toll flash | A 3-px all-#e8f3ff band and 4 rivet sparks, shown for 2 frames per turned blow and at the ring |

`fx.knell`: 2 frames, 72×16.

| Frame | What it shows |
|---|---|
| f0 | An #e8f3ff line, 3 rows thick at the centre and thinning outward |
| f1 | Two outward crescents in #9cc4ec / #5b8fc9, dissolving at Bayer > 0.5 |

- Toll pips: 2 `fillRect` squares of 3×3 #e8f3ff above the dome. No sprite.
- Icon: a bell on a shield.

#### Shared status art

- `fx.burn`: 2 frames, 7×9, drawn above a burning foe like the stun stars. A fire6 base, fire5 and fire4 tongue, dithered fire2 tip; f1 leans. Loops at 8 fps.

#### Art budget

| Effect | gyre | shade | pillar | bell | knell | burn | kindleup (§7) | **Total** |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| New frames | 4 | 3 | 4 | 3 | 2 | 2 | 3 | **21** |

- Plus 4 ability icons.
- Plus 12 node glyphs (stat, notable and keystone × 4 branch ramps).
- Hybrid icons are composited from two keystone halves in the painter.
- **New sheet total: 37 sprites.**

### 5. Respec `[PARTIAL]` (T-076): at shrines; the Archivist's respec is not built

`respecCost(n) = Math.min(300, Math.round(20 × 1.8^n))` souls, where `n = tree.respecs`.

- **The cost:** 20, 36, 65, 117, 210, then 300.
- **Decay:** `n` drops by 1 on every level-up (minimum 0). Frequent respecs get expensive; rare ones stay cheap.
- **Where:** a full respec happens at any shrine, or with the Library Archivist. Whether the Archivist should be free is the owner's call; the default is the same price.
- **What it does:**
  - every point is refunded;
  - the slots reset to [class root, null];
  - HP is clamped to the new maximum.
- **Elsewhere:** the button reads "At a shrine" (as built: "Respec: at a shrine").
- **Confirm (as built after the T-076 review):** the first press only arms the respec (the button reads "Press again: respec for N souls" and takes the focus); the second spends.
- **Free anywhere:** nodes learned since the screen opened are *pending* (ember edge). Selecting one again refunds it. Closing the screen commits them. As built: a press learns the next rank while one can be learned, then takes back every rank learned this visit (`pressNode`), so a two-rank node goes 0 → 1 → 2 → 0. A heart learned comes full and goes again if taken back this visit; a respec only clamps (`heartsAfter`).
- **Income check:** a crypt descent brings 19–39 souls and Aurelheim 62.

### 6. Screen layout (1280×720, no scrolling) `[IMPLEMENTED]` (T-076), with the differences below

**As built (T-076, after its review).** No scrolling at 1280 × 720 or 1920 × 1080 (the body's 594–600 px all used, frame 1060 × 640; every node's info pane checked). Nodes are 52 px (stats, upgrades, notables) and 60 px (roots, abilities, keystones). Text is Pixel Operator at 14 px or more; the words that were smaller inside nodes are painted instead: a NEW tag on a pending node's top edge, a "1" tab on the slotted root's lower corner, and a sealed tablet with a "?" as the glyph of a node not built yet (the padlock is only for gated nodes). A node you can't afford yet has its glyph dimmed, in colour. Focus is a 2-px ember outline outside the slot (inside on keystones). Each column's header carries its root skill's icon; connectors have a 1-px shadow below. ← → step to the nearest node beside, Q/E (keyboard) and LB/RB (pad) jump branches; hovering focuses a node. A learned root not in slot 1 has a "Set as slot 1" button in the info pane (the way on touch). A press learns the next rank while it can, then takes back every rank learned this visit (§5). Not built: the affordable node's `steps(2)` blink. Y / `2` put a node in slot 2, and the head shows both slots (T-077). Painted per-node icons and slot frames: T-078 `[PROPOSED]`.

**Panel.** `.g-panel-frame:has(.g-tree){width:min(1060px,100%)}`, with `overflow:hidden` on the body. As built the content fills the body's 594–600 px at 1280 × 720 (the planned figure was about 540 px of 696).

**Style.** The bag's style (D-053):
- bevelled 44-px slots;
- wells #0c0d12;
- Jersey 10 gold titles;
- Pixel Operator text at 14 px or more.

**Names.** Prefixes are `.g-tree` and `.g-tnode`. Never use `skillTree`, `.g-skills`, `branch:` or `.g-slot`.

```
+-----------------------------------------------------------------------------------------------------+
| SKILLS  Lv 12 [#####################.........] 334/380   * 3 points   souls 214   [1 ARC][2 GYRE] [X]|  48
+----------------------+----------------------+----------------------+----------------------+---------+
| BLADE   ###....      | WIND    #......      | EMBER   .......      | BULWARK .......      | [icon]  |  28
|       [ RA ]         |       [ PS ]  2      |       [ EB ]  2      |       [ SB ]  2      | NAME    |  52 T1
|      /      \        |      /      \        |      /      \        |      /      \        | kind    |  12
|   [KE]      [HC]     |   [FF]      [LS]     |   [KW]      [TB]     |   [SH]      [IB]     | rank 1/2|  44 T2
|   ##.        #.      |   ..         ..      |   ..         ..      |   ..         ..      | cost 2  |
|   [OS]      [TC]     |   [CC]      [2W]     |   [SC]      [CF]     |   [AF]      [WR]     | effect  |  44 T3
|      \      /        |      \      /        |      \      /        |      \      /        | 4 lines |  12
|       [ IG ] S2      |       [ SH ]         |       [ KP ]         |       [ WB ]         | needs   |  52 T4
|         |            |         |            |         |            |         |            | -> Ske  |  12
|       < DO >         |       < GD >         |       < WF >         |       < LS >         | 3->2 hit|  52 T5
+----------------------+----------------------+----------------------+----------------------+---------+
| HYBRIDS   <DC Blade+Wind>    <CW Wind+Ember>    <HW Ember+Bulwark>    <AS Blade+Bulwark>            |  64
+-----------------------------------------------------------------------------------------------------+
| A/Enter learn - again: refund   X/1 slot 1   Y/2 slot 2   LB/RB branch   Respec 36 (shrine)  B/Esc |  40
+-----------------------------------------------------------------------------------------------------+
```

**Widths:** 4 columns × 190 px, an info pane of 236 px, and 8-px gaps, about 1036 px in all.

**Node sizes:** abilities are 52 px, stats and notables 44 px, keystones a 52-px bevelled octagon.

**States**

| State | Look |
|---|---|
| Locked | Greyscale, plus a lock glyph (not colour alone) |
| Available | #8a7650 gold edge; a `steps(2)` blink if you can afford it |
| Owned | Branch-colour inner ring |
| Pending | Ember edge |
| Slotted | Corner tag "1" or "2" |

- Rank pips are 4×4 squares under the node.
- Connectors are 2-px lines: the branch colour when owned, #2a2b36 otherwise.
- "Can't afford" is shown by dimming plus text, never red.

**Info pane**
- It shows name, kind, rank, cost, effect now → next, and requirements.
- For stat nodes it shows one breakpoint line for a foe kind you have met, for example "Skeleton 3→2 hits". It uses a display HP table that a test pins equal to the real foe tables.

**Focus order** (linear DOM, so the existing `padNav` works without TD-010):
1. Blade T1, T2L, T2R, T3L, T3R, T4, T5.
2. Wind, Ember and Bulwark, in the same order.
3. The 4 hybrids.
4. The foot buttons (Respec, Close).

**Input**

| Device | Controls |
|---|---|
| Keyboard | `P` toggles. Arrows or Tab move; Enter or Space learns, or refunds if pending. `1` / `2` slot an owned ability; assigning one already in the other slot swaps them. Esc closes |
| Mouse | Hover fills the info pane. A click learns, or refunds if pending |
| Pad | `LS` toggles (the only free button). The d-pad walks the order. A learns or refunds. X sets slot 1, Y sets slot 2. LB/RB jump to the previous or next branch's T1. B or Start closes |
| Touch | A "Skills" entry in the pause menu (pause.ts:211) |

**Wiring**
- Add `'tree'` to the core.ts:151 repeat guard.
- Add it to the core.ts:155–158 `uiCapture` forward.
- Add it to `onPad`'s panel branch.
- Add `KeyP`, `KeyQ` and pad `rb` (slot 2) and `ls` (tree).
- Update the gamepad and prompts tests.

### 7. Level-up moment: the world and the HUD `[IMPLEMENTED]` (T-075); the first-level line, the "+1 · P" pip text and the Last Stand recharge `[IMPLEMENTED]` (T-076); the learn flash `[APPROVED]`

There is no hitstop, slow motion, shake or pause, so it never costs a dodge.

**World (canvas)**

`fx.kindleup`: 3 frames, 24×40, anchored at the feet, 0.15 s each.

| Frame | What it shows |
|---|---|
| f0 | A 24×4 ring at the feet: a fire6 centre line, fire4 and gold4 edges, dithered |
| f1 | 6 single-pixel fire6 / gold4 sparks rising to 24 px, plus a par4 crown spark; the ring breaks up with Bayer |
| f2 | 3 motes near the top, removed where Bayer < 0.5 |

Also:
- 6 kind-0 embers;
- a light disc of r 28 for 0.3 s;
- a new 3-note rising `levelup` sfx;
- **+1 heart restored**, up to the maximum;
- the ledger is cleared `[IMPLEMENTED]` (T-075), and Last Stand recharges `[IMPLEMENTED]` (T-076).

**HUD (DOM, so measure's canvas is not touched)**
- The XP bar is 64×4 px under the hearts. It is visible whenever `xp.total > 0` in any area, by its own rule, not `combatArea`.
- XP gains fill the bar in `steps(4)`. No numbers appear in the world.
- On a level-up:
  - the bar flashes par4 → gold4 → empty over 3 CSS `steps()` of 0.1 s;
  - the level digit stamps with a 1-px bounce;
  - a gold pip "+1 · P" (or "· LS" on a pad) blinks in `steps(2)` for 6 s, then stays as a steady dot while points are unspent.
- The text line "Level 7 · a skill point" shows in the HUD place plate for 2.5 s. **Do not use `toast()`** (TD-032).
- The first level ever reads "Skill point! Press P". On first opening, the tree focuses the cheapest available node in your class branch.

**In the tree, on learning a node** (as built in T-076: the `learn` sfx and a note line only; the flashes, the connector steps and auto-slotting are `[APPROVED]`)
- The plate flashes #f6f1e6 for 2 frames, then the ring snaps on.
- The connector lights in `steps(3)` and the `learn` sfx plays.
- A keystone also flashes the whole column heading.
- A new ability is auto-slotted, and its HUD chip pulses on resume.

**Reduced motion:** no bounce, blink or flash steps. The fx frames stay (R-V4). Particles are halved by `burst()`. A `[data-motion='reduce']` CSS rule covers all of this.

### 8. Balance sanity (integer damage; blade hits unless noted) `[APPROVED]`

**Points:** L10 has 10 (9 + Guardian). L25 has 26 (24 + both bosses). No Bloodstone unless stated. A dash marks a value that does not change.

**Base today:** crow 1, skeleton 3, archer 3, swordsman 4, sentinel 5, champion 9, Guardian 24, Aldric 35.

#### Level 10

**L10-A Duelist** (Blade class): keen-edge II 3, high-crescent II 2, opening-strike 2, iron-gyre 2 (9 points, 1 banked). Blade 2, Exposed 3, Arc 3. 5 hearts.

| Hit | Skel | Arch | Sword | Sent | Champ | Guard | Aldric |
|---|---:|---:|---:|---:|---:|---:|---:|
| Blade 2 | 2 | 2 | 2 | 3 | 5 | 12 | 18 |
| Exposed 3 | 1 | 1 | 2 | 2 | 3 | – | – |

The Arc one-shots skeletons and archers.

**L10-A after Keen Edge I only** (around L4–5): the chain alternates 1, 2. Skeleton 2, swordsman 3, sentinel 4, champion 6, Guardian 16.

**L10-B Pyromancer** (Ember class): kindled-will II 3, twin-bolt II 2, scorch 2, kindling-pillar 2, cinder-feast 1 (10 points).

| Ability | Damage | Cooldown |
|---|---|---|
| Bolt | 3 + second bolt 1 + Burn 2 | 4 s |
| Pillar | 3 + Burn | 5 s |

- Skeleton, archer and swordsman die to one bolt cast.
- The Sentinel blocks the bolt from the front, but one pillar kills it (3 + 2 Burn).
- A Champion falls to one bolt plus pillar rotation (6 + 3).
- The Guardian takes about 6 per bolt cast (3 capped + 1 + Burn 2), so it needs about 4 casts plus blades.
- Aldric's ward and aegis swallow hits; about 6 casts.
- Blade stays 1.

**L10-C Warden** (Bulwark class): stout-heart II 3, iron-bash II 2, aegis-flask 1, ward-riposte 2, warding-bell 2 (10 points).
- Hearts 5 + 1 (lean) + 2 = 8, plus a ward from flasks. Hits to die: 6 → 9.
- Kills as the base build, but a 1.8 s stun gives about 6 free swings, and the bell deals 1–3.

**L10-D Skirmisher** (Wind class): fleet-foot II 3, long-shadow II 2, close-call 2, second-wind 1, lingering-shade 2 (10 points).
- Blade 1, but the Shade doubles swings for 3 s: a Champion takes about 5 of your swings.
- Phantom Step deals 2 per foe along the path.

#### Level 25

**L25-A Anvil Knight** (Blade class + Bulwark):

| Part | Points |
|---|---:|
| Full Blade | 14 |
| Bulwark root | 2 |
| iron-bash II | 2 |
| stout-heart I | 1 |
| anvil-strike | 3 |
| aegis-flask | 1 |
| ward-riposte | 2 |
| **Spent** (1 banked) | **25** |

Hearts 5 − 1 + 1 = 5, plus a ward.

| Hit | Skel | Sword | Sent | Champ | Guard | Aldric |
|---|---:|---:|---:|---:|---:|---:|
| Blade 2 | 2 | 2 | 3 | 5 | 12 | 18 |
| Edge 3 | 1 | 2 | 2 | 3 | 8 | 12 |
| Edge + Exposed 4 (stun loop) | 1 | 1 | 2 | 3 | 8 (capped 3) | 12 (capped 3) |

**L25-B Cinder Dancer** (Ember class + Wind):

| Part | Points |
|---|---:|
| Full Ember | 13 |
| Wind root | 2 |
| fleet-foot II | 3 |
| close-call | 2 |
| cinder-wake | 3 |
| second-wind | 1 |
| long-shadow I | 1 |
| **Spent** (1 banked) | **25** |

- Bolt 3 + Burn 3 (Wildfire), cooldown 5 s. Pillar 3, cooldown 6 s. Phantom Step 2.
- Every dash ignites, and Wildfire chains through groups.
- Regular rooms melt to Burn spread. Bosses take about 3 per ability hit plus 3 Burn per refresh, so about 5 casts for the Guardian.

**L25-C Reaver** (Wind class + Blade):

| Part | Points |
|---|---:|
| Full Wind | 13 |
| Blade root | 2 |
| keen-edge II | 3 |
| opening-strike | 2 |
| drawing-cut | 3 |
| high-crescent I | 1 |
| third-cut | 2 |
| **Spent** | **26** |

- Blade 2. A dash-in swing deals 3, and 4 with Exposed.
- Close Call Exposes bosses, so the Guardian takes 8 hits inside Close Call windows and 12 outside.
- Gale Dancer adds 1 per pass.

#### Hits to die (1-damage blows)

| Build | Hits |
|---|---:|
| Base | 5 |
| Oath glass (Blade, Oath) | 4 (the low end of the 4–6 target, by choice) |
| Anvil Knight | 5 + ward |
| Warden L10 | 9 |
| Full Bulwark L25 (+Last Stand) | 9 + ward + 1 save |

The Guardian's 2-damage slam still needs 3 or more hits on every build, so no build is one-shot.

#### Guard rails and levers

**Guard rails**
- The boss cap (3) keeps the Guardian at 8 hits or more and Aldric at 12 or more, Bloodstone included.
- Dash cooldown floor 0.30 s; ability cooldown floor 2 s; ward cap 1.
- Close Call triggers once per dash. Gale Dancer hits each foe at most once per second.

**Watch items**
- The Champion rotation in L10-B.
- Keen Edge II at about L5, where the Guardian takes 12 hits, as with Bloodstone today.

**Data-only levers**
- Keen Edge R2 costs 3.
- Kindled Will R1 applies to roots only.
- `bossHitCap` becomes 2.

### 9. Risks and what to cut

#### Risks

1. **The measure baseline.**
   - The Guardian kill in lootTrace grants 120 XP and causes a level-up.
   - Re-record once and list the changed values in **D-058**, which supersedes D-022 and answers Q-016.
   - Pay TD-038 (a render-trace segment for effects) at the same time.
   - Keep the HUD in the DOM.
2. **Save v3, with `migrate()` and tests; fold in TD-044.**
   - `progress.xp = { total, ledger, firstKills, seenRegions }`.
   - `character.tree = { ranks: Record<id, n>, slots: [id|null, id|null], respecs, bonusPoints: string[] }`.
3. **Pinned tests.**
   - Keep the four `SkillId`s and the creator caption.
   - New abilities go in a separate `ABILITIES` table and sheet with their own pin.
   - gamepad.test and prompts.test change because RB becomes slot 2 and LS opens the tree.
   - Add balance pins for the new tables, without adding fields to the pinned ones.
4. **TD-016.** Build `treeMods` and host getters first. `Game.maxHp` and `Game.lean` are private. Do not add inline ternaries.
5. **Aldric.** Damage goes only through `dmg`, and Burn ticks through `hit()`, which can return false. Integer damage keeps his phase thresholds intact. Add a test of the "skilled" outcome with tree damage.
6. **Particles.** Each ability uses at most 8, and Burn 1 per tick. Wildfire is the worst case: only foes on screen emit Burn particles.
7. **Line endings.** game.ts, ui.ts, hud.ts, core.ts and game.css are CRLF; the new data files are LF. Check with `git ls-files --eol`.

#### Cut order (top = cut first)

1. The breakpoint line in the info pane, and its display HP table.
2. The heart restored on level-up.
3. Two hybrids: keep `drawing-cut` and `cinder-wake`, for 30 nodes.
4. The Warding Bell's early-ring press and its Toll; the ring becomes a flat 2 with a ward on any block.
5. Third Cut (a chain-state change). Replace it with "Arc stuns 0.6 s".
6. Lingering Shade. Replace it with Long Shadow R3; that leaves 3 new abilities, below the brief.
7. Slot 2 entirely, the biggest saver. Abilities then swap into slot 1 only.

### Build order (3 shippable steps)

#### A. XP, levels, save, HUD bar, level-up `[IMPLEMENTED]` (T-075)

- `data/xp.ts` holds the curve, kill, dig and discovery tables, and the ledger.
- Add the `rewarded` WeakSet scan, the `broke` hook and the discovery hooks.
- Save v3 + `migrate()` + tests, folding in TD-044.
- The HUD XP bar and pip (DOM), the place-plate line, `fx.kindleup` (3 frames), the `levelup` sfx and +1 heart.
- Boss bonus points.
- Re-record measure and log D-058.
- Points accrue but are not spent yet; the pip reads "coming soon", or step B ships in the same release.

**As built (T-075, [features/T-075-xp-and-levels.md](../features/T-075-xp-and-levels.md)):**
- `src/game/data/xp.ts`, `src/game/systems/growth.ts` (pure `grant()`, levels and points), the hooks in `Game`,
  `scripts/art/growth-fx.ts` (`fx.kindleup`), the `levelup` sfx and the `.g-xp` row in `src/game/systems/hud.ts`.
- The pip is a gold dot with no text until P exists: it blinks in `steps(2)` for 6 s after a level-up, then stays
  while points are unspent; its tooltip says the tree comes soon. The first level reads "Level 2 · a skill point" like
  the rest; "Skill point! Press P" waits for T-076.
- Respec's counter decay on level-up (§5) and Last Stand's recharge (§7) come with T-076.
- TD-038 (a render-trace segment for effects, risk 1) was not paid; it stays open.
- The measure baseline was re-recorded; the changed values are listed in D-058.

#### B. Tree data, modifiers, stat and keystone nodes, tree screen, respec `[IMPLEMENTED]` (T-076)

- `data/tree.ts` holds all 32 nodes; `treeMods` is the identity on a fresh save; Bloodstone becomes +1.
- Implement every node except the 4 new abilities: roots, stats, upgrades, notables, keystones and hybrids.
- Add the Burn and Exposed keywords and `fx.burn` (2 frames). Third Cut reuses `fx.arc`.
- Add the boss hit cap.
- Build the `'tree'` panel: layout, linear focus, P / LS / pause entry, pending refunds, the shrine respec and its formula, and the string table (TD-007).
- 12 node glyphs.
- Slots: still one slot here. A foreign root bought replaces slot 1 via `1` / X.

#### C. New abilities, effects and the second slot `[IMPLEMENTED]` (T-077); the bot pass `[APPROVED]` (T-079)

- Slot 2: the action, `KeyQ`, pad `rb`, the top-left touch cell, a second HUD chip, per-slot cooldowns and buffer, and the tests.
- Iron Gyre (4 frames), Lingering Shade (3), Kindling Pillar (4), and Warding Bell with knell (3 + 2).
- 4 ability icons, on a separate sheet with its own pin.
- R-C3 hitbox tests and reduced-motion checks.
- A playtest-bot pass on Guardian and Aldric times against the 90–180 s target.

## Dependencies

Step A is in. Step B needs `treeMods` (the first slice of the effect model, TD-016), the `'tree'` panel on the UI
components (TD-010) and the string table (TD-007); step C needs the second slot's input wiring (D-035) and new effect
frames by the pixelfx principles (D-039, [../production/ART_DIRECTION.md](../production/ART_DIRECTION.md)). Ember as a
resource (D-020) is not needed: the abilities run on cooldowns.

## Open questions

- Whether the Library Archivist's respec is free (§5; the default is the shrine's price).
- Whether Ranged deserves a fifth branch, or stays inside Ember and the bow weapon family.
- The XP rates per minute in §1 are estimates `[VALIDATE]` in playtests.
