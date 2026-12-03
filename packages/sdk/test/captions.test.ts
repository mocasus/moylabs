import { describe, expect, it } from 'vitest';
import { captionsModel } from '../src/captions';
import { parseSceneModel } from '../src/model';

describe('captions', () => {
  it('builds a timed text scene from cues', () => {
    const model = captionsModel(
      [
        { index: 1, start: 0, end: 1, text: 'Hi' },
        { index: 2, start: 1.5, end: 2, text: 'Bye' }
      ],
      { width: 320, height: 180, fontSize: 20 }
    );
    expect(model.duration).toBe(2);
    expect(model.layers).toHaveLength(2);
    expect(model.layers[0]).toMatchObject({
      type: 'text',
      text: 'Hi',
      align: 'center',
      timing: { in: 0, out: 1 }
    });
    expect(model.layers[1].x).toBe(160);
    expect(parseSceneModel(model).layers).toHaveLength(2);
  });
});
