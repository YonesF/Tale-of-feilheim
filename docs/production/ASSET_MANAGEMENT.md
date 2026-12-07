# Asset management

Single source of truth for where assets live, how they are named and generated, and their licences and provenance.
The visual rules are in [ART_DIRECTION.md](ART_DIRECTION.md).

## Inventory `[IMPLEMENTED]` (2026-12-07)

| Location | Content | Made by | Edit by hand? |
| --- | --- | --- | --- |
| `public/art/` (15 PNGs) | Atlases (`atlas.png`, `aurelheim-atlas.png`), parallax layers (`sky`, `far`, `far-lights`, `mid`, `fog`, `aurelheim-sky`, `aurelheim-far`, `aurelheim-mid`, `aurelheim-palace`), `bonfire.png`, `items.png`, `frame-stone.png`, `frame-gold.png` | `npm run art` | No |
| `src/generated/` | `art.ts`, `atlas.ts`, `aurelheim-atlas.ts`, `ui-icons.ts`: frame rectangles, URLs with `?v=<hash>`, the icon sprite | `npm run art` | No |
| `public/favicon.svg` | Favicon | `npm run art` | No |
| `scripts/art/` | **The art sources:** painters and palettes | People | Yes |
| `src/styles/fonts/` (6 woff2) | Jersey 10; Pixel Operator 400 and 700; Alegreya Sans 400, 400 italic and 700 | Third parties | No |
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
3. Check the result enlarged with `node scripts/preview-art.ts`.
4. Hand-made PNG sheets are not part of the pipeline yet (Q-012).

## Licences and provenance

| Asset | Licence or right | Status | Action |
| --- | --- | --- | --- |
| Code-painted art and sounds | Made in this project | `[IMPLEMENTED]` | The project's proprietary `LICENSE` applies (D-024) |
| Jersey 10 | Commonly distributed under the SIL Open Font License 1.1 | `[VALIDATE]` | Confirm the source and licence; ship the licence text with builds and list it in the credits |
| Alegreya Sans | Commonly distributed under the SIL Open Font License 1.1 | `[VALIDATE]` | Same |
| Pixel Operator | Licence not recorded in this repository | `[VALIDATE]` | Find the original source and licence before any release |
| Logos (Google, Microsoft, Shell, Kartverket, UiA, Pizzabakeren, Tangen) | Third-party trademarks | **Blocks release** | Remove from the commercial build (Q-002) |
| Portrait, CV | The owner's personal data | **Owner's decision** | Q-002. The recommendation is to keep them out of the commercial build |
| Project screenshots | Owner or client work `[VALIDATE]` | **Owner's decision** | Q-002 |
| The code in the portfolio repository | That repository holds an Apache-2.0 `LICENSE` file | `[VALIDATE]` | This standalone project has a proprietary `LICENSE` (D-024); `[VALIDATE]` whether the portfolio repository is public and what its Apache-2.0 licence covers |

## Rules `[PROPOSED]`

- **No asset without provenance.** Every third-party asset gets a row in the table above (source, licence, date,
  where it is used) before it is committed. Generated and hand-made assets of this project need no row.
- **Licence texts ship with the game,** in a `licenses/` folder in builds and on the credits screen (M8).
- **No third-party trademarks or personal data** in commercial builds.
- **Generated outputs stay committed** (as today), so builds and tests do not depend on running the painters first,
  and so art diffs can be reviewed.
