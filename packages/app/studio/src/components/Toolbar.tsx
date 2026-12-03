import { fetchModel } from '../api';
import { saveStudio } from '../save';
import { useStudio, useStudioStore } from '../store-context';

export function Toolbar() {
  const store = useStudioStore();
  const canUndo = useStudio((state) => state.past.length > 0);
  const canRedo = useStudio((state) => state.future.length > 0);
  const dirty = useStudio((state) => state.dirty);
  const hasModel = useStudio((state) => Boolean(state.model));
  const undo = useStudio((state) => state.undo);
  const redo = useStudio((state) => state.redo);

  const reload = async () => {
    const state = store.getState();
    if (!state.model || state.kind !== 'model') return;
    try {
      const model = await fetchModel(state.scenePath);
      store.getState().replaceModel(model);
      store.getState().setStatus('Reloaded from disk');
    } catch (error) {
      store.getState().setStatus('Reload failed: ' + (error instanceof Error ? error.message : String(error)));
    }
  };

  return (
    <div className="toolbar">
      <button data-testid="save" disabled={!hasModel} onClick={() => void saveStudio(store)}>
        Save
      </button>
      <button data-testid="undo" disabled={!canUndo} onClick={undo}>
        Undo
      </button>
      <button data-testid="redo" disabled={!canRedo} onClick={redo}>
        Redo
      </button>
      <button data-testid="reload" disabled={!hasModel} onClick={() => void reload()}>
        Reload
      </button>
      {dirty && (
        <span className="dirty" data-testid="dirty" aria-label="unsaved changes">
          ●
        </span>
      )}
    </div>
  );
}
