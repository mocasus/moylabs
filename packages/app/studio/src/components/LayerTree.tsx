import { useStudio } from '../store-context';

export function LayerTree() {
  const model = useStudio((state) => state.model);
  const selectedId = useStudio((state) => state.selectedId);
  const select = useStudio((state) => state.select);
  const addLayer = useStudio((state) => state.addLayer);
  const removeLayer = useStudio((state) => state.removeLayer);
  const reorderLayer = useStudio((state) => state.reorderLayer);

  const index = model && selectedId ? model.layers.findIndex((layer) => layer.id === selectedId) : -1;

  return (
    <aside className="layers" data-testid="layers">
      <h2>Layers</h2>
      {model && (
        <div className="layer-actions">
          <button data-testid="add-rect" onClick={() => addLayer('rect')}>
            + Rect
          </button>
          <button data-testid="add-text" onClick={() => addLayer('text')}>
            + Text
          </button>
          <button data-testid="add-sprite" onClick={() => addLayer('sprite')}>
            + Sprite
          </button>
          <button data-testid="add-video" onClick={() => addLayer('video')}>
            + Video
          </button>
          <button
            data-testid="delete-layer"
            disabled={!selectedId}
            onClick={() => selectedId && removeLayer(selectedId)}
          >
            Delete
          </button>
          <button
            data-testid="layer-up"
            disabled={index < 0 || index >= model.layers.length - 1}
            onClick={() => selectedId && reorderLayer(selectedId, index + 1)}
          >
            Up
          </button>
          <button
            data-testid="layer-down"
            disabled={index <= 0}
            onClick={() => selectedId && reorderLayer(selectedId, index - 1)}
          >
            Down
          </button>
        </div>
      )}
      {model &&
        [...model.layers].reverse().map((layer) => (
          <button
            key={layer.id}
            data-testid={`layer-${layer.id}`}
            className={layer.id === selectedId ? 'active' : ''}
            onClick={() => select(layer.id)}
          >
            <span className="layer-type">{layer.type}</span>
            <span className="layer-name">{layer.id}</span>
          </button>
        ))}
    </aside>
  );
}
