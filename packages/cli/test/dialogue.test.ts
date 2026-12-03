import { describe, expect, it } from 'vitest';
import {
  buildTimeline,
  flattenStoryboard,
  linesFromSrt,
  linesFromTiming,
  parseStoryboard,
  timelineForPath,
  type DialogueFile
} from '../src/dialogue';

const storyboard = parseStoryboard({
  scenes: [
    { id: '01-hook', lines: [{ speaker: 'Narrator', text: 'one' }, { text: 'two' }] },
    { id: '02-outro', lines: [{ text: 'three' }] }
  ]
});

const dialogue: DialogueFile = {
  version: 1,
  audio: 'audio/dialogue.mp3',
  duration: 3.2,
  source: 'srt',
  lines: [
    { index: 0, sceneId: '01-hook', sceneIndex: 0, text: 'one', start: 0, end: 1 },
    { index: 1, sceneId: '01-hook', sceneIndex: 0, text: 'two', start: 1.2, end: 2 },
    { index: 2, sceneId: '02-outro', sceneIndex: 1, text: 'three', start: 2.5, end: 3.2 }
  ]
};

describe('dialogue', () => {
  it('flattens storyboard lines in scene order', () => {
    expect(flattenStoryboard(storyboard).map((line) => line.text)).toEqual(['one', 'two', 'three']);
  });

  it('maps SRT cues by order and rejects a count mismatch', () => {
    const lines = linesFromSrt(
      [
        { index: 1, start: 0, end: 1, text: 'one' },
        { index: 2, start: 1.2, end: 2, text: 'two' },
        { index: 3, start: 2.5, end: 3.2, text: 'three' }
      ],
      flattenStoryboard(storyboard)
    );
    expect(lines[1]).toMatchObject({ sceneId: '01-hook', start: 1.2, end: 2 });
    expect(() => linesFromSrt([], flattenStoryboard(storyboard))).toThrow('SRT has 0 cues');
  });

  it('maps ElevenLabs voice segments by dialogue_input_index', () => {
    const lines = linesFromTiming(
      {
        voice_segments: [
          { dialogue_input_index: 0, start_time_seconds: 0, end_time_seconds: 1 },
          { dialogue_input_index: 1, start_time_seconds: 1.2, end_time_seconds: 2 },
          { dialogue_input_index: 2, start_time_seconds: 2.5, end_time_seconds: 3.2 }
        ]
      },
      flattenStoryboard(storyboard)
    );
    expect(lines.map((line) => line.text)).toEqual(['one', 'two', 'three']);
  });

  it('builds scene spans from line timing and padding', () => {
    const timeline = buildTimeline(storyboard, dialogue, ['scenes/a.model.json', 'scenes/b.model.json']);
    expect(timeline.scenes).toEqual([
      { id: '01-hook', path: 'scenes/a.model.json', start: 0, end: 2.3, duration: 2.3 },
      { id: '02-outro', path: 'scenes/b.model.json', start: 2.3, end: 3.5, duration: 1.2 }
    ]);
    expect(timelineForPath(timeline, 'scenes/b.model.json')?.start).toBe(2.3);
  });

  it('extends the last scene to cover trailing audio', () => {
    const timeline = buildTimeline(storyboard, { ...dialogue, duration: 5 }, [
      'scenes/a.model.json',
      'scenes/b.model.json'
    ]);
    expect(timeline.scenes[1]).toMatchObject({ start: 2.3, end: 5, duration: 2.7 });
  });
});
