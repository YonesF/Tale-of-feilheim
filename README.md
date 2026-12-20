# Tale of Feiliheim

My cool 2D pixel dark fantasy mmo RPG roguelike gameplay

The pixel-art adventure from Yones Feili's portfolio ("Adventure Mode"), as a standalone game.
You wake in the kingdom of Feilheim, walk its town and descend into the Hollow Crypt. From there the way
leads through Vesperfen (Realm II) and Stjernheim (Realm III) into the golden memory of Aurelheim (Realm IV).

The art is painted by TypeScript scripts, the sound is synthesised with WebAudio, and the game
runs on a plain Canvas.

## Run it

Tested with Node 24. The art scripts and tests run TypeScript directly, which needs a recent Node.

```sh
npm install
npm run dev       # paints the art, then serves the game at http://localhost:5173
npm run build     # build dist/ and refresh the local Windows game if present
npm run desktop   # package the Windows game with the app closed
npm run desktop:archive  # make and smoke-test a clean zip while the app is open
npm run preview   # serves dist/ to check the build
npm test          # combat, physics and level tests
npm run check     # type check
npm run art       # repaints public/art/*.png and src/generated/*.ts only
```

`dist/` uses relative paths, so it runs from any folder or host path (a static server is
needed, because browsers do not run module scripts from `file://`).

## Windows downloads

[Download the latest Windows ZIP](https://github.com/YonesF/YonesF-Tale-of-feilheim-releases/releases/latest)
and extract it before playing. From 0.1.5 the original shortcut installs signed
game and Electron updates on launch. Players on earlier versions need the ZIP
once to enable runtime upgrades. Pushes to `main` automatically build, test,
sign and publish a new Windows release. [Publishing instructions](docs/features/T-130-desktop-game.md#signed-game-updates-t-133).

## Local Windows updates

Both editions use this project. On Windows, `npm run dev` refreshes the local
desktop game at startup and after game source edits. `npm run build` also
refreshes it. Relaunch the app to load changes. See the
[desktop workflow](docs/features/T-130-desktop-game.md#shared-source-and-local-refresh-t-132).

## Where things are

| Path | What it is |
| --- | --- |
| `index.html`, `src/main.ts` | The page: title screen, the stage the game mounts into, achievement toasts |
| `src/game/` | The game: engine, world, combat, HUD and panels, and `aurelheim/` (Realm IV, loaded lazily) |
| `src/game/game.css` | The game's own styles |
| `src/styles/` | Fonts, design tokens, and the portfolio styles the game uses (buttons, frames, toasts) |
| `src/scripts/` | Procedural sound effects, achievements, settings storage |
| `src/content/` | The text the world is built from: profile, projects (quests), journey, skills, arsenal, achievements |
| `scripts/build-art.ts`, `scripts/art/` | The pixel-art painters. Their output goes to `public/art/` and `src/generated/` |
| `scripts/bake-*.mjs` | Rebuild the combat effect sheets in `src/game/world/`, by hand, with the PixelFX checkout pinned in `skills-lock.json` at `../pixelfx`. Normal builds use the committed images |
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
