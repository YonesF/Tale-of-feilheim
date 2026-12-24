# The Colosseum's cards

- **Task:** T-148 · **Decision:** D-126 · **Status:** `[IMPLEMENTED]` 2026-12-16 · `[VALIDATE]` the difficulty: no person has played it through

Everyone enters [the Colosseum](T-146-colosseum.md) as a beginner and is made by what the run gives them.

## What a run gives

| Matter | Rule |
| --- | --- |
| At the gate | No relics, no armour worn, no skill ranks, no blessing. Class, look, souls and experience stay the player's own |
| After each boss but the last | Four cards are dealt, one from each suit; one must be kept. Then the skill tree opens with one point to spend, now or later |
| Stacking | Cards last the whole run. Those held show at the bottom left, with a number when there are several of one |
| Losing them | On leaving, and when every player in the run has fallen. The next run begins at the first bout |
| Several players | Each has their own random deal, so cards are mostly different and sometimes alike. The next bout waits for all, 75 s at most; then the house picks for whoever has not |

There is no second gong any more: a run always starts at the first bout.

- Since T-159 the next boss waits until you press the red Ready button (or Interact) after the card and the skill tree; online it still comes after the keeper’s patience.
- Since T-158 the gong asks which class you fight the run as. The class is lent with the kit (`SaveManager.lend`), so your own is what is saved and what you have again at the gate.

## The deck

24 cards, six to a suit (`data/boons.ts`): **Might** (damage), **Life** (hearts and protection), **Haste** (speed, dash and
skills) and **Fate** (souls, skill points, mixed cards and bargains). Some have a limit per run. No card may take the
wanderer under two hearts. The Devoured God gives two other cards unseen.

Because damage now grows through a run, the champions' staying power (`vigor`, `data/colosseum.ts`) runs from 18 to 640
points of damage, and the limit of 3 damage a hit on bosses does not hold in the Colosseum.

## The look (T-149)

Black playing cards with a worn gold edge, after a picture the owner chose. Each carries one of the game's own
creatures as the game draws it today: `scripts/film-cast.ts` films them into `scripts/art/card-cast.png` (T-175), and the
bake lifts their darks off the black card. King Aldric is a court figure with two heads. The index and its pip stand in two corners, the
effect and the creature's name below, and what is said of it under the table. The back is the king's eye.

## How the player's own things are kept safe

`SaveManager.lend()` puts the real relics, tree and armour away and lends the beginner's. Every write stores the real
ones, so closing the game in the middle of a run loses nothing. `giveBack()` returns them at the gate. No save version
changed. Equipment cannot be bought or worn inside.

## Code

`systems/boons.ts` deals and adds up (pure), `systems/boon-ui.ts` is the table, `scripts/bake-cards.mjs` makes the
fronts and the back into `world/boons.png`, which loads at the gate. Keys on the table: ◀ ▶ and Enter, 1–4, the mouse or
a gamepad.

## Checks

- `tests/boons.test.ts`: the deck, 60 whole runs of deals, limits, that players are mostly dealt differently, what the
  cards do, the damage limit, and that a save written inside holds the player's own things.
- `tests/colosseum.test.ts`: a run waits for the cards; a run whose keeper leaves is taken up by the next player.
- `npm run online-smoke` step 10: two players, two deals, the bout waits for the slower one, and both falling empties
  both hands.
- In the running game (headless, silent): nine bosses in a row with a card each, a point learned, a fall, and the real
  character back outside.

Not checked: whether a person finds the run fair, with a gamepad in the hand, or on a phone.
