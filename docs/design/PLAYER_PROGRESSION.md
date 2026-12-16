# Player progression

Single source of truth for how the character grows (relics, levels, attributes, permanent and per-run growth) and for
achievements. Abilities: [SKILL_TREE.md](SKILL_TREE.md). Gear: [WEAPONS_AND_ARMOR.md](WEAPONS_AND_ARMOR.md).
Per-run boons: [ROGUELIKE_SYSTEMS.md](ROGUELIKE_SYSTEMS.md). Currency: [ECONOMY_AND_MERCHANTS.md](ECONOMY_AND_MERCHANTS.md).

## Today `[IMPLEMENTED]`

> Since T-142 all eight relics are bought at the gate towns' markets; the sources named below pay souls instead
> ([T-142](../features/T-142-east-road-delves.md#economy-and-difficulty)).

The lasting progression is **eight relics**, passive upgrades kept in the save (`relics`), and since T-075 **XP and
levels** (below). Armour is worn in four slots
([T-107](../features/T-107-armor.md)), and skill points are spent in the skill tree (T-076). There are no attributes yet.
Stjernheim's foes pay 5 to 13 XP, its elites 12 to 28, and its shards, lenses and trials 10, 30 and 25 once each (T-111).

| Relic | Effect (code) | Source |
| --- | --- | --- |
| Emberheart | +1 max heart (`maxHp` is 6 instead of 5) | One of the 4 relic sources, chosen at random |
| Phantom Sigil | Dash cooldown 0.28 s instead of 0.45 s; dash shield +0.12 s instead of +0.04 s | " |
| Bloodstone | Blade damage 2 instead of 1 | " |
| Wanderer's Grace | Run speed ×1.15 | " |
| Key of Ash | +1 opening damage | Cinder Stair |
| Salt Chalice | +40 ms dash protection | Soundless Locks |
| Blind Star | −0.35 s ability cooldown | Broken Ephemeris |
| Quill of Absolution | +1 max heart and +1 second swing damage | Uncrowned March |

- Each [road](../features/T-137-keeper-roads.md) gives its fixed relic and one skill point for breaking all seals.
- **Original pool** — the relic chests `trial` (Trial of Steps), `ossuary` (behind the hollow wall) and `reliquary` (after
  the Guardian), and the Guardian itself.
- Each original source grants a relic the player does not have yet, chosen at random. With all four owned, a source drops 12
  souls instead (and a flask at 50%).
- Owning all four original relics unlocks the `relics` achievement.
- `[LIMITATION]` Relics cannot be lost, swapped or upgraded. Every relic is always active, so there is no build
  choice.

### XP and levels `[IMPLEMENTED]` (D-058, T-075)

The owner chose growth by XP and levels on 2026-12-12 (D-058, which supersedes D-022 and answers Q-016). The numbers
are in `src/game/data/xp.ts` and the rules in `src/game/systems/growth.ts`; the full spec is
[SKILL_TREE.md](SKILL_TREE.md#2-xp-sources-dataxpts-implemented-t-075).

- **XP** comes from foes (by kind, +8 for the first of each kind, with a per-area ledger: kills 1–3 of a kind full,
  4–6 half rounded up, then 0, all reset on a level-up), from digging bone and ore (1–10; never placeable ground or
  forage), and from discoveries, each once per save (chests 15, milestones 10, relics 30, the ossuary 25, the illusory
  wall 15, Aurelheim 40, each region title 10). The Guardian gives 120, Maera 160, Sorenna 180 and King Aldric 200, each with a bonus skill
  point, once per save. Achievements never give XP. XP is never lost.
- **Levels** come from the total: `xpToNext(L) = round(20 + 12(L−1) + 1.5(L−1)²)`, so level 2 at 20, level 10 at 920,
  the cap of 30 at 17,030. XP keeps counting at the cap.
- **Skill points** = (level − 1) + bonus points − points spent. Road and boss bonuses are permanent.
- **A level-up** restores one heart (never above the maximum, not while dying), and shows the `fx.kindleup` column at
  the feet with a light and a few embers, the `levelup` chime, a flash of the HUD's XP bar and the line "Level N · a
  skill point" for 2.5 s. It never pauses, shakes or stops the game.
- **The HUD:** a 64 × 4 px XP bar under the hearts in the place plate, with the level beside it, shown once any XP is
  earned, and a gold pip while points are unspent.
- `[LIMITATION]` A save from before v3 starts at 0 XP: chests, relics and a Guardian beaten before then pay nothing.
  King Aldric's XP and point are paid on the next completion of his memory.

## Achievements `[PARTIAL]`

15 are defined in `src/content/achievements.ts`; unlocking happens in `src/scripts/achievements.ts` (stored as
`yf:ach`).

| Id | Title | How it unlocks in this build |
| --- | --- | --- |
| `awakened` | The Awakening | Press Begin |
| `kindled` | Kindled | Rest at the Bonfire |
| `treasure` | Treasure Hunter | Open any chest |
| `scholar` | Scholar | Read 3 skill lecterns in the Library (counted per session) |
| `questgiver` | Quest Giver | Read the Guild's quest board |
| `quartermaster` | Quartermaster | Finish the Blacksmith's dialogue (opens the smithy) |
| `illusory` | Not What It Seems | Walk through the illusory wall |
| `ossuary` | Hollow Walls | Break the cracked wall (3 hits) |
| `guardian` | The Guardian's Rest | Defeat the Forgotten Guardian |
| `relics` | Reliquary | Own all 4 relics |
| `forgotten-memory` | The Kingdom Before the Fall | Finish Aurelheim and wake in Feilheim |
| `radiant-defiance` | Defier of the Crown | Push King Aldric to his final threshold yourself |
| `cartographer`, `eclipse`, `old-words` | — | **Not reachable:** their triggers lived on the portfolio website (BUG-004, Q-013) |

- `[LIMITATION]` There is no list view. Several titles and hints describe portfolio actions ("Enter Adventure Mode",
  "Open a case study").
- Steam achievements mirror this list in M9 ([../production/STEAM_RELEASE_CHECKLIST.md](../production/STEAM_RELEASE_CHECKLIST.md)).
  A Steam achievement must never be impossible to earn.

## Proposed progression framework `[PROPOSED]`

> **Superseded in part by D-058 (2026-12-12):** growth comes from XP and levels that give skill points (above), not
> from souls (Kindling) or attributes. The souls-as-experience and attribute sections below are kept for the record;
> the "Other growth" table still holds, with attributes replaced by the tree's stat nodes.

The directive asks for experience, levels, skill points, attributes, abilities, mastery, and both permanent and
per-run growth, but only where each has a purpose (R-P1). The proposal below keeps the number of separate
currencies and systems small and ties each one to a verb the player already uses.

### Souls as experience (D-011, D-022) `[SUPERSEDED]` (D-058)

- **Souls stay the single earned resource.** They are spent both on growing the character and on goods. Every
  purchase is then a real trade-off ("level now or buy that blade?"), and souls finally have a sink (R-P4).
- **Kindling:** at a shrine or the Bonfire, spend souls to raise one attribute by 1. The character level is the sum of
  the attributes. The cost curve is in [DIFFICULTY_AND_BALANCE.md](DIFFICULTY_AND_BALANCE.md#proposed-curves).
- **The alternative,** separate experience that levels you automatically, is simpler but leaves souls as a currency
  alone and removes the trade-off. It stays recorded as an option in D-022.

### Attributes: four, one per verb (D-022) `[SUPERSEDED]` (D-058)

| Attribute | Verb | Effect | Why it exists |
| --- | --- | --- | --- |
| **Vigor** | Endure | Max health (heart fragments) | Survival builds |
| **Might** | Strike | Weapon damage and stagger | Heavy weapons and blade builds |
| **Grace** | Move | Dash recovery, attack speed, movement | Mobility builds; the Wind branch |
| **Ember** | Kindle | Ember capacity and the power of ember arts | Ability builds; the Ember branch |

- **Left out on purpose:** Luck (until loot is deep enough that it matters), Intelligence and Dexterity (they would
  duplicate Ember and Grace), and resistances (gear owns them, once status effects exist).
- Each weapon family scales with one or two attributes, so attributes shape builds ([WEAPONS_AND_ARMOR.md](WEAPONS_AND_ARMOR.md)).

### Other growth

| Kind | Lasts | Examples | Owner doc |
| --- | --- | --- | --- |
| Permanent character | The whole save | Attributes, skill points, relics, known recipes | This doc, SKILL_TREE |
| Permanent world | The whole save | Hub services restored, shortcuts, quests, bosses beaten | QUEST_SYSTEM, WORLD_BUILDING |
| Gear | Until replaced | Weapons, armour, trinkets and their upgrades | WEAPONS_AND_ARMOR, CRAFTING_AND_UPGRADES |
| Per run | One descent | Blessings, curses, run relics, found consumables | ROGUELIKE_SYSTEMS |
| Mastery `[PROPOSED]`, P3 | The whole save | Using a weapon family unlocks a cosmetic and one small technique | WEAPONS_AND_ARMOR |

### Relics in the future `[PROPOSED]`

Relics become items with **limited relic slots** (two at first, a third later). Choosing which passives to bring
then becomes a build decision (R-P3). The four existing relics keep their effects. This changes how existing relics
behave (all are always active today), so it needs the owner's approval: D-021.

## Growth in the open world `[PROPOSED]` (D-043, Q-016)

> **Q-016 answered by D-058 (2026-12-12):** the owner chose XP and levels with a skill tree. Found growth below
> (techniques, heart shards, vessels, tools, relics, the lantern) can still sit beside it; it no longer replaces levels.

Under D-043 the wanderer grows mainly from what they find and master, not from souls spent on levels. Every kind of
growth shows in how the wanderer moves, fights or lights the dark (R-P5), and every source is placed by hand and
finite (R-E5). Where each is found: [EXPLORATION.md](EXPLORATION.md#what-rewards-curiosity-proposed).

| Growth | Found | What it gives | Takes the place of |
| --- | --- | --- | --- |
| **Remembered techniques** | Memories, bosses, story places | New ways to move and fight: Wall Leap, Plunge, Ember Leap, Chain Hook, Ember Glide, Memory Sight | Grace |
| **Heart shards** | Hidden across the world; four make a heart | Max health | Vigor |
| **Ember vessels** | Hidden, often in dark or deep places | Ember for skills and ember arts (D-020) | Ember |
| **Tools and weapons** | The Smithy, from found ore and materials | Pick tiers that dig harder rock; weapon upgrades | Might |
| **Relics** | Chests, bosses, secrets | Passives in limited slots (D-021) | — |
| **The lantern's flame** | Lost embers carried home to the Bonfire | A wider light, then light that holds foes of the dark back | — |

- **Souls** buy goods, upgrades, building pieces and services in Feilheim; they stop being experience. Purchases are
  still trade-offs, and souls keep their sinks (R-P4).
- **Why:** growth that is found rewards exploring, not grinding (R-E5), and it shows in play rather than in the HUD
  (R-P5). Kindling would make souls the fastest way to power and send players back over cleared ground to farm them.
- **Kept from the framework above:** relics, gear and mastery. The per-run row moves to the descents (M5). The
  attributes and Kindling stay recorded in D-022 in case the owner prefers them (Q-016).

## Open questions

- Q-005: the number scale. Hearts, heart fragments and the Vigor values depend on it.
- Q-013: what to do with the three portfolio achievements.
