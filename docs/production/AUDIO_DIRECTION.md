# Audio direction

Single source of truth for sound effects, music, ambience and audio settings.

## Today `[IMPLEMENTED]`

- **Everything is synthesised at runtime** with WebAudio; there are no audio files.
  - `src/scripts/sound.ts` owns one `AudioContext`, created on first use. Three buses (`music`, `effects`, `ambience`)
    feed one `master` gain. Each gain is `(percent / 100)²`, and master's is also × 0.6, so 100 % keeps the old level.
    Changes glide over 20 ms. There's also a shared noise buffer.
  - `sfx(name)` plays one of 42 named effects:

  | Group | Effects |
  | --- | --- |
  | UI | `blip`, `select`, `open`, `close`, `achievement` |
  | World | `fire`, `step`, `jump`, `land`, `door`, `talk`, `chest`, `shrine`, `crumble`, `spikes`, `gate`, `break`, `blade` (synthesised but never played: the pendulum is silent) |
  | Combat | `swing`, `hit`, `hurt`, `dash`, `die`, `soul`, `heal`, `rattle`, `bones`, `caw`, `thud`, `slam`, `roar`, `relic` |
  | Aurelheim and the portal | `portal`, `portalEnter`, `metal`, `clang`, `bow`, `arrow`, `chime`, `lightCast`, `aldricPhase`, `plate` |

- **Ambience:** wind in Feilheim (`wantAmbient()`). It falls silent in a background tab and returns with the player.
- **Music:** only in Aurelheim. `AurelheimAudio` (`src/game/aurelheim/audio.ts`) plays procedural music in six moods
  (`peaceful`, `tension`, `boss1`, `boss2`, `defeat`, `silent`) that follow the story beats: calm crossing, tension
  near the knights, two boss phases, the defeat. Feilheim and the crypt have **no music**.
- **Settings:** four volume sliders (`master`, `music`, `effects`, `ambience`, default 100%) in the pause menu's
  Settings → Sound tab, persisted in `yf:settings` through the storage adapter (`src/scripts/settings.ts`, D-034).
  Master `0` is mute. `yf:sound` is now only a legacy mute request: `'off'` stops new sounds at once (wind that is
  already playing ends at the next area change) and turns into `master: 0` on the next load (then removes the legacy
  key).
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
| Files | Procedural synthesis stays the default (small, no licensing). Recorded or licensed audio needs a provenance entry ([ASSET_MANAGEMENT.md](ASSET_MANAGEMENT.md)) and an owner decision (Q-012 covers the art and audio production method) |

## Settings to build

- **M1 (T-009) `[IMPLEMENTED]`:** sliders for master, music, effects and ambience in the pause menu, stored in
  `yf:settings` through the storage adapter (D-034). They replace the single HUD toggle; "off" stays available as
  master 0.
- **M8 `[PROPOSED]`:** mono output; caption-style cues for important off-screen sounds (an archer drawing off-screen)
  `[VALIDATE]` that this is needed after playtests.

### Listening check `[VALIDATE]`

Automated test browsers run muted, so the owner checks live audio by ear:

- at 100% everything sounds as before;
- `Music` changes only Aurelheim's music, and `Ambience` only the wind outdoors in Feilheim;
- `Effects` changes everything else, UI sounds included;
- `Master` `0` silences everything, and raising it brings the wind back;
- with a real gamepad in Chromium, sound should start with the first pad press (`[VALIDATE]`; Firefox and Safari do not
  count a gamepad press as user activation, so sound there waits for a click or a key, `[LIMITATION]`).

## Working rule

Before playtesting in a browser pane the owner can hear, set `localStorage['yf:sound'] = 'off'` (CLAUDE.md rule 11); it
stops new sounds at once (wind that is already playing ends at the next area change) and becomes master volume `0` on
the next load.
