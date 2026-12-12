# T-065: The item catalogue and 500+ icons

**Status:** Done 2026-12-12. **Decisions:** D-050 (the owner's three answers; seven details are Claude's calls for the
owner to confirm). **Code:** `cae1fd9`; docs `bef464e`.

## What the player gets

Little changes in play today, by design: an item is offered only once the system that uses it is in the game.

1. **New icons.** The bag, the crafting list, the hotbar and items lying on the ground now show 16 × 16 icons from the
   new item sheet, in place of T-055's 12 × 12 ones.
2. **The stone pick keeps working.** Its id is now `stone-pick`; a save that holds the old id `pick` gets the stone
   pick back on load.
3. **Bigger stacks.** Sticks, stones, soil and planks stack to 999 (was 99).

Behind that, the game now knows 530 items: 5 are live (stick, stone, soil, plank and the stone pick) and 525 are
`planned`, with a name, a note, a recipe where they are made and an icon, but nothing offers or drops them yet.

## The owner's choices (2026-12-12)

| Question | Answer |
| --- | --- |
| The item mix | "Tiers × families (Recommended)": about 12 material tiers, each giving tools, blocks, walls, platforms, furniture, armour and light, plus ores, bars, potions and decor; every item builds, digs, fights or lights something (R-P1) |
| Weapons | "Common crafted, rare found (Recommended)": each tier crafts a basic sword, spear, bow and hammer; named and rare weapons drop only in dungeons and from bosses |
| Art | "Painted by code (Recommended)": 16 × 16 icons painted by TypeScript in `scripts/art/` from the palettes |

**Claude's calls, made without the owner and reversible** (D-050 lists them for the owner to confirm):

1. Icons are lit from the upper right, as Aurelheim's ramps are.
2. A selective outline ("selout"): each icon is edged in the darkest step of the neighbouring part's ramp, the darker
   one where two parts meet. No black outline.
3. The twelve tiers build on DIGGING_AND_BUILDING's nouns, in this order (tier = position): Timber, Stone, Bone,
   Copper, Iron, Silver, Emberforged, Gilded, Crimson, Basalt, Obsidian, Gate-steel. Timber and stone belong to the
   surface; bone, copper, iron and silver to the Undercroft; emberforged, gilded and crimson to the Buried Kingdom;
   basalt, obsidian and gate-steel to the Gate Below.
4. A part in the item's own material takes a darker ramp so it does not blur: a timber pick's timber haft takes
   leather; any other such part takes basalt.
5. Pick power: a pick breaks ground no harder than its power. The stone pick has power 2 and every other pick power
   equal to its tier; today's soil, rock and plank are hardness 1. The axe does not dig.
6. The old id `pick` became `stone-pick`; a save holding `pick` gets the stone pick (`ITEM_ALIASES`). The hand recipe
   keeps the id `pick`.
7. Invented lore in the misc and rare items: the red vault, brewing at the furnace, writs that teach recipes, the
   drawback of the Signet of the false sun, and the names of the 53 rare weapons, which tie to the docs' places (the
   Ossuary, the Guardian, the Ember Order, Aldric, the Gilded Champion, the Dawn Archer, the Royal Sentinel, the
   Undercroft, the Buried Kingdom, the Gate Below, the Bell Spire, the Barrow Moor, the Ashen Wood).

## How it is built

| Part | Where |
| --- | --- |
| The tiers (`MATERIALS`), the families (`FAMILIES`), every item (`CATALOGUE`), the recipes (`CATALOGUE_RECIPES`), renamed ids (`ITEM_ALIASES`), `item()` and the icon index (`ICON_INDEX`) | `src/game/data/catalogue.ts` |
| The 53 rare weapons | `src/game/data/items-rare.ts` |
| The 140 misc items: potions, gems, trinkets, keys, writs, drops, dyes and decor | `src/game/data/items-misc.ts` |
| `ITEMS` is the whole catalogue; the hand `RECIPES` are the catalogue's recipes at `hand` whose output is live; `Bag.restore()` maps old ids through `ITEM_ALIASES` | `src/game/systems/craft.ts` |
| `DIGGABLE` has a hardness (`hard`); `digInfo(tiles, c, r, power)` refuses ground harder than the pick | `src/game/systems/dig.ts` |
| Only a pick digs, gated by its power; the cursor shows for digging and for blocks only | `src/game/systems/hand.ts` |
| `iconFrame()`: an item's cell in the sheet; the bag, hotbar and drops draw from it | `src/game/systems/bag-ui.ts` |
| The sheet is loaded at start (`ITEM_ICONS.url`) and passed as `Images.items` | `src/game/index.ts`, `src/game/systems/render.ts` |
| The painter, the 85 templates and the contact sheets | `scripts/art/icons/` (below) |
| Writes the sheet and `src/generated/item-icons.ts` | `scripts/build-art.ts` |

### The catalogue

Each item has an id, a name, a use, a family, a stack, a source, a status (`live` or `planned`), a one-line note and an
icon spec (template, ramps, grade); tiered items also have a tier and a material, and picks a power; the live blocks
(stone, soil, plank) name the tile they place.

| Count | |
| --- | --- |
| Items | 530: 336 tiered, soil, 53 rare weapons, 140 misc |
| By use | material 70, block 60, furniture 72, tool 24, weapon 113, armour 45, light 48, station 12, consumable 18, trinket 17, key 17, decor 34 |
| By source | gather 32, craft 392, dungeon 66, boss 21, merchant 5, drop 14 |
| Recipes | 324: hand 3, workbench 249, furnace 6, anvil 66 |

The tiers × families grid: raw, bar (metals only), block, brick, platform, pillar, door, ladder, pick, axe, sword,
spear, bow, warhammer, arrows, helm, cuirass, greaves, shield, torch, lantern, candle, chandelier, chair, table, bed,
chest, bookcase and station (the workbench, then a furnace for rock and an anvil for the rest). Every tier crafts a
sword, spear, bow and hammer. The 53 rare weapons come from dungeons and bosses, stack to 1 and have no recipe.

Of the 3 hand recipes, 2 are offered: `pick` (3 sticks and 3 stones make the stone pick) and `plank` (a stick makes 2
planks). The third, the timber workbench, is planned. The workbench, furnace and anvil recipes come with their stations
in T-063 (crafting v2); ores with T-059 and T-060.

### The icons

Each icon is 16 × 16, painted from a template mask by `scripts/art/icons/core.ts`:

- **Masks:** 16 rows of 16 characters. `0`–`4` are the primary ramp's five steps, `a`–`e` the secondary's, `A`–`E` the
  accent's, `*` a glint (`#fffdf4`), `.` clear. The outer row and column stay clear; the outline fills them.
- **Grades:** a template has up to three masks, basic (tiers 1–4), fine (5–8) and ornate (9–12). A higher grade keeps
  the silhouette and adds a detail.
- **Ramps:** 12 material ramps, one per tier, and 17 support ramps (leather, soil, parchment, fire, glass, soul, red,
  blue, green, violet, white, ruby, sapphire, emerald, amethyst, topaz, diamond), five steps each.
- **Outline:** `selout()` fills each clear pixel next to the icon with the darkest step of its neighbour's ramp, the
  darker one where parts meet.
- **Templates:** 85, in `scripts/art/icons/{gear,wear,build,home,rare,misc}.ts`, merged in `index.ts`; a template
  defined twice or a bad mask fails the build.

`npm run art` writes `public/art/item-icons.png` (512 × 272, 32 columns; cell i is `CATALOGUE[i]`, so no frame table is
needed; an indexed PNG, colour type 3, of at most 256 colours; 31 KB) and `src/generated/item-icons.ts`
(`ITEM_ICONS`: `url`, `w`, `h`, `cell` 16, `cols` 32, `count` 530 and `catalogue`, a hash of the ids and templates it
was painted for).

`node scripts/art/icons/preview.ts <outdir> [groups... items]` renders contact sheets at 4× on a dark and a light
ground: each template in the twelve tiers and its three grades, or every item in catalogue order.

## Verification

| Check | Result |
| --- | --- |
| `npm run check` | Clean |
| `npm test` | 270 pass, run without the T-059 painter test file that is in the working tree (was 260): `tests/catalogue.test.ts` (6) and `tests/item-icons.test.ts` (4) new; the craft and hand tests updated for `stone-pick`, stacks of 999, and hardness and power in `digInfo()` |
| `npm run build` | OK |
| `npm run smoke` | 13/13 |
| `npm run measure` | Exact |
| Playtest, headless | The 16 × 16 icons in the bag, the crafting list and the hotbar; 0 errors |

## Known gaps

- **525 items are planned.** They have icons, notes and recipes, but nothing offers or drops them until their systems
  exist: stations and their recipes (T-063), ores and veins (T-059, T-060), equipment (D-021).
- **T-055's 12 × 12 item frames** still sit on the dig sheet, unused (TD-042).
- **Weak icons, a polish follow-up** (from a critic pass; not blocking): basalt and obsidian are low in contrast on a
  dark ground (their ramps were lifted slightly); the ladder's chain rails at fine and ornate; the platform looks a
  little like a table; the crossbow is busy; the flail and mace are close; the wand is thin at basic; the dust heap and
  the lump look alike; the chain links are thin; the rope coil is pale; the chandelier is busy; the candle's grades
  differ little; the greaves' knee gems are tiny; the plain table and the stool are close; the workbench's tools are
  modest.
- **The lore of item names and notes** (call 7) waits for the owner's sign-off.
