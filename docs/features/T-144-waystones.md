# Waystones, and friends on the map

- **Task:** T-144 · **Decision:** D-123 · **Status:** `[IMPLEMENTED]` 2026-12-16

## Waystones

Each of the East Road's 13 lands has one, 7–24 columns past its western border (`data/waystones.ts`; placed by
`world/wilds.ts`, drawn by `world/waystone-art.ts`).

| Matter | Rule |
| --- | --- |
| Waking | Interact once. It stays awake for good: the flag `way.<biome>` in the save. No save version changed |
| Travel | An awake stone is on the world map with **Travel here**, from anywhere. Interacting with one opens the map |
| Resting | None. It heals nothing, travelling to one keeps your hearts as they are, and a fall still takes you to your last fire. Rests stay as few as T-142 made them |
| Ground | No tile changed, so what players dug and built on the road is kept. A few foes and props moved aside |

## The other players of a shared world

- **World map:** each has a dot and a name tag in their own colour. They move while the map is open. Someone in a delve or
  a shop shows at its door.
- **Compass:** a gem in their colour when they are in the same place; beyond the stretch it shows, an arrow at that end.
- A waystone one player wakes is awake for all in that world. As with everything in the test, it is not saved.
- "Go to" a friend no longer heals either.

## Checks

`tests/waystones.test.ts` (one to a land, level, clear, on the map once awake, kept in the save) and step 9 of
`npm run online-smoke` (four games: waking, map, travel, compass).
