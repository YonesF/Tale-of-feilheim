# T-130 · The desktop game (Windows)

Status: `[IMPLEMENTED]` 2026-12-15 as a first version to try, not released · Decision:
[D-110](../DECISION_LOG.md#d-110-the-desktop-game-and-the-packaging-trial-owner-2026-12-15), the report on D-013's trial ·
Owner's request, 2026-12-15: a version of the game people can download, with Steam in mind. They approved building it
in a separate copy of the project, Electron 45 from its official releases, and taking the packaging trial before M3.

## What it is

- **A folder with `Tale of Feiliheim.exe`, in a zip.** The player unpacks it and starts the program. Nothing is
  installed and nothing is downloaded.
- **One game, two editions.** The same source makes the website and the desktop game. The desktop build swaps the
  portfolio for neutral words and adds what a window needs. A page in a browser behaves as before, but for one fault
  mended in both: New game could delete the copy of the old journey it had just made, when three older copies had
  later dates in their names (`pruneBackups()`).
- **What a window needs:** Quit on the title and Quit to desktop in the pause menu, real fullscreen (Settings, F11,
  Alt+Enter), and a window that remembers its size, place and mode.
- **Another program in front:** the game pauses and falls silent, also when the player left while it was loading. It
  hears no gamepad there, and the click that brings it back presses nothing but Resume.
- **Saves are files** in `%APPDATA%\Tale of Feiliheim\saves`, outside the game's folder, so a new version finds them.
- **Offline play.** The browser stays offline. The Windows launcher checks GitHub for updates.

## What stays out of the package

The portfolio: the CV, the portrait, phone number and email addresses, the project screenshots, the seven company
and university logos and every text about the owner's work. The maker's name is in the credits, the README, the file's
details and the copyright line.

- `vite.desktop.config.ts` swaps four modules for those in `src/desktop/` and leaves `public/assets/` behind. The build
  stops if anything else of `src/content/` finds a way in, through a web worker as well. It also cuts LinkedIn's icon
  and the names of the owner's tools out of two generated files.
- `src/desktop/town.ts` holds **stand-in words** for the signs, books, chests and people of the town, and
  `panels.ts`, `journey.ts` and `skills.ts` the panels behind them. They keep every id, so a save fits both editions.
  The words are for the owner to replace (Q-017, D-045).
- `scripts/lib/private-details.ts` then searches everything added to Electron's files for some 250 texts of the
  portfolio, the names in them in any spelling of capitals, the phone number with or without spaces, the portfolio's
  files, email addresses and the builder's own folder names. One find stops the build before there is a zip.
- Only the built game is packed. The film's source, with its key file, is never read.

## How it works

| File | What it does |
| --- | --- |
| `desktop/main.cjs` | The window and the program's life: saves opened before the page, one game at a time, fullscreen, the window's size and place, leaving, a fresh start after a crash or a lost graphics card, warnings when a save will not write |
| `desktop/preload.cjs` | The bridge, `window.feilheim`: the saved texts and six calls, nothing else. The page runs sandboxed, without Node |
| `desktop/store.cjs` | The save files: one per `yf:` key, written beside the old one and then put in its place, with a `.bak` |
| `desktop/serve.cjs` | `game://app/`: the game's files and nothing else, with a strict content policy and parts of the film on request |
| `desktop/log.cjs` | `logs\game.log`: starts, ends, errors. No names of folders or people |
| `src/scripts/desktop.ts` | The page's side. In a browser `desktop` is `null`, and every use of it falls away |
| `scripts/desktop.ts` | `npm run desktop`: build, unpack Electron, dress the program, add the game, search it, zip it |
| `scripts/desktop-smoke.ts` | `npm run desktop:smoke`: plays the packaged game out of sight in nine steps |

- **Electron 45.7.0** (Chromium 156) comes from its official GitHub release and is checked against its published
  SHA-256 on every build. Four of its switches are off in the program file, so it cannot be run as plain Node, take
  `NODE_OPTIONS`, open a debugger or give local files extra rights.
- **No new package in `package.json`.** Electron is a zip that the build script unpacks.
- **Saves.** The page reads and writes through the same storage interface as in a browser. A new file is on the disk
  before the game goes on; a known one follows within moments. What the disk will not take stays in memory and is tried
  again until it does: the player is told after about a second and asked on leaving. A damaged file is kept aside and
  its `.bak` is read. If the saves cannot be opened the game asks and does not start a new journey. A first journey is
  written as it begins, before the film (on the website after it), so a game that has to start again finds it. A player
  who left during the film sees it when they press Continue.
- **A lost graphics card** (a new driver, or one that hung) takes everything with it that the game had painted ahead. The
  page saves, loads again and stands at its title with Continue.

## How to build it

```sh
npm run desktop        # release/Tale of Feiliheim/ and release/Tale-of-Feiliheim-<version>-windows.zip
npm run desktop:smoke  # plays it, unseen and unheard, in about 23 s
```

Windows only, with Node 24. The version number is in `desktop/package.json`. `release/` is not in git. Share the zip,
never the project folder.

## What was checked, on 2026-12-15

All of it on the development PC, Windows 11, with the sound off.

- `npm run check` is clean, `npm test` passes 650 of 650 (twice), `npm run smoke` 15 of 15 and `npm run measure` is an
  exact match, so the website's game plays as before.
- `npm run desktop:smoke`: 9 of 9, five times in a row on the final package. Once earlier that day Node itself ended
  (0xC0000409) as step 4 began; it did not happen again.
- [The window](../production/TESTING_AND_QA.md#the-desktop-games-window-by-hand) with real focus and fullscreen, by a
  throwaway script on a second, invisible Windows desktop.
- Every place the world map travels to, the Undercroft, the Wildlands and Aurelheim, entered in the packaged game: no
  error, no missing file.
- Speed, six rounds each in the packaged game and in headless Chrome with the same build: alike, 60 fps at the title and
  walking through the town (57 in two rounds, in both), with 0.9 to 1.5 ms of work a frame.
- The zip, unpacked by Explorer's own unzipper and by PowerShell, gives the files that were tested, byte for byte. It plays
  from a folder with spaces, `#`, `%` and Norwegian letters, for a user named the same way.
- 116 faults were put into the code one at a time, from a save that is not flushed to a pad that is heard behind another
  window, and the tests noticed every one. Two scripts wrote, refused, moved and removed saves at random, on a disk that
  failed thousands of times: nothing was lost.
- Fresh reviewers read the code and attacked the packaged game in three rounds, with 33, 7 and 2 findings. One was no
  fault; the other 41 are mended.

## Limits

- `[LIMITATION]` **Not signed.** Windows asks before the first start of a downloaded copy. Where Smart App Control is on,
  Windows 11 blocks the game and offers no way past it for a single program.
- `[LIMITATION]` 64-bit Windows 10 and 11 only, and only tried on this one PC.
- `[VALIDATE]` A real controller, the sound in the window, a second PC, Windows 10, a screen that really is scaled (125 to
  175 % were only simulated), several screens, a real virus scanner (only simulated), the Steam Deck.
- `[LIMITATION]` When the power fails in the instant between the two steps of a write, that one text is lost, about a second
  of play: the next start reads the `.bak`. When the graphics process is lost six times within minutes, Chromium ends the
  program.
- `[VALIDATE]` When Windows turns the screen off, the game should pause, because Chromium then takes the window for covered.
  Windows waits for keys and the mouse only, so this may also happen to someone who plays with a controller. Keeping the
  screen on during play is `[PROPOSED]`.
- `[LIMITATION]` Two achievements cannot be earned, Quest Giver and Quartermaster: the portfolio's board and tools give them.
  The game lists its achievements nowhere, so no player sees them missing. T-014 has three more of that kind.
- `[PROPOSED]` The hero can be caught below a step of one tile until he jumps, in both editions. After
  a step up, the feet can miss the ledge by a quarter of a pixel (`moveBody()` in `physics.ts`): walking on with the key
  held, about one start in six was caught. One more line cures it, and was tried: none of 4,324 starts was caught, and all
  tests and measurements stayed the same. It changes the website's game too, so it waits for the owner's word.
- `[PROPOSED]` The credits say that all pixel art was made in this project, on the website too. Five of Vesperfen's
  effects are adapted from PixelFX (MIT; its text ships). One line could name it; the sentence is the owner's.
- `[LIMITATION]` A journey begun in a browser stays there. The two editions read the same save, but nothing carries it over.
- It was built from `6cc5eed`. T-113 to T-118 were not committed yet and are not in it. A trial merge that day met three
  conflicts, all in `areas.ts`: the words of the Guild Hall and the smith.

## Shared source and local refresh (T-132)

This project now owns both builds. The earlier Windows trial and its packaging
code were brought into the main project along with T-113 through T-119.
The desktop edition still swaps out portfolio content and saves to files.

- Windows uses the existing sibling `Tale of Feiliheim Desktop/release` if
  present with the desktop project. Otherwise packages live in `release/`.
- `npm run dev` refreshes an existing local app at startup and after edits to
  source, desktop files, index, art generators or public licenses. Edits are
  batched. Generated art and its manifest are excluded to avoid recursive rebuilds.
- `npm run build` also refreshes the local app on success. A checkout without
  a Windows executable skips this step.
- Updates use a temporary production build and check privacy before copying.
  New hashed assets precede the entry page. Earlier chunks remain accessible
  to open games until a clean repack. Restart the application to use the update.
  Save directories and the running process are untouched.
- Use `npm run desktop` with the app closed for a clean package including
  the Electron runtime and Windows file metadata. `npm run desktop:archive`
  builds and tests an isolated package in `.archive` and writes the ZIP into
  the release directory. ZIPs contain a playable snapshot and, from 0.1.3, the updater below.

Cursor aiming uses the last drawn camera and the viewport-scaled pointer.
A two-pixel center zone keeps the previous side. Walking can oppose aim.
Attacks and skills take aim at the start of an action. Warding Bell can turn
during its hold. A directed dash follows movement. Gamepad use, touch,
leaving the canvas or losing focus clears mouse aim.

Verification included 657 unit tests, 15 browser smoke checks, an exact balance
match, nine packaged smoke checks and a mouse playtest moving right while
striking left. The dev watcher was exercised with a player source timestamp change.

## Signed game updates (T-133)

Since T-164 the game asks the public `YonesF/YonesF-Tale-of-feilheim-releases` repository (releases only, no source); builds from
0.1.3 up to the move ask `YonesF/Tale-of-feilheim`, where every release is published as well, for
`releases/latest/download/feilheim-update.json` on each normal launch.
The main process gives the check 4.5 seconds and a new download two minutes.
Unattended smoke runs use local files. The renderer remains offline.

The Ed25519 signature covers the format, version and ordered list of paths,
byte counts and SHA-256 digests. Only a newer three-part numeric version may
replace the current game. The launcher downloads the versioned binary, checks
each slice and stages it under the player's `updates` folder before renaming
the directory. It checks cached files on every launch and retains the previous
working copy. Offline, interrupted or invalid updates leave the last verified
game available. Saves and the bundled game are separate.

### Publish a game release

Push to `main`. The [Windows release workflow](../../.github/workflows/windows-release.yml)
queues builds and increments the latest release version in the runner checkout.
It skips commits already shipped. There is no version commit or tag push loop.
Each build runs the type checker, unit tests, package privacy check and packaged
smoke tests. The workflow signs the game and checks the SHA-256 digest of every
uploaded asset before promoting the draft. Failed builds leave the last stable
release in place. Retry from GitHub Actions or push a fix to main.

The `windows-release` environment restricts deployment to the main branch.
Only the signing step receives `FEILHEIM_SIGNING_KEY`, the base64-encoded
Ed25519 PEM stored as an environment secret. Keep the original private key
backed up outside Git. Treat write access to main as release authority.
The public key in `desktop/updates.json` must match existing players' copies.
For local verification, `npm run desktop:release` still reads the key from
`%LOCALAPPDATA%\FeiliheimPublisher\release.pem` and creates local files only.

### Windows runtime upgrades (T-135)

Players on 0.1.3 and 0.1.4 can receive renderer updates only. They need one
new ZIP to enable native updates. Starting with 0.1.5 the same signed manifest
also binds the Electron version and desktop scripts through a runtime ID,
the Windows archive size and SHA-256 digest, and a digest covering all extracted
paths and file contents. Old clients ignore these extra fields.

A matching runtime ID keeps the small game download. A different ID triggers a
streamed ZIP download (512 MiB limit, ten minute timeout). Only a verified
archive reaches Windows tar. The launcher checks the extracted tree before
installing under the profile's `runtimes` directory, then relaunches the
verified executable with the same profile. The original shortcut still works,
including offline. The original executable remains the bootstrap, so keep its
folder. Saves stay outside all installations.

Each launch checks the cached tree before handoff. A startup marker prevents
loops if a replacement fails before the game page loads. The next launch
skips a failed copy and can use an earlier release. Successful startups keep
one older runtime alongside the original. Disk, network and integrity errors
fall back to the current compatible game. Release automation verifies the
signed ZIP using the same extractor before publishing. Electron is pinned in
`scripts/lib/electron.ts`. A maintainer updates the pin and checksum when
adopting a new version. A push distributes that version automatically.

Run `node --test tests/desktop-update.test.ts tests/desktop-runtime.test.ts` for installation, rejection,
rollback protection, offline recovery and cache repair.
