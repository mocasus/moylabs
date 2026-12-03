import { useStudio } from '../store-context';

export function LayerTree() {
  const model = useStudio((state) => state.model);
  const selectedId = useStudio((state) => state.selectedId);
  const select = useStudio((state) => state.select);

  if (!model) return <aside className="layers" data-testid="layers" />;

  return (
    <aside className="layers" data-testid="layers">
      <h2>Layers</h2>
      {[...model.layers].reverse().map((layer) => (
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
