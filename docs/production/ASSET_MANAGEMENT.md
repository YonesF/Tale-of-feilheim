# Asset management

Single source of truth for where assets live, how they are named and generated, and their licences and provenance.
The visual rules are in [ART_DIRECTION.md](ART_DIRECTION.md).

## Inventory `[IMPLEMENTED]` (2026-12-07)

| Location | Content | Made by | Edit by hand? |
| --- | --- | --- | --- |
| `public/art/` (15 PNGs) | Atlases (`atlas.png`, `aurelheim-atlas.png`), parallax layers (`sky`, `far`, `far-lights`, `mid`, `fog`, `aurelheim-sky`, `aurelheim-far`, `aurelheim-mid`, `aurelheim-palace`), `bonfire.png`, `items.png`, `frame-stone.png`, `frame-gold.png` | `npm run art` | No |
| `src/generated/` | `art.ts`, `atlas.ts`, `aurelheim-atlas.ts`, `ui-icons.ts`: frame rectangles, URLs with `?v=<hash>`, the icon sprite | `npm run art` | No |
| `public/favicon.svg` | Favicon | `npm run art` | No |
| `public/art/item-icons.png`, `src/generated/item-icons.ts` (added 2026-12-12, T-065) | Every catalogue item's 16 × 16 icon: 512 × 272, 32 columns, cell i is `CATALOGUE[i]` (`src/game/data/catalogue.ts`); an indexed PNG (colour type 3) of at most 256 colours, 31 KB. `ITEM_ICONS` holds its URL, size, `cell` 16, `cols` 32, `count` 530 and `catalogue`, a hash of the ids and templates it was painted for | `npm run art`, from `scripts/art/icons/` | No |
| `scripts/art/` | **The art sources:** painters and palettes | People | Yes |
| `src/styles/fonts/` (6 woff2) | Jersey 10; Pixel Operator 400 and 700; Alegreya Sans 400, 400 italic and 700 | Third parties | No |
| `public/licenses/` (4 text files) | `README.txt` (each font's files, version, copyright, licence and source) and the licence texts: `ofl-alegreya-sans.txt`, `ofl-jersey-10.txt`, `cc0-pixel-operator.txt`. Vite copies the folder into every build as `dist/licenses/` | Third parties' texts; `README.txt` by people | Only with the fonts (`tests/licenses.test.ts`) |
| `public/assets/` (19 files) | **Portfolio heritage:** the developer's portrait (`yones.webp`) and CV (`Yones-Feili-CV.pdf`), 7 company and university logos (`logos/`), 10 project screenshots | The owner and third parties | — |

There are no audio files: all sound is synthesised ([AUDIO_DIRECTION.md](AUDIO_DIRECTION.md)).

## Conventions `[IMPLEMENTED]`

- **Atlas frame keys:** `group.name`, plus a frame index for animations and variants: `facade.library`,
  `hero.walk.3`, `skel.walk.3`, `prop.shrine.0`. Aurelheim's frames carry the `au.` prefix (`au.shrine.0`).
- **File names:** kebab-case (`aurelheim-far.png`, `frame-gold.png`).
- **Cache busting:** generated URLs carry a content hash (`./art/atlas.png?v=…`), so an updated PNG is never served
  stale.
- **Determinism:** the same painter code always produces the same PNG bytes. A changed PNG in a diff means the art
  really changed.

## Adding or changing art

1. Change the painter in `scripts/art/`, using the palette (R-V2) and the scale rules (ART_DIRECTION).
2. Run `npm run art`, then `npm test`; the hit-box tests read the atlas.
3. Check the result enlarged with `node scripts/preview-art.ts`. For item icons, use
   `node scripts/art/icons/preview.ts <out-dir> [group ... | items]` (contact sheets at 4× on a dark and a light
   ground). A new item gets its icon from its entry in the catalogue (template, ramps, grade); the sheet follows the
   catalogue's order, so no frame table changes, and `tests/item-icons.test.ts` fails until `npm run art` has been run.
4. Hand-made PNG sheets are not part of the pipeline yet (Q-012).

## Licences and provenance

| Asset | Licence or right | Status | Action |
| --- | --- | --- | --- |
| Code-painted art and sounds | Made in this project | `[IMPLEMENTED]` | The project's proprietary `LICENSE` applies (D-024) |
| Jersey 10 1.001 (`jersey-10-400.woff2`) | SIL Open Font License 1.1, no Reserved Font Name. Copyright 2023 The Soft Type Project Authors (`github.com/scfried/soft-type-jersey`). Source: the Latin subset in `@fontsource/jersey-10` 5.3.0, unchanged (2026-12-10) | `[IMPLEMENTED]` (T-020) | `public/licenses/ofl-jersey-10.txt` ships with builds; list it in the credits (M8) |
| Alegreya Sans 2.004 (`alegreya-sans-400.woff2`, `-400-italic`, `-700`) | SIL Open Font License 1.1, no Reserved Font Name. Copyright 2013 The Alegreya Sans Project Authors (`github.com/huertatipografica/Alegreya-Sans`). Source: the Latin subsets in `@fontsource/alegreya-sans` 5.3.0, unchanged (2026-12-10) | `[IMPLEMENTED]` (T-020) | `public/licenses/ofl-alegreya-sans.txt` ships with builds; list it in the credits (M8) |
| Pixel Operator 2018.10.04-1 (`pixel-operator-400.woff2`, `-700`) | Creative Commons Zero 1.0 (public domain dedication; no attribution required), by Jayvee Enaguas (HarvettFox96), `notabug.org/HarvettFox96/ttf-pixeloperator`. Source: Latin subsets of that release; who made the subsets is not recorded (2026-12-10) | `[IMPLEMENTED]` (T-020) | `public/licenses/cc0-pixel-operator.txt` ships with builds; credit the author anyway (M8) |
| Logos (Google, Microsoft, Shell, Kartverket, UiA, Pizzabakeren, Tangen) | Third-party trademarks | **Blocks release** | Remove from the commercial build (Q-002) |
| Portrait, CV | The owner's personal data | **Owner's decision** | Q-002. The recommendation is to keep them out of the commercial build |
| Project screenshots | Owner or client work `[VALIDATE]` | **Owner's decision** | Q-002 |
| The code in the portfolio repository | That repository holds an Apache-2.0 `LICENSE` file | `[VALIDATE]` | This standalone project has a proprietary `LICENSE` (D-024); `[VALIDATE]` whether the portfolio repository is public and what its Apache-2.0 licence covers |

## Rules `[PROPOSED]`

- **No asset without provenance.** Every third-party asset gets a row in the table above (source, licence, date,
  where it is used) before it is committed. Generated and hand-made assets of this project need no row.
- **Licence texts ship with the game,** in `public/licenses/` (copied into every build as `licenses/`, T-020) and on
  the credits screen (M8). A new or changed font needs its row above, its block in `public/licenses/README.txt` and
  its licence text; `tests/licenses.test.ts` reads each font's embedded licence and fails until all three match.
- **No third-party trademarks or personal data** in commercial builds.
- **Generated outputs stay committed** (as today), so builds and tests do not depend on running the painters first,
  and so art diffs can be reviewed.
