# Player-experience audit, 2026-12-12

How the build at `8646852` holds a player, from the first minute to a hundred hours, and where each weakness is
already planned or needs the owner. A dated snapshot (T-061), never updated. The live state is in
[DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md); the starting point was [PROJECT_AUDIT.md](PROJECT_AUDIT.md).

Every finding says how it is known:

- **Tested:** seen in the running game (headless Edge at 1280 × 720, sound off, a fresh save, Begin pressed by script).
- **Code:** read in the source; true for every player.
- **Measured before:** from earlier bot playtests, named with their date.
- **Assumed:** a judgement or an estimate, not measured.

## Verdict

The build plays well where it exists. It starts at once, moves crisply and fights fairly. It is not yet an exceptional
game: in its first line it speaks as a portfolio, its rewards have little to buy, death costs nothing, and it has
nothing to offer after the first hour or so. Each of these is already planned (D-043–D-045, T-054–T-060 and M2's
slice) or waits on the owner (Q-004, Q-013, Q-016, Q-017). The audit adds the evidence and two proposals.

## By horizon

| Horizon | What the player meets | Holds them | Loses them | Planned or open |
| --- | --- | --- | --- | --- |
| First minute | The Awakening Grounds and the Old Wanderer | **Tested:** the loop runs 79 ms after Begin, and the wanderer answers the keys about 0.4 s in | **Tested:** an achievement toast, "The Awakening", for pressing Begin; "ADVENTURE MODE" over the hearts. **Code:** the Old Wanderer's first line welcomes the traveller to "the realm of Yones Feili: junior developer of maps, data and AI" | D-045 removes the introduction and the label as the services arrive; T-062 proposes earning "The Awakening" in play; Q-017 asks to rewrite the introduction first |
| Five minutes | The town strip (200 columns); the Hall, the Library and the Guild; the Cloakwright's stall; the map | **Code:** five capes on sale give souls a first use; the crow hints at an illusory wall | **Code:** the buildings open portfolio panels (About, Skills, Projects); the cheapest cape costs 30 souls and the wanderer starts with none. **Tested:** the map offers "Fast travel to any place you like. Nothing is locked.", so it answers every question before the player asks it | D-045 (services), T-058 (the explored map and travel), [design/EXPLORATION.md](design/EXPLORATION.md) |
| Thirty minutes | The Hollow Crypt: skeletons, crows, traps, shrines and blessings, relic chests, lore tablets, the optional Guardian | **Measured before** (2026-12-02, the portfolio's version): a careful player beats the Guardian nearly every time, a player who mashes about half the time. **Code:** the hollow wall to the ossuary, a secret hinted from inside the world | **Code:** dying sends the wanderer to the last shrine with every soul and relic kept, so risk weighs nothing; souls buy only capes (540 for all five) | Q-004 (death in the open world), D-045 (stores), M2's economy |
| One hour | Aurelheim and King Aldric | **Measured before** (2026-12-03): a careful bot reached the court in about 96 s and Aldric's last threshold in about 47 s; Aurelheim is a realm with its own look, foes, music and story beat | **Code:** after Aldric nothing new opens; growth is relics, blessings and capes | M2's slice, Q-016 (growth from discovery), D-043 |
| 10, 50 and 100 hours | Nothing yet | — | **Assumed:** everything that exists can be seen in well under two hours: crossing every area at run speed takes about 2 min 10 s (computed from 745 columns at 92 px/s), and the measured fights are short | The far larger Feilheim to dig into and build on, homes and townsfolk, techniques (M2–M4), descents behind the Gate Below (M5). **Assumed risk:** the long horizons rest wholly on plans; the proving ground (T-060) is the first place any of them can be tried |

## What to protect

These hold players today, so every change is checked against them:

1. **The instant start.** Begin to control in under a second (tested above).
2. **The feel.** Movement, the blade, the dash and the foes' timings, pinned by `npm run measure`, which every engine
   task keeps exact.
3. **Fair fights.** The balance targets of 2026-12-02 and 2026-12-03.
4. **Secrets hinted from inside the world** (W-3), and realms that each feel like a place of their own (W-1).

## Proposals for the owner

- **T-062:** earn "The Awakening" in play, for example by kindling the first shrine, or retire it. Today it rewards
  pressing Begin, which teaches that achievements mean nothing. It belongs with Q-013's review of the achievements.
- **Q-017:** rewrite the Old Wanderer's first lines now, ahead of the services D-045 brings. They are the first words
  every player reads, and they introduce the developer instead of the world. A draft would point at the game's real
  questions: the light under the mausoleum, and what sleeps below.

Not new, already planned: the map's "Nothing is locked" goes with T-058, death with Q-004, and growth with Q-016.

## Limits

- Only the first minute was played. Every later horizon comes from the code, from bot playtests of the portfolio's
  version (2026-12-02, 2026-12-03), or from estimates.
- No person has played this build for this audit. M2's playtests with people
  ([production/TESTING_AND_QA.md](production/TESTING_AND_QA.md#playtest-harness)) are where the horizons get measured.
- No player-facing change was made with it: both proposals touch the game's identity, which is the owner's call
  (CLAUDE.md rule 2).
