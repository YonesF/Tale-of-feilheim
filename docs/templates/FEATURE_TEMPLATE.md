# Feature template

Use it for any task bigger than a bug fix. Keep the filled copy in the system doc it belongs to (as a section), or as
`docs/features/T-###-short-name.md` for large work. It follows the workflow in [../../CLAUDE.md](../../CLAUDE.md#how-to-build-a-feature).

---

## Summary

- **Task:** T-### · **Milestone:** M# · **Priority:** P0–P4
- **Status:** proposed / approved / in progress / done
- **Owning doc** (single source of truth):
- **Owner approval needed?** Yes, if it touches identity, core gameplay, architecture, saves, the stack or the design
  direction (rule 2). Link the D-### entry.

## 1. The existing system

What exists today, with paths and symbols. What must not change: behaviour, feel, saves.

## 2. Intended improvement

What will be true afterwards, for the player and in the code.

## 3. Acceptance criteria

- [ ] … (observable and testable)

## 4. Dependencies and risks

- **Needs:** (systems, decisions, tasks)
- **Affects:** (runtime couplings from SYSTEM_DEPENDENCIES)
- **Risks, and how each is contained:**

## 5. Plan

Small, behaviour-preserving steps. Each one leaves the game working.

1. …

## 6. Verification

| Check | Result |
| --- | --- |
| `npm run check` | |
| `npm test` (new tests: …) | |
| `npm run build` | |
| Regression checklist items run | |
| Playtest or harness steps | |
| Performance (scene, `loop.perf`) | |

Record only checks that actually ran. Say plainly what was not checked.

## 7. Docs updated

- [ ] The owning doc
- [ ] DEVELOPMENT_STATUS.md, CURRENT_TASKS.md, CHANGELOG.md
- [ ] DECISION_LOG.md / TECHNICAL_DEBT.md (if touched)

## 8. Next logical task

…
