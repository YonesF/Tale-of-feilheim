# Changelog

What changed, newest first. Every session that changes the project adds an entry: what changed, why (with links to
`T-`, `D-`, `BUG-` IDs), and what was verified.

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
