# moylabs M8: Media Advanced

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans.

**Goal:** Add local, testable media tooling from the M8 parity row. This plan starts with **M8a: beat detection**; captions/cut (M8b) and the AI/compositing adapters (M8c: depth, matte, tracking, Blender) follow as separate slices.

**Architecture:** `@moylabs/engine` gains pure `wav.ts` (encode/parse 16-bit PCM) and `beats.ts` (short-time energy onset detection + BPM). `@moylabs/cli` adds `moylabs beats <audio> <out.json>`; non-WAV inputs are converted with ffmpeg to a temp mono WAV first. Everything is local and deterministic.

**Spec:** `docs/superpowers/specs/2026-12-03-moylabs-design.md` (§8 M8, §9)

## Global Constraints

- Local-first; no cloud calls.
- `beats` writes JSON `{ audio, bpm, beats }` and exits 0; a missing/unreadable input fails with an actionable message.
- Deterministic: the same samples produce the same beat times.
- TypeScript strict; no `any` in exported signatures.

## Review Focus

1. A silent track returns no beats and `bpm: null`. (Task 2)
2. Evenly spaced clicks produce the expected times and BPM. (Task 2)
3. A non-WAV input is converted with ffmpeg before analysis. (Task 3)
4. 16-bit PCM WAV round-trips encode→parse. (Task 1)
5. Existing commands and suites are unchanged. (Task 4)

---

## Task 1: WAV codec

**Files:** `packages/engine/src/wav.ts`, `packages/engine/test/wav.test.ts`

- [ ] Tests: `encodeWav` then `parseWav` round-trips mono 16-bit; `parseWav` rejects a non-RIFF buffer.
- [ ] Implement `encodeWav(samples: Float32Array, sampleRate: number): Buffer` and `parseWav(buffer: Buffer): { sampleRate; channels; samples: Float32Array }` (mono-mixed).
- [ ] Commit `feat(engine): add a wav codec`.

---

## Task 2: Beat detection

**Files:** `packages/engine/src/beats.ts`, `packages/engine/test/beats.test.ts`

- [ ] Tests: clicks at 0.5/1.0/1.5s → three beats within a frame; `bpmFromBeats` → 120; silence → `[]` and `null`.
- [ ] Implement `detectBeats(samples, sampleRate, { frameSeconds=0.01, threshold=0.3, minGapSeconds=0.12 })` and `bpmFromBeats(beats)`.
- [ ] Commit `feat(engine): detect beats`.

---

## Task 3: `moylabs beats` command

**Files:** `packages/cli/src/commands/beats.ts`, `packages/cli/src/cli.ts`, `packages/cli/test/beats.test.ts`

- [ ] Test: write a synthetic click WAV, run `beatsCommand`, assert the JSON (`bpm === 120`, three beats); `runCli(['beats', ...])` returns 0.
- [ ] Implement: read the file; if it is not RIFF, convert with `ffmpeg -ac 1 -ar 22050` to a temp WAV; detect; write JSON; clean the temp file.
- [ ] Wire `beats <audio> <out.json>` into `HELP`/dispatch.
- [ ] Commit `feat(cli): add the beats command`.

---

## Task 4: Docs and acceptance

- [ ] README CLI table + a short output example; CHANGELOG; skill CLI reference; roadmap keeps M8 in progress.
- [ ] `npm run typecheck; npm test; npm run test:int` → green.
- [ ] Commit `docs: document beats`.
