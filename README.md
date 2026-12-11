# Tale of Feiliheim

The pixel-art adventure from Yones Feili's portfolio ("Adventure Mode"), as a standalone game.
You wake in the kingdom of Feilheim, walk its town, descend into the optional Hollow Crypt
and pass through the golden memory into Realm II, Aurelheim.

The art is painted by TypeScript scripts, the sound is synthesised with WebAudio, and the game
runs on a plain Canvas.

## Run it

Tested with Node 24. The art scripts and tests run TypeScript directly, which needs a recent Node.

```sh
npm install
npm run dev       # paints the art, then serves the game at http://localhost:5173
npm run build     # paints the art, then builds the game into dist/
npm run preview   # serves dist/ to check the build
npm test          # combat, physics and level tests
npm run check     # type check
npm run art       # repaints public/art/*.png and src/generated/*.ts only
```

`dist/` uses relative paths, so it runs from any folder or host path (a static server is
needed, because browsers do not run module scripts from `file://`).

## Where things are

| Path | What it is |
| --- | --- |
| `index.html`, `src/main.ts` | The page: title screen, the stage the game mounts into, achievement toasts |
| `src/game/` | The game: engine, world, combat, HUD and panels, and `aurelheim/` (Realm II, loaded lazily) |
| `src/game/game.css` | The game's own styles |
| `src/styles/` | Fonts, design tokens, and the portfolio styles the game uses (buttons, frames, toasts) |
| `src/scripts/` | Procedural sound effects, achievements, settings storage |
| `src/content/` | The text the world is built from: profile, projects (quests), journey, skills, arsenal, achievements |
| `scripts/build-art.ts`, `scripts/art/` | The pixel-art painters. Their output goes to `public/art/` and `src/generated/` |
| `public/assets/` | Images the in-game panels show (portrait, project pictures, logos) and the CV |
| `tests/` | Node tests for combat, physics and the levels |

In development, `window.__game` gives the running game for debugging (stripped from builds).

## Differences from the portfolio version

Taken from the portfolio repository (`YonesF/Portfolio`, branch `redesign-dark-fantasy`, commit `e6b192b`).
The game code is unchanged except for what only made sense inside the website:

- A title screen with a main menu (Continue, New game, Settings, Credits) replaces the website. Return to title in the pause menu (`Esc` or `Menu`) and the map's button now lead back to the title screen.
- The panels' "Open in portfolio" buttons open that section of the live portfolio
  (https://yonesf.github.io/Portfolio/) in a new tab instead of scrolling the page behind the game.
- The art build paints only the game's art (no favicons from the photo, share image or website art),
  so it no longer needs `sharp`. The game art comes out byte-identical to the portfolio's.
- Vite replaces Astro as the build tool.
