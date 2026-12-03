# moylabs M10: Distribution

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans.

**Goal:** Make moylabs easy to install and measure. This plan starts with **M10a: `setup`, `uninstall`, `update`, `bench`**; package builds (`tsup`) and `npm publish` follow as M10b.

**Architecture:** `setup` copies the bundled `skills/moylabs` package into an agent skills folder; `uninstall` removes only that folder; `update` prints the upgrade path; `bench` renders a small generated model scene and reports frames/second. All commands are thin wrappers around existing helpers.

**Spec:** `docs/superpowers/specs/2026-12-03-moylabs-design.md` (§8 M10, §9)

## Global Constraints

- `setup` never writes outside the target skills folder; it refuses a destination inside the skill source.
- `uninstall` removes only `<dir>/moylabs` and never the target root.
- Local-first: no network calls.
- TypeScript strict; no `any` in exported signatures.

## Review Focus

1. `setup` copies `SKILL.md`, references, and scripts; `uninstall` removes exactly that folder. (Task 1)
2. A second `uninstall` is a safe no-op. (Task 1)
3. `update` and unknown flags never crash. (Task 2)
4. `bench` renders a real MP4 and reports frames/ms/fps. (Task 3)
5. Existing commands/help stay intact. (Task 4)

---

## Task 1: `setup` + `uninstall`

**Files:** `packages/cli/src/commands/setup.ts`, `packages/cli/test/setup-uninstall.test.ts`, `packages/cli/src/cli.ts`

- [ ] Tests: install into a temp dir (SKILL.md + selection.mjs exist), uninstall removes it, second uninstall is a no-op, `runCli(['setup','--dir',dir])` returns 0.
- [ ] Implement `setupCommand({ dir })` and `uninstallCommand({ dir })`; add `--dir` to `VALUE_FLAGS`, HELP, and dispatch.
- [ ] Commit `feat(cli): add setup and uninstall`.

---

## Task 2: `update`

**Files:** `packages/cli/src/commands/setup.ts`, tests, `cli.ts`

- [ ] Test: `runCli(['update'])` returns 0 and mentions the npm command.
- [ ] Implement `updateCommand(io)` as a printed upgrade path (no network).
- [ ] Commit `feat(cli): add update`.

---

## Task 3: `bench`

**Files:** `packages/cli/src/commands/bench.ts`, `packages/cli/test/bench.int.test.ts`, `cli.ts`

- [ ] Test: `benchCommand({ frames: 30 })` renders a 320×180 scene and returns frames 30, ms > 0.
- [ ] Implement: temp project + model scene → `renderCommand` → report frames/ms/fps; clean the temp dir.
- [ ] Commit `feat(cli): add bench`.

---

## Task 4: Docs + acceptance

- [ ] README CLI table + a Setup section; CHANGELOG; skill reference; ROADMAP marks M10 in progress (packaging remains).
- [ ] `npm run typecheck; npm test; npm run test:int` → green.
- [ ] Commit `docs: document distribution commands`.
