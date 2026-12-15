# The world map: an illustrated parchment map with markers

## Summary

- **Task:** T-091 · **Milestone:** M1 · **Priority:** the owner's request
- **Status:** done 2026-12-14 in headless Edge and Chrome; the owner's look, a real touch screen and a real gamepad are
  `[VALIDATE]`
- **Owning docs:** [UI/UX guidelines](../production/UI_UX_GUIDELINES.md#the-world-map-t-091-d-068-implemented) (the
  screen), [world building](../design/WORLD_BUILDING.md) (travel), [technical architecture](../TECHNICAL_ARCHITECTURE.md)
  (the modules)
- **Approval:** the owner's request of 2026-12-14, "Redesign the In-Game Map Screen": "When the player presses the
  Map button, I want it to open a full illustrated fantasy map image like the reference examples, instead of showing
  a list of buttons with location names", with three parchment fantasy maps as references for the style. Recorded as
  [D-068](../DECISION_LOG.md#d-068-an-illustrated-world-map-in-place-of-the-travel-list-owner-2026-12-14).

## 1. What it replaced

The map (M, the map button, the gamepad's View) was a panel titled "Map of Feilheim" with one button per landmark and
room, and the bell ferry and the memory portal once unlocked (`renderMap()` in `panels.ts`, removed). It showed no
land, no places below ground and nothing of where the wanderer stood.

## 2. What it is now

One screen, nothing to scroll, at every size the smoke test checks (1280 × 600 to a 360 × 640 phone):

- **The painting:** a 640 × 400 parchment map in the game's pixel style, painted in code at run time (no image file):
  stained, burnt-edged parchment; the Grey Sea with ripple lines along the coast; the Northern Crags and Frostfell's
  snowy peaks hatched by hand; the Ashen Wood and the Ashwood as dead trees, pines, groves and Vesperfen's reeds; the
  Emberwater from the crags past the town into the Drowned Mere; the road from the Awakening Grounds through the town
  and the Forgotten Road to the Bonfire, and the East Road into the Wildlands; the town walled with its keep; the
  mausoleum, the broken Bell Spire, the reed chapel and ruins; a meander border and a compass rose.
- **Two insets** on the sea: *Beneath Feilheim*, a cut-away of the ground with the Hollow Crypt's corridor and the
  Undercroft's strata and tunnels under the Old Well's shaft; and *Aurelheim, a memory*, gold, the road rising to the
  palace.
- **Lettering** in the game's pixel type over the painting: the realms in large spaced capitals, regions smaller, the
  sea along the coast, the rumoured Bell Spire and Ashen Wood faint with a "?".
- **Haze:** a region not yet reached (the Wildlands' three parts, Vesperfen, the crypt, the Undercroft, Aurelheim)
  lies under a stippled parchment haze marked "Unexplored", and its places and their names are not in the page at
  all.
- **Markers** on the map, each a pixel icon: where you wake, the town, services (the smith, the Cloakwright), rest
  points (shrines and the Bonfire), bosses (the Guardian, Maera, King Aldric; struck through once beaten), ways down
  (the mausoleum, the Old Well), portals (the bell ferry, the quay, the memory portal) and landmarks. A portal shows
  once its boss is beaten, as the travel list had it.
- **You are here:** a pulsing marker at the wanderer's place (interiors at their door, the Undercroft by depth too).
- **The next step** (the Guardian, then Maera, then King Aldric) has a ring on its marker, or on the way to it while it
  is still hidden, and its line in the side card with "Show on the map".
- **The side card:** opens on where you are (on a phone held upright, under the map); hover or focus shows a marker's name, and a click, Enter or A fills the
  card (name, kind, region, a line about it, Beaten or Next) with a **Travel here** button where fast travel goes.
  A legend of the icons and "Places found: n of 31" sit under it; when a card is too tall for the column the legend,
  then the next step's box, then the card's line
  and the chips' names give way, so nothing is ever cut off. "Return to the title screen" stays.
- **Zoom and pan:** the wheel (about the cursor), + and −, a reset button, drag, and pinch, from the whole map to 4×.
  Markers too close to tell apart at the whole map fold into the most important one with a "+n" badge; zooming in or
  the card's "Also here" (icons only when there are more than three) zooms in until the chosen one stands apart (the
  Hall, the Library and the Guild fold into the town, and stay in it even at 4×: picking one shows it in the card
  while the town keeps its place).
- **Keys and pads:** arrow keys step to the nearest marker that way; the gamepad's d-pad walks the markers west to
  east, then the card's buttons (the panel's own focus order), A picks and travels; B, Esc and M close.

## 3. How it works

- `src/game/worldmap/atlas.ts` (pure, tested in Node) is the one source of the geography: the land, sea, rivers, roads,
  mountains, forests, buildings and insets in map pixels; each area's **route** (anchors from a column to a point), so
  `placeOf(area, col, row)` puts any place or the wanderer on the map; the regions (names, label points, haze); the
  31 markers (kind, area and spawn or column, a line, its fast-travel target, the flags it needs, the boss flag that
  beats it); `found()`, `noteDiscovery()`, `visibleMarkers()` and `objective()`. A new place is one entry here.
- `src/game/worldmap/paint.ts` paints the parchment from the atlas into a `Pixmap` (the build-time art library, which
  is plain TypeScript), deterministically. It loads as its own chunk the first time the map opens, takes about 45–65 ms
  (about 150 ms the very first time, while the browser compiles it), and is kept as an image for the session; the map
  shows plain parchment until then.
- `src/game/worldmap/screen.ts` builds the screen: `renderWorldMap(state)` returns the HTML (no DOM, so it is tested in
  Node) and `wireWorldMap(body, state)` adds the zoom, pan, tooltip, card and keys, and returns the cleanup the panel's
  close runs. Its styles are `worldmap.css`, injected once. A marker's place uses the game's own spawn columns, so it
  cannot drift from the level.
- `Game.openMap()` gathers where the wanderer is, the save's flags and the areas, and opens the panel. The cards'
  Travel and the exit button use the panel's existing `data-travel` and `data-exit` handling.
- **Discovery** is kept in the save's flags as `map.<region>` (the save keeps any boolean flag), set when the wanderer
  stands in the region. The flag rides with the next save, and every way out carries it (leaving the area, the title,
  a hidden tab, closing the page); a save written at once would land in a boss arena's first frame, where the game
  keeps from saving (the balance traces check it). Saves from
  before the map count as found what their flags prove (the Guardian beaten: the crypt; Maera: Vesperfen; Aurelheim
  entered: Aurelheim).
- Vesperfen's places (T-085) show only where the game has the area; a game without it goes from the Guardian straight
  to the memory as the next step.

## 4. Verification

- `npm run check` clean; `npm test` (new `tests/worldmap.test.ts`: routes rise and stay on the map, markers inside
  their insets, every spawn marker at its spawn's column in the game's own areas, every travel target real, found and
  older saves, discovery once, hidden regions and unmet needs, the next-step order, and the HTML for four saves); build;
  smoke 15/15 (step 6's fit checks at 1280 × 600 and 360 × 640 on desktop and touch; step 9 now walks the map's
  markers with the d-pad, picks Feilheim with A and travels with A); `measure` exact; `perf` at 60 fps.
- A headless playtest in the real game (9 checks) with screenshots at 1600 × 900, 1280 × 720 and a 390 × 844 phone: a
  fresh save shows Feilheim and its road with the rest hazed and no hidden boss; hover and click fill the card and
  focus Travel; the wheel zooms; a late save shows every place, bosses struck through, the portals; the card's Travel
  takes you there; nothing scrolls; no console errors.
- An independent review (two reviewers, each finding checked by a third) found seven real problems, all fixed: a
  discovery lost when quitting before the area changed; the Drowned Mere named before Vesperfen was found; Aurelheim's
  palace showing through a haze that covered only part of its inset; the side column cutting off the legend's count
  at 1280 × 720 and the next step's button on a phone (still focusable); "Also here" swapping two markers instead of
  zooming; older saves that had broken the crypt's ossuary wall still hazing the crypt; the title running under the
  close button on a phone. A playtest of the fixes (10 checks: every marker selected on a phone, quitting from the
  map keeps the discovery) and the gate above were run again after them. A second check of the fixes found two
  edge cases, both fixed: the town's rooms still folded at 4× swapped with the town, and on a 640 × 360 phone the card
  alone outgrew its column; the playtest then picked every marker and every "Also here" at 640 × 360, 1280 × 720,
  1280 × 800 and 390 × 844 (14 checks).
- The painting was looked at at 1× and 3×, with the markers and routes drawn over it, to check every place sits on its
  road, room or inset.

## 5. Not verified

- On purpose, a card's line and the next step name the next place before it is reached ("Its stair leads down to the
  Hollow Crypt", "Take the bell ferry to Vesperfen"): they are the way on. Only the map's own names and markers wait
  for the haze to lift.

- `[VALIDATE]` The owner's look: whether the painting and lettering read as the references intend.
- `[VALIDATE]` Pinch zoom on a real touch screen (drag was tested with synthetic pointer events) and the map on a real
  gamepad.
- A browser that kills the tab without a `pagehide` loses a discovery made since the last save; the next visit finds
  it again.

## Since then

T-099 and T-111 grew the atlas to 44 markers. Stjernheim lies over the Northern Crags and, like the Undercroft, places its
markers by row as well as column. Each of its shrines shows once it has been rested at. The next step is now the Guardian,
Maera, Sorenna, then King Aldric.
