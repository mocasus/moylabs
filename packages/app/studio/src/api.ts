import type { SceneModel } from '@moylabs/sdk/browser';

export interface SceneInfo {
  path: string;
  kind: 'model' | 'freeform';
}

export interface ProjectInfo {
  fps: number;
  scenes: SceneInfo[];
}

export async function fetchProject(): Promise<ProjectInfo> {
  const response = await fetch('/api/project');
  if (!response.ok) throw new Error(await response.text());
  return (await response.json()) as ProjectInfo;
}

export async function fetchModel(scene: string): Promise<SceneModel> {
  const response = await fetch(`/api/model?scene=${encodeURIComponent(scene)}`);
  if (!response.ok) throw new Error(await response.text());
  return ((await response.json()) as { model: SceneModel }).model;
}

export async function saveModel(scene: string, model: SceneModel): Promise<void> {
  const response = await fetch(`/api/model?scene=${encodeURIComponent(scene)}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ model })
  });
  if (!response.ok) throw new Error(await response.text());
}
