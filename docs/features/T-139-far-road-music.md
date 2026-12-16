# T-139 · Music for the Far Road, its bosses and the pause menu

Status: `[IMPLEMENTED]` 2026-12-16 · Decision: D-119 · Owner's request, 2026-12-16: a fitting song for each new boss
land, an intense song for each boss, a calm, nostalgic song for the pause menu with the background slightly blurred.
All instrumental, for a dark-fantasy RPG; humming is allowed, words are not.

## The songs

All original, written as step grids and synthesised live like the rest of the music ([T-089](T-089-music.md)): no audio
files, no samples, no licences.

| Where | Song | Music |
| --- | --- | --- |
| The Sunken Shore | Low Tide Lullaby | D minor, rocking in six; a low voice hums a wedding lullaby over a harp, a bell goes under. 87 s |
| The Gallowmarch | Everyone Who Turned Back | E minor with a flat second, a slow march; bowed viol, men humming, one drum. 93 s |
| The Glass Nave | The Hymn Has Not Stopped | G minor; organ, a humming voice, glass, a music box; ends in major. 86 s |
| The Pale Orchard | What the Blossom Drinks | B minor waltz on a music box, then hummed; one chord is wrong every time round. 72 s |
| The Last Dark | Where the Sun Went | D minor sliding to B flat minor; a drone, a low crowd humming, almost nothing else. 63 s |
| The Drowned Bride | Wed to the Water | The lullaby in a storm, twelve to the bar at 124. 46 s |
| The Gallows King | The Crowd Goes Quiet | The march at 126 with stamping drums, iron and low horns. 46 s |
| The Choir of Glass | One Mouth, All Voices | The hymn as an organ toccata at 118. 57 s |
| The Marrow Queen | She Feeds the Orchard | The waltz at a run, 172. 59 s |
| The Devoured God | It Ate the Sun | Horns, chant, strings and the widest drum at 92. 63 s |
| The pause menu | The Fire Is Still Lit | Soft electric piano, a warm drifting bed, low humming, no drum, at 58. Its third part is the opening tune of *Embers of Feilheim* over kinder chords. 99 s |

- **Each boss sings its own land's tune**, faster and with everything behind it (`SHORE`, `MARCH`… in
  `songs/far-road.ts`, stretched in `songs/horrors.ts`).
- **Rage.** Voices marked `heat` wait until the boss has raged that many times, then join within half a second.
- **Humming** is synthesised: `hum` (one person) and `chant` (a row of people), lips closed, kept between D3 and F5.

## When they play

- A land's song starts a few steps inside its border, so pacing on a border does not flicker between two.
- A boss's song comes in over 0.3 s when it wakes. When it falls, or you fall or leave, the land's song returns.
- Pausing fades to the pause song; resuming returns to the bar the other song was on. Settings and Controls inside the
  pause menu keep it. Aurelheim's own score steps aside the same way.
- Arena bosses (the Guardian, Maera, Sorenna) and the road's other bosses keep the rule they had.

## The pause screen

The frozen game is blurred by 2.5 px and warmed, over 0.9 s, under a faint amber light; the HUD fades out. With reduced
motion it changes at once. CSS only (`game.css`, "Paused (T-139)").

## Verified (2026-12-16)

- `npm run check` clean; `npm test` 732 pass; build OK; smoke 15/15; `measure` exact.
- New tests: every part fits its bars, each tune rests on its chords, every fight is at least three times as busy as
  its land and has voices kept for a rage, nobody hums outside a human range, the pause song has no drum and carries
  the town's tune, and each land and boss picks its own song.
- In a running game (muted browser, sound on): every land, every fight, a rage, pause and resume in a fight, Settings
  and Skills from pause, the boss's fall and the way back to the title each played the right song. No page errors.
- Rendered offline at 100%: lands −35 to −39 dBFS, bosses −32 to −36, pause −37; the highest peak is −15.3, so nothing
  clips. The densest passages render 5 to 8 times faster than real time, like the tavern theme.

`[VALIDATE]` No one has listened to them yet: whether they fit, the balance against the attack sounds, and the cost on
a weak machine or phone are for the owner's ear.
