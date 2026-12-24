# Asset management

The [keeper sheet](../features/T-137-keeper-roads.md) combines four animated foes and their five strikes. Run `node scripts/bake-keepers.mjs` from the project root; since T-173 it needs nothing else. The checked-in PNG is sufficient for game builds.

The [Far Road sheets](../features/T-138-far-road.md#how-it-is-built) are `world/horrors.png` (`node scripts/bake-horrors.mjs`, needs the sibling PixelFX checkout) and `world/far-road.png` (`node scripts/bake-far-road.mjs`, needs nothing else). Both are painted in code; run the scripts by hand after changing them, as `npm run art` does not.

For player abilities, use the [original PixelFX workflow](../features/T-093-skill-casts.md#art-workflow).
All new player skill effects are authored from scratch with PixelFX core and baked offline.

Single source of truth for where assets live, how they are named and generated, and their licences and provenance.
The visual rules are in [ART_DIRECTION.md](ART_DIRECTION.md).

## Vesperfen combat effects

[IMPLEMENTED] T-087. The project skill and `skills-lock.json` pin patch-gg/pixelfx at
`5294518ce7c72e48b6100a744596e0acf57f2826`. For a rebake, place that checkout beside the project
as `../pixelfx`, then run `node scripts/bake-vesper-fx.mjs` from the game root. This regenerates
`src/game/world/vesper-fx.png` and `public/licenses/pixelfx.txt` (MIT, Patch and Hugo Duprez).
The 1536 × 560 atlas contains sixteen 96 × 112 cells per row. Water Orb, Spin Slash, Holy Pillar,
Splash and Wave Crash use custom palettes, source crops and timed samples. Normal builds bundle
the checked-in image with Vite. Combat time drives playback, and gameplay boxes stay in Singer.
No live simulation dependency. All five source effects passed the upstream checker.

## Stjernheim combat effects

[IMPLEMENTED] T-111. `node scripts/bake-stjernheim-fx.mjs` writes the 27 effects of `src/game/world/stjernheim-fx.png`
(about 885 kB) from the same pinned checkout. They are original drawings on PixelFX's core painter, with no stock
effect used. Their frames are in `src/game/data/star-fx.ts`. The realm's other sheets (`public/art/stjernheim-*.png`,
`sorenna.png`) come from `npm run art`.

## Hollow Crypt combat effects

[IMPLEMENTED] T-136. `node scripts/bake-crypt-fx.mjs` writes the 19 original effects of `src/game/world/crypt-fx.png`
(2464 × 1356, about 871 kB) from the same pinned PixelFX core painter (`../pixelfx`), with no stock catalogue effect
used. Their frame dimensions and anchors live in `src/game/data/crypt-fx.ts` and are drawn by `src/game/world/crypt-art.ts`.
The expanded bestiary sprite sheet `public/art/crypt-foes.png` (1936 × 192, 3 rows × 22 frames at 88 × 64 since T-173) is painted by
`scripts/art/crypt-foes.ts` via `npm run art` without moving any frame in `public/art/atlas.png`.

## Inventory `[IMPLEMENTED]` (2026-12-07)

| Location | Content | Made by | Edit by hand? |
| --- | --- | --- | --- |
| `public/art/` | Atlases (`atlas.png`, `aurelheim-atlas.png`), parallax layers (`sky`, `far`, `far-lights`, `mid`, `fog`, `aurelheim-sky`, `aurelheim-far`, `aurelheim-mid`, `aurelheim-palace`), `bonfire.png`, `items.png`, `frame-stone.png`, `frame-gold.png`, `shrine-*.png` and `socket-*.png` (T-078), `title.png`, `wordmark.png`, `wordmark-small.png` and `menu-*.png` (the title, T-167), `vesper.png` (T-085), `realm-*.png` (the HUD, T-097, T-105), `compass.png` (T-106), `chapel.png` (T-098), `inv-*.png` (T-101), `armor.png` (T-107), `stjernheim-*.png` and `sorenna.png` (T-111), `crypt-foes.png` (T-136) | `npm run art` | No |
| `src/generated/` | `art.ts`, `atlas.ts`, `aurelheim-atlas.ts`, `ui-icons.ts`: frame rectangles, URLs with `?v=<hash>`, the icon sprite | `npm run art` | No |
| `public/favicon.svg` | Favicon | `npm run art` | No |
| `src/game/world/*.png` (5 sheets) | Baked effects: `vesper-fx.png` (T-087), `skill-casts.png` (T-093, T-094), `rites.png` (T-109), `stjernheim-fx.png` (T-111), and `crypt-fx.png` (T-136). Vite bundles them | `scripts/bake-*.mjs`, run by hand with the PixelFX checkout at `../pixelfx`; `npm run art` does not rebuild them | No |
| `public/art/item-icons.png`, `item-icons-large.png`, `item-icons-world.png` and `src/generated/item-icons.ts` (T-065, remade in T-175) | Every catalogue item's icon at 24, 48 and 16 cells, 32 columns, cell i is `CATALOGUE[i]` (`src/game/data/catalogue.ts`); indexed PNGs of at most 256 colours, 338 KB in all. `ITEM_ICONS` holds their URLs and sizes and `catalogue`, a hash of the ids and templates they were painted for | `npm run art`, from `scripts/art/icons/` | No |
| `public/art/signs.png`, `signs-small.png` and `src/generated/signs.ts` (T-175) | The [other icons](../features/T-175-the-reliquary-second-pass.md#2-icons), at 24 and 16 cells, 35 KB; `SIGNS.keys` names the cells. `items.png` is still built but no longer shown | `npm run art`, from `scripts/art/icons/signs.ts` | No |
| `scripts/art/` | **The art sources:** painters and palettes | People | Yes |
| `src/styles/fonts/` (7 woff2) | Jersey 10; Pixel Operator 400 and 700; Alegreya Sans 400, 400 italic and 700 (third parties); Oathstone (T-174), this project's own | Third parties; Oathstone by `scripts/art/typeface.ts` | Only Oathstone, by `npm run art` |
| `src/game/world/boons.png` and `scripts/art/card-cast.png` (T-175) | The Colosseum's cards and the foes on them | `node scripts/film-cast.ts` with the dev server running, then `node scripts/bake-cards.mjs` | No: run both when a foe is redrawn |
| `src/generated/kit/` (PNGs) and `src/generated/kit.css` (T-174) | The interface's frames, buttons, slots, bars and keys, 44 KB in all since T-175, built into the bundle | `scripts/art/ui-kit.ts` | Yes |
| `public/licenses/` (5 text files) | `README.txt` (each font's files, version, copyright, licence and source) and the licence texts: `ofl-alegreya-sans.txt`, `ofl-jersey-10.txt`, `cc0-pixel-operator.txt`, and `pixelfx.txt`. Vite copies the folder into every build as `dist/licenses/` | Third parties' texts; `README.txt` by people | Only with the fonts (`tests/licenses.test.ts`) |
| `src/film/` (4 files, added 2026-12-13, T-082; the real film since 2026-12-14) | The opening film, *The Fall of the Golden Crown*: `opening.webm` (VP9 and Opus, the first choice, 24,774,383 bytes) and `opening.mp4` (H.264 and AAC, the fallback, 41,713,809 bytes), both 1920 × 1080 at 24 fps, 94.6 s, with no burned-in captions; `opening-poster.jpg` (1280 px wide, the text mode's backdrop, 149,544 bytes); `opening.en.vtt` (1,570 bytes; the captions the game draws as HTML; the title line `l02:title` shows only in the text mode). Vite hashes the media into the build and inlines the VTT in the bundle | `cinematics/fall-of-the-golden-crown/build.sh` | No |
| `cinematics/fall-of-the-golden-crown/` (added 2026-12-13, T-082) | **The film's source:** its AI-generated paintings (`plates/0.png` to `5.png`), 14 four-pose character sheets (`plates/acting/`) and the files `tools/acting.py` bakes from them (`plates/motion/`, never edited by hand), about 95 MB in all; the page that animates them (`src/`), the narration script (`voice/lines.json`) and recording (`voice/Algenib.flac`), the score and the mix (`audio/`), the treatment, the style (`style/`), the fonts the picture uses (`fonts/`), the production notes and QA report (`PRODUCTION.md`, `QA.md`) and the credits (`CREDITS`). `build.sh` reads `subtitles_en.vtt` and also writes the film with burned-in captions and its poster here, and its working files in `out/`; the film's MP4 masters and `out/` are not kept in git (`.gitignore`) | People, with the Lemo-Opuscar library | Yes, then `sh build.sh` |
| `public/assets/` (19 files) | **Portfolio heritage:** the developer's portrait (`yones.webp`) and CV (`Yones-Feili-CV.pdf`), 7 company and university logos (`logos/`), 10 project screenshots | The owner and third parties | — |

What the bosses throw is `public/art/arms.png` with `src/generated/arms.ts` (T-173), from `npm run art`. The effect sheets
share the brush in `scripts/lib/heat.ts`; `scripts/lib/spell.mjs` lends it to the ones baked with PixelFX.

The game's own sounds have no files: they are synthesised ([AUDIO_DIRECTION.md](AUDIO_DIRECTION.md)). The one soundtrack
on file is the opening film's, inside `src/film/opening.webm` and `opening.mp4` (T-082).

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
   `node scripts/art/icons/preview.ts <out.png>` (a contact sheet). A new item gets its icon from its entry in the catalogue (template, ramps, grade); the sheet follows the
   catalogue's order, so no frame table changes, and `tests/item-icons.test.ts` fails until `npm run art` has been run.
4. Hand-made PNG sheets are not part of the pipeline yet (Q-012).

## Licences and provenance

| Asset | Licence or right | Status | Action |
| --- | --- | --- | --- |
| Code-painted art and sounds | Made in this project | `[IMPLEMENTED]` | The project's proprietary `LICENSE` applies (D-024) |
| Jersey 10 1.001 (`jersey-10-400.woff2`) | SIL Open Font License 1.1, no Reserved Font Name. Copyright 2023 The Soft Type Project Authors (`github.com/scfried/soft-type-jersey`). Source: the Latin subset in `@fontsource/jersey-10` 5.3.0, unchanged (2026-12-10) | `[IMPLEMENTED]` (T-020) | `public/licenses/ofl-jersey-10.txt` ships with builds; list it in the credits (M8) |
| Oathstone (`oathstone.woff2`, 4 KB, T-174) | Made in this project: drawn as cells in `scripts/art/typeface.ts`, after no other font (2026-12-23) | `[IMPLEMENTED]` | The project's `LICENSE`; named in `public/licenses/README.txt` |
| Alegreya Sans 2.004 (`alegreya-sans-400.woff2`, `-400-italic`, `-700`) | SIL Open Font License 1.1, no Reserved Font Name. Copyright 2013 The Alegreya Sans Project Authors (`github.com/huertatipografica/Alegreya-Sans`). Source: the Latin subsets in `@fontsource/alegreya-sans` 5.3.0, unchanged (2026-12-10) | `[IMPLEMENTED]` (T-020) | `public/licenses/ofl-alegreya-sans.txt` ships with builds; list it in the credits (M8) |
| Pixel Operator 2018.10.04-1 (`pixel-operator-400.woff2`, `-700`) | Creative Commons Zero 1.0 (public domain dedication; no attribution required), by Jayvee Enaguas (HarvettFox96), `notabug.org/HarvettFox96/ttf-pixeloperator`. Source: Latin subsets of that release; who made the subsets is not recorded (2026-12-10) | `[IMPLEMENTED]` (T-020) | `public/licenses/cc0-pixel-operator.txt` ships with builds; credit the author anyway (M8) |
| The opening film (`src/film/`) | Made in this project: the owner's story and narration script; the score, sound effects, animation and effects made in `cinematics/fall-of-the-golden-crown/` with the Lemo-Opuscar library, whose films belong to their makers (D-060, 2026-12-13) | `[IMPLEMENTED]` (T-082) | The project's `LICENSE` applies; the works by others inside it are the next four rows |
| The film's pictures (the painted edition) | **AI-generated illustrations** made for this film with OpenAI image generation: the paintings and character poses in `plates/`. `tools/acting.py` makes the in-betweens, and code adds camera moves, lighting and effects (2026-12-14) | `[IMPLEMENTED]` (T-082) | Credited. Disclose them in Steam's content survey. Which terms cover the images is not recorded `[VALIDATE]` |
| The film's narration | **AI-generated speech**: Google Gemini 3.8 Flash TTS, prebuilt voice Algenib, with the project's own performance direction (`voice/gemini.py`), under the Google Gemini API terms. `voice/conform.py` cuts the recording to the picture. The game ships the speech only. It replaced the Kokoro-82M narration on 2026-12-14 | `[IMPLEMENTED]` (T-082) | Credited on the credits screen and in `public/licenses/README.txt`. Steam's content survey asks about pre-generated AI content: disclose the narration (D-060) `[VALIDATE]` |
| The film's score samples | VS Chamber Orchestra: Community Edition (Versilian Studios; its pipe organ by Ivy Audio) and the Versilian Community Sample Library (Versilian Studios), `github.com/sgossner/VSCO-2-CE` and `github.com/sgossner/VCSL`: Creative Commons Zero 1.0. The folders used are listed in `cinematics/fall-of-the-golden-crown/audio/README.md` (2026-12-13) | `[IMPLEMENTED]` (T-082) | No attribution required; credited anyway |
| The film's title type, IM FELL English (Roman, Italic) | SIL Open Font License 1.1, by Igino Marini (`iginomarini.com`), via Google Fonts. It is drawn into the picture only: no font file ships with the game (2026-12-13) | `[IMPLEMENTED]` (T-082) | Credited; the font files and their licence stay in `cinematics/fall-of-the-golden-crown/fonts/` |
| The film's production source: the engine files adapted from Lemo-Opuscar (`src/cel.js`, `fx.js`, `post.js`, `layer.js`, `kit/aldric.js`) and the style guide (`style/STYLE.md`) | The engine files: MIT, © 2026 Lemomo (LemoLab), the notice in `src/LICENSE-lemo-opuscar.txt`. The style guide: adapted from the library's `styles/cel-anime-80s/STYLE.md` (CC BY-NC 4.0) under its extra permission to adapt it for one's own films and keep it in the film's project files (2026-12-13) | `[IMPLEMENTED]` (T-082) | Neither ships with the game. `style/STYLE.md` stays in the project's files: it may not be shared or sold beyond them |
| PixelFX, by Patch and Hugo Duprez (`github.com/patch-gg/pixelfx`, commit `5294518`) | MIT, © 2026 Patch and © 2026 Hugo Duprez. Five of its effects are adapted in `vesper-fx.png`; the other three sheets are original drawings made with its core painter. Its agent skill is kept in `.agents/skills/pixelfx/` and pinned in `skills-lock.json` (2026-12-14) | `[IMPLEMENTED]` (T-087) | `public/licenses/pixelfx.txt` ships with builds. No PixelFX code ships with the game |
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
