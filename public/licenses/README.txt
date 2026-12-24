Third-party licences in Tale of Feiliheim
=========================================

The project's LICENSE covers the original game content. The fonts, opening film components and Vesperfen
effects listed below include third-party work. Their licence texts are in this folder, which ships with every build as licenses/.

Vesperfen combat effects (vesper-fx.png)
  Adapted from pixelfx by Patch and Hugo Duprez, https://github.com/patch-gg/pixelfx
  Licence: MIT, see pixelfx.txt
  Water Orb, Spin Slash, Holy Pillar, Splash and Wave Crash. Custom ramps, light, crops and timing.

Alegreya Sans (Regular, Italic, Bold), version 2.004
  Copyright 2013 The Alegreya Sans Project Authors (https://github.com/huertatipografica/Alegreya-Sans)
  Licence: SIL Open Font License 1.1, see ofl-alegreya-sans.txt
  Files: alegreya-sans-400.woff2, alegreya-sans-400-italic.woff2, alegreya-sans-700.woff2
  Source: the Latin subsets in Fontsource's @fontsource/alegreya-sans 5.3.0, unchanged

Jersey 10 (Regular), version 1.001
  Copyright 2023 The Soft Type Project Authors (https://github.com/scfried/soft-type-jersey)
  Licence: SIL Open Font License 1.1, see ofl-jersey-10.txt
  Files: jersey-10-400.woff2
  Source: the Latin subset in Fontsource's @fontsource/jersey-10 5.3.0, unchanged

Pixel Operator (Regular, Bold), version 2018.10.04-1
  By Jayvee Enaguas (HarvettFox96), https://notabug.org/HarvettFox96/ttf-pixeloperator
  Licence: Creative Commons Zero (CC0) 1.0 Universal, see cc0-pixel-operator.txt (no attribution is required)
  Files: pixel-operator-400.woff2, pixel-operator-700.woff2
  Source: Latin subsets of the 2018.10.04-1 release; who made the subsets is not recorded

Oathstone (Regular)
  Made in this project: every letter is drawn as pixels in scripts/art/typeface.ts and built by npm run art
  Licence: the project's own LICENSE, as the rest of the game
  Files: oathstone.woff2

The opening film, "The Fall of the Golden Crown" (src/film/: opening.webm, opening.mp4, opening-poster.jpg)
  Made in this project (story, score, animation and sound effects) with the Lemo-Opuscar library
  (https://github.com/lemomo-ai/lemo-opuscar, MIT License; none of its code ships with the game). Works by others in it:
  Pictures: AI-generated illustrations by OpenAI image generation, made for this film; camera moves, effects and
    lettering are made in this project
  Narration: an AI-generated voice made with Gemini 3.8 Flash TTS by Google (prebuilt voice Algenib)
    Licence: Google Gemini API terms (the game ships only the speech made with it)
  Score samples: VSCO 2 CE and VCSL by Versilian Studios (VS Chamber Orchestra: Community Edition, its pipe organ by
    Ivy Audio; the Versilian Community Sample Library), https://github.com/sgossner/VSCO-2-CE and
    https://github.com/sgossner/VCSL
    Licence: Creative Commons Zero (CC0) 1.0 (no attribution is required)
  Title type: IM FELL English by Igino Marini (https://www.iginomarini.com), drawn into the picture; no font file ships
    Licence: SIL Open Font License 1.1
