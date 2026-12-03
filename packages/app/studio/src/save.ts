import type { StudioStore } from '../../src/studio-store';
import { saveModel } from './api';

export async function saveStudio(store: StudioStore): Promise<void> {
  const { scenePath, kind, model, markSaved, setStatus } = store.getState();
  if (!model || kind !== 'model') return;
  setStatus('Saving…');
  try {
    await saveModel(scenePath, model);
    markSaved();
    setStatus('Saved');
  } catch (error) {
    setStatus('Save failed: ' + (error instanceof Error ? error.message : String(error)));
  }
}
