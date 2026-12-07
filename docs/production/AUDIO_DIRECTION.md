# Audio direction

Single source of truth for sound effects, music, ambience and audio settings.

## Today `[IMPLEMENTED]`

- **Everything is synthesised at runtime** with WebAudio; there are no audio files.
  - `src/scripts/sound.ts` owns one `AudioContext`, created on first use, with a master gain of 0.6 and a shared
    noise buffer.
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
- **Settings:** one on/off toggle in the HUD, stored as `yf:sound`. Sound is **on by default**. There are no volume
  controls.
- **Audio as telegraph:** wind-ups carry sounds (the Guardian roars before slams and charges; the crow caws), which
  supports R-C1.

## Direction `[PROPOSED]`

| Area | Direction |
| --- | --- |
| Identity | Sparse, melancholic, warm against cold. Feilheim and the crypt get a low drone with ember crackle and a solo melodic voice that appears at shrines. Aurelheim keeps its bright, ceremonial sound that turns sour as the corruption shows |
| Music per realm | Every realm has its own procedural set of moods: explore, tension, combat, boss phases, sanctuary. The first new one is **Feilheim and the crypt** (M2) |
| Silence | Sanctuaries and shrines are quiet: the music drops to near silence and the fire crackles. Silence is a reward |
| Telegraphs | Every enemy attack has a wind-up sound distinct within its family (R-C1). Visual cues are never audio-only (accessibility) |
| Mixing | Groups: master, music, effects, ambience, UI. Combat effects duck the music slightly. The player's hurt sound is always audible |
| Files | Procedural synthesis stays the default (small, no licensing). Recorded or licensed audio needs a provenance entry ([ASSET_MANAGEMENT.md](ASSET_MANAGEMENT.md)) and an owner decision (Q-012 covers the art and audio production method) |

## Settings to build `[PROPOSED]`

- **M1 (T-009):** sliders for master, music, effects and ambience, stored through the storage adapter. They replace
  the single toggle; "off" stays available as master 0.
- **M8:** mono output; caption-style cues for important off-screen sounds (an archer drawing off-screen) `[VALIDATE]`
  that this is needed after playtests.

## Working rule

Before playtesting in a browser pane the owner can hear, set `localStorage['yf:sound'] = 'off'` (CLAUDE.md rule 11).
