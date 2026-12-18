# T-155 · Class skill cards

Implemented 2026-12-18 · D-131

Open Skills with P, a left-stick click or the pause menu. Each class has nine illustrated cards. The top row holds its starting move, two upgrades and two notables. The bottom row holds the two fourth-tier abilities, the keystone and the final ability. Narrow screens use a scrollable three-column hand.

Each face shows a skill name, a tier number and a class symbol. The badge shows a lock, point cost, rank, mastery or equipped slot. Locked cards are muted. Hovering over an available, affordable skill darkens the card and shows “Learn” for the first rank or “Rank up” for later ranks. Accessible names include skill names and status. Selecting a card brings up the current and next effects, unmet requirements and available actions. Tier gates still count distinct skills. Extra ranks on one card do not unlock whole tiers.

| Input | Inspect | Learn or take back | Equip |
| --- | --- | --- | --- |
| Mouse | Hover | Click a card or its action | Slot buttons |
| Keyboard | Arrows or Q and E | Enter | 1 and 2 |
| Controller | Directional input or LB and RB | A | X and Y |
| Touch | Tap a card | Tap its action separately | Slot buttons |

## Existing characters

The screen and its purchase and equip handlers use the current class. Foreign skills and hybrids stay in the underlying catalogue to preserve existing saves. Previously learned effects and equipped moves still work. A previously equipped foreign move is identified only as an occupied slot. Replacing it leaves it outside the available deck. The shrine still refunds all branches, with an explicit confirmation for mixed builds. A class change or respec never grants extra points.

## Art and implementation

- `scripts/lib/playing-card.mjs` supplies the Colosseum's original stock, inset, letterforms and mirrored indices. Running `node scripts/bake-cards.mjs` still yields the same Colosseum PNG.
- `node scripts/bake-skill-cards.mjs` builds `src/game/world/skill-cards.png` from 36 original 24 × 24 pixel emblems. Each row holds one class in branch order with nine 84 × 136 faces. The painter places each emblem at double size above its badge on a solid class tint. Brass trim, mirrored indices and diamond ornaments decorate the edges.
- `systems/tree-ui.ts` builds the hand, details and focus behaviour. The opening deal respects reduced motion. The panel uses the existing learning, slot, take-back and respec functions. Multiplayer and save formats are unchanged.

## Checks

Run `node --test tests/tree.test.ts` for the four class filters, old mixed builds, prices, ranks and refunds. In a fresh browser session check both desktop rows, portrait and landscape scrolling, a touch inspection without purchase, an Enter purchase, slot swaps and the two-step shrine reset. On an older mixed build verify that simply opening and closing the panel leaves the save intact.

Validation on 2026-12-18 passed type checking, build, 904 tests with two test workers, 16 browser smoke checks and the unchanged balance baseline. The first parallel run exceeded the Wildlands paint-time threshold and the first smoke run timed out in character creation. Both passed on rerun with unchanged limits. An isolated Chrome session showed nine cards for every class and verified Wind purchases, touch inspection, controller cycling, auto-equip, slot swapping and shrine confirmation. Inspected at 1280×720, 1366×768, 1440×900, 390×844 and 740×360.
