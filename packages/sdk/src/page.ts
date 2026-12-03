import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { parseSceneModel, type SceneModel } from './model';
import { MODEL_RUNTIME_SCRIPT } from './runtime';

export function buildModelPage(model: SceneModel): string {
  const json = JSON.stringify(model).replace(/</g, '\\u003c');
  return `<!doctype html><html><head><meta charset="utf-8"><base href="/"></head><body style="margin:0"><canvas id="c" width="${model.canvas.width}" height="${model.canvas.height}"></canvas>
<script>${MODEL_RUNTIME_SCRIPT}</script>
<script>
var MODEL = ${json};
window.TOTAL = MODEL.duration;
window.ready = window.__moylabsModel.preload(MODEL).then(function () { return window.__moylabsModel.render(MODEL, 0); });
window.renderAt = function (t) { return window.__moylabsModel.render(MODEL, t); };
</script></body></html>`;
}

export function writeModelPage(projectDir: string, modelPath: string, index: number): string {
  let model: SceneModel;
  try {
    model = parseSceneModel(JSON.parse(readFileSync(modelPath, 'utf8')));
  } catch (error) {
    throw new Error(`Invalid model scene ${basename(modelPath)}: ${(error as Error).message}`);
  }
  const out = join(projectDir, '.moylabs', 'generated', `scene-${index}.html`);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, buildModelPage(model));
  return out;
}
