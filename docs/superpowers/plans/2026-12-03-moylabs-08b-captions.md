# moylabs M8b: Cut Pauses + Captions

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans.

**Goal:** Turn an SRT transcript into (a) a renderable caption model scene and (b) a pause-removal plan plus a retimed transcript.

**Architecture:** `@moylabs/sdk` gains pure `srt.ts` (parse/format), `captions.ts` (cues → `SceneModel` with timed text layers), and `cut.ts` (merge cues, drop gaps, retime). `@moylabs/cli` adds `moylabs captions` and `moylabs cut`. Everything is local and deterministic.

**Spec:** `docs/superpowers/specs/2026-12-03-moylabs-design.md` (§8 M8, §9)

## Global Constraints

- Captions are ordinary text layers with `timing.in/out`, so the existing engine/studio render them unchanged.
- Caption scene canvas is even; default 1920×1080.
- An empty transcript fails with a clear message rather than producing a 0-duration model.
- Cut only removes internal pauses between cues; it never invents audio duration.
- TypeScript strict; no `any` in exported signatures.

## Review Focus

1. SRT parsing tolerates a BOM, CRLF, and multi-line cue text. (Task 1)
2. Caption layers carry the cue text and exact `timing.in/out`, centered on the canvas. (Task 2)
3. Gaps ≤ `maxGap` merge cues; larger gaps become `removed` ranges. (Task 3)
4. Retimed cues are compacted and a retimed SRT round-trips. (Task 3)
5. A caption model renders to the expected frame count/dimensions. (Task 4)

---

## Task 1: SRT parse/format

**Files:** `packages/sdk/src/srt.ts`, `packages/sdk/test/srt.test.ts`

- [ ] Tests: BOM+CRLF+multi-line parse; `parseSrt(formatSrt(cues))` round-trips.
- [ ] Implement `Cue`, `parseSrt(text)`, `formatSrt(cues)`.
- [ ] Commit `feat(sdk): parse and format srt`.

---

## Task 2: Caption model

**Files:** `packages/sdk/src/captions.ts`, `packages/sdk/test/captions.test.ts`

- [ ] Test: two cues → duration = last end, two text layers with `align: 'center'` and exact timing; `parseSceneModel` accepts it.
- [ ] Implement `captionsModel(cues, { width, height, fontSize, color, background, margin })`.
- [ ] Commit `feat(sdk): build caption scenes`.

---

## Task 3: Cut pauses + retime

**Files:** `packages/sdk/src/cut.ts`, `packages/sdk/test/cut.test.ts`

- [ ] Tests: cues `0–1`, `3–4`, `4.2–5` with `maxGap 0.5` → keep `[0–1, 3–5]`, removed `[1–3]`, duration 3; retimed `[0–1, 1–2, 2.2–3]`.
- [ ] Implement `cutPauses(cues, maxGap)` and `retimeCues(cues, keep)`.
- [ ] Commit `feat(sdk): cut pauses and retime cues`.

---

## Task 4: CLI + acceptance

**Files:** `packages/cli/src/commands/{captions,cut}.ts`, `packages/cli/src/cli.ts`, tests.

- [ ] `moylabs captions <srt> <out.model.json> [--width --height --font-size]`.
- [ ] `moylabs cut <srt> <out.json> [--max-gap 0.5] [--retimed out.srt]`.
- [ ] Tests: commands write the expected JSON/model; an empty transcript exits 1; a caption model renders 320×180 / 30 frames.
- [ ] Docs (README CLI table + examples, CHANGELOG, skill CLI reference), full suite green.
- [ ] Commit `feat(cli): add captions and cut commands` and `docs: document captions and cut`.
