import type { SceneInfo } from '../api';

export function SceneList({ scenes, current }: { scenes: SceneInfo[]; current: string }) {
  return (
    <aside className="scenes" data-testid="scenes">
      <h2>Scenes</h2>
      {scenes.map((scene, index) => (
        <button
          key={scene.path}
          data-testid={`scene-${index}`}
          className={scene.path === current ? 'active' : ''}
          onClick={() => {
            window.location.href = `/studio?scene=${encodeURIComponent(scene.path)}`;
          }}
        >
          <span className="scene-name">{scene.path.split('/').pop()}</span>
          <span className="kind">{scene.kind}</span>
        </button>
      ))}
    </aside>
  );
}
