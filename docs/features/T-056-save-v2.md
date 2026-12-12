# T-056: Save v2

**Status:** Done 2026-12-12. **Decisions:** D-049 (Save v2, six details Claude's calls for the owner to confirm),
D-051 (Save v2 first, then the Undercroft). **Code:** `fa59d89`.

## What the player gets

What is dug, built, gathered and carried in the Old Well now lasts across reloads:

1. **The terrain.** Every tile dug out or placed stays as it was left.
2. **The bag.** What is carried, the hotbar's order and the chosen slot come back as they were.
3. **The forage.** Sticks and stones picked up stay picked up. Forage left lying is still there.
4. **Items left lying.** Drops not yet pulled into the bag stay where they fell, up to 200 an area.
5. **An older save** (v1, from before T-056) upgrades on load with its souls, flags and look unchanged, and is kept
   once as a copy under `yf:adventure:backup:v1`.

The landing below the rope, the shaft and the first passage east are **warded air** now: open as before, but no block
can be placed there. Without it a player could wall the way off before having a pick, and the save would keep them
shut in (R-E2).

## The owner's choices (2026-12-12)

The owner asked: "Polish the build system, add a lot of stuff, create good pixel assets for atleast 500 items, do
research on good assets. Also expand the map extraordinarly, follow the MD files". Four questions followed, and they
chose every recommended option:

| Question | Answer |
| --- | --- |
| The item mix | "Tiers × families (Recommended)" (D-050) |
| Weapons | "Common crafted, rare found (Recommended)" (D-050) |
| Art | "Painted by code (Recommended)" (D-050) |
| The map | "Save v2, then a huge Undercroft (Recommended)" (D-049, D-051) |

The last answer put this task first and approves the change to the save's shape (CLAUDE.md rule 2).

**Claude's calls, made without the owner and reversible** (D-049 lists them for the owner to confirm): forage counts
as taken when picked up, keyed by place; items left lying are saved, up to 200 an area; a chunk whose ground has
changed is skipped and its edits kept in the save; warded air in the Old Well; backups pruned to three; and forage that
lies there again on the next visit until the wanderer has a pick (R-E2: before the pick, the Old Well offers 4 sticks
and 4 stones within reach, so blocks placed first could leave too few for the pick).

## How it is built

| Part | Where |
| --- | --- |
| The save's shape: `SaveV2` (`Save`), `SaveBag`, `SaveWorld`; `CURRENT_SAVE_VERSION = 2`; `migrateV1ToV2`, `normalizeV2`, `cleanBag`, `cleanWorld`; backups by version, `pruneBackups()`, `SaveManager.beforeWrite` | `src/game/systems/save.ts` |
| A chunk's edits as a string: `chunkHash`, `chunkKey`, `encodeChunk`, `applyChunk` (all or nothing), `applyEdits` | `src/game/systems/edits.ts` (pure) |
| The rule every saved edit must pass: `editAllowed(was, now)` | `src/game/systems/dig.ts` |
| The bag's state: `BagState`, `Bag.toState()`, `Bag.restore()`, `Bag.onChange` | `src/game/systems/craft.ts` |
| Forage taken and items lying: `forageKey()`, `gatheredKeys()`, `dropsState()`, `restore()`; `laid` (this session) apart from `gathered` (saved) | `src/game/systems/hand.ts` |
| Wiring: `originals` (each editable area's tiles as built), `restoreWorld()` at start, `editTile()` re-encodes the touched chunk and marks the save dirty | `src/game/game.ts` |
| Warded air `:` (open like `.`; `canPlace` refuses it; the painter skips it) | `src/game/world/well.ts`, `systems/render.ts` |

### The save's new fields

| Field | What it holds |
| --- | --- |
| `progress.gathered` | The forage picked up, as `${areaId}:${x},${y}` |
| `character.bag` | `counts` (`[id, n]` pairs), `hotbar` (9 ids or `null`), `selected`. An unknown id is dropped on restore and a count is cut to its stack |
| `world.edits` | Area → `"cx,cy"` → the chunk's edits, `${hash}\|${runs}` |
| `world.drops` | Area → `[item, x, y]` for each item lying (forage excepted). The newest 200 an area are kept, on write (`SaveManager.flush`) and on read (`cleanWorld`) |

### A chunk's edits

A chunk is 32 × 32 tiles (D-047). Its string starts with `hash`, 8 hex digits of FNV-1a over the chunk's tiles as
`buildWorld()` built them. Then come `;`-joined runs `${skip},${count}${ch}` in row order: skip that many unchanged
tiles, then `count` tiles that are now `ch`. A tile set back to what it was is not stored. In the playtest, four dug
tiles and placed soil came to one chunk, `6cf3c424|362,2.;30,2.`.

A chunk is applied whole or not at all. It is skipped, and left in the save untouched, when its hash no longer
matches (the world was repainted), when it does not parse or fit, or when any change fails `editAllowed()`: the tile as
built must be one the pick breaks or open air `.`, and the new tile `.` or one an item places. So a stale or
hand-edited save can never open ward stone or fill warded air.

### Upgrading and backups

`migrate()` goes v0 → v1 → v2. `migrateV1ToV2` adds an empty bag, no forage taken and an empty world. Only a wrong
type at the root or of a whole field makes a save corrupted, as in v1; a damaged bag or world is cleaned field by
field.

Before T-056, `loadSave` backed every migrated save up under `v0`. A v1 text would have been filed as v0, or not
backed up at all if a v0 copy already existed. The backup now follows the version the save came from (`backup:v0` or
`backup:v1`, each written once), and a failed backup is retried with its own reason.

After each timestamped backup (`corrupted:`, `replaced:`), `pruneBackups()` keeps the newest 3 of that kind; the v0
and v1 copies are never pruned. A large world makes each backup larger, and the browser's storage is about 5 MB per
origin, counted in UTF-16.

## Verification

| Check | Result |
| --- | --- |
| `npm run check` | Clean |
| `npm test` | 260/260 (was 245): `tests/edits.test.ts` (5) new; 6 new save tests (the v1 upgrade with `backup:v1` and v0 untouched, a failed v1 backup retried, a v2 round trip of the bag, forage, edits and drops, a damaged bag and world cleaned, pruning, drops capped on write); 2 new craft tests (the bag's state and restore, `onChange`); 2 new hand tests (forage gathered only on pickup, restored; forage renews before the pick, R-E2). The save, look and title tests updated to the v2 shape; the area, arena and pickups tests name `Save` in place of `SaveV1` |
| Breaks | Five faults, each caught by at least one test, the files then restored byte-identical: no edit rule check, v1 filed as v0, no pruning, forage never recorded, no stack clamp |
| `npm run build` | OK |
| `npm run smoke` | 13/13 in 22.86 s |
| `npm run measure` | Exact, no re-record |
| `npm run perf` | Not run: no render path changed but the painter skipping `:` |
| Playtest, headless Edge at 1280 × 720 | A seeded v1 save upgraded to v2 with its souls and look kept and `backup:v1` written. Gathered forage, crafted a pick, dug 4 tiles, placed soil, and warded air at (10, 10) refused a block. Flushed (the save 718 bytes, one chunk), reloaded the page: the tiles, the bag, the hotbar and its selection, the forage gathered (8) and the items lying (2) were identical. No console errors |

The worst case tested, the Old Well's lower right chunk (32 × 16 tiles) dug to a checkerboard, is under 5,000
characters; the whole 64 × 48 Old Well at worst is estimated at about 16 KB, not measured.

## Known gaps

- **Placed light and the map seen are not saved yet.** They come with T-057 and T-058.
- **The hotbar is fixed at 9 slots in the save.** A change to its size or to the stacks would need Save v3. New items
  need none: ids are strings.
- **Edits in today's Old Well will mostly be skipped** once the world painter grows it into the Undercroft (T-059,
  D-051): their chunk hashes will no longer match. They stay in the save but no longer show.
- **Pruning needs a storage that lists its keys.** localStorage does; another storage without `key()`, `length` and
  `removeItem()` skips it silently.
- **Touch has no hand yet** (TD-041, T-064), so a touch player has nothing to save here.
