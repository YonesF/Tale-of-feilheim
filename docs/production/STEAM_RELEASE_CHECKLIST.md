# Steam release checklist

Single source of truth for the platform and release requirements, and **when** each one is scheduled. Per the
directive, platform integrations are not built early. Their dependencies are prepared in the milestones listed, and
the integration itself happens in M9.

## Requirements from the directive

| Requirement | Today | Prepared in | Done in | Depends on |
| --- | --- | --- | --- | --- |
| Steam achievements | 15 browser achievements, 12 reachable (`yf:ach`) | M1: an achievements adapter interface | M9 | Q-013 (the list must contain no impossible achievement); desktop wrapper and Steamworks bridge (D-013) |
| Steam Cloud saves | One localStorage save | M1: save v1 and the `SaveStore` adapter (T-003) | M9 | A file-based store in the wrapper |
| Controller support | A standard gamepad plays and works every menu, with Xbox names (T-010, D-035; real controller `[VALIDATE]`) | M1: gamepad through the Gamepad API (done, T-010) | M8: Steam Input glyphs, Steam Deck verification | Input sources (TD-010) |
| Keyboard and mouse | Keyboard play; menus and panels work with both keyboard and mouse (T-009) | — | M8: full mouse support in menus | UI components |
| Configurable controls | Fixed key map | M1: an action map with rebinding in the data model | M8: a rebinding screen | Settings |
| Graphics settings | Screen shake switch in Settings (T-009); automatic integer scaling | — | M8: scale mode, screen shake, effects density (low-end particle pool exists) | Settings |
| Audio settings | Four volume sliders (`master`, `music`, `effects`, `ambience`) in Settings (T-009) | M1: volume sliders (done, T-009) | M8: full mix | `sound.ts` buses |
| Resolution, fullscreen, windowed | In the browser: a Fullscreen switch and a Resolution choice (Auto, 1280 × 720, 1600 × 900, 1920 × 1080) that scales one game frame to fit (T-083, D-061) | M3: the desktop spike maps them to native window modes | M9 | Desktop wrapper |
| Reliable save and load | Unversioned, written every soul (TD-003) | M1: T-003 | M8: stress tests | — |
| Save versioning and migration | None | M1: T-003 | Every later milestone keeps migrations | — |
| Accessibility options | Reduced motion override (`System`/`On`/`Off`) and screen shake switch in Settings (T-009); labelled controls | M1: screen shake toggle and reduced motion override (done, T-009) | M8: text size, assists (Q-015), colour-blind review of telegraphs | Settings |
| Localisation-ready | Inline strings (TD-007) | M2: new text in string tables | M8: all text migrated; M9: languages (Q-009) | — |
| Performance | `npm run perf` and a baseline within the proposed budgets on the development PC, also with its CPU throttled 4× (T-012) | M1: baseline (T-012, done) | M8: budgets met on the Steam Deck | — |
| Error handling, crash prevention | A load failure shows a message and a way back | M1: no silent save loss | M8: an error boundary around the loop; crash logs in the desktop build | Desktop wrapper |
| Onboarding, tutorials | A safe start, one-time tips, diegetic hints | M2: the vertical slice's first hour | M8 | — |
| Pause menu | Built in T-009 (`Resume`, `Settings`, `Controls`, `Return to title`; D-034) | M1: T-009 (done) | — | UI components |
| Professional main menu | Continue, New game, Settings, Credits (T-047) | M2: save slots | M8: polish | Save slots |
| Credits | The maker and the font licences (T-047) | — | M8 | Asset provenance |
| Asset licensing | Fonts unrecorded; third-party logos and personal data present | M1/M2: Q-002 and the provenance table | M8: audit | [ASSET_MANAGEMENT.md](ASSET_MANAGEMENT.md) |
| Production-ready builds | `vite build` for the web | M3: desktop spike | M9: signed desktop builds for Windows (and Linux/Steam Deck; macOS optional) | D-013 |
| Release testing | — | M2: playtests | M9: a full test plan, Steam Deck verification, a staged release | — |

## Store and business (M9) `[PROPOSED]`

- **Steamworks:** a Steamworks partner account and the app fee, the store page, capsule art in every required size,
  a trailer, screenshots, a description, tags and system requirements.
- **Content survey:** age ratings (IARC through Steam), a content survey, the EULA and privacy note (the game collects
  no data today).
- **Releases:** an optional demo or Next Fest build drawn from the vertical slice, a playtest branch (Steam Playtest),
  and a release date with wishlist strategy.
- **Pricing and regions:** owner decisions, recorded in DECISION_LOG.md.

## Gate

Nothing here is marked done without the verification named in its milestone
([../DEVELOPMENT_ROADMAP.md](../DEVELOPMENT_ROADMAP.md)). Release candidates pass the full regression checklist
([TESTING_AND_QA.md](TESTING_AND_QA.md)) on every target platform.
