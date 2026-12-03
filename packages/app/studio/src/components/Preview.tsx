import { useEffect, useRef, useState } from 'react';
import type { SceneModel } from '@moylabs/sdk/browser';
import { createRenderQueue } from '../render-queue';

interface Target {
  model: SceneModel;
  time: number;
}

export function Preview({ model, time }: { model: SceneModel; time: number }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const queue = useRef<ReturnType<typeof createRenderQueue<Target>> | null>(null);

  if (!queue.current) {
    queue.current = createRenderQueue(async (target) => {
      const runtime = ref.current?.contentWindow?.__moylabsModel;
      if (!runtime) return;
      await runtime.preload(target.model);
      await runtime.render(target.model, target.time);
    });
  }

  useEffect(() => {
    if (!ready) return;
    queue.current!.push({ model, time });
  }, [ready, model, time]);

  return (
    <iframe
      ref={ref}
      data-testid="preview"
      title="scene preview"
      src="/studio/preview.html"
      onLoad={() => setReady(true)}
    />
  );
}
