# moylabs M6: Agent Skill + Freeform Interop

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a portable `moylabs` agent skill (build scenes from references, iterate on `selection.json` notes) and a `moylabs import` command that adopts an existing freeform project and proves it renders unchanged.

**Architecture:** The skill is a static package under `skills/moylabs/` (`SKILL.md`, `references/`, `scripts/`) with two dependency-free Node ESM scripts: `install.mjs` copies the package into an agent skills folder, and `selection.mjs` prints review notes by number. `importCommand` loads and validates a freeform `project.json` with `@moylabs/core`, optionally copies the project, checks every scene/audio file, and returns a compatibility report; `runCli` maps an incompatible report to exit code 1.

**Tech Stack:** TypeScript strict, Node 24 ESM, existing `@moylabs/core` schemas, Vitest, Playwright integration render.

**Spec:** `docs/superpowers/specs/2026-12-03-moylabs-design.md` (§2 goal 4–5, §7.2, §8 M6, §9)

## Global Constraints

- A freeform `project.json` and the frozen scene page contract (`<canvas id="c">`, `renderAt(t)`, `TOTAL`, `ready`, `EVENTS`, `?t=`, `?scale=`, `SCENE_START`) must render unchanged. No format translation is required or allowed.
- `import` never mutates the source project. It validates in place, and copies only when a destination is given.
- Copy skips `.moylabs`, `out`, `selection`, and `selection.json`.
- Skill scripts have no dependencies and run with plain `node` (Node 24). They must not assume a POSIX shell.
- `selection.mjs` numbers notes from 1 in file order, matching how a human reads the review list.
- TypeScript strict; no `any` in exported signatures.

## Review Focus

1. Importing a project with a missing scene/audio file reports every missing path and exits 1; it does not crash on the first one. (Task 1)
2. Importing into a destination copies the project and still validates the copied tree, not the source. (Task 1)
3. The imported freeform project renders the same frame count and dimensions as it did before import. (Task 1)
4. The install script refuses a destination inside the skill directory (self-copy recursion). (Task 2)
5. `selection.mjs` handles a missing file, an empty note list, and notes without text without throwing. (Task 2)

---

## File Structure

```
skills/moylabs/
  SKILL.md                     # frontmatter + workflow
  references/
    page-contract.md
    scene-model.md
    cli.md
    review-notes.md
  scripts/
    install.mjs                # copy skill into an agent skills folder
    selection.mjs              # print selection.json notes by number
packages/cli/src/commands/import.ts
packages/cli/src/cli.ts        # import command + help
packages/cli/test/import.test.ts
packages/cli/test/import-render.int.test.ts
packages/cli/test/skill.test.ts
```

---

## Task 1: `moylabs import` (freeform interop)

**Files:**
- Create: `packages/cli/src/commands/import.ts`
- Modify: `packages/cli/src/cli.ts`, `packages/cli/src/index.ts` (if it re-exports commands)
- Test: `packages/cli/test/import.test.ts`, `packages/cli/test/import-render.int.test.ts`

**Interfaces:**
- `importCommand(args: { source: string; dest?: string }, io: CliIO): Promise<ImportReport>`
- `ImportReport = { project: string; fps: number; scenes: { path: string; kind: 'freeform' | 'model'; exists: boolean }[]; audio: { file: string; exists: boolean }[]; compatible: boolean; errors: string[] }`
- CLI: `moylabs import <project> [dest]` → exit 0 when compatible, 1 otherwise.

- [ ] **Step 1: Write the failing unit test**

```ts
import { describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { importCommand } from '../src/commands/import';
import { runCli } from '../src/cli';

function freeformProject() {
  const dir = mkdtempSync(join(tmpdir(), 'moylabs-import-'));
  mkdirSync(join(dir, 'scenes'));
  writeFileSync(join(dir, 'project.json'), JSON.stringify({ fps: 30, scenes: ['scenes/a.html'] }));
  writeFileSync(join(dir, 'scenes', 'a.html'), '<canvas id="c" width="320" height="180"></canvas>');
  return dir;
}

const io = () => ({ out: () => {}, err: () => {} });

describe('importCommand', () => {
  it('reports a compatible freeform project', async () => {
    const dir = freeformProject();
    const report = await importCommand({ source: dir }, io());
    expect(report.fps).toBe(30);
    expect(report.scenes).toEqual([{ path: 'scenes/a.html', kind: 'freeform', exists: true }]);
    expect(report.compatible).toBe(true);
    expect(await runCli(['import', dir], io())).toBe(0);
  });

  it('reports every missing file and exits 1', async () => {
    const dir = freeformProject();
    writeFileSync(join(dir, 'project.json'), JSON.stringify({ fps: 30, scenes: ['scenes/a.html', 'scenes/b.html'] }));
    const report = await importCommand({ source: dir }, io());
    expect(report.compatible).toBe(false);
    expect(report.errors).toHaveLength(1);
    expect(report.errors[0]).toContain('b.html');
    expect(await runCli(['import', dir], io())).toBe(1);
  });

  it('copies into a destination and validates the copy', async () => {
    const dir = freeformProject();
    const dest = join(mkdtempSync(join(tmpdir(), 'moylabs-import-dest-')), 'copy');
    const report = await importCommand({ source: dir, dest }, io());
    expect(report.compatible).toBe(true);
    expect(existsSync(join(dest, 'project.json'))).toBe(true);
    expect(existsSync(join(dest, 'scenes', 'a.html'))).toBe(true);
    expect(report.project).toBe(join(dest, 'project.json'));
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run packages/cli/test/import.test.ts`
Expected: FAIL — `../src/commands/import` not found.

- [ ] **Step 3: Implement `importCommand`**

Resolve `source` (directory → `project.json`), `loadProject`, and if `dest` is set, copy every source entry except `.moylabs`, `out`, `selection`, `selection.json` into `dest` (recursive), then point validation at the copy. For each scene/audio entry compute `exists` with `existsSync(join(dir, entry))`; push one error per missing file (`scene not found: <path>` / `audio not found: <file>`). `compatible = errors.length === 0`. Print a short report with `io.out`.

- [ ] **Step 4: Wire the CLI command**

Add to `HELP`: `import <project> [dest]    import a freeform project (validates, optionally copies)`. Add the branch before `new`:

```ts
if (cmd === 'import') {
  const [source, dest] = positionals(argv.slice(1));
  if (!source) {
    io.err('usage: moylabs import <project> [dest]');
    return 1;
  }
  const report = await importCommand({ source, dest }, io);
  return report.compatible ? 0 : 1;
}
```

- [ ] **Step 5: Run the unit test to verify it passes**

Run: `npx vitest run packages/cli/test/import.test.ts`
Expected: 3 passed.

- [ ] **Step 6: Write the failing render integration test**

```ts
import { describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { probe } from '@moylabs/engine';
import { importCommand } from '../src/commands/import';
import { renderCommand } from '../src/commands/render';

const PAGE = (label: string) => `<!doctype html><canvas id="c" width="320" height="180"></canvas>
<script>
window.TOTAL = 0.5; window.ready = Promise.resolve();
window.renderAt = (t) => { const x = document.getElementById('c').getContext('2d');
  x.fillStyle = '#204080'; x.fillRect(0, 0, 320, 180); x.fillStyle = '#fff'; x.font = '24px sans-serif';
  x.fillText('${label}', 20, 100); };
</script>`;

describe('import + render', () => {
  it('renders an imported freeform project unchanged', async () => {
    const src = mkdtempSync(join(tmpdir(), 'moylabs-freeform-'));
    mkdirSync(join(src, 'scenes'));
    writeFileSync(join(src, 'project.json'), JSON.stringify({ fps: 30, scenes: ['scenes/01.html', 'scenes/02.html'] }));
    writeFileSync(join(src, 'scenes', '01.html'), PAGE('one'));
    writeFileSync(join(src, 'scenes', '02.html'), PAGE('two'));
    const dest = join(mkdtempSync(join(tmpdir(), 'moylabs-freeform-dest-')), 'copy');
    const report = await importCommand({ source: src, dest }, { out: () => {}, err: () => {} });
    expect(report.compatible).toBe(true);
    const out = join(dest, 'out', 'video.mp4');
    await renderCommand({ project: dest, out, scale: 1 }, { out: () => {}, err: () => {} });
    expect(existsSync(out)).toBe(true);
    const info = await probe(out);
    expect(info.width).toBe(320);
    expect(info.height).toBe(180);
    expect(info.frames).toBe(30);
  });
});
```

- [ ] **Step 7: Run it to verify it passes**

Run: `npx vitest run --config vitest.integration.config.ts packages/cli/test/import-render.int.test.ts`
Expected: PASS (320×180, 30 frames).

- [ ] **Step 8: Typecheck, full unit + integration, commit**

Run: `npm run typecheck; npm test`
Expected: clean and green.

```bash
git add packages/cli/src packages/cli/test/import.test.ts packages/cli/test/import-render.int.test.ts
git commit -m "feat(cli): import freeform projects"
```

---

## Task 2: `moylabs` skill package

**Files:**
- Create: `skills/moylabs/SKILL.md`, `skills/moylabs/references/{page-contract,scene-model,cli,review-notes}.md`, `skills/moylabs/scripts/{install,selection}.mjs`
- Test: `packages/cli/test/skill.test.ts`

**Interfaces:**
- `SKILL.md` frontmatter: `name: moylabs`, a `description:` line.
- `node skills/moylabs/scripts/install.mjs <agent-skills-dir>` copies the package to `<agent-skills-dir>/moylabs/`; refuses a destination inside the skill directory.
- `node skills/moylabs/scripts/selection.mjs <project-dir>` prints one numbered line per note (`#1 <scene>:<frame> (<t>s) — <note>`), prints `No notes yet.` for an empty list, and exits 1 with a hint when `selection.json` is missing.

- [ ] **Step 1: Write the failing skill test**

```ts
import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const root = resolve(import.meta.dirname, '../../..');
const skill = join(root, 'skills', 'moylabs');

describe('moylabs skill', () => {
  it('has frontmatter and references', () => {
    const text = readFileSync(join(skill, 'SKILL.md'), 'utf8');
    expect(text.startsWith('---')).toBe(true);
    expect(text).toContain('name: moylabs');
    expect(text).toMatch(/description:/);
    for (const ref of ['page-contract', 'scene-model', 'cli', 'review-notes']) {
      expect(existsSync(join(skill, 'references', `${ref}.md`))).toBe(true);
    }
  });

  it('installs into an agent skills folder', () => {
    const target = mkdtempSync(join(tmpdir(), 'moylabs-skill-'));
    execFileSync(process.execPath, [join(skill, 'scripts', 'install.mjs'), target], { cwd: root });
    expect(existsSync(join(target, 'moylabs', 'SKILL.md'))).toBe(true);
    expect(existsSync(join(target, 'moylabs', 'scripts', 'selection.mjs'))).toBe(true);
  });

  it('prints review notes by number', () => {
    const project = mkdtempSync(join(tmpdir(), 'moylabs-notes-'));
    writeFileSync(
      join(project, 'selection.json'),
      JSON.stringify({
        project: 'project.json',
        scene: 'scenes/a.html',
        frame: 0,
        time: 0,
        marks: [
          { id: '1', type: 'point', x: 1, y: 1, note: 'make it pop', frame: 12, time: 0.4 },
          { id: '2', type: 'box', x: 1, y: 1, w: 2, h: 2, note: 'tighten', frame: 18, time: 0.6 }
        ]
      })
    );
    const out = execFileSync(process.execPath, [join(skill, 'scripts', 'selection.mjs'), project], { cwd: root }).toString();
    expect(out).toContain('#1');
    expect(out).toContain('make it pop');
    expect(out).toContain('#2');
    expect(out).toContain('tighten');
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run packages/cli/test/skill.test.ts`
Expected: FAIL — `skills/moylabs/SKILL.md` missing.

- [ ] **Step 3: Write the skill files**

`SKILL.md`: frontmatter (`name`, `description`), then a short workflow: confirm the project folder, read `references/page-contract.md` and `references/scene-model.md`, scaffold with `moylabs new`, build model or freeform scenes, run `moylabs render`, review with `moylabs edit`, and iterate with `scripts/selection.mjs` notes by number. Point at `references/cli.md` for flags.

`references/page-contract.md`: the frozen contract verbatim from the spec (canvas id, `renderAt(t)`, `TOTAL`, `ready`, `EVENTS`, `?t=`, `?scale=`, `SCENE_START`; even dimensions).

`references/scene-model.md`: `scene.model.json` example plus the v1 layer types and keyframeable props (`x`, `y`, `scale`, `rotation`, `opacity`).

`references/cli.md`: command table (`render`, `video`, `stills`, `events`, `new`, `doctor`, `start`/`edit`, `studio`, `import`) and common flags.

`references/review-notes.md`: how `selection.json` is shaped, how to read notes by number, and that notes are requests, not instructions to guess.

`scripts/install.mjs`:

```js
import { cpSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const skillDir = resolve(here, '..');
const targetRoot = resolve(process.argv[2] ?? '.claude/skills');
const target = join(targetRoot, 'moylabs');

if (target === skillDir || target.startsWith(skillDir + (process.platform === 'win32' ? '\\' : '/'))) {
  console.error('Refusing to install the skill inside itself.');
  process.exit(1);
}

mkdirSync(targetRoot, { recursive: true });
cpSync(skillDir, target, { recursive: true });
console.log(`Installed moylabs skill to ${target}`);
```

`scripts/selection.mjs`:

```js
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const dir = resolve(process.argv[2] ?? '.');
let selection;
try {
  selection = JSON.parse(readFileSync(join(dir, 'selection.json'), 'utf8'));
} catch {
  console.error(`No selection.json in ${dir}. Run \`moylabs edit\` and leave notes first.`);
  process.exit(1);
}

const marks = Array.isArray(selection.marks) ? selection.marks : [];
if (marks.length === 0) {
  console.log('No notes yet.');
  process.exit(0);
}

for (const [index, mark] of marks.entries()) {
  const time = Number(mark.time ?? 0).toFixed(2);
  console.log(`#${index + 1} ${selection.scene}:${mark.frame} (${time}s) — ${mark.note || '(no note)'}`);
}
```

- [ ] **Step 4: Run the skill test to verify it passes**

Run: `npx vitest run packages/cli/test/skill.test.ts`
Expected: 3 passed.

- [ ] **Step 5: Typecheck and commit**

Run: `npm run typecheck`

```bash
git add skills packages/cli/test/skill.test.ts
git commit -m "feat(skill): add moylabs agent skill and interop docs"
```

---

## Task 3: Documentation and M6 acceptance

**Files:**
- Modify: `README.md`, `ROADMAP.md`, `CHANGELOG.md`, `AGENTS.md`, `docs/planning/task_plan.md`, `docs/planning/findings.md`, `docs/planning/progress.md`

- [ ] **Step 1: Update docs**

- `README.md`: add an **Agent skill** section (`node skills/moylabs/scripts/install.mjs .claude/skills`, then ask the agent to build from a references folder; list `references/` and `selection.mjs`) and add `moylabs import` to the CLI table. Status line → `M0–M6`.
- `ROADMAP.md`: mark M6 shipped.
- `CHANGELOG.md`: add the skill and `import` command.
- `AGENTS.md`: add `skills/` to Layout and `moylabs import` to Commands.
- `docs/planning/task_plan.md`: tick M6, set next to M7.
- `docs/planning/findings.md`: note that the freeform project format needs no translation (same contract) and that import is validation + optional copy.
- `docs/planning/progress.md`: add the M6 ledger after the tasks.

- [ ] **Step 2: Run the whole suite**

Run: `npm run typecheck; npm test; npm run test:int`
Expected: clean and green.

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "docs: document the agent skill and freeform interop"
```
