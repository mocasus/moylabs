# moylabs M7a: Sprites + Comp Effects

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Add sprite-sheet layers and deterministic comp effects (grain, light) to the scene model, rendered by the same `MODEL_RUNTIME_SCRIPT` the engine and studio share.

**Architecture:** `@moylabs/sdk` gains `media.ts` (sprite frame index math) and schema fields (`sprite` layer type, `SceneModel.comp`). The browser runtime preloads sprite sheets, draws the selected sub-rect at time `t`, and draws grain/light after the layers. The studio's layer defaults and inspector learn the sprite fields. Camera (M7b) and footage via mediabunny (M7c) follow as separate slices.

**Tech Stack:** TypeScript strict, zod, injected page runtime string, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-03-moylabs-design.md` (§7.3 layer types, §8 M7 row, §9 tests)

## Global Constraints

- The frozen page contract (`<canvas id="c">`, `renderAt(t)`, `TOTAL`, `ready`, `EVENTS`) is unchanged.
- Even canvas dimensions.
- Comp grain must be deterministic for a given `t`: rendering the same frame twice produces identical pixels.
- Sprite sheets are local files served from the project directory; preload before `ready` resolves.
- TypeScript strict; no `any` in exported signatures.
- Additive schema change: existing `scene.model.json` files stay valid.

## Review Focus

1. A sprite with `frames: 1` or a missing sheet renders nothing and never throws. (Task 2)
2. Frame indexing wraps modulo `frames` and clamps before `start`. (Task 1)
3. Grain is deterministic for the same `t` and changes with `t`. (Task 2)
4. Light brightens within its radius and leaves the frame untouched when `strength: 0`. (Task 2)
5. Existing models without `comp` or sprites render exactly as before. (Task 4)

---

## Task 1: Schema + sprite frame math

**Files:**
- Create: `packages/sdk/src/media.ts`, `packages/sdk/test/media.test.ts`
- Modify: `packages/sdk/src/model.ts`, `packages/sdk/src/index.ts`, `packages/sdk/src/browser.ts`

**Interfaces:**
- `spriteFrame(t: number, frameRate: number, frames: number, start?: number): number`
- `SceneModel.comp?: { grain?: number; light?: { x?: number; y?: number; radius?: number; color?: string; strength?: number } }`
- `Layer` adds `frameWidth?`, `frameHeight?`, `frames?`, `frameRate?`, `columns?`, `start?`; `LayerType` adds `'sprite'`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest';
import { parseSceneModel } from '../src/model';
import { spriteFrame } from '../src/media';

describe('media', () => {
  it('indexes sprite frames by time and wraps', () => {
    expect(spriteFrame(0, 12, 4, 0)).toBe(0);
    expect(spriteFrame(0.09, 12, 4, 0)).toBe(1);
    expect(spriteFrame(1, 12, 4, 0)).toBe(0); // 12 % 4
    expect(spriteFrame(0.05, 12, 4, 0.1)).toBe(0); // before start
    expect(spriteFrame(0, 0, 4, 0)).toBe(0); // invalid rate
  });

  it('accepts a sprite layer and comp effects', () => {
    const model = parseSceneModel({
      version: 1,
      canvas: { width: 320, height: 180 },
      duration: 1,
      comp: { grain: 0.4, light: { x: 160, y: 90, radius: 120, color: '#fff', strength: 0.5 } },
      layers: [
        { id: 'walk', type: 'sprite', src: 'walk.png', frameWidth: 32, frameHeight: 32, frames: 4, frameRate: 12, columns: 4 }
      ]
    });
    expect(model.layers[0].type).toBe('sprite');
    expect(model.comp?.grain).toBe(0.4);
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run packages/sdk/test/media.test.ts`
Expected: FAIL — `../src/media` missing.

- [ ] **Step 3: Implement the schema and `spriteFrame`**

`spriteFrame` returns `0` for non-positive `frameRate`/`frames`; otherwise `floor(max(0, t - start) * frameRate) mod frames`. Export from `index.ts`/`browser.ts`. Add the sprite/comp fields to the zod schema (positive checks) and the `'sprite'` enum value.

- [ ] **Step 4: Run it to verify it passes**

Run: `npx vitest run packages/sdk/test/media.test.ts`
Expected: 2 passed.

- [ ] **Step 5: Commit**

```bash
git add packages/sdk
git commit -m "feat(sdk): add sprite and comp schema"
```

---

## Task 2: Runtime sprite drawing + comp grain/light

**Files:**
- Modify: `packages/sdk/src/runtime.ts`
- Test: `packages/cli/test/render-media.int.test.ts`

**Interfaces:**
- Runtime preloads any layer with `type === 'sprite' && src`.
- Sprite draw uses `spriteFrame` logic and `columns` (default `frames`), drawing the computed sub-rect scaled to `width`/`height` (default frame size).
- After layers: `comp.light` (radial gradient, `lighter`) then `comp.grain` (seeded grayscale noise, `source-over` with alpha).

- [ ] **Step 1: Write the failing integration test**

Build a temp project whose model has a 2-frame, 20×10 sprite sheet (left half red, right half blue) generated with Playwright and written to `sheet.png`; open the generated page with the engine and sample pixel `(5,5)` at `t=0` (red) and `t=0.6` (blue). Then a grain model: render `t=0.3`, capture `toDataURL`, render `t=0.3` again, assert identical; render `t=0.6`, assert different.

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run --config vitest.integration.config.ts packages/cli/test/render-media.int.test.ts`
Expected: FAIL — sprite pixel is the background color.

- [ ] **Step 3: Implement the runtime**

Add sprite to `preload`. Add a `sprite` branch in `draw`. Add `drawComp(ctx, canvas, comp, t)` after the layer loop in `render`, with a module-level noise buffer reset from a seed derived only from `t` (so identical `t` → identical bytes).

- [ ] **Step 4: Run it to verify it passes**

Run: `npx vitest run --config vitest.integration.config.ts packages/cli/test/render-media.int.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/sdk/src/runtime.ts packages/cli/test/render-media.int.test.ts
git commit -m "feat(sdk): render sprites and comp effects"
```

---

## Task 3: Studio support for sprite layers

**Files:**
- Modify: `packages/app/src/model-ops.ts`, `packages/app/studio/src/components/LayerTree.tsx`, `packages/app/studio/src/components/Inspector.tsx`
- Test: `packages/app/test/model-ops.test.ts`, `packages/app/test/studio-inspector.int.test.ts`

**Interfaces:**
- `defaultLayer('sprite', canvas)` returns `{ frameWidth: 32, frameHeight: 32, frames: 1, frameRate: 12, columns: 1 }` positioned at canvas center.
- Layer tree gains `data-testid="add-sprite"`.
- Inspector shows `prop-frame-width`, `prop-frame-height`, `prop-frames`, `prop-frame-rate`, `prop-columns` for sprite layers.

- [ ] **Step 1: Write the failing tests**

Unit: `addLayerTo(base, 'sprite').model.layers.at(-1)` has `type === 'sprite'` and `frames === 1`. E2E: click `add-sprite`, assert the store's last layer type is `sprite`.

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run packages/app/test/model-ops.test.ts`
Run: `npx vitest run --config vitest.integration.config.ts packages/app/test/studio-inspector.int.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement the studio support**

Add the `sprite` case to `defaultLayer`, the Add Sprite button, and the sprite inspector fields (rendered only when `layer.type === 'sprite'`).

- [ ] **Step 4: Run them to verify they pass**

Run: `npx vitest run packages/app/test/model-ops.test.ts`
Run: `npx vitest run --config vitest.integration.config.ts packages/app/test/studio-inspector.int.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/app
git commit -m "feat(studio): add sprite layers"
```

---

## Task 4: Docs and acceptance

**Files:** `README.md`, `CHANGELOG.md`, `docs/planning/{task_plan,findings,progress}.md`, `skills/moylabs/references/scene-model.md`

- [ ] Document sprite layers and `comp` (grain/light) in the README model section, the scene-model reference, and the changelog. Keep M7 marked in progress, not shipped (camera and footage remain).
- [ ] Run `npm run typecheck; npm test; npm run build:studio; npm run test:int` → green, including the existing model/render suites to prove old models are unchanged.
- [ ] Commit `docs: document sprites and comp effects`.
