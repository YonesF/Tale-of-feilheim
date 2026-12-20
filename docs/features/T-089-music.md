# Music: realm themes and the tavern theme

## Summary

- **Task:** T-089 · **Milestone:** M1 · **Priority:** the owner's request
- **Status:** done 2026-12-14 in headless Edge (muted); listening by ear is `[VALIDATE]`
- **Owning docs:** [audio direction](../production/AUDIO_DIRECTION.md) (what plays where, levels, the listening
  check), [technical architecture](../TECHNICAL_ARCHITECTURE.md#audio) (the modules)
- **Approval:** the owner's request of 2026-12-14: "Create a theme song playing in each realm fitting the realm, it
  should play at a low volume, and also create a theme song for the main menu, a Dark fantasy RPG MMO Tavern
  instrumental that should be very catchy". Recorded as
  [D-066](../DECISION_LOG.md#d-066-music-for-the-realms-and-the-title-owner-2026-12-14).

## 1. The existing system

All game sound is synthesised at run time with WebAudio (`src/scripts/sound.ts`: one `AudioContext`, buses `music`,
`effects`, `ambience` into `master`). The only music was Aurelheim's (`AurelheimAudio`, six moods). The title, Realm I
(Feilheim, its rooms, the crypt, the Undercroft, the well, the Wildlands) and Realm II (Vesperfen) had none.

## 2. What was built

Four original themes, written for this game, synthesised live like every other sound (no files, no samples, no
licences):

| Theme | Where | Music |
| --- | --- | --- |
| **Ruins Of Feilheim** | Title and creator | Owner-supplied recording, 2:57. Streams on repeat as stereo Opus in WebM through the music bus after the first gesture. |
| **The Crow & Crown** | Former title score | E minor in 6/8 at 96 dotted quarters per minute. A paired-course cittern passes the hook to a viol, then a whistle leads a reel in G. A quiet bridge and ensemble reprise lead back to the opening. 80 seconds (T-119) |
| **Embers of Feilheim** | Realm I above ground: the town, its rooms, the Wildlands | A slow waltz in A minor at 84: a low whistle over a harp's turning arpeggio and a cello holding each root, a far bell; the second verse goes to a bowed voice an octave down; a lift through F and G to the high A. About 60 s |
| **Embers of Feilheim, from below** | The crypt, the Undercroft, the well | The same tune slower (70), muffled (low-pass 1.5 kHz), with more reverb: a sparse harp, cello, a low drone, the whistle only for the lift. About 51 s |
| **The Day That Would Not End** | Realm III, Stjernheim (T-111) | D with a raised fourth at 72: a turning harp over glass, for a sky that stands still |
| **Bells Beneath the Flood** | Realm II, Vesperfen | B minor at 64: drowned bells ring a falling figure over a far choir and a deep cello, drips in the dark, and a glassy whistle sings the second half while low bells answer. Kept in B minor and G, so it sits with Vesperfen's own bell effects (D, G, B). About 120 s |

- **Aurelheim** (Realm IV) keeps its own score (`AurelheimAudio`); the realm theme is silent there.
- **Boss fights** (`bossArena.arena === 'fight'`: the Guardian, Maera, Sorenna) have no theme under them, so the telegraphs
  stay clear; it comes back when the fight ends.
- **The opening film** plays without the title theme (the film has its own score); the game's theme starts after it.
- **Low volume:** each theme's level is set in its song (`gain` 0.34 to 0.45, notes at most 0.25) and goes through the
  `music` slider. Measured offline at master and music 100%: the realm themes average −37 to −39 dBFS (peaks −23 to
  −25), the tavern −36.6 dBFS (peak −18.1). No sample clips.
- **Crossfades:** a change of place fades the old theme out over 1.6 s and the new one in over 2.2 s (the title rises in 0.52 s), the same theme
  carries on through doors that keep the realm.

## 3. How it works

- `src/scripts/music/score.ts` (pure, tested in Node): the step notation (one token per step: notes, `+` chords, `-`
  holds, `.` rests, drum hits, `!`/`?` accents), `compile()` into one list of notes per loop with swing, and
  `trackFor(areaId, theme, bossFight)`, the rule above.
- `src/scripts/music/instruments.ts`: twelve synthesised instruments (lute, harp, fiddle, whistle, hurdy-gurdy drone,
  bass, cello, choir, bell, drip, frame drum, tambourine) and a generated reverb hall, on any `BaseAudioContext`.
- `src/scripts/music/player.ts`: `wantMusic(id)`, called by the title (`main.ts`) and every frame by `Game.update()`;
  notes are put on the audio clock 0.35 s ahead every 90 ms, so the beat holds while frames come unevenly. Nothing is
  created while sound is off or before the first gesture (no autoplay warning from the music); every key, click and
  touch, and every frame's call, starts a theme that could not start before (a gamepad press is a gesture to Chromium
  but fires no event). A hidden tab fades the theme out; it starts again from the top on return. Master 0 stops it at
  once; raising master brings it back.
- The songs (`src/scripts/music/songs/`) load as their own chunks (1–2.4 kB each) the first time they play.
- `renderMusic(id, seconds)` renders a theme offline (dev and the level measurements above).

## 4. Verification

- `npm run check` clean; `npm test` (new `tests/music.test.ts`: the notation, every part's length per section, note
  ranges, quiet levels, and the place rule); build; smoke 15/15; `measure` exact; `perf` within budget (it runs muted,
  so the synthesis itself is not in its numbers).
- A headless playtest with sound on in a muted browser (14 checks): silent before a gesture and with sound off; the
  tavern theme after the first click; Embers of Feilheim in the town and the Wildlands, from below in the crypt,
  Vesperfen's theme in Vesperfen; none in a boss fight and back after it; master 0 and back; nothing over Aurelheim's
  score; the tavern theme again after quitting to the title; no errors.
- Offline renders of each theme measured for level and clipping (above).
- An independent review (two reviewers, each finding checked by a third) found and fixed: one reverb shared by every
  theme, so an old theme's notes rang on under the new one; notes missed during a stall played all at once (now
  skipped); a song that would not load was retried every frame (now on a new place or input); `yf:sound = 'off'` did
  not stop a playing theme (now checked each tick); Vesperfen's second bell figure written over the wrong chords; a C
  against C# in the tavern's stomp; Feilheim's split bars changing chord off the beat (now on the third beat).

## 5. Not verified

- `[VALIDATE]` **Review on speakers.** The test browsers are muted; whether the tavern theme is catchy, the realm
  themes fit, and the levels sit right under effects and the wind is for the owner's ear (the listening check in
  [AUDIO_DIRECTION.md](../production/AUDIO_DIRECTION.md#listening-check-validate)).
- `[VALIDATE]` The synthesis's cost on a weak machine (perf runs muted); Firefox and Safari.

## Since then

[T-139](T-139-far-road-music.md) added eleven songs and eleven instruments, songs for the Far Road's boss fights, and the pause menu's.

T-102 added a thirteenth instrument, a felt piano, and the bag's own theme at gain 0.44, so song gains run from 0.34 to
0.44 before T-119. Opening or closing the bag fades the old theme out over 0.85 s and the new one in over 0.72 s, and the area's theme
resumes at the start of the bar it left. T-111 added Stjernheim's theme, the sixth song.
