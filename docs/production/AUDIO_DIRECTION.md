# Audio direction

Single source of truth for sound effects, music, ambience and audio settings.

## Today `[IMPLEMENTED]`

- **The game's sounds are synthesised at runtime** with WebAudio; there are no audio files. The one recorded
  soundtrack is the opening film's (below).
  - `src/scripts/sound.ts` owns one `AudioContext`, created on first use. Three buses (`music`, `effects`, `ambience`)
    feed one `master` gain. Each gain is `(percent / 100)²`, and master's is also × 0.6, so 100 % keeps the old level.
    Changes glide over 20 ms. There's also a shared noise buffer.
  - `sfx(name)` plays one of 56 named effects. The table lists the first 42; Vesperfen added `bellChain`,
    `answerBell`, `undertow`, `deepBell` and `reedBell`, and Stjernheim reuses `answerBell` and `undertow`:

  | Group | Effects |
  | --- | --- |
  | UI | `blip`, `select`, `open`, `close`, `achievement` |
  | World | `fire`, `step`, `jump`, `land`, `door`, `talk`, `chest`, `shrine`, `crumble`, `spikes`, `gate`, `break`, `blade` (synthesised but never played: the pendulum is silent) |
  | Combat | `swing`, `hit`, `hurt`, `dash`, `die`, `soul`, `heal`, `rattle`, `bones`, `caw`, `thud`, `slam`, `roar`, `relic` |
  | Aurelheim and the portal | `portal`, `portalEnter`, `metal`, `clang`, `bow`, `arrow`, `chime`, `lightCast`, `aldricPhase`, `plate` |

- **Ambience:** wind in Feilheim (`wantAmbient()`). It falls silent in a background tab and returns with the player.
- **Music** (T-089, D-066; [feature doc](../features/T-089-music.md)): one original theme per place, synthesised live
  (`src/scripts/music/`), cross-faded between places, low under the game:

  | Where | Theme |
  | --- | --- |
  | The title and its menus | *The Crow & Crown*, an original E-minor tavern dance with cittern, bowed viol, whistle and frame drum in 6/8. One loop lasts 80 s |
  | Realm I above ground (town, rooms, the Wildlands) | *Embers of Feilheim*: a slow waltz in A minor (low whistle, harp, cello, a far bell), about 60 s |
  | Realm I below (the crypt, the Undercroft, the well) | The same theme from below: slower, muffled, sparser, more reverb, about 51 s |
  | Realm II, Vesperfen | *Bells Beneath the Flood*: drowned bells, a far choir, drips and a glassy whistle in B minor, about 120 s; in B minor and G so it sits with Vesperfen's bell effects |
  | Realm III, Stjernheim | *The Day That Would Not End*: a turning harp and glass in D with a raised fourth, at 72 beats a minute (T-111) |
  | The bag | *Where the Lantern Rests* (T-102): felt piano, choir and harp at 60 beats a minute, an 80 s loop; the area's theme returns when the bag closes |
  | Realm IV, Aurelheim | Its own score: `AurelheimAudio` (`src/game/aurelheim/audio.ts`) in six moods (`peaceful`, `tension`, `boss1`, `boss2`, `defeat`, `silent`) that follow the story beats |
  | The Far Road's five lands, its five bosses and the pause menu | Eleven songs of their own ([T-139](../features/T-139-far-road-music.md)); these bosses have music by the owner's request (D-119) |
  | An arena's boss fight (the Guardian, Maera, Sorenna) | No theme, so the telegraphs stay clear; it returns when the fight ends |

  Levels, measured offline at master and music 100%: the realm themes average about −37 to −39 dBFS, the tavern
  theme about −37 dBFS; nothing clips. The title's theme waits for the first click or key (the browser's rule).
- **Settings:** four volume sliders (`master`, `music`, `effects`, `ambience`, default 100%) in the pause menu's
  Settings → Sound tab, persisted in `yf:settings` through the storage adapter (`src/scripts/settings.ts`, D-034).
  Master `0` is mute. `yf:sound` is now only a legacy mute request: `'off'` stops new sounds at once (wind that is
  already playing ends at the next area change) and turns into `master: 0` on the next load (then removes the legacy
  key).
- **The opening film** (T-082, D-060): its soundtrack (the narration, an original chamber score on CC0 samples, foley
  and ambience) is mixed offline in `cinematics/fall-of-the-golden-crown/audio/` to −16 LUFS integrated with a −3.7 dBTP
  ceiling (the painted edition of 2026-12-14; no listening check is recorded `[VALIDATE]`), and plays in the film's own `<video>`, outside the buses: its volume is `FILM.gain` (0.85) ×
  (master / 100)². Master `0` or `yf:sound = 'off'` mutes it; the music, effects and ambience sliders do not apply.
  A skip ramps it to silence over `FILM.skipRamp` (0.25 s); the game's wind starts `FILM.windLead` (2 s) before the
  film ends, so it is rising at the cut.
- **Audio as telegraph:** wind-ups carry sounds (the Guardian roars before slams and charges; the crow caws), which
  supports R-C1.

## Direction `[PROPOSED]`

| Area | Direction |
| --- | --- |
| Identity | Sparse, melancholic, warm against cold. Feilheim and the crypt get a low drone with ember crackle and a solo melodic voice that appears at shrines. Aurelheim keeps its bright, ceremonial sound that turns sour as the corruption shows |
| Music per realm | Every realm has its own procedural set of moods: explore, tension, combat, boss phases, sanctuary. The first new one is **Feilheim and the crypt** (M2) |
| Silence | Sanctuaries and shrines are quiet: the music drops to near silence and the fire crackles. Silence is a reward |
| Telegraphs | Every enemy attack has a wind-up sound distinct within its family (R-C1). Visual cues are never audio-only (accessibility) |
| Mixing | Groups: master, music, effects, ambience, UI (the UI group shares the `effects` bus for now). Combat effects duck the music slightly. The player's hurt sound is always audible |
| Files | Procedural synthesis stays the default (small, no licensing). Recorded or licensed audio needs a provenance entry ([ASSET_MANAGEMENT.md](ASSET_MANAGEMENT.md)) and an owner decision (Q-012 covers the art and audio production method). The opening film's soundtrack is the first, by D-060 |

## Settings to build

- **M1 (T-009) `[IMPLEMENTED]`:** sliders for master, music, effects and ambience in the pause menu, stored in
  `yf:settings` through the storage adapter (D-034). They replace the single HUD toggle; "off" stays available as
  master 0.
- **M8 `[PROPOSED]`:** mono output; caption-style cues for important off-screen sounds (an archer drawing off-screen)
  `[VALIDATE]` that this is needed after playtests.

### Listening check `[VALIDATE]`

Automated test browsers run muted, so the owner checks live audio by ear:

- at 100% everything sounds as before;
- `Music` changes the themes (the title, Feilheim, Vesperfen, Stjernheim) and Aurelheim's music, and `Ambience` only the wind
  outdoors in Feilheim;
- the themes (T-089): the tavern theme is catchy and sits under the menu sounds; Embers of Feilheim and its muffled
  form below, and Bells Beneath the Flood, fit their realms and stay under the effects and the wind; the cross-fades
  between places, the silence in boss fights and its return, and Vesperfen's theme against its bell effects;
- the Far Road (T-139): each land's song, each boss's song with its rage, whether the attack warnings are still heard under them, and the pause song's fade in and out;
- `Effects` changes everything else, UI sounds included;
- `Master` `0` silences everything, and raising it brings the wind back;
- the opening film: the narrator and the score (so far checked only by measurement: loudness, peaks, the voice over
  the bed, and Whisper on every line; no one has listened to them), the film's level against the wind at the cut,
  the skip ramp, and media keys with the sound on;
- with a real gamepad in Chromium, sound should start with the first pad press (`[VALIDATE]`; Firefox and Safari do not
  count a gamepad press as user activation, so sound there waits for a click or a key, `[LIMITATION]`).

## Working rule

Before playtesting in a browser pane the owner can hear, set `localStorage['yf:sound'] = 'off'` (CLAUDE.md rule 11); it
stops new sounds at once (wind that is already playing ends at the next area change) and becomes master volume `0` on
the next load.
