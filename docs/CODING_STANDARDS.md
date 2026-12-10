# Coding standards

How code is written in this project. Most of these rules describe how the existing code already works
(`[IMPLEMENTED]`). The rest are marked `[PROPOSED]`. Architecture: [TECHNICAL_ARCHITECTURE.md](TECHNICAL_ARCHITECTURE.md).

## Language and modules `[IMPLEMENTED]`

- TypeScript in strict mode. `npm run check` must stay clean: no `any` escapes, no `@ts-ignore`.
- ES modules. Imports include the `.ts` extension (`import { Foe } from './foes.ts'`), and type-only imports use
  `import type` (`verbatimModuleSyntax` enforces it).
- No runtime dependencies. Anything new needs a DECISION_LOG entry (CLAUDE.md rule 7).
- Browser APIs stay in browser modules. Logic that should be testable in Node (physics, foes, areas, data) must not
  touch `window`, `document` or `import.meta.env` at import time. TD-020 is the one existing exception.

## Naming `[IMPLEMENTED]`

| Thing | Style | Example |
| --- | --- | --- |
| Classes, interfaces, types | PascalCase | `RoyalSentinel`, `AreaDef`, `HudState` |
| Functions, methods, variables | camelCase | `spawnFoe`, `buildArea`, `dashCd` |
| Module-level constants | UPPER_SNAKE | `PHYS`, `BLADE`, `DASH`, `ALDRIC_PHASE2_HP` |
| Content ids (save data, entities) | kebab-case strings | `phantom-sigil`, `au-crossing`, `forgotten-memory` |
| Atlas frame keys | dotted `group.name.frame` | `hero.idle.0`, `prop.shrine`, `au.shrine` |
| Realm-prefixed things | `au` / `Au` for Aurelheim | `AuProjectile`, `au-gardens` |
| Test names | plain sentences stating the rule | `'a skeleton still punishes standing in reach of its lunge'` |

**Content ids are save data.** Never rename an id that has shipped without a save migration.

## Units and coordinates `[IMPLEMENTED]`

- Distances are in pixels and times in seconds. Speeds are px/s and accelerations px/s².
- Tiles are `T = 16` px. An entity's or foe's position is its **feet**: x is the centre and y the bottom.
- Logic runs at a fixed `dt = 1/60`. Never use frame time for gameplay.

## Gameplay values `[IMPLEMENTED]`

- `[IMPLEMENTED]` (R-D3, T-004) No magic gameplay numbers in logic. Balance values live in `src/game/data/` as typed,
  deep-frozen (`deepFreeze`), unit-commented tables (`px`, `s`, `px/s`), one source per value, with no browser globals
  so Node tests import them directly. Logic reads the table and never copies the number.
- `[IMPLEMENTED]` Keep Aurelheim lazy-loaded: `src/game/data/aurelheim.ts` is imported only from `src/game/aurelheim/*`
  (and Node tests/scripts), exposed to `Game` on `AurelheimBundle`, so Vite keeps Aurelheim in its separate chunk.

## Comments `[IMPLEMENTED]`

- Every module opens with a header comment saying what it is for and, where it helps, its rules. See
  `combat/foes.ts`, `world/crypt.ts` and `aurelheim/world.ts`.
- JSDoc on exported symbols and on fields that are not obvious. Write **why**, not what.
- Comments must stay true. A comment that contradicts the code is a bug: BUG-003 was the stale Aldric header
  (fixed in T-013, and now checked by a test).

## Formatting

- `[IMPLEMENTED]` 2-space indent, single quotes, semicolons, trailing commas in multi-line literals, no tabs.
- `[IMPLEMENTED]` Most lines stay under about 140 characters; 112 of the 8170 lines in `src/game` are longer.
- `[IMPLEMENTED]` (T-001, T-015) `.editorconfig` enforces UTF-8, LF line endings, 2-space indent, a final newline
  and trailing-whitespace trimming (off for `*.md`). `.gitattributes` enforces LF in the git index
  (`* text=auto eol=lf`, overriding system `core.autocrlf=true` and normalising the 57 portfolio-copied CRLF files
  in the repository) and explicitly marks binary formats (`png`, `jpg`, `webp`, `pdf`, `woff`, `woff2`, `ico`).
- `[PROPOSED]` (TD-012) A linter or formatter (such as Prettier, set to the current style) would be a new dev
  dependency, so it remains a decision for the owner.

## Structure

- `[PROPOSED]` Keep files under about 800 lines. A data table may be longer. When a task touches a file that is
  already over the limit, extract the part being changed as part of the task, without changing behaviour. This is how
  TD-001 gets paid down.
- `[IMPLEMENTED]` Foes talk to the game only through the `World` interface. Keep that boundary: no foe imports `Game`.
- `[PROPOSED]` New systems are classes or modules with a narrow interface (like `World`). `Game` composes them; it
  does not grow.
- `[PROPOSED]` Content is added through data and registries, not new `switch` cases (TD-004).

## Errors and robustness `[IMPLEMENTED]`

- Storage never throws: all access goes through `store`. Async failures (image loads, the Aurelheim bundle) are
  caught and shown to the player with a way out.
- Timers that outlive the game go through `Game.later()`, which never fires after `destroy()`.
- Every listener takes the game's `AbortController` signal.
- An empty `catch` needs a comment saying why ignoring the error is safe.

## Performance habits `[IMPLEMENTED]`

- Pool short-lived objects (particles). Cull drawing to the view. Cache static layers to offscreen canvases.
- Avoid allocating in per-frame loops where it can be avoided. Compact arrays occasionally
  (`if (this.pickups.length > 60)`) instead of on every frame.
- Budgets: [production/PERFORMANCE_STANDARDS.md](production/PERFORMANCE_STANDARDS.md).

## DOM and security `[IMPLEMENTED]`

- Every value interpolated into panel HTML goes through `esc()` (`systems/panels.ts`).
- External links use `target="_blank" rel="noopener noreferrer"`.

## Randomness `[IMPLEMENTED]` (D-014)

- Gameplay draws (T-011: spawn groups, foes' idle phases/facing/choices, loot drops, relic order, urn souls and the
  blessing) use the `Rng` (`src/game/engine/rng.ts`) the code is given — `World.rng`, `LootHost.rng`, `AreaHost.rng`,
  `FoeSpawnContext.rng` or `Game.rng` — read when drawing, never copied (so harness swaps work), and never
  `Math.random()`.
- `Math.random()` stays only for what cannot change play: particles, sound, props' idle animation (and `randomSeed()`'s
  fallback where `crypto.getRandomValues()` is absent).
- A new gameplay draw shifts every later roll of a seed: add it on purpose, and re-record `browser.seedTrace` in
  `tests/balance-baseline.json`.
- Tests seed (`createRng()`) or script the `Rng` rather than stubbing `Math.random()`.

## Dev-only code `[IMPLEMENTED]`

Debug helpers sit behind `import.meta.env.DEV`, as `window.__game` does, so production builds strip them.

## Generated code `[IMPLEMENTED]`

Never edit `src/generated/*` or `public/art/*` by hand. Change the painters in `scripts/art/` and run `npm run art`.
The build is deterministic, so a diff in the generated files means the art really changed.

## Tests `[IMPLEMENTED]`

- Tests use `node:test` and `node:assert/strict`, in `tests/*.test.ts`, against the **real** game modules and the
  committed atlas. Do not mock what can be loaded.
- Each test states one rule in its name. Fairness and physics rules (R-C3–R-C6) always get a test.
- Strategy and coverage targets: [production/TESTING_AND_QA.md](production/TESTING_AND_QA.md).

## Commits `[IMPLEMENTED]` (D-023)

- Default branch: `main`. The repository is local only for now (no remote, no pushing).
- Author identity: configured locally for this repository (`YonesF <Strutsensau@hotmail.com>`).
- Commit messages in English: a short subject in the imperative, then the **why** if it is not obvious.
- One logical change per commit.
- No `Co-Authored-By` line in commit messages.
- Commit and push only when the owner asks (CLAUDE.md rule 10). Do not amend or rewrite commits without asking.
