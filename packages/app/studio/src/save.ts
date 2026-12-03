import type { StudioStore } from '../../src/studio-store';
import { saveModel } from './api';

export async function saveStudio(store: StudioStore): Promise<void> {
  const { scenePath, kind, model, setStatus } = store.getState();
  if (!model || kind !== 'model') return;
  setStatus('Saving…');
  try {
    await saveModel(scenePath, model);
    if (store.getState().model === model) {
      store.getState().markSaved();
      store.getState().setStatus('Saved');
    } else {
      store.getState().setStatus('Saved an earlier version; unsaved changes remain');
    }
  } catch (error) {
    store.getState().setStatus('Save failed: ' + (error instanceof Error ? error.message : String(error)));
  }
}
