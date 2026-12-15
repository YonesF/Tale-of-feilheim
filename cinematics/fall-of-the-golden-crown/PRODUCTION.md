# The Fall of the Golden Crown: how it was made

## Painted edition · 2026-12-14

The default picture is a painted limited-animation sequence. The original procedural tableaux remain available with
`?legacy=1`. Each of plates/0–4.png holds four paintings in reading order. Plate 5 is the full-width
kneeling pose. The shots table in src/painted.js controls framing, camera travel and crossfades.
It uses the original story clock, caption file, lettering and sound cues. The character exposure sheet
in src/actors.js times thirteen pose sequences and a marching column to that clock. The original poses
occupy cells 0, 5, 10 and 15. Longer gestures use optical-flow in-betweens. Short transitions
cut between selected drawings to keep overlapping silhouettes and blade contacts clear.

The second animation pass adds the king rising (25), the shutter closing (35), the banner
falling (70) and the captain standing (91). The corresponding numbers are sheet names, not
exact cut times. src/action.js draws the valley flocks, flying fragments and windblown grass.
The renderer samples these effects on the same 24 fps clock as the actors.

Edit the four-pose sheets in plates/acting, then run `python tools/acting.py` with numpy and
opencv-python-headless to regenerate plates/motion. The baked images are only needed at render
time. Use `node tools/paint.mjs --preview` to check selected action frames in out/ before encoding.

For a picture-only render from this folder, set LIB to the Lemo-Opuscar installation, run
`node tools/paint.mjs` with Chrome installed, then run `python tools/publish.py --keep-audio`.
The second command checks each existing compressed audio track before replacing its film.
For a complete rebuild, use build.sh. The score, Gemini performance and caption source stay local.
The original production record below describes the earlier cel version.

The optional, paid narration session (`voice/gemini.py`) reads its key from a `GEMINIAPI.env*` file in this folder. Never
commit that file. A normal rebuild uses `voice/Algenib.flac` and needs no key. The model sheets described below now open
with `?legacy=1&test=<name>`.

## Cel edition

The production record of the opening film of *Tale of Feiliheim*, as the owner's directive asks (§14, skill usage
verification). The quality report is [`QA.md`](QA.md); the story, shots and sound are in
[`TREATMENT.md`](TREATMENT.md); the look is in [`style/STYLE.md`](style/STYLE.md).

## 1. The skill and the library

| | |
|---|---|
| Skill | `lemo-opuscar`, installed at `C:\Users\Danie\.claude\skills\lemo-opuscar` (`SKILL.md`, `scripts/setup.sh`) |
| Installed with | `npx --yes skills@1.10.1 add https://github.com/lemomo-ai/lemo-opuscar --skill lemo-opuscar -g -a claude-code -y --copy`, after reading the repository's `SKILL.md`, `setup.sh` and `package.json` in a scratch clone; the installed copy was compared with that source and matched |
| Used through | the skill itself (invoked in the session, then its steps followed: get the library, install the core tools early, read `AGENTS.md` and follow it) |
| Library | Lemo-Opuscar at `C:\Users\Danie\lemo-opuscar` (`LIB`), cloned by `setup.sh`; revision `439b98a` (2026-11-26) |
| Library setup | `sh ~/.claude/skills/lemo-opuscar/scripts/setup.sh` (the library), `setup.sh deps voice` (the core render tools with Playwright's headless Chromium; the voice tier: `kokoro-onnx` 0.6.1 with the Kokoro v1.0 model and voices, `faster-whisper` 1.2.1, `onnxruntime`, `numpy`, `scipy`, `soundfile`, in `$LIB/.venv`, Python 3.13; the music tier was not needed), `sh tools/fetch.sh instruments vsco2ce` and `sh tools/fetch.sh instruments vcsl` (the CC0 sample libraries the score plays) |
| Demo source | `setup.sh demo cel-anime-80s`, fetched only after `TREATMENT.md` was written (the skill's rule), read for its techniques (`cel.js`, `fx.js`, `post.js`, `head80.js`, `shots.js`), never rendered |
| System tools | Node 24.15, ffmpeg 7.1.1 (gyan.dev full build, with libvmaf), Python 3.13.12, Windows 11, Git Bash |

## 2. The style

The directive named the library's 16-bit Pixel RPG style; during production the owner redirected: *"don't use the
existing pixel art for it, create something animatic, anime slideshow type"*. The film is therefore made in
**Dark Fantasy Cel Anime**, the owner's own variation of the library's **80s Cel Anime** (`cel-anime-80s`), made by
the library's own procedure for changing a style (`MY-STYLES.md` §2: at most five changes a round). The five
changes are in [`style/CHANGES.md`](style/CHANGES.md): a cel print on a light table instead of videotape, one land
in two ages as colour models, the game's caption face and IM Fell English titles, the tableau slideshow, and a
dark-fantasy chamber score.

## 3. The guides followed

| Guide | Used for |
|---|---|
| `AGENTS.md` | the order of work: style, questions, treatment first, then the demo, production, delivery |
| `DIRECTOR.md` | the treatment's parts (§4), music first (§7: pace, subtitle holds), camera (§8), the review checklist, the delivery list (§11) |
| `TECHNIQUE.md` | the page contract (`DUR`, `render(t)`, `READY`, `EV`, `TEXTS`), determinism, the render tools, the review loop (§8: contact sheets, strips, ebur128, blackdetect, Whisper) |
| `MY-STYLES.md` | making the owner's variation (§2) and where it lives |
| `styles/cel-anime-80s/STYLE.md`, `DEMO.md` | the base style: the four-layer contrast, cels with coloured lines, colour models, the emissive canvas, impact frames, held peaks, stepping |
| `styles/pixel-rpg/STYLE.md` | the directive's first choice, read before the owner's redirection |
| `core/audio/INSTRUMENTS.md` | the sampled instruments (VSCO 2 CE, VCSL; CC0) and the sampler |
| `core/tts/KOKORO-SOURCES.md` | the narrator's voices and their licences |

## 4. Treatment and techniques

The treatment ([`TREATMENT.md`](TREATMENT.md)) was written before any shot: the lore guard rails taken from the
game's canon, a benchmark, three structures and the choice ("one land, two ages"), the cast, 17 tableaux, the beat
sheet, the cue map, the sound table, captions and titles, and the "not the demo again" comparison.

The techniques the film uses, all from the library's style and engine:

- **Every frame a pure function of time** (`window.render(t)`), deterministic, rendered offline at 24 fps by the
  library's `video.mjs` in headless Chromium: no runtime renderer in the game.
- **Painted plates** built once per lighting state and cached (`assets.js`), **flat cels** with a hard shadow, a hard
  highlight and coloured lines (`cel.js`, from the library), **colour models** per hour and age (`pal.js`) instead of
  filters, a **multiplane camera** (parallax layers), and **backlit light** drawn into an emissive canvas that the
  finish blooms (`post.js`, WebGL 2, from the library, with the cel-print finish of the variation).
- **Stepping**: camera, light and particles on ones, cycles on twos, performance on threes; **held peaks**, **impact
  frames**, **light bands** on held cels, **silhouette stamping** of cels into the glow (`layer.js`).
- **Sound from the picture**: the page exports its sound events (`window.EV`); the mixer places foley and ambience on
  them, the score is written to the same cue map (`audio/score.py`, the library's sampler), the narrator is an
  original blend of two Kokoro voices (`voice/tts_blend.py`), every line is checked by Whisper, and the master is
  taken to −14 LUFS by the library's `mux.sh`.
- **Text**: titles revealed by a light sweep through the emissive canvas; captions drawn after the grade, exported as
  `.srt` (burned-in master) and WebVTT (the game's own HTML captions), from the same spans.

## 5. The commands

All run from `$LIB` with the project's absolute path, as the skill asks. The whole film rebuilds with one command:

```sh
sh "C:/Users/Danie/Desktop/Projects/Tale of Feiliheim/cinematics/fall-of-the-golden-crown/build.sh"
```

which runs, in order: `voice/tts_blend.py` and `core/tts/asr_check.py … --model small.en` (the narrator and its
speech check), `audio/score.py`, `audio/mix.py --asr` (it exports the events with `core/render/events.mjs`),
`tools/cues.mjs` and `core/render/srt.py` (the subtitles), `core/render/video.mjs --fps 24 --workers 3` twice (with
and without burned-in captions), `LEMO_COLOR=bt709 core/render/mux.sh … 24 0` twice (the masters), `core/render/
still.mjs … --q 'poster=1&nosub=1'` (the poster), then ffmpeg for the game's copies.

During production and review: `core/render/still.mjs <proj> <t…> [--range a:b:step] [--q …] --out … --prefix …`
(stills and per-frame strips), `core/render/sheet.py` (contact sheets), `core/render/readcheck.mjs` (on-picture
reading time), `ffmpeg … ebur128`, `blackdetect`, `libvmaf` (encode quality), and the game's own checks
(`npm run check`, `test`, `build`, `smoke`, `measure`, `perf`, and a headless playtest).

## 6. The files

| Path | What |
|---|---|
| `index.html`, `src/main.js` | the page (the library's page contract) |
| `src/story.js` | the timeline: shots, beats, narration times |
| `src/shots/*.js` | one tableau each (17), `cards.js` the shot list |
| `src/kit/*.js` | the cast (`knight.js`, `aldric.js`, `child.js`) and the worlds (`aurelheim.js`, `court.js`, `street.js`, `courtyard.js`, `orchard.js`, `feilheim.js`), the props (`props.js`: the lantern, the banner, the sun device); `kit/README.md` is the drawing contract |
| `src/cel.js`, `fx.js`, `post.js`, `layer.js` | the engine, derived from the library's demo (MIT; `src/LICENSE-lemo-opuscar.txt`) |
| `src/pal.js`, `hud.js`, `assets.js`, `sound-events.js` | colour models, titles and captions, the plate cache, the sound events |
| `src/tests/*.js` | model sheets (`index.html?test=<name>`) |
| `voice/` | the 19 narration lines (`lines.json`) and the voice blend |
| `audio/` | the score, the mix and its checks (`audio/README.md`) |
| `tools/cues.mjs`, `tools/flash.py` | the subtitle export; the flash check |
| `style/` | the variation's style guide and its changes |
| `fonts/` | IM Fell English, Alegreya Sans (OFL) |
| `build.sh` | the one command |
| `QA.md` | the QA report: the review passes, sound, the encoded film, flashes, the game's tests |
| `fall-of-the-golden-crown.mp4`, `poster.jpg`, `subtitles_en.srt`, `subtitles_en.vtt` | the film with burned-in captions, its poster and subtitles |
| `../../src/film/` | the game's copies: `opening.webm`, `opening.mp4`, `opening-poster.jpg`, `opening.en.vtt` |

`out/` holds the working files (voice, stems, frames' videos, masters) and is not kept in git; `build.sh` makes it.

## 7. Visual verification

The library's review loop (`TECHNIQUE.md` §8), run five times (the passes and their results are in [QA.md](QA.md)):

1. the whole film rendered strictly (any tableau that fails to load is an error) at one frame a second with captions,
   tiled into contact sheets and looked at as a whole, then against the previous pass's sheets;
2. per-frame strips (1/24 s) around every key action, to check that it lands on its beat and reads, on twos or
   threes as the treatment says;
3. 1:1 crops for drawing (faces must stay hidden, lines coloured, edges clean);
4. reviewers independent of the fixers, and a verifier independent of both, each pass;
5. on the encoded film: contact sheets every 2 s from the WebM and MP4, the same frames from the master, WebM and MP4
   cropped at 2×, frame-aligned VMAF, `blackdetect`, a WCAG 2.3.1 flash check over every frame, and the last seconds
   looked at for a sign-off (`DIRECTOR.md` §11);
6. in the game: real-size screenshots of the film playing at 1600 × 900 and 360 × 640 and of the handover into play.

The film was looked at frame by frame and measured; it was not watched at full speed with sound (§9).

## 8. Deviations from the library's workflow

- **The style changed mid-production**, at the owner's word, from Pixel RPG to a variation of 80s Cel Anime (above).
- **No round of questions.** `AGENTS.md` asks one round before the treatment; the directive already answered it
  (language, length, story, script, voice, sound, delivery) and asked to begin at once.
- **Length**: 94.6 s against the directive's 70–90 s, which it allows to follow the narration ("do not rush important
  dramatic moments"): 19 lines at a storyteller's pace, the silence before the rebellion, the hard silence after the
  fall, and the title.
- **Many hands**: shots and kits were drawn by parallel agents working from the treatment, the style and the kit
  contract, each owning its files; the director wrote the timeline, the engine, the sound events and the captions,
  integrated, reviewed and decided. The library assumes one director; the treatment, the contract and the reviews
  kept one hand on the whole.
- **Subtitle holds**: every caption holds at least speech + 0.6 s and 1.8 s (`DIRECTOR.md` §7), except where a cut
  comes first: a caption never hangs over a cut, so a few end up to 0.6 s shorter. "Aurelheim." is not captioned in
  the film (the title says it); the game's WebVTT keeps it for the text mode.
- **Extra delivery for the game**: besides `DIRECTOR.md` §11 (the film, poster, `.srt`, treatment, credits, source and
  build), a clean master without burned-in captions and the game's WebM, MP4, poster and WebVTT.
- **Tools beyond the library**: ffmpeg's libvmaf for the encode quality, a WCAG 2.3.1 flash check written for this
  film (`tools/flash.py`, run on the encoded film; QA.md §5), and the game's own test harness.

## 9. Limits

- **Listening.** The mix was checked by measurement only (loudness, true peak, range, every event present in the
  mix, the voice's margin over the bed, Whisper on every line), never by ear: no audio playback was available to the
  production. The narrator's delivery and the score's emotion need a human listen.
- **Watching.** The film was reviewed from rendered frames (contact sheets of the whole film, per-frame strips around
  every key action, crops at full size) and measurements; it was not watched at full speed with sound.
- **The narrator** is synthetic speech (Kokoro-82M through `kokoro-onnx`), an original blend of two of its voices, not
  an imitation of anyone. Its range limits the last line's weight. Steam asks games to disclose pre-generated AI
  content: this voice is such content.
- **The style guide's licence**: the library's documents are CC BY-NC 4.0 with a permission to adapt them for one's own
  films; `style/STYLE.md` stays in this project and is not shipped in the game. The film itself belongs to its maker.
