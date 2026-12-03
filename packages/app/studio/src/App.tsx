import { useEffect, useState } from 'react';
import type { SceneModel } from '@moylabs/sdk/browser';
import { sameModel } from '../../src/model-ops';
import { createStudioStore, type StudioInit } from '../../src/studio-store';
import { fetchModel, fetchProject, type ProjectInfo } from './api';
import { SceneList } from './components/SceneList';
import { LayerTree } from './components/LayerTree';
import { Stage } from './components/Stage';
import { Toolbar } from './components/Toolbar';
import { Inspector } from './components/Inspector';
import { Timeline } from './components/Timeline';
import { saveStudio } from './save';
import { StudioProvider, useStudio } from './store-context';

interface Loaded {
  project: ProjectInfo;
  scene: ProjectInfo['scenes'][number];
  model: SceneModel | null;
}

export default function App() {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const project = await fetchProject();
        const requested = new URLSearchParams(window.location.search).get('scene');
        const scene = (requested && project.scenes.find((item) => item.path === requested)) || project.scenes[0];
        if (!scene) throw new Error('project has no scenes');
        const model = scene.kind === 'model' ? await fetchModel(scene.path) : null;
        if (alive) setLoaded({ project, scene, model });
      } catch (caught) {
        if (alive) setError(caught instanceof Error ? caught.message : String(caught));
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (error) return <div data-testid="error">{error}</div>;
  if (!loaded) return <div data-testid="loading">loading…</div>;

  const initial: StudioInit = {
    scenePath: loaded.scene.path,
    kind: loaded.scene.kind,
    fps: loaded.project.fps,
    model: loaded.model
  };

  return <Studio key={loaded.scene.path} project={loaded.project} initial={initial} />;
}

function Studio({ project, initial }: { project: ProjectInfo; initial: StudioInit }) {
  const [store] = useState(() => createStudioStore(initial));

  useEffect(() => {
    window.__moylabsStudio = store;
    return () => {
      window.__moylabsStudio = undefined;
    };
  }, [store]);

  useEffect(() => {
    const source = new EventSource('/api/events');
    source.onmessage = async () => {
      const state = store.getState();
      if (state.kind !== 'model' || !state.model) return;
      if (state.dirty) {
        state.setStatus('File changed on disk — save or reload');
        return;
      }
      try {
        const model = await fetchModel(state.scenePath);
        const current = store.getState().model;
        if (current && sameModel(current, model)) return;
        store.getState().replaceModel(model);
        store.getState().setStatus('Reloaded from disk');
      } catch (error) {
        store.getState().setStatus('Reload failed: ' + (error instanceof Error ? error.message : String(error)));
      }
    };
    return () => source.close();
  }, [store]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      const key = event.key.toLowerCase();
      if (key === 'z') {
        const target = event.target as HTMLElement | null;
        const editing =
          !!target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable);
        if (editing) return;
        event.preventDefault();
        if (event.shiftKey) store.getState().redo();
        else store.getState().undo();
      }
      if (key === 's') {
        event.preventDefault();
        void saveStudio(store);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [store]);

  return (
    <StudioProvider store={store}>
      <div className="studio" data-testid="studio">
        <StudioHeader scenePath={initial.scenePath} />
        <SceneList scenes={project.scenes} current={initial.scenePath} />
        {initial.kind === 'freeform' ? <Readonly scenePath={initial.scenePath} /> : <Stage />}
        <Timeline />
        <div className="sidebar">
          <LayerTree />
          <Inspector />
        </div>
      </div>
    </StudioProvider>
  );
}

function Readonly({ scenePath }: { scenePath: string }) {
  return (
    <section className="stage" data-testid="readonly-stage">
      <div className="readonly" data-testid="readonly">
        <p>This scene is a hand-written page. Review it in the viewer.</p>
        <a href={`/${scenePath}`} target="_blank" rel="noreferrer">
          Open {scenePath}
        </a>
      </div>
      <div className="readonly-frame">
        <iframe title="freeform scene" src={`/${scenePath}`} />
      </div>
    </section>
  );
}

function StudioHeader({ scenePath }: { scenePath: string }) {
  const status = useStudio((state) => state.status);
  return (
    <header className="studio-header">
      <strong>moylabs studio</strong>
      <span className="studio-scene">{scenePath}</span>
      <Toolbar />
      <span className="studio-status" data-testid="status">
        {status}
      </span>
    </header>
  );
}
