# The open fifth · 2026-12-14

Run `AUDIO_ONLY=1 sh build.sh` from this folder's parent in Git Bash with the installed Lemo-Opuscar library.
This route requires the existing subtitled master and game MP4/WebM. It keeps original copies in out/,
checks the compressed picture hashes, and leaves captions and all drawing code alone. The full picture
rebuild is a separate route with its original loudness target. See [the shot sheet](CUES.md).

The new score uses the CC0 libraries named in CREDITS. Its rising fifth contracts during the march and
returns without its last note after the fall. The current narrator is Gemini 3.8 Flash TTS, Algenib. The original continuous performance lives in
voice/Algenib.flac. voice/conform.py cuts the 19 lines at breath boundaries and fits longer lines to
picture with pitch-preserving Rubber Band. A normal rebuild is offline. voice/gemini.py is an optional
new recording session using the local key, run from the cinematic directory with Algenib as the argument.
A new performance requires new cut points. The previous Kokoro session is archived in voice/tts_blend.py. The new mix keeps the original
picture cues and procedural sound recipes, with fresh variations, spatial staging, levels and ducking.

Use mix_voice, mix_music, mix_foley, environment and passage in out/audio/stems at unity gain.
mix_amb is an alternative sum of environment and passage. Only use score buses listed in the current
out/audio/score.json. These are before mix automation. The 24-bit master is out/audio/mix.wav.

Previous Kokoro review (historical). Pass one measured −16 LUFS and 3.8 LU range. Recognition flagged five isolated lines and the loudest
moment occurred at the awakening. Retakes, a quieter clash, revised line levels and a score swell after
the last battle phrase moved the maximum to 62.60 s and expanded the range to 5.4 LU. Pass two measured
−16 LUFS and −3.75 dBTP. Minimum speech margin was 10.4 dB per line and 6.5 dB per active half second.
The isolated name was transcribed as Oral Hymn and the full mix as Orelheim. The isolated check for line
eight expects an abbreviated reference, while both encodes include the scripted And. Full-sequence ASR
missed But on line six, recovered in both decoded excerpts. No subjective listening or hardware sign-off.
See out/audio/mix.json for all automated results.

The revised mix carries cello and viola from 46.03 to 49.00 across the old wind-only gap. This pickup lives in mix.py on the music stem, after the scene gate.

## Original production notes (superseded)

# The Fall of the Golden Crown: the sound

The score, the foley and ambience, the mix and its checks for the opening film of Tale of Feiliheim (94.6 s).
The timeline is `src/story.js` (SHOTS, T, VO, CUES): the score, the events and the mix all read their times from it.

| File | What it does |
|---|---|
| `audio/score.py` | The original chamber score, played on CC0 sampled instruments through the library's `core/audio/sampler.py` → `out/audio/score.wav` (48 kHz float32), `score.json` (the cue map as built), `stems/score_<group>.flac` with `--stems` |
| `src/sound-events.js` | The foley and ambience as events `{type, t, d, v, p, …}`, timed from story.js; `main.js` hands them to the page as `window.EV` |
| `audio/mix.py` | Narration + score + foley + ambience → `out/audio/mix.wav` (48 kHz stereo PCM 24), `stems/mix_{voice,music,foley,amb}.flac` (they sum to mix.wav), `mix.json` (every measurement below) |

## Rebuild

```sh
LIB=/c/Users/Danie/lemo-opuscar                 # the Lemo-Opuscar library
PROJ="/c/Users/Danie/Desktop/Projects/Tale of Feiliheim/cinematics/fall-of-the-golden-crown"
PY="$LIB/.venv/Scripts/python.exe"              # Windows; $LIB/.venv/bin/python on macOS / Linux
export LEMO_FETCH=0                             # nothing is downloaded: VSCO 2 CE and VCSL are already in the library
cd "$LIB"
"$PY" "$PROJ/audio/score.py" --stems            # the score                                      about 25 s
"$PY" "$PROJ/audio/mix.py" --asr                # events, mix, measurements, speech check        about 50 s + 20 s
```

`mix.py` first exports the events with the library's tool (`node core/render/events.mjs <PROJ> --q lenient=1 --out
out/audio/events.json`), renders the score itself if `score.wav` is missing or older than `score.py` / `story.js`,
then mixes and measures. Options: `--no-export` (reuse events.json), `--events FILE`, `--no-stems`, `--asr`
(faster-whisper small.en, offline). It needs Node, ffmpeg 7 (the ebur128 cross-check) and the library's `.venv`.
`build.sh` steps 2-3 run the same two scripts; `mux.sh` then takes the film to -14 LUFS / -1.2 dBTP, which on this
mix is a linear +2 dB. Both renders are deterministic: `score.py` re-renders sample-identical.

## Cue map as built

A 60 bpm grid (one beat = 1 s, bars of 4 from 1.6 s) carries the music to the fall; free time after it.
Motifs: *the Oath* (the captain): a rising fourth, three steps up, a turn. *The Crown* (Aldric): the anthem's top line,
slow and falling, later bent.

| Cue | Time (s) | Key / harmony | Instruments | Motif and moments |
|---|---|---|---|---|
| (black) | 0.0-1.6 | — | no music: warm wind fades in, a far bell (G3) at 1.2 | |
| A Dawn | 1.6 | C major colour, F - G - Am (the game's peaceful harmony) | harp (sweep, triplet arpeggios), violins, violas, cellos (pad), tubular bell (D5 at 5.6), horns | horn swell on the cut to the gate (8.6) |
| B Order | 11.6 | Am - C - F - G | solo horn, harp quavers, string pad, tubular bell (G4 at 13.6), timpani roll, harp + glockenspiel | the Oath on horn: G3-C4, D4-E4-F4, G4-F4-E4-F4, held F4; harp and glockenspiel as the gauntlet opens (21.6) |
| C Crown | 23.6 | D - A - Bm - G, two beats each (the game's royal anthem) | full organ + organ pedal, horns, trombones, tuba, trumpet, strings, timpani | the Crown on trumpet: D5 F#5 E5, E5 C#5, D5 B4, B4 A4 G4, A4 |
| C bend | 31.6 | D sags to Db against D held in the strings | organ and brass warped; a low string swell and a violin cluster C#6-D6-Eb6 on the crimson glint (32.4) | the Crown's last A bends to G# |
| D Waning | 33.6 | Dm - Bb - Gm - A (the game's tension harmony), cut off unresolved on A | cellos spiccato quavers + contrabass pizzicato (the ostinato), muted horn, low string pad, detuned tubular bells (A4 -38 / +16 cents, D5 -45 cents), trombones + violin tremolo swell on A, timpani | |
| E Silence | 46.6-49.0 | — | nothing | the mix keeps only a faint wind to 48.6, then the heartbeat |
| F Rebellion | 49.0 | D minor on a D pedal, A on the clashes | contrabass + cellos + tuba pedal (crescendo), timpani quavers then semiquavers, trombones + horns, rising violin tremolo + violas; brass, timpani and bass-drum stabs on the clashes (57.8, 58.25) | the Oath in D minor on low brass |
| G Fall | 58.6 | Dm - Bb - Gm - A, a chord a beat; Bb fff at 62.2 (deceptive); pp Dm | full brass (tuba, trombones, horns with staccato accents, trumpets), violin tremolo, timpani semiquavers and roll, bass drum, suspended-cymbal crescendo peaking on the climax, tam-tam, crash | the climax at 62.2; digital zero from 65.6 |
| H Ages | 68.6 | a drone on C; organ F/C, Fm/C (75.0), open C-G (77.6) | organ pedal C2, cellos C3 + violas G3, soft organ, tubular bell G4 at 68.6 and at 77.6 | the last bell as Feilheim's silhouette stands (77.6) |
| I Awakening | 81.6 | C | harp harmonics (G5 E6 C6 D6 G5), bowed-vibraphone halo, solo flute | the Oath on flute, G4-C5-D5-E5, the E wavers and breaks off (~88.6) |
| I title | 90.4 | C major | harp rolled chord, string pad pp, hand chime G5 | the mix fades it 91.9 → 93.4 (`music_ride()`); the score ends at 94.0 |

## Foley and ambience as built (TREATMENT §9, row by row)

88 events (121 with the 19 lines and 14 cues). `mix.py` checks every row: each type is in the events inside the row's
shots and reaches the final mix (its loudest 10 ms after all gains and gates, dBFS).

| Row | Ambience (beds) | Foley | Loudest in the mix |
|---|---|---|---|
| T01-T03 Dawn | `wind_warm` 0-12.2, `river` 1.6-8.6, `birds` 2.0-11.2 | `bell_far` 1.2 (G3), 9.0 (G4, with the title), 10.75 (E4), 12.1 (C4, rings over the Order: L-cut); `wings` 4.4; `banner` 8.75, 10.1 | -32 to -50 |
| T04-T05 Order | `air_open` 11.3-23.8 | `armour` 12.2 13.35 15.1 16.6, `pennant` 11.9 14.6 16.2, `steps_child` 17.75 18.1 18.45, `lantern_creak` 18.9 20.6, `gauntlet` 21.6 | -43 to -54 |
| T06-T07 Crown | `court_air` 23.2-32.1, `braziers` 23.6-32.1 | `step_stone` ×5 from 22.6 (J-cut), `rustle` 24.2 26.8, `glass_shimmer` 32.25 | -31 to -56 |
| T08-T10 Waning | `wind_street` 33.6-46.6 | `shutter` 34.4 35.5 36.6, `candle_snuff` 37.4, `boots` ×10 lockstep 38.6-43.1, `sword_draw` 44.4 | -33 to -47 |
| T11-T12 Rebellion | `wind_faint` 46.6-49.6 (the silence), `torches` 49.0-58.6 | `heartbeat` 48.6, `armour_turn` 49.6, `sword_draw` 53.0 (rings), `clash` 57.8 58.25 | -19 to -54 |
| T13-T14 Fall | — | `blade_ring` 58.6, `dark_resonance` 59.8 (swells in from 58.95), `blade_snap` 60.8, `body_fall` 61.6, `thunder_far` 62.25, `lantern_roll` 64.6 | -28 to -37 |
| T15-T16 Ages | `wind_cold` 67.8-81.6 (J-cut), `time_rush` 72.6-78.2 | `cloth_tear` 69.0, `dust` 69.25 70.9, `crow` 70.3 76.4, `stone_settle` ×7 73.0-78.6 | -31 to -65 |
| T17 Awakening | `wind_grass` 81.0-93.0, then `wind_game` 91.6-94.6 | `leaves` ×4, `heartbeat` 86.6 87.2, `armour_shift` 87.2, `breath` 87.55, `ember` 88.2 | -23 to -61 |

`wind_game` is the game's own ambient wind (src/scripts/sound.ts: uniform noise, low-pass 380 Hz swept ±160 Hz at
0.08 Hz, gain 0.06 × master 0.6), placed at -2.0 dB so that after mux.sh's +2 dB it plays at the game's own level.

## The mix chain (mix.py)

- **voice**: each line high-passed at 75 Hz, compressed 2.5:1, peak-limited, every line to the same loudness
  (spread 0.4 LU), one light room.
- **music**: score.wav ducked 8 dB under every line (80 ms attack ending on the first syllable, 1 s release cut short
  at the next cue or clash), its 300-3000 Hz band 6 dB lower still, and deeper where the voice is still masked:
  `fit_dips()` is a dynamic EQ keyed by the voice that holds every line at ≥ 10.5 dB and every half-second of speech
  at ~7 dB over the bed. This build: l03 -5.5 dB for 0.56 s (the horn's Oath), l05 -7.6 dB for 0.57 s (the anthem's
  brass), l11 -2.5 dB for 0.52 s, l12 -4.8 dB through the line (the Fall at full density). The climax at 62.2 lands at full.
- **foley**: one recipe per event type (the function name in mix.py is the type), sent to the room of the shot.
- **amb**: the beds, ducked 3 dB under the voice; the silence's faint wind and the game's wind are never ducked.
- **gates**: 46.6-48.6 everything but the faint wind is gated; 65.6-66.4 every sample is exactly 0.
- **master**: to -16 LUFS integrated, with a 4× oversampled true-peak limiter at -3.7 dBTP. It touches only the two
  clashes (57.8, 58.25) and the climax (62.2-63.5), at most -4.6 dB at 62.42 s. After mux.sh's +2 dB the film peaks at
  -1.7 dBTP, so the loudnorm stays linear and mux.sh's own -1.6 dBFS limiter stays idle.

## Instruments (exact sample folders)

All CC0 1.0, under `<LIB>/core/audio/instruments/`. `sampler.credits(names)` gives the line for the credits:

> Samples (CC0): VS Chamber Orchestra: Community Edition (Versilian Studios), Versilian Community Sample Library (Versilian Studios)

| Name | Folder (file filter) |
|---|---|
| violins | `vsco2ce/Strings/Violin Section/susVib` |
| violins_trem | `vsco2ce/Strings/Violin Section/Trem` |
| violas | `vsco2ce/Strings/Viola Section/susvib` |
| cellos | `vsco2ce/Strings/Cello Section/susvib` |
| cellos_spic | `vsco2ce/Strings/Cello Section/spic` |
| contrabass | `vsco2ce/Strings/Solo Contrabass/SusVib` |
| contrabass_pizz | `vsco2ce/Strings/Solo Contrabass/Pizz` |
| flute | `vsco2ce/Woodwinds/Flute/susvib` |
| horn, horn_stac | `vsco2ce/Brass/F Horn/sus`, `vsco2ce/Brass/F Horn/stac` |
| trumpet, trumpet_stac | `vsco2ce/Brass/Trumpet/sus`, `vsco2ce/Brass/Trumpet/stac` |
| trombone, trombone_stac | `vsco2ce/Brass/Tenor Trombone/sus`, `vsco2ce/Brass/Tenor Trombone/stac` |
| tuba | `vsco2ce/Brass/Tuba/sus` |
| organ | `vsco2ce/Keys/Organ/Loud` (Man3) |
| organ_soft | `vsco2ce/Keys/Organ/Quiet` (Man3) |
| organ_pedal | `vsco2ce/Keys/Organ` (Pedal) |
| timpani | `vsco2ce/Percussion/Timpani` |
| bass_drum | `vsco2ce/Percussion` (`^BDrumNewhit`) |
| crash | `vsco2ce/Percussion` (`^cymbal-crash1`) |
| gong (tam-tam; also mix.py's `dark_resonance`) | `vsco2ce/Percussion` (`^gongHit`) |
| harp | `vcsl/Chordophones/Composite Chordophones/Concert Harp` |
| tubular_bells | `vcsl/Idiophones/Struck Idiophones/Tubular Bells 1` |
| glockenspiel | `vcsl/Idiophones/Struck Idiophones/Glockenspiel` |
| hand_chimes | `vcsl/Idiophones/Struck Idiophones/Hand Chimes` |
| vibraphone_bowed | `vcsl/Idiophones/Struck Idiophones/Vibraphone/Bowed` |
| sus_cymbal | `vcsl/Idiophones/Struck Idiophones/Suspended Cymbal 1` |

All the other sounds (bells far off, wind, steel, fire, birds, the heartbeat...) are synthesised in mix.py.

## Measurements (build of 2026-12-13)

Cross-checked with an independent script (ffmpeg's ebur128 and FFT band powers, sharing no code with mix.py).

**Loudness.** Integrated -16.0 LUFS (ffmpeg -16.0), LRA 4.9 LU, true peak -3.75 dBTP (ffmpeg -3.7), sample peak
-3.76 dBFS, no sample at or near full scale. After mux.sh: -14 LUFS, about -1.7 dBTP. The loudest moment is
momentary -10.6 LUFS at 62.9 s and short-term -13.0 LUFS at 63.6 s, both in the fall. The stems sum to mix.wav to
within -132 dBFS.

**Sections** (Leq K-weighted; RMS in 0.5 s windows, dBFS):

| Section | Span (s) | Leq (LUFS) | 0.5 s RMS min / median / max |
|---|---|---|---|
| black | 0-1.6 | -34.9 | -59.9 / -47.2 / -33.4 |
| A Dawn | 1.6-11.6 | -17.1 | -32.9 / -18.6 / -15.4 |
| B Order | 11.6-23.6 | -16.6 | -32.5 / -19.3 / -15.6 |
| C Crown | 23.6-33.6 | -16.5 | -29.8 / -19.0 / -15.2 |
| D Waning | 33.6-46.6 | -16.7 | -37.5 / -18.9 / -15.9 |
| E Silence | 46.6-49.0 | -36.8 | -56.2 / -56.0 / -55.8 |
| F Rebellion | 49.0-58.6 | -16.1 | -34.3 / -18.5 / -15.9 |
| **G Fall** | 58.6-65.6 | **-14.4** (the loudest) | -20.2 / -17.6 / -13.5 |
| zero | 65.6-66.4 | — | digital zero |
| line 14 | 66.4-68.6 | -16.9 | -24.5 / -18.2 / -17.1 |
| H Ages | 68.6-81.6 | -17.7 | -38.3 / -19.9 / -15.1 |
| **I Awakening** | 81.6-94.6 | **-19.1** (the quietest music section) | -51.7 / -27.4 / -15.9 |

**The silences.** 46.6-48.6: RMS -56.0 dBFS, peak -42.8 dBFS, spectral centroid 754 Hz; the voice, music and foley
stems are exactly zero there, only the faint wind sounds. 65.6-66.4: 38 400 samples, none non-zero (the sound stops
at 65.600 and starts again with line 14 at 66.400).

**The ending.** The last 2 s are the wind alone: 0.5 s windows at -49.6 / -50.1 / -49.4 / -51.7 dBFS, 96 % of the
energy from the wind, 97 % below 1 kHz (centroid 408 Hz); the score is at -59 dBFS by 92.6 s and silent from 94.0 s.
The film ends on a 0.25 s fade to zero.

**The voice over the bed**, 300-3000 Hz, from the stems (music + foley + ambience; music + foley alone is the same or
higher), and what faster-whisper small.en hears in mix.wav:

| Line | Span (s) | Line SNR (dB) | Worst 0.5 s (dB) | ASR WER | Heard |
|---|---|---|---|---|---|
| l01 | 2.42-8.34 | 16.1 | 7.1 | 0.00 | Long ago, before darkness claimed these lands, there stood a kingdom bathed in golden light. |
| l02 | 9.44-10.65 | 15.5 | 14.1 | 1.00 → 0.00 | Borilheim. (with the names as hotwords: Aurelheim.) |
| l03 | 12.42-17.03 | 14.1 | 6.3 | 0.00 | Its people lived in peace, protected by the swords of the royal order. |
| l04 | 17.82-22.82 | 16.8 | 9.0 | 0.00 | And among its knights stood a captain, bound by an oath to protect the innocent. |
| l05 | 23.82-27.59 | 12.3 | 7.0 | 0.00 | For many years, they served a king, beloved by his people. |
| l06 | 28.82-32.53 | 12.8 | 7.2 | 0.10 | even the brightest crown may cast the darkest shadow. |
| l07 | 33.82-38.08 | 16.8 | 11.8 | 0.00 | His wisdom turned to fear, his mercy to judgment, |
| l08 | 38.82-43.12 | 18.5 | 12.9 | 0.00 | and those sworn to defend the kingdom became servants of his will. |
| l09 | 43.82-45.93 | 14.5 | 10.4 | 0.00 | Brother turned against brother. |
| l10 | 49.02-51.63 | 26.7 | 17.6 | 0.00 | Yet one night refused to kneel. |
| l11 | 52.82-57.73 | 13.4 | 7.2 | 0.07 | captain raised a sword against the crown that they had once sworn to serve. |
| l12 | 58.82-62.11 | 10.5 | 8.0 | 0.00 | But courage alone could not stop what had begun. |
| l13 | 63.62-65.30 | 18.5 | 14.2 | 0.00 | The captain fell. |
| l14 | 66.43-68.25 | 44.2 | 42.4 | 0.00 | The kingdom followed. |
| l15 | 69.42-72.66 | 20.0 | 12.2 | 0.00 | Ages passed, its name was forgotten. |
| l16 | 74.02-78.06 | 19.6 | 14.1 | 0.00 | Where golden towers once stood, only ruins remain. |
| l17 | 79.62-80.77 | 21.2 | 21.3 | 0.00 | Feilheim, |
| l18 | 82.22-86.14 | 26.2 | 22.7 | 0.00 | and now beneath the ashes of a forgotten age. |
| l19 | 88.02-90.07 | 25.3 | 21.8 | 0.00 | The Captain Awakens |

Every line is at least 10.5 dB over the bed (the brief asks for about 9) and every half-second of speech at least
6.3 dB. Knight/night and passed/past count as the same word. Whisper drops the first word of l06 ("But") and l11
("The"). Unprompted, it spells the invented, vowel-initial *Aurelheim* at random: Orelheim on the clean voice,
Boralheim, Borilheim or Borrelheim in the mix, and still wrong with the beds 20 dB down. So that is the model's guess at an
unknown name, not masking. Given the film's two names as hotwords, it hears "Aurelheim."

**Checks in mix.json, all passing:** integrated loudness in -18..-14 LUFS; true peak < -1 dBTP; no clipping; the
silence holds only the faint wind; digital zero at 65.6-66.4; every line ≥ 9 dB and every half-second ≥ 6 dB over the
bed; every row of TREATMENT §9 in the events and in the mix; every event reaches the mix (≥ -70 dBFS); the last 2 s
are a soft wind bed with the score gone; the fall is the loudest section and holds the loudest moment; the awakening
is the quietest section; mux.sh can stay linear (LRA ≤ 11, TP - I ≤ 12.8); the ASR check.

**Render times** (this PC): score.py 25 s; mix.py 49 s, 68 s with `--asr` (the events export takes a few seconds).

## Changes in this pass, and where the build differs from the treatment

- Added `blade_ring` at 58.6 (§9's T13 row has "a blade ring", which was missing): a steel ring above 3.5 kHz that rings
  over the start of line 12 without covering it.
- The first of the city bells moves from 9.4 to 9.0, with the AURELHEIM title as §7 has it, so it no longer strikes on
  the word's onset.
- `dark_resonance` is darker (body low-passed at 420 Hz instead of 900, swell at 1400 instead of 2500): it was masking
  line 12's words.
- `fit_dips()` replaces the fixed band dip (line 12 was at 8.5 dB); `music_ride()` fades the title chord so the last
  2 s are wind; new checks: half-seconds of speech, §9 row by row, every event's presence, the ending; the ASR check
  retries failing lines with the invented names as hotwords.
- The true-peak ceiling goes from -3.4 to -3.7 dBTP. At -3.4, mux.sh's +2 dB would have left peaks at -1.4 dBTP, which
  its -1.6 dBFS safety limiter would have had to catch.
- §7 puts the last bell with line 17 at 79.6. It rings at 77.6, where story.js has Feilheim's silhouette stand
  (`T.agesRise`), so the one-word line "Feilheim." stays clear.
- §7 starts the game's wind at 92.6. Here it fades in over 91.6-93.0 under the fading grass wind and is the only sound
  from about 92.9.
