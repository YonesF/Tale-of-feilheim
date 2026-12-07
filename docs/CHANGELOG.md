# Changelog

What changed, newest first. Every session that changes the project adds an entry: what changed, why (with links to
`T-`, `D-`, `BUG-` IDs), and what was verified.

## 2026-12-07: Browser smoke test (T-002)

### Added

- `scripts/smoke.ts` and `"smoke": "node scripts/smoke.ts"` in `package.json`: zero-dependency headless browser smoke
  test using Vite's `createServer` on an ephemeral `127.0.0.1` port and Chrome/Edge over the Chrome DevTools Protocol
  with Node 24's built-in `WebSocket` and `fetch`.
  - Silences audio before page scripts run (`localStorage['yf:sound'] = 'off'` plus `--mute-audio`).
  - Fails on any `console.error`, uncaught exception, or failed HTTP/network request.
  - Verifies in order: (1) title loads cleanly, (2) Begin mounts the game and hides the spinner, (3) injected `right`
    input moves the player via `window.__game`, (4) pressing `M` opens the Map panel and `Esc` closes it and resumes
    the loop, (5) `Esc` returns to title and clicking Begin a second time mounts a fresh `Game` instance.

### Changed

- `docs/production/TESTING_AND_QA.md`: marked browser smoke test `[IMPLEMENTED]` and documented `npm run smoke`.
- `CLAUDE.md`: added `npm run smoke` to commands, Testing requirements and the Definition of Done, and noted T-002 done.
- `docs/CURRENT_TASKS.md`: moved T-002 to Done; updated T-004 and T-006 dependencies.
- `docs/TECHNICAL_DEBT.md`: updated TD-013 to Partial (T-002 done; save and system tests still open).
- `docs/DEVELOPMENT_STATUS.md`, `docs/DEVELOPMENT_ROADMAP.md` and `docs/READING_ROADMAP.md`: updated status, latest
  verification runs, and next tasks (T-003 awaiting D-016, or T-004 unblocked).

### Game code

No changes to game code, art or existing unit tests.

### Verified

- `npm run check`: clean.
- `npm test`: 15/15 pass (272 ms).
- `npm run build`: succeeded (`art` 135.9 KiB in 616 ms; Vite 221 ms).
- `npm run smoke`:
  - Chrome: 5/5 passed in 0.99 s (`+87.5 px` movement, canvas `421x235`).
  - Edge (`CHROME_PATH`): 5/5 passed in 1.35 s (`+88.1 px` movement, canvas `418x236`).
  - Negative test (intentional error thrown in `src/main.ts` `start()`, then reverted): failed with exit code `1`,
    reporting the exact `console.error` stack trace, and left 0 temporary profile directories behind.
- Link and anchor check across `CLAUDE.md` and `docs/`: all local links and anchors resolve.

## 2026-12-07: Version control, editor config and licence (T-001, T-015, D-023, D-024)

### Added

- Local git repository on `main` (no remote) with repository-local author identity `YonesF <Strutsensau@hotmail.com>`
  and the baseline commit (`158` files; `node_modules/` and `dist/` stay ignored).
- `.gitattributes`: `* text=auto eol=lf` plus explicit `binary` rules for `png`, `jpg`, `webp`, `pdf`, `woff`,
  `woff2` and `ico`.
- `.editorconfig`: UTF-8, LF, 2-space indent, final newline, trailing-whitespace trimming (off for `*.md`).
- `LICENSE`: `Copyright (c) 2026 Yones Feili. All rights reserved.` (D-024).

### Changed

- `docs/DECISION_LOG.md`: recorded D-023 and D-024; marked Q-006 and Q-014 as answered.
- `docs/CODING_STANDARDS.md`: documented `.editorconfig`, `.gitattributes` and the commit conventions (D-023).
- `docs/CURRENT_TASKS.md`: moved T-001 and T-015 to Done; T-002 is next.
- `docs/TECHNICAL_DEBT.md`: marked TD-011 paid, updated TD-012 (`.editorconfig` done; lint/formatter still open), and
  noted `LICENSE` under the portfolio-licence risk.
- `docs/production/ASSET_MANAGEMENT.md`: recorded `LICENSE` (D-024) in the licences table.
- `CLAUDE.md`, `docs/DEVELOPMENT_STATUS.md`, `docs/DEVELOPMENT_ROADMAP.md` and `docs/READING_ROADMAP.md`: updated
  version-control state and M1 progress (next: T-002).
- `docs/PROJECT_AUDIT.md` left unchanged as a dated snapshot; byte inspection confirmed 57 of 120 text files copied
  from the portfolio had CRLF line endings on disk, so its Tooling finding was accurate.

### Game code

No changes to game code, art or tests. Working-tree bytes of the 57 portfolio-copied CRLF files were left untouched
while Git normalises them to LF in the index (`i/lf`).

### Verified

- Pre-init scan of 155 workspace files outside `node_modules/` and `dist/` (plus 43 files in `dist/`): 0 zero-length
  files, 0 all-zero-byte files, no `.env` files, no `.claude/settings.local.json`, no secret patterns.
- `npm run check`: clean.
- `npm test`: 15/15 pass (277 ms).
- `npm run build`: succeeded (`art` 135.9 KiB in 642 ms; Vite 230 ms); `git status` stayed clean after the art
  repaint.
- `git ls-files --eol`: all 123 text files are `i/lf` (`66` `w/lf`, `57` portfolio-copied `w/crlf`) with
  `attr/text=auto eol=lf`; all 35 binary files are `i/-text w/-text`.
- Link and anchor check across `CLAUDE.md` and `docs/` (46 Markdown files, 370 local links): 0 broken links or anchors.

## 2026-12-07: Reading roadmap

### Added

- `docs/READING_ROADMAP.md`: the order in which to read and follow the docs. First the rules and the state, then the
  owner's decisions, then the M1 tasks with the docs each one follows, the design reading for M2, and one set of docs
  per later milestone.

### Changed

- `docs/INDEX.md`: "Reading order for a new session" became "Where to start", which points to the roadmap and to the
  session routine in `CLAUDE.md`. The roadmap is listed under "Direction and state".
- `docs/CURRENT_TASKS.md`, `docs/DEVELOPMENT_ROADMAP.md` and `docs/DEVELOPMENT_STATUS.md`: T-003 now waits for the
  owner's approval of the save format (D-016), as DECISION_LOG.md already required.

### Verified

- The docs script: every link and anchor in the 47 Markdown files resolves, the roadmap's 109 links included. The
  Mermaid diagram at the top of the roadmap was not previewed.

## 2026-12-07: Phase 0, audit and documentation

### Added

- `CLAUDE.md`: the permanent rules and workflow for development sessions.
- `docs/`:
  - index, vision, audit, core design rules, game design document, roadmap, status, task queue, technical
    architecture, coding standards, system dependencies, decision log, technical debt and this changelog;
  - 17 design docs (`docs/design/`), 7 production docs (`docs/production/`) and 6 templates (`docs/templates/`).
- The open questions Q-001–Q-015 for the owner, and the proposals D-007–D-022.

### Game code

No changes. The audit read the code; it did not edit it.

### Verified

- A script checked every Markdown link and anchor, every backticked path, and every cited symbol, CSS class and id
  against the repository. All links and anchors resolve. Everything else it flagged is either planned work (in a
  proposal or a task) or was wrong and is now corrected: 42 sound effects (not 30), 26 entity kinds (not 27), the
  generated art and `dist/` sizes, the atlas key examples, and Aldric's defences (his aegis was missing).
- `npm run check` was clean and `npm test` passed 15/15, run after the docs were written.
- Not re-run: `npm run build` and a browser playtest. No code has changed since the extraction session ran them.

## 2026-12-07: Standalone project created (D-001 to D-005)

The portfolio's Adventure Mode was copied into its own project from `YonesF/Portfolio` (branch
`redesign-dark-fantasy`, commit `e6b192b`).

### Added

- A Vite and TypeScript project:
  - `package.json` (`dev`, `build`, `preview`, `check`, `test`, `art`), `tsconfig.json` (strict), `vite.config.ts`
    (`base: './'`), `.gitignore`;
  - `index.html` with the title screen and `src/main.ts` with the Begin and quit flow;
  - `src/styles/fonts.css` and `src/styles/base.css` (the parts of the portfolio's styles the game uses);
  - `README.md`;
  - `.claude/launch.json` (dev server on port 5173).
- `scripts/build-art.ts`, rewritten to paint only the game's art. It writes the favicon too.

### Changed (only where the website was needed)

- `src/lib/url.ts`: the base-URL fallback became `'/'`; `PORTFOLIO_URL` was added.
- `src/game/systems/panels.ts`: "Open in portfolio" buttons open the live portfolio in a new tab; the map's exit
  reads "Return to the title screen"; the help text was updated.
- `src/game/systems/ui.ts`: the exit button reads "Return to title".
- `src/game/world/areas.ts`: the Old Wanderer says Esc returns to the title screen.
- `src/game/game.ts`: the branch that scrolled the portfolio page (`[data-portfolio]`) was removed.
- `src/game/index.ts`: the header comment now describes the standalone entry.

### Verified (extraction session)

- `npm run check` was clean, `npm test` passed 15/15, and `npm run build` worked, also when served from a subfolder.
- The generated art is byte-identical to the portfolio's.
- Playtest: the title screen; panels and their media; the portfolio links; the three exits; restarting;
  Aurelheim's lazy load; movement; a hit on a skeleton.
