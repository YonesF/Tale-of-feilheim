# Bosses that run

- **Task:** T-150 · **Decision:** D-127 · **Status:** `[IMPLEMENTED]` 2026-12-17 · `[VALIDATE]` the difficulty: no person has fought them yet

The bosses waited where they stood. Now they run at you, on legs that move, and pull up at arm's length to strike.

| Matter | Rule |
| --- | --- |
| Who runs | The Hollow Hart, the Briar Maw, the Gallows King, the Marrow Queen, the Bone Colossus, the Cellarer, the Foreman, the Usher, the Screaming Cricket, the Widow of Hooks, the Forgotten Guardian, King Aldric |
| Who glides faster | Those with no legs: the Moor King, the Widow of Rime, the Eyeless Sun, the Drowned Bride, the Choir, the Devoured God, the Ninth King's Lamp |
| Unchanged | The Cinder Wyrm swims, Maera and Sorenna keep their dances, the Maggot hauls itself, the Fly flies, the centipede already ran |
| Speed | 105–190 px/s for those on legs; a wanderer runs 92. `data/gaits.ts` (Guardian, Aldric, Moor King and Colossus: their own tables) |
| The run itself | Harms nobody. Every blow is still marked on the ground, for as long as before |
| The opening | A boss is spent and still for the first 45 % of its rest, and no volley comes sooner than the whole of it |
| On the road | Never off a ledge, and no more than 150 px from where it waits. In the Colosseum, the whole ring |

The Guardian and King Aldric also run between two blows instead of standing. The king still walks, calmly, to the fallen.

## Fixed on the way

- The Cricket and the Widow of Hooks used their volleys only after a roar; otherwise they leapt, rested and leapt. Now a leap and a volley take turns.
- A warden in the Colosseum lost sight of you past 300 px and strolled. It never does now.
- The road's bosses could not cross the whole ring.

## How it is built

- `world/gait.ts`: the path of a foot and the bend of a knee, used by every painter. `combat/sprint.ts`: when to run, which picture, the footfalls.
- Eight pictures per row, advanced by the ground covered. `world/{dreads,horrors,vermin,wretches}-run.png` come from the same bake scripts as
  their sheets; `guard.run` and `aldric.run` sit at the end of their atlases, so no older picture moved.

### The Widow's gait

The Widow of Hooks uses 24 poses across rows 1, 4 and 5 of `vermin-run.png` (zero-based).
`widowStep` staggers four opposing leg pairs, keeping at least four claws down over an 84 px stride.
`scripts/bake-vermin.mjs` solves the knees and ankles at bake time. During retreats she can watch the
player and reverse the stride. Climbing advances by distance up the wall and along the web, then she
folds her legs and reaches out for the landing. Check a retreat, a wall crossing and a drop in the ring.

## Checks

`tests/sprint.test.ts`. The balance comparison changed only where the Guardian and the king now move, and the baseline was retaken. Each was
watched running in the Colosseum (headless). Not checked: a person's fight, and how it looks to a guest online, who hears of a boss 15 times a second.
