# The opening film: "The Fall of the Golden Crown"

## Summary

- **Task:** T-082 · **Status:** done 2026-12-14 (the player, built and verified against a stand-in clip, now plays the
  real film, in place under the same file names; sound on and real hardware are `[VALIDATE]`)
- **Owning docs:** [UI and UX guidelines](../production/UI_UX_GUIDELINES.md#the-opening-film-t-082-d-060-implemented) (the
  overlay, its captions and controls), [technical architecture](../TECHNICAL_ARCHITECTURE.md#runtime-flow) (the start
  flow and `yf:opening`)
- **Approval:** D-060, written by the director. The film itself (an anime-style narrated prologue, 1920 × 1080,
  24 fps, 94.6 s, English narration, original score) is made apart from the game, in `cinematics/`.

> **The painted edition (2026-12-14)** replaced the film under the same file names: `opening.webm` 24,774,383 bytes,
> `opening.mp4` (CRF 22) 41,713,809 bytes, `opening-poster.jpg` 149,544 bytes. `opening.en.vtt` is unchanged and
> `build.sh` no longer writes it. Sizes in sections 4 and 5 and everything in section 6.0 describe the earlier cel
> version. Its review, VMAF, loudness and flash checks have not been repeated `[VALIDATE]`, and the waking figure now
> wears the Order's cloak. How it is made: [PRODUCTION.md](../../cinematics/fall-of-the-golden-crown/PRODUCTION.md).

## 1. The existing system

Begin on the creator called `play()` in `src/main.ts`, which showed the stage, loaded the game and handed over to
`Game.start()`: the wanderer stood at the Awakening Grounds under the "The Awakening Grounds · Home" card, after the
usual 0.25 s fade from black. There was no prologue. The game had no audio files: every sound is synthesised.

## 2. What was built

- **When it plays** `[IMPLEMENTED]`: inside `play()`, after `showStage()` and before `startAdventure()`, only when the
  call comes from the creator's Begin (both of its paths pass `isNew`) and `yf:opening` does not say it was seen, nor
  was it shown this visit (`shouldPlayOpening()`). Continue never plays it. Storage is still rechecked after the film.
  In dev builds `?opening=force` plays it before every start, Continue included (`devOpening()`, like `devSeed()`).
- **The player** `[IMPLEMENTED]`: `playOpening(host, { usingPad, replay })` in `src/game/systems/opening.ts` mounts a
  black (`#050609`) overlay inside `#adventure`, above the stage and its spinner (`role="dialog"`,
  `aria-modal="true"`, `aria-label="The Fall of the Golden Crown"`, `tabindex="-1"`, focused itself). The video has two
  sources, WebM (VP9 + Opus) first, then MP4 (H.264 + AAC), with `object-fit: contain`, so it is letterboxed at any
  window size and shape; the captions and the control bar sit on the picture's own box (`contentBox()`), kept in step
  by a `ResizeObserver`, and nothing scrolls. Styles: `src/styles/opening.css`.
- **Controls** `[IMPLEMENTED]`: Esc (not a repeat), gamepad `B` and Skip skip; Space, P or Enter on the overlay, and
  gamepad `Menu` (or `A` on the overlay), pause and resume; the window losing focus, a hidden tab or a lost pad pause,
  and only the player resumes. M mutes and unmutes this viewing; C turns the captions on or off and keeps the choice in
  `yf:opening`. The control bar (Pause or Play, Mute, Captions, Skip, with the game's `btn btn--sm` buttons on the HUD's
  plate) shows at the picture's top right a second in, on any input (keys, mouse, touch, pad), and hides after 2.5 s
  without one; it stays while paused or while one of its buttons has focus. Its keys line comes from `filmPrompt()`
  in `prompts.ts`: "Esc — Skip · Space — Pause", "B — Skip · Menu — Pause", nothing on touch (the buttons are
  labelled). Paused shows "Paused" with Resume focused and Skip. Tab and the arrows stay inside the overlay, a held key
  does its work once (Enter on a focused button too), and no key reaches the stage or the title below; `<html data-pad>`
  follows the device as in the creator. Every listener (the keys on `window` in the capture phase) shares one
  `AbortSignal` with `usePads()`, aborted when the film ends; a throw while the film is set up passes it over at once
  (`console.warn`, outcome `failed`) rather than leave its listeners behind.
- **Media keys** `[IMPLEMENTED]`: a pause from outside the player (media keys, a headset's button, the browser's or the
  system's media controls) is the player's own pause, with the Paused layer, so the watchdog never takes it for a
  stall. Their play action resumes it through the player (`navigator.mediaSession`, cleared when the film ends); any
  other play from outside (a browser resuming a hidden tab's video, say) is stopped at once while the film is paused,
  waiting on its prompt, in the text mode, or ended and not yet removed.
- **Captions** `[IMPLEMENTED]`: drawn by the game from the WebVTT, not the browser's `::cue`: `parseVtt()` and
  `captionAt()` on the film's own clock (`currentTime`, each frame). Alegreya Sans 700 in cream with a dark outline,
  centred low on the picture, 4.8 % of its shown height and never under 14 px, set smaller while a cue would take more
  than two lines. On by default. A film that starts without sound (the game's sound off, master 0, or a start the
  browser allowed only muted) shows them whatever C last chose, since its words would otherwise be lost; the stored
  choice is kept for the next viewing.
- **Title lines** `[IMPLEMENTED]`: a line the film shows as a burned-in title is not captioned over it. The film's
  WebVTT names every cue by its line of narration (`l01` … `l19`) and marks such a line `<id>:title` (today only
  `l02:title`, "Aurelheim.", spoken under the AURELHEIM title). `parseVtt()` keeps the identifier (`Cue.id`, and
  `Cue.title` when it ends in `:title`; identifiers stay optional, and a cue without one is a caption). `captionAt()`
  never draws a title line over the playing film, with the captions on or forced on, while the text mode reads it,
  since the film's titles are not on screen there.
- **Sound** `[IMPLEMENTED]`: `video.muted` while the game's sound is off (`soundEnabled()`, so `yf:sound = 'off'` and
  master 0), after M, or while the browser would start it only muted; `video.volume = (master / 100)² ×
  FILM.gain` (0.85), following Settings live; `yf:sound = 'off'` set during the film (rule 11), which sends no settings
  change, silences it within half a second (the watchdog). A skip ramps the volume to silence and fades the picture to
  black over 0.25 s (`FILM.skipRamp`, also the CSS fade as `--op-fade`), then stops it. On the way into play (not a
  replay) with sound on, the game's wind starts once the film is within 2.0 s of its end (`wantAmbient(true)`), before
  any `Game` exists; `Game.start()` then finds it running and adds none. A load that fails after the film stops it
  again.
- **Reduced motion and autoplay** `[IMPLEMENTED]`: with reduced motion (`reducedMotion()`), nothing plays at first
  (except on a replay, which the player asked for):
  the poster shows with "Watch the opening" (focused) and "Skip", and Skip counts as seen. If the browser refuses to
  start the film with sound (`NotAllowedError`), it starts again muted with captions on; if that fails too, the same
  choice shows, and Watch, the player's own choice, starts it with its sound again (when the game's sound is on).
- **The text mode** `[IMPLEMENTED]`: the film never blocks play. An error on the last `<source>`, a media error
  (`video.error`), a film that should be playing but has not moved for 15 s, a film still running 15 s past its own
  length (in playing time), or a start that fails for any other reason turns it into its words: from where it was, the
  captions carry on over the dimmed poster (black without one) on the WebVTT's own timings, on a clock that pauses with
  it, under a note ("The film could not play, so its words follow."), with Pause and Skip; after the last cue it hands
  over. Failures are logged with `console.warn('Opening film: …')`, never `console.error`.
- **Seen** `[IMPLEMENTED]`: every outcome marks the film seen except one that could show nothing at all (the film
  failed before a frame and there were no words to show, or it could not be set up). A replay counts too.
- **The handover** `[IMPLEMENTED]`: the film ends on the stage's black, and the overlay stays, black, until
  `startAdventure()` resolves; it is removed in a `finally`, so a load error shows. The device used last passes on as
  `usingPad`. `GameOptions.opening` makes `Game.start()` play the kneel-and-rise of the memory's end (`awakeningT =
  OPENING.kneel`, 1.25 s), face east and settle the camera where its follow comes to rest, so the first frame does not
  drift, and fade the DOM HUD (and the touch layer) in over 0.25 s (`OPENING.hudFade`, which `Game` hands to game.css
  as `--hud-fade`). Only under the flag: `enter()` and `buildArea()`
  are untouched and nothing draws from the rng. The harnesses pass no `opening`, and `measure` stays exact.
- **The replay** `[IMPLEMENTED]`: "Watch the opening" on the title's menu, before Credits, always shown, plays it over
  the title (`replay: true`: no Watch choice, no wind, no handover) and returns to the menu with focus on the item. It
  is not in the pause menu.
- **Data and text** `[IMPLEMENTED]`: `src/game/data/opening.ts` (`FILM`, `OPENING`, deep-frozen with units);
  `OPENING_TEXT` in `src/content/strings.ts`; the pure half in `src/game/systems/opening-state.ts`.
- **The files** `[IMPLEMENTED]`: the real film, under the names the stand-ins had (section 5).

## 3. Acceptance criteria

- [x] Begin on a new adventure plays the film once; Continue never does; it is not played again once seen, or again
      this visit when storage cannot keep the key.
- [x] Esc, `B` and Skip skip; Space, P, Enter on the overlay and `Menu` pause and resume; blur, a hidden tab and a lost
      pad pause; M and C work; the bar shows and hides; focus stays in the overlay.
- [x] The captions are drawn from the WebVTT on the film's clock at the size and place asked for, and survive without
      the video (the text mode).
- [x] A title line (`<id>:title`) never shows over the playing film, with the captions on or forced on, and shows in
      the text mode.
- [x] The film is silent while the game's sound is off; its volume follows master's square law × 0.85 live; a skip
      ramps it down over 0.25 s.
- [x] Reduced motion and a refused autoplay give the Watch or Skip choice; Skip counts as seen.
- [x] Any failure ends in the text mode or the handover, logged with `console.warn`, never `console.error`.
- [x] The overlay holds black until the game is ready; the first frame is the kneel, facing east, with the camera at
      rest and the HUD fading in; a load error still shows.
- [x] The title replays it and gives focus back.
- [x] Required checks pass, the balance baseline is exact, and smoke step 14 covers the film.
- [ ] `[VALIDATE]` With sound on, by ear (the browser runs keep sound off, rule 11): the film's level against the game's,
      the wind rising under the last two seconds, the skip's ramp.
- [ ] `[VALIDATE]` A real controller, Safari and Firefox, and a phone; with sound on, media keys, a headset's button and
      the system's media controls (they reach the film only while it is audible).
- [x] The real film in place of the stand-ins (section 5), and its captions looked at on screen.

## 4. Dependencies, risks and limitations

- **Needs:** the creator's Begin (T-045), the settings and sound modules (T-009), `usePads()` (T-010), the widgets'
  focus helpers, the game's kneel (`awakeningT`, from the memory's end).
- **The files are imported**, so `npm run build`, `npm test` and `npm run smoke` need all four under `src/film/`. The
  real film is there now. Committing the two encodes adds about 63 MB to the repository, and each re-render committed
  adds as much again; the masters (`fall-of-the-golden-crown.mp4`, `out/master-clean.mp4`) are ignored by git.
  `[LIMITATION]`
- **Captions on a phone:** in portrait the picture is small (211 px tall at 375 px wide), so the words sit at the 14 px
  floor. Under 600 px wide they get 96 % of the picture's width rather than 88 %, and at 375 px the stand-in's longest
  cue (115 characters) and the film's draft narration's longest line (92) keep to two lines (headless Chrome). A
  narrower screen or a longer cue can take a third line, since the floor wins over the two-line limit. `[LIMITATION]`
- **Only master applies** to the film; the Music, Effects and Ambience sliders do not. `[LIMITATION]`
- **The black hold:** after the film the overlay stays black until `startAdventure()` resolves, as asked, so a slow or
  stuck load shows plain black where "Lighting the torches…" used to show (the review measured about 5 s of black at
  2.5 s of network latency). The director keeps the handover from black (the film fades to `#050609`), so no spinner
  shows through. `[LIMITATION]`
- **A gamepad alone:** whether a pad press counts as the gesture that lets a browser start the film with sound is the
  browser's call; where it does not, the film starts muted with captions on. `[VALIDATE]` with a real controller.
- **Audio files:** the film brings the game's first recorded sound and music. `[PROPOSED]` With D-060, ASSET_MANAGEMENT
  ("There are no audio files") and AUDIO_DIRECTION should say so; they are left for the director.

## 5. The files the game expects

| File | What | How the game loads it |
| --- | --- | --- |
| `src/film/opening.webm` | The film, VP9 (CRF 31) + Opus 128k, 1920 × 1080, 24 fps, BT.709, 94.58 s; 30,028,859 bytes | `?url`: hashed into `dist/bundle/opening-[hash].webm`; the first `<source>` (`video/webm; codecs="vp9, opus"`) |
| `src/film/opening.mp4` | The same, H.264 High (CRF 24) + AAC (`+faststart`), the fallback; 33,337,362 bytes | `?url`: `dist/bundle/opening-[hash].mp4`; the second `<source>` (`video/mp4`) |
| `src/film/opening-poster.jpg` | A 1280 px still without captions: the dawn panorama with the title at 8.4 s; 126,771 bytes | `?url`: `dist/bundle/opening-poster-[hash].jpg`; the Watch choice and the text mode |
| `src/film/opening.en.vtt` | WebVTT, one cue for each line of narration, named by its line (`l01` …), a burned-in title's `<id>:title`; British spelling. 18 captions and the title cue "Aurelheim."; 1,570 bytes | `?raw`: the text is bundled into the script, so the text mode never waits on a fetch that could fail with the film, and it works from a file |

The film should end on `#050609`, the stage's black, which the overlay holds until the game's first frame. The WebVTT
holds every line of narration: `cinematics/fall-of-the-golden-crown/tools/cues.mjs` writes it, names each cue by its
line, and marks a line the picture shows as a title rather than a caption with `:title` at the end of its identifier
(section 2, title lines); its `.srt` and `cues.json` leave those lines out. Cue text is plain: tags such as
`<v Narrator>` or `<i>` are dropped and cue settings ignored, since the game places the words itself. Numeric character
references are read, and so are `&amp;`, `&lt;`, `&gt;`, `&quot;`, `&apos;`, `&nbsp;`, `&lrm;`, `&rlm;` and the
typographer's `&hellip;`, `&mdash;`, `&ndash;`, `&lsquo;`, `&rsquo;`, `&ldquo;` and `&rdquo;`; any other named one
stays as typed, so other marks belong in the file as characters (the film's own captions use `…` as a character).
Smoke step 14 reads the first caption from the file (the first cue that is not a title line), so it holds for any
film.

All four are the real film since 2026-12-14, made by `cinematics/fall-of-the-golden-crown/build.sh` (its masters stay
out of git). The player was built against stand-ins made with ffmpeg under the same names: 12 s of `testsrc2` at
1920 × 1080 / 24 fps with a quiet 330 Hz tone, fading to `#050609` over its last second, its first frame as the
poster, and four numbered cues with no title line (the tests and the playtest bring their own).

## 6. Verification

### 6.0 With the real film (2026-12-14)

- **The film:** reviewed in five passes ([QA](../../cinematics/fall-of-the-golden-crown/QA.md); production record
  [PRODUCTION.md](../../cinematics/fall-of-the-golden-crown/PRODUCTION.md), treatment
  [TREATMENT.md](../../cinematics/fall-of-the-golden-crown/TREATMENT.md)). VMAF against the clean master,
  frame-aligned: the WebM 94.79 mean (p1 76.65, min 75.00), the MP4 94.84 (p1 78.17, min 76.61). Loudness -14.0 LUFS
  integrated, LRA 4.8 LU, true peak -1.7 dBTP (MP4) and -1.2 dBTP (WebM). Flashes (WCAG 2.3.1, `tools/flash.py`): at
  most 2.5 a second, no red flashes. A 720p rendition was measured (VMAF 86.8) and not shipped. The waking figure in
  its last scene is look-neutral (no crest, no Order colours), so the player's own look follows.
- `npm run check`: clean. `npm test`: 402/402. `npm run build`: OK; `dist/` is 63 MB, the WebM, MP4 and poster
  hashed into `dist/bundle/`; the index script 465.57 kB, 154.12 kB gzipped.
- `npm run smoke`: 14/14 in 26.5 s. `npm run measure`: exact match. `npm run perf`: every scene 60 fps within budget,
  worst frame 12.2 ms at 4× CPU, unchanged by the film.
- The playtests rerun against the real film: 77 + 41 + 26 checks pass.
- A network check at 1600 × 900 and 360 × 640: page load and the title request none of the film's media; Begin fetches
  the poster and the WebM only.
- Real-size screenshots at 1600 × 900 and 360 × 640, and of the handover into the kneel, looked right.
- Two fixes from this pass: on screens taller than wide the control bar sits in the black band above the picture
  instead of on its top edge, where it covered the AURELHEIM title (`src/styles/opening.css`, a
  `max-aspect-ratio: 1/1` media query); and the title's Credits panel lists the film's works by others
  (`FILM_CREDITS` in `src/game/systems/title.ts`, a test in `tests/title.test.ts`, `public/licenses/README.txt`),
  900 px wide with tighter gaps (`src/styles/base.css`), so it fits without scrolling at 1280 × 720 and up; a 360 × 640
  phone scrolls it, which the UI guidelines allow below 1280 × 720.
- `[VALIDATE]`, not done: listening with sound on (no audio playback was available: the film's level against the
  game's, the narrator, the score); real hardware (a real controller, the Steam Deck, the M3 desktop wrapper); Safari
  and Firefox; a real phone. The Steam content survey must disclose the synthesised narration as AI-generated content.

Sections 6.1 to 6.4 were run on 2026-12-13 against the stand-ins (section 5), in headless Chrome with the sound off
(`yf:sound = 'off'` and `--mute-audio`).

### 6.1 The title lines (the director's change, after the review)

- `npm run check`: clean. `npm test`: 401/401 (24 in `tests/opening.test.ts`; the two new ones cover the identifiers
  and title lines in `parseVtt()`, and `captionAt()`). `npm run build`: clean (107 modules; the script 464.0 kB,
  153.4 kB gzipped), with neither `?opening=force` nor `window.__game` in it.
- `npm run smoke`: 14/14 in 27.0 s (27.5 s in a first run); step 14 (1.7 s) reads the first cue that is not a title
  line.
- `npm run measure`: exact match with the unchanged baseline. `npm run perf`: the five scenes within budget at 1× and
  4× CPU (60.0 fps, the town 59.6 at 1× and 59.8 at 4×; worst frame 12.1 ms at 4× in the Silent Kingdom), with no
  film encode running beside it.
- The film's own captions (`cinematics/fall-of-the-golden-crown/out/subs/subtitles_en.vtt`, read only, still numbered
  1–19) with their identifiers rewritten as the new `cues.mjs` writes them: 19 cues, one title line (`l02:title`,
  "Aurelheim.", 9.36–11.34 s); at 10 s `captionAt()` gives nothing over the film and "Aurelheim." in the text mode.
- A headless playtest of the film path at 1600 × 900, 26 checks and no console error. The page's request for the
  captions module was answered with three cues (`l01`, `l02:title`, `l03`) timed to the stand-in, so the files stayed
  as they are. Screenshots looked at: the film with its first line and the bar, the text mode reading the title line,
  the first frame after the handover.
  - Inside the title line nothing is captioned over the playing film, with the captions forced on by the silent start
    and again after C off and on; the next line shows after it.
  - The text mode, entered inside the title line, shows "Aurelheim." over the dimmed poster, then moves on to the next
    line on its own clock.
  - A pause from outside shows Paused, a play from outside stays behind it, and Enter on Resume plays on; Enter held
    on Captions (one press, four repeats) toggles them once, with one write.
  - Esc hands over from black into the kneel, with `yf:opening` seen; the title's replay shows no title line over the
    film and gives focus back to its item.
- The playtest of the review's fixes (section 6.2), rerun on this code: 41 checks, no console error.

### 6.2 After the review's fixes (section 6.4)

- `npm run check`: clean. `npm test`: 399/399 (22 in `tests/opening.test.ts`). `npm run build`: clean (107 modules;
  the script 463.8 kB, 153.3 kB gzipped), with neither `?opening=force` nor `window.__game` in it.
- `npm run smoke`: 14/14 in 27.2 s (43.9 s in an earlier run that shared the machine with one of the film's ffmpeg
  encodes); step 14 (1.7 s) now also pauses the video and plays it from outside the player.
- `npm run measure`: exact match with the unchanged baseline.
- `npm run perf`: the five scenes within budget at 1× and 4× CPU on a quiet machine (60.0 fps each; worst frame
  20.5 ms at 4× in the Broken Cloister, with one frame dropped); a first run that shared the machine with the film's
  encodes was within budget too. No changed line runs in these scenes: the harnesses mark the film seen, and the
  game's only change runs under `GameOptions.opening`.
- A headless playtest of the film path at 1600 × 900, 41 checks and no console error, with screenshots looked at (the
  film with its captions and bar, the Paused layer after a pause from outside, the first frame after the handover):
  - `video.pause()` from the page shows "Paused" with Resume focused and the bar's button reading Play; 16 s later it
    is still the film, paused, with no stall; `play()` from the page stays paused behind the layer; Enter on Resume
    plays on;
  - the media session's pause and play actions pause and resume it through the player, and are cleared when it ends;
  - the video unmuted from the page while the game's sound is off is muted again within half a second (its volume is
    0 throughout);
  - Enter held on Captions (one press, four repeats) toggles them once and writes `yf:opening` once; held on Pause it
    pauses once, and held on Resume it resumes once;
  - in the text mode, `play()` from the page leaves the hidden film paused;
  - Esc hands over with the kneel; the HUD's fade class is on at the cut (`g-hud-in 0.25s`) and off 0.35 s later; the
    skip's fade is 0.25 s (`--op-fade`);
  - a throw while the film is set up (forced in `document.fonts.load`) passes it over: after Begin the game starts
    with no kneel, `yf:opening` stays unseen and Esc reaches the pause menu; from the title's item the menu comes back
    with focus on the item and the arrows working;
  - the captions take the narrow width at 375 × 812 and not at 1600 × 900.
- The review's break-it script, rerun: S1–S7 and S9–S13 pass (54 checks; S10's console error is the existing
  `loadFailed()`). S9's held Enter now toggles the captions once. S8's pause from outside now shows the Paused layer and
  never turns into the text mode (the script, written for the old behaviour, timed out waiting for it).

### 6.3 Before the review

- `npm run check`: clean. `npm test`: 399/399 (22 in `tests/opening.test.ts`). `npm run build`: clean; the three media
  files are hashed into `dist/bundle/` and reached through `new URL(…, import.meta.url)`, and the captions are inlined
  in the script.
- `npm run smoke`: 14/14 in 27.0 s; step 14 (1.3 s) checks the film's overlay with no game yet, a muted video, the first
  caption and focus; the text mode after a source error; Esc into the kneel with `yf:opening` written; a keyboard
  replay from the title with focus returned; and the reduced-motion choice, where Skip counts as seen.
- `npm run measure`: exact match with the unchanged baseline.
- `npm run perf`: the five scenes within budget at 1× and 4× CPU (60.0 fps each; worst frame 12.3 ms at 4×). The
  harnesses never meet the film (their preset marks it seen), so this shows the game unchanged.
- A headless playtest at 1600 × 900, 77 checks and no console error, with screenshots looked at (the film with its
  captions and bar, paused, the text mode, the reduced-motion choice, the first frame after the handover, the title):
  - the overlay is a modal dialog with the focus on itself; no bar for the first second, then the bar with the
    keyboard's keys, gone 2.5 s after the last input; WebM is the source chosen; the captions are Alegreya Sans 700 at
    43 px (4.8 % of 900), two lines at most, inside the picture;
  - C hides and shows the captions and keeps the choice; M with the sound off leaves it silent and the bar says why;
    a repeated Esc or Space does nothing; Tab stays in the overlay; Space, Enter and P pause and resume; blur and a
    hidden tab pause it until the player resumes;
  - a source error, and a 15 s stall (caught at 15.9 s), turn it into the text mode from where it was, its words on
    their own timings and paused with it;
  - Esc while paused hands over: the overlay goes only once the game runs; the wanderer kneels (`sit`), faces east and
    rises, the camera stays where it was at the cut (8 art px), and the HUD fades over 0.25 s;
  - the title's new item is reached by the arrows; the replay works by keyboard and by pad (Menu pauses, A resumes,
    B skips), with focus back on the item; reduced motion gives the Watch or Skip choice (Tab wraps; Skip counts as
    seen and still kneels); both of Begin's paths play it, Continue does not, and `?opening=force` plays it on
    Continue; a refused start gives the choice;
  - at master 50, with `yf:sound = 'off'` set again so it stays silent, the volume is 0.2125 (0.5² × 0.85) and Esc ramps
    it down; the letterbox holds at 1280 × 720, 2560 × 1080, 375 × 812, 812 × 375, 1024 × 1366 and 1920 × 1080 with
    nothing scrolling.
- `[VALIDATE]` Everything that needs sound or real hardware (section 3).

### 6.4 The review (2026-12-13) and what came of it

| Finding | What came of it |
| --- | --- |
| Should fix: a pause from outside the player (media keys, the system's media controls) left the film still with no Paused layer and turned it into the text mode 15 s later as a stall; a play from outside could then start the hidden film under its words | Fixed: the video's `pause` and `play` events go through the player, and so do the media session's play and pause actions (section 2, media keys); smoke step 14 checks it |
| Enter held on a focused bar button pressed it on every repeat | Fixed: a held Enter or Space does its work once |
| No loading hint while the overlay holds black after the film | Not changed: the director keeps the handover from black (section 4) |
| Inline numbers: the skip's CSS fade, the narrow captions' width, the two-line slack, the HUD fade class's extra 0.1 s | Fixed: `FILM.skipRamp` as `--op-fade`, `FILM.captionNarrowBelow`, `FILM.captionLineSlack`, `OPENING.hudFadeSlack` |
| `yf:sound = 'off'` set during an audible film did not mute it | Fixed: the watchdog mutes it within 0.5 s |
| The captions are on whenever the film starts without sound, which no doc said | Documented (section 2 and the UI and UX guidelines) |
| Doc consistency: the Audio row of the technical architecture, the task's priority, the development status | The Audio row is `[PARTIAL]`; the priority, the development status and the asset and audio docs are left for the director (D-060) |
| A throw after the overlay was mounted would have left its key and pad listeners holding the input | Fixed: the setup passes the film over and lets everything go |
| Only eight named references were read in the captions | The typographer's seven added (section 5); any other stays as typed |

## 7. Docs updated

The UI and UX guidelines (the main menu's new item and the film's section), testing and QA (the harness preset, smoke
step 14, `tests/opening.test.ts`, the regression checklist), technical architecture (the start flow, `yf:opening`, the
layout), the task queue and the changelog. After the review: the media keys and the captions shown without sound in
the UI and UX guidelines, step 14's pause and play from outside in testing and QA, the Audio row marked `[PARTIAL]`, and
the changelog's fixes. With the title lines: the captions in the UI and UX guidelines, the tests and step 14 in testing
and QA, and the changelog. With the real film (2026-12-14): the task queue, the development status, the changelog,
the performance standards, D-060 in the decision log, testing and QA, the technical architecture (the Audio row and
`src/film/`), asset management (`src/film/`), the UI and UX guidelines (the film's state and the control bar on tall
screens), and this doc.

## 8. Next logical task

The real film is in place (section 6.0). Left `[VALIDATE]`: the film with sound on, by ear; a real controller, the Steam
Deck and the M3 desktop wrapper; Safari, Firefox and a real phone. The Steam content survey must disclose the
synthesised narration as AI-generated content.
