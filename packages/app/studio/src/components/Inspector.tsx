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

  const layer = model && selectedId ? layerById(model, selectedId) : undefined;
  if (!model || !layer) {
    return (
      <section className="inspector" data-testid="inspector">
        <p className="hint">Select a layer to edit it.</p>
      </section>
    );
  }

  const id = layer.id;
  return (
    <section className="inspector" data-testid="inspector">
      <h2>{id}</h2>
      <NumberField label="X" testId="prop-x" value={layer.x} onChange={(value) => updateLayer(id, { x: value })} />
      <NumberField label="Y" testId="prop-y" value={layer.y} onChange={(value) => updateLayer(id, { y: value })} />
      <NumberField
        label="Width"
        testId="prop-width"
        value={layer.width}
        onChange={(value) => updateLayer(id, { width: value })}
      />
      <NumberField
        label="Height"
        testId="prop-height"
        value={layer.height}
        onChange={(value) => updateLayer(id, { height: value })}
      />
      <NumberField
        label="Scale"
        testId="prop-scale"
        value={layer.scale}
        onChange={(value) => updateLayer(id, { scale: value })}
      />
      <NumberField
        label="Rotation"
        testId="prop-rotation"
        value={layer.rotation}
        onChange={(value) => updateLayer(id, { rotation: value })}
      />
      <NumberField
        label="Opacity"
        testId="prop-opacity"
        value={layer.opacity}
        onChange={(value) => updateLayer(id, { opacity: value })}
      />
      <label className="field">
        <span>Fill</span>
        <input
          data-testid="prop-fill"
          type="text"
          value={layer.fill ?? ''}
          onChange={(event) => updateLayer(id, { fill: event.target.value })}
        />
      </label>
      <label className="field">
        <span>Text</span>
        <input
          data-testid="prop-text"
          type="text"
          value={layer.text ?? ''}
          onChange={(event) => updateLayer(id, { text: event.target.value })}
        />
      </label>
      {layer.type === 'sprite' && (
        <>
          <label className="field">
            <span>Sheet</span>
            <input
              data-testid="prop-src"
              type="text"
              value={layer.src ?? ''}
              onChange={(event) => updateLayer(id, { src: event.target.value })}
            />
          </label>
          <NumberField
            label="Frame W"
            testId="prop-frame-width"
            value={layer.frameWidth}
            onChange={(value) => updateLayer(id, { frameWidth: Math.max(1, Math.round(value)) })}
          />
          <NumberField
            label="Frame H"
            testId="prop-frame-height"
            value={layer.frameHeight}
            onChange={(value) => updateLayer(id, { frameHeight: Math.max(1, Math.round(value)) })}
          />
          <NumberField
            label="Frames"
            testId="prop-frames"
            value={layer.frames}
            onChange={(value) => updateLayer(id, { frames: Math.max(1, Math.round(value)) })}
          />
          <NumberField
            label="Rate"
            testId="prop-frame-rate"
            value={layer.frameRate}
            onChange={(value) => updateLayer(id, { frameRate: Math.max(0.01, value) })}
          />
          <NumberField
            label="Columns"
            testId="prop-columns"
            value={layer.columns}
            onChange={(value) => updateLayer(id, { columns: Math.max(1, Math.round(value)) })}
          />
          <NumberField
            label="Start"
            testId="prop-start"
            value={layer.start}
            onChange={(value) => updateLayer(id, { start: value })}
          />
        </>
      )}
      <NumberField
        label="In"
        testId="prop-in"
        value={layer.timing?.in}
        onChange={(value) => setTiming(id, { in: value })}
      />
      <NumberField
        label="Out"
        testId="prop-out"
        value={layer.timing?.out}
        onChange={(value) => setTiming(id, { out: value })}
      />
    </section>
  );
}
