import { layerById } from '../../../src/model-ops';
import { useStudio } from '../store-context';

function NumberField({
  label,
  testId,
  value,
  onChange
}: {
  label: string;
  testId: string;
  value: number | undefined;
  onChange: (value: number) => void;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <input
        data-testid={testId}
        type="number"
        value={value === undefined ? '' : String(value)}
        onChange={(event) => onChange(event.target.value === '' ? 0 : Number(event.target.value))}
      />
    </label>
  );
}

export function Inspector() {
  const model = useStudio((state) => state.model);
  const selectedId = useStudio((state) => state.selectedId);
  const updateLayer = useStudio((state) => state.updateLayer);
  const setTiming = useStudio((state) => state.setTiming);
  const updateCamera = useStudio((state) => state.updateCamera);

  if (!model) return <section className="inspector" data-testid="inspector" />;

  const layer = selectedId ? layerById(model, selectedId) : undefined;
  const camera = model.camera;

  return (
    <section className="inspector" data-testid="inspector">
      <h2>Camera</h2>
      <NumberField label="X" testId="cam-x" value={camera?.x} onChange={(value) => updateCamera({ x: value })} />
      <NumberField label="Y" testId="cam-y" value={camera?.y} onChange={(value) => updateCamera({ y: value })} />
      <NumberField
        label="Zoom"
        testId="cam-zoom"
        value={camera?.zoom}
        onChange={(value) => updateCamera({ zoom: Math.max(0.01, value) })}
      />
      <NumberField
        label="Rotation"
        testId="cam-rotation"
        value={camera?.rotation}
        onChange={(value) => updateCamera({ rotation: value })}
      />

      {!layer && <p className="hint">Select a layer to edit it.</p>}

      {layer && (
        <>
          <h2>{layer.id}</h2>
          <NumberField label="X" testId="prop-x" value={layer.x} onChange={(value) => updateLayer(layer.id, { x: value })} />
          <NumberField label="Y" testId="prop-y" value={layer.y} onChange={(value) => updateLayer(layer.id, { y: value })} />
          <NumberField
            label="Width"
            testId="prop-width"
            value={layer.width}
            onChange={(value) => updateLayer(layer.id, { width: value })}
          />
          <NumberField
            label="Height"
            testId="prop-height"
            value={layer.height}
            onChange={(value) => updateLayer(layer.id, { height: value })}
          />
          <NumberField
            label="Scale"
            testId="prop-scale"
            value={layer.scale}
            onChange={(value) => updateLayer(layer.id, { scale: value })}
          />
          <NumberField
            label="Rotation"
            testId="prop-rotation"
            value={layer.rotation}
            onChange={(value) => updateLayer(layer.id, { rotation: value })}
          />
          <NumberField
            label="Opacity"
            testId="prop-opacity"
            value={layer.opacity}
            onChange={(value) => updateLayer(layer.id, { opacity: value })}
          />
          <label className="field">
            <span>Fill</span>
            <input
              data-testid="prop-fill"
              type="text"
              value={layer.fill ?? ''}
              onChange={(event) => updateLayer(layer.id, { fill: event.target.value })}
            />
          </label>
          <label className="field">
            <span>Text</span>
            <input
              data-testid="prop-text"
              type="text"
              value={layer.text ?? ''}
              onChange={(event) => updateLayer(layer.id, { text: event.target.value })}
            />
          </label>
          {layer.type === 'video' && (
            <>
              <label className="field">
                <span>Clip</span>
                <input
                  data-testid="prop-src"
                  type="text"
                  value={layer.src ?? ''}
                  onChange={(event) => updateLayer(layer.id, { src: event.target.value })}
                />
              </label>
              <NumberField
                label="Start"
                testId="prop-start"
                value={layer.start}
                onChange={(value) => updateLayer(layer.id, { start: value })}
              />
            </>
          )}
          {layer.type === 'sprite' && (
            <>
              <label className="field">
                <span>Sheet</span>
                <input
                  data-testid="prop-src"
                  type="text"
                  value={layer.src ?? ''}
                  onChange={(event) => updateLayer(layer.id, { src: event.target.value })}
                />
              </label>
              <NumberField
                label="Frame W"
                testId="prop-frame-width"
                value={layer.frameWidth}
                onChange={(value) => updateLayer(layer.id, { frameWidth: Math.max(1, Math.round(value)) })}
              />
              <NumberField
                label="Frame H"
                testId="prop-frame-height"
                value={layer.frameHeight}
                onChange={(value) => updateLayer(layer.id, { frameHeight: Math.max(1, Math.round(value)) })}
              />
              <NumberField
                label="Frames"
                testId="prop-frames"
                value={layer.frames}
                onChange={(value) => updateLayer(layer.id, { frames: Math.max(1, Math.round(value)) })}
              />
              <NumberField
                label="Rate"
                testId="prop-frame-rate"
                value={layer.frameRate}
                onChange={(value) => updateLayer(layer.id, { frameRate: Math.max(0.01, value) })}
              />
              <NumberField
                label="Columns"
                testId="prop-columns"
                value={layer.columns}
                onChange={(value) => updateLayer(layer.id, { columns: Math.max(1, Math.round(value)) })}
              />
              <NumberField
                label="Start"
                testId="prop-start"
                value={layer.start}
                onChange={(value) => updateLayer(layer.id, { start: value })}
              />
            </>
          )}
          <NumberField
            label="In"
            testId="prop-in"
            value={layer.timing?.in}
            onChange={(value) => setTiming(layer.id, { in: value })}
          />
          <NumberField
            label="Out"
            testId="prop-out"
            value={layer.timing?.out}
            onChange={(value) => setTiming(layer.id, { out: value })}
          />
          <NumberField
            label="Fade in"
            testId="prop-fade-in"
            value={layer.fadeIn}
            onChange={(value) => updateLayer(layer.id, { fadeIn: Math.max(0, value) })}
          />
          <NumberField
            label="Fade out"
            testId="prop-fade-out"
            value={layer.fadeOut}
            onChange={(value) => updateLayer(layer.id, { fadeOut: Math.max(0, value) })}
          />
        </>
      )}
    </section>
  );
}
