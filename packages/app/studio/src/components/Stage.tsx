import { useStudio } from '../store-context';
import { CanvasOverlay } from './CanvasOverlay';
import { Preview } from './Preview';

export function Stage() {
  const model = useStudio((state) => state.model);
  const time = useStudio((state) => state.time);
  const fps = useStudio((state) => state.fps);
  const setTime = useStudio((state) => state.setTime);

  if (!model) return <section className="stage" data-testid="stage" />;

  return (
    <section className="stage" data-testid="stage">
      <div className="stage-frame" style={{ aspectRatio: `${model.canvas.width} / ${model.canvas.height}` }}>
        <Preview model={model} time={time} />
        <CanvasOverlay />
      </div>
      <div className="scrub">
        <input
          data-testid="scrub"
          type="range"
          min={0}
          max={model.duration}
          step={1 / fps}
          value={time}
          onInput={(event) => setTime(Number((event.target as HTMLInputElement).value))}
        />
        <span data-testid="time">
          {time.toFixed(2)}s / {model.duration.toFixed(2)}s
        </span>
      </div>
    </section>
  );
}
