import { useEffect, useRef, useState } from 'react';
import type { SceneModel } from '@moylabs/sdk/browser';

export function Preview({ model, time }: { model: SceneModel; time: number }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const sequence = useRef(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!ready) return;
    const runtime = ref.current?.contentWindow?.__moylabsModel;
    if (!runtime) return;
    const current = ++sequence.current;
    let cancelled = false;
    void runtime.preload(model).then(() => {
      if (cancelled || current !== sequence.current) return;
      return runtime.render(model, time);
    });
    return () => {
      cancelled = true;
    };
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
