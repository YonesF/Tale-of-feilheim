# The Fall of the Golden Crown: QA report

> This report covers the earlier cel version. The painted edition of 2026-12-14 has a new picture, narrator, score and
> mix. Its mix passed the automated checks in `audio/mix.py`; no picture review, VMAF or flash check is recorded for it.

What was checked, how, and what came of it (2026-12-13). How the film was made is in [PRODUCTION.md](PRODUCTION.md);
the plan it was checked against is [TREATMENT.md](TREATMENT.md).

## 1. How it was checked

- **Picture:** every frame is `render(t)` in headless Chromium (the library's `still.mjs` and `video.mjs`), in strict
  mode, so a tableau that fails to load is an error. Each review rendered the whole film at one frame a second, as
  contact sheets with captions. Per-frame strips covered every key action, and 1:1 crops covered the drawing.
- **Sound:** measured only, never heard (section 8). `audio/mix.py --asr` runs its own checks. Whisper (`small.en`)
  transcribes every line from the finished mix. ffmpeg's `ebur128` measures the masters and the game's copies.
- **Encoded output:** `ffprobe`, `ebur128`, `blackdetect`, frame-aligned VMAF (libvmaf) against the clean master,
  and the same frames cropped at 2× from the master, the WebM and the MP4. A WCAG 2.3.1 flash check (`tools/flash.py`) ran on
  every frame of the master and of the MP4.
- **In the game:** its own `check`, `test`, `build`, `smoke`, `measure` and `perf`, and a scripted playtest of the
  player in headless Chrome with sound off (section 6).

## 2. The review loop (directive §13)

Five passes, each fixing problems rather than defending earlier choices:

| Pass | Who | What came of it |
| --- | --- | --- |
| 1 | The director's own pass (1 frame/s), then five independent reviewers (one per act, one across the film) | 77 findings (13 must, 38 should, 26 nits) and 7 director notes. Four fixers, each owning its files. The director took the timeline, sound, captions and poster. The verifier found 47 of the 58 must and should items fixed and 11 partly fixed, and raised 5 new issues |
| 2 | Five fixers on the 16 open items; a verifier | 12 fixed, 4 partly; 3 new (the rivets that read as faces, a near-black outline, a hidden helm) |
| 3 | Four fixers; a verifier | The freeze in the fall, the armour, the sword helm and the awakening insert fixed; 2 cloud problems left |
| 4 | Two fixers; a verifier | Both fixed; nothing at must or should level left; "ready for the final render" |
| 5 | The director, on the encoded film | Sections 4 and 5: no fix needed |

The main changes the loop made:

- **The captain:** he now stands in the Order with the last, brightest glint; the oath's handover completes (an
  open hand, the sprig laid in it, the fingers closing). One armour design (the OVA armour) runs from T04 to T13.
  The freeze in the fall reads as a man thrown back.
- **Aldric and the court:** the king's corruption arrives as a glint, then his crimson eyes cut in at the fall. The
  courtiers became figures and the blessing reads.
- **The fall and the ruin:** the attackers give the only fight a reason, and the shutters close far to near. The
  clouds and ruins are painted, no longer vector shapes.
- **The awakening:** the insert shows the gauntlet closing and the lantern's light reaching him. The waking figure
  is look-neutral (no crest, none of the Order's colours), so the player's own look follows in the game. The Old
  Wanderer stands where the game places him.
- **Sound and captions:** the sound was re-keyed to each new picture time: the armour on the glints, the shutter
  slams panned to their windows, a swing before each clash, the shimmer on the eyes. The captions never hang over a
  cut; "Aurelheim." is the title's, not a caption.

## 3. Sound

From the build of the final film (`audio/mix.py --asr`, `ebur128`):

| Check | Result |
| --- | --- |
| Masters and game copies | −14.0 LUFS integrated, LRA 4.8 LU; true peak −1.7 dBTP (MP4s), −1.2 dBTP (WebM, Opus) |
| The mix before mastering | −16.0 LUFS, true peak −3.75 dBTP, no clipping |
| Voice over the bed (300–3000 Hz) | at least 10.6 dB per line; every 0.5 s of speech at least 6.3 dB; voice level spread 0.4 LU |
| The silence before the rebellion (46.6–48.6) | faint wind only (−56 dBFS RMS) |
| The hard silence after the fall (65.6–66.4) | digital zero |
| Shape | the fall is the loudest section (loudest moment 62.9 s), the awakening the quietest; the last 2 s are the wind, with no score |
| Every sound in TREATMENT §9 | in the events and audible in the mix (≥ −70 dBFS) |
| Speech recognition | every line understood (word error rate at most 0.10). Whisper hears "Aurelheim" as "Orelheim" and "Yet one knight" as "Yet one night"; the captions carry the spelling |

## 4. The encoded film

| File | Size | Video | Audio | VMAF against the master (mean / p1 / min) |
| --- | --- | --- | --- | --- |
| `fall-of-the-golden-crown.mp4` (captions burned in) | 95.6 MB | H.264 High, 1920 × 1080, 24 fps, BT.709 | AAC 48 kHz | — (it is a master) |
| `out/master-clean.mp4` (kept out of git) | 96.5 MB | the same, no captions | AAC | — |
| `src/film/opening.webm` | 30.0 MB | VP9 CRF 31, BT.709 tags | Opus 128k | 94.79 / 76.65 / 75.00 |
| `src/film/opening.mp4` (fallback) | 33.3 MB | H.264 CRF 24, faststart, BT.709 tags | AAC (the master's) | 94.84 / 78.17 / 76.61 |
| `src/film/opening-poster.jpg` | 127 KB | 1280 px, the dawn panorama with the title (8.4 s) | | |
| `subtitles_en.srt`, `.vtt` | 1.6 KB each | 18 captions (19 cues in the .vtt: the title cue "Aurelheim.") | | |

Looked at by eye: contact sheets every 2 s from both encodes, and seven frames cropped at 2× from the master, WebM
and MP4. The frames were chosen for night skies, fog, the light band, fast motion, the title gleam and the dark
meadow.

- **No defects:** no blocking, no banding in the night skies or the fog, and no colour shift (the tags match the
  master).
- **Minor losses:** the WebM loses a few of the faintest stars and softens the crimson grass a little. The lowest
  VMAF frames are the fragment cuts in the fall, which last one or two frames.
- **Black:** only where the film means it: 0–1.6 s, the cut to black at 68.3, and the end from 94.2.
- **The last seconds:** the FEILHEIM / *The Forgotten Oath* title, then the fade to the game's black. No sign-off
  anywhere: the grep finds nothing outside the licence and credits.

**Resolutions.** A 720p VP9 rendition (CRF 33) was measured on an earlier cut: 12.3 MB, but VMAF 86.8 mean (74.6
minimum) against the 1080p master once upscaled, with visibly softer lines. 1080p alone ships. The game letterboxes
it at any window size, and the poster and text mode cover a film that cannot play.

## 5. Flashes and motion (WCAG 2.3.1)

Over every frame, at the scale of a 10° field of view: at most 2.5 flashes in any second (in the fall, 60.8 s),
under the limit of 3. No red flashes. The impact frames in the fall are the brightest moments. A player with reduced
motion is asked first whether to watch (section 6).

## 6. In the game

The player was built and reviewed against a stand-in clip ([feature doc](../../docs/features/T-082-opening-film.md),
§6). With the real film in place:

| Check | Result |
| --- | --- |
| `npm run check`, `test` | tsc clean; 402 / 402 tests (24 for the player) |
| `npm run build` | ok; the bundle carries the film as three hashed files (WebM 30.0 MB, MP4 33.3 MB, poster 127 KB); `dist` is 63 MB in all |
| `npm run smoke` | 14 / 14 in 26.5 s; step 14 plays the film muted with captions ("Long ago, before dar…" at 2.36 s), the text mode, Esc into the kneel, the replay and reduced motion |
| `npm run measure`, `perf` | an exact match against the balance baseline; every scene at 60 fps within budget (worst frame 12.2 ms at 4× CPU), as before the film |
| The player's playtests, against the real film | 77 + 41 + 26 checks, all passing: the WebM chosen first, the bar and its keys, captions at the film's times, skip (Esc, pad B, the button), pause and resume (Space, P, pad Menu, outside pauses held), mute, the captions toggle kept, a failing source falling into the text mode on the captions' timings, a throw while setting up passing the film over, reduced motion asking first, `?opening=force` in dev only, the replay from the title returning focus, Continue never playing it, the handover from black into the kneel |
| Network | a page load and the title request none of the film's media, on desktop and phone; Begin fetches the poster and the WebM only |
| Responsive | 1600 × 900: letterboxed, the bar top right, the captions low on the picture; 360 × 640: the picture across the width, the captions inside it. The bar sat on the picture's top edge and covered the AURELHEIM title, so on screens taller than wide it now sits in the black above the picture (`styles/opening.css`) |
| The handover | Skip and the film's end land on the Awakening Grounds with the wanderer kneeling, the Old Wanderer and the lantern where the film left them |
| The title's Credits | the film's works by others now listed; the panel was widened (900 px) so it still fits without scrolling at 1280 × 720 and 1600 × 900; a 360 × 640 phone scrolls it, as the UI guidelines allow below 1280 × 720 |

Two of the first playtest's checks were written for the stand-in (its caption words, a 1920-px poster) and one for a rule the review changed (a pause from outside is the player's pause, not a stall); they were brought up to the real film and the current rule, and the outside-pause case is also covered by its own check.

## 7. What this work did not touch

- **The portfolio:** the professional portfolio (`Portfolio-main`) has no change from this work except a local
  launch entry for previewing the game.
- **The game's realms:** the film plays only after the creator's Begin, before a new adventure, never on Continue
  and never on page load. The smoke run walks the realms as before.

## 8. Limits

- **Not heard.** No audio playback was available: the narrator's delivery, the score's emotion and the film's level
  against the game's need a human listen.
- **Not watched at full speed.** The film was judged from frames, strips, crops and measurements, not watched in real
  time with sound.
- **One machine.** Playback was checked in headless Chrome on Windows only. Safari, Firefox, phones, the Steam Deck
  and a real controller are `[VALIDATE]`.
