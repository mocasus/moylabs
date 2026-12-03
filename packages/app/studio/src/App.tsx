import { useEffect, useState } from 'react';
import type { SceneModel } from '@moylabs/sdk/browser';
import { createStudioStore, type StudioInit } from '../../src/studio-store';
import { fetchModel, fetchProject, type ProjectInfo } from './api';
import { SceneList } from './components/SceneList';
import { LayerTree } from './components/LayerTree';
import { Stage } from './components/Stage';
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

  return (
    <StudioProvider store={store}>
      <div className="studio" data-testid="studio">
        <StudioHeader scenePath={initial.scenePath} />
        <SceneList scenes={project.scenes} current={initial.scenePath} />
        <Stage />
        <LayerTree />
      </div>
    </StudioProvider>
  );
}

function StudioHeader({ scenePath }: { scenePath: string }) {
  const status = useStudio((state) => state.status);
  return (
    <header className="studio-header">
      <strong>moylabs studio</strong>
      <span className="studio-scene">{scenePath}</span>
      <span className="studio-status" data-testid="status">
        {status}
      </span>
    </header>
  );
}
