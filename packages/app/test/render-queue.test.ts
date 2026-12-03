import { describe, expect, it } from 'vitest';
import { createRenderQueue } from '../studio/src/render-queue';

function deferred() {
  let resolve: () => void = () => {};
  const promise = new Promise<void>((done) => (resolve = done));
  return { promise, resolve };
}

describe('render queue', () => {
  it('coalesces to the latest target while a render is in flight', async () => {
    const gate = deferred();
    const calls: number[] = [];
    const queue = createRenderQueue<number>(async (target) => {
      calls.push(target);
      if (target === 1) await gate.promise;
    });

    queue.push(1);
    queue.push(2);
    queue.push(3);
    gate.resolve();
    await queue.idle();

    expect(calls).toEqual([1, 3]);
  });

  it('renders immediately when idle', async () => {
    const calls: number[] = [];
    const queue = createRenderQueue<number>(async (target) => {
      calls.push(target);
    });
    queue.push(7);
    await queue.idle();
    expect(calls).toEqual([7]);
  });
});
