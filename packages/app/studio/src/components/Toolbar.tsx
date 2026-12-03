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
      {dirty && (
        <span className="dirty" data-testid="dirty" aria-label="unsaved changes">
          ●
        </span>
      )}
    </div>
  );
}
