---
name: moylabs-voice
description: Import a full ElevenLabs dialogue track and sync it to moylabs scenes. Use when the user has one voice file plus SRT/timing, wants scene durations to follow the voices, or needs to re-import a performance without regenerating every scene.
---

# moylabs voice

**Definition.** `moylabs-voice` owns the handoff between ElevenLabs and the scene timeline. The user performs the dialogue and TTS in ElevenLabs; this skill imports one full audio file plus timing and makes the scenes follow it.

It does not generate speech, split a conversation into per-scene files, or guess line timing.

## Workflow

1. **Get one full file and timing.** Ask for the full audio and an SRT or ElevenLabs timing JSON. A full MP3 without timing is not usable; say so once and ask for the timing export.
2. **Keep the storyboard lines in order.** `storyboard.json` needs one line per SRT cue or `dialogue_input_index`. Speaker names come from those lines.
3. **Import.**
   ```bash
   moylabs dialogue import <project> --audio dialogue.mp3 --timing dialogue.srt
   ```
4. **Sync.**
   ```bash
   moylabs dialogue sync <project> --apply
   ```
   This writes `.moylabs/timeline.json`, sets model scene durations, and puts one voice track at `start: 0` in `project.json.audio`. Music tracks are preserved.
5. **Check.**
   ```bash
   moylabs dialogue check <project>
   ```
6. **Review.** The viewer reads the timeline and plays the global audio from the selected scene's offset.
7. **Re-import only on a new performance.** If the user changes the voice file, re-import and sync again; visual-only edits do not retime anything.

## Rules

- One full file is supported only with timing. Do not create a timeline by guessing.
- A line-count mismatch is an error; report the two counts and ask for a matching SRT or timing JSON.
- Freeform scenes are not rewritten by `--apply`; report the target `TOTAL` instead.
- Do not add an ElevenLabs key to the project. In this import path no key is needed.
- The source of truth for the performance is the WAV/MP3. The source of truth for scene order is `storyboard.json`.
- Use `moylabs-pixel` after sync to check voice readability, captions, and transitions.

## Install

```bash
node scripts/install.mjs .claude/skills
```
