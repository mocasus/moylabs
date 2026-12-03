export interface RenderQueue<T> {
  push(target: T): void;
  idle(): Promise<void>;
}

export function createRenderQueue<T>(render: (target: T) => Promise<void>): RenderQueue<T> {
  let latest: T | undefined;
  let has = false;
  let running = false;
  let waiters: (() => void)[] = [];

  const settle = () => {
    const pending = waiters;
    waiters = [];
    for (const resolve of pending) resolve();
  };

  const run = async () => {
    running = true;
    try {
      while (has) {
        const target = latest as T;
        has = false;
        await render(target);
      }
    } finally {
      running = false;
      if (!has) settle();
    }
  };

  return {
    push(target) {
      latest = target;
      has = true;
      if (!running) void run().catch(() => settle());
    },
    idle() {
      if (!running && !has) return Promise.resolve();
      return new Promise((resolve) => waiters.push(resolve));
    }
  };
}
