import { useRef, type PointerEvent as ReactPointerEvent } from 'react';
import {
  cameraAt,
  hitTest,
  layerBox,
  projectPoint,
  resizeBox,
  screenDeltaToModel,
  unprojectPoint,
  valueAt,
  type Box,
  type CameraState,
  type ResizeHandle,
  type SceneModel
} from '@moylabs/sdk/browser';
import { layerById, updateLayerIn } from '../../../src/model-ops';
import { useStudio, useStudioStore } from '../store-context';

const HANDLES: ResizeHandle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

interface DragBase {
  original: SceneModel;
  id: string;
  camera: CameraState;
  screenScaleX: number;
  screenScaleY: number;
  startClientX: number;
  startClientY: number;
}

type Drag =
  | (DragBase & { mode: 'move'; startX: number; startY: number })
  | (DragBase & { mode: 'resize'; handle: ResizeHandle; box: Box })
  | (DragBase & { mode: 'rotate'; centerX: number; centerY: number });

export function CanvasOverlay() {
  const store = useStudioStore();
  const model = useStudio((state) => state.model);
  const time = useStudio((state) => state.time);
  const selectedId = useStudio((state) => state.selectedId);
  const select = useStudio((state) => state.select);
  const dragRef = useRef<Drag | null>(null);

  if (!model) return null;
  const layer = selectedId ? layerById(model, selectedId) : undefined;
  const camera = cameraAt(model.camera, time, model.canvas);

  const toScreen = (clientX: number, clientY: number, rect: DOMRect) => ({
    x: ((clientX - rect.left) / rect.width) * model.canvas.width,
    y: ((clientY - rect.top) / rect.height) * model.canvas.height
  });

  const toModel = (clientX: number, clientY: number, rect: DOMRect, cam: CameraState = camera) =>
    unprojectPoint(toScreen(clientX, clientY, rect), cam, model.canvas);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const overlay = event.currentTarget;
    const target = event.target as HTMLElement;
    const rect = overlay.getBoundingClientRect();
    const handle = target.dataset.handle as ResizeHandle | 'rotate' | undefined;
    const screenScaleX = model.canvas.width / rect.width;
    const screenScaleY = model.canvas.height / rect.height;
    const base: DragBase = {
      original: model,
      id: layer?.id ?? '',
      camera,
      screenScaleX,
      screenScaleY,
      startClientX: event.clientX,
      startClientY: event.clientY
    };

    if (layer && handle === 'rotate') {
      const box = layerBox(layer, time);
      overlay.setPointerCapture(event.pointerId);
      dragRef.current = {
        ...base,
        mode: 'rotate',
        centerX: box.x + box.width / 2,
        centerY: box.y + box.height / 2
      };
      return;
    }

    if (layer && handle && handle !== 'rotate') {
      overlay.setPointerCapture(event.pointerId);
      dragRef.current = { ...base, mode: 'resize', handle, box: layerBox(layer, time) };
      return;
    }

    if (layer && target.dataset.role === 'bbox') {
      const box = layerBox(layer, time);
      overlay.setPointerCapture(event.pointerId);
      dragRef.current = { ...base, mode: 'move', startX: box.x, startY: box.y };
      return;
    }

    const point = toModel(event.clientX, event.clientY, rect);
    const hit = hitTest(model.layers, point.x, point.y, time);
    select(hit ? hit.id : null);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const screenDx = (event.clientX - drag.startClientX) * drag.screenScaleX;
    const screenDy = (event.clientY - drag.startClientY) * drag.screenScaleY;
    const delta = screenDeltaToModel({ x: screenDx, y: screenDy }, drag.camera);

    let next: SceneModel;
    if (drag.mode === 'move') {
      next = updateLayerIn(drag.original, drag.id, {
        x: Math.round(drag.startX + delta.x),
        y: Math.round(drag.startY + delta.y)
      });
    } else if (drag.mode === 'resize') {
      const box = resizeBox(drag.box, drag.handle, delta.x, delta.y);
      next = updateLayerIn(drag.original, drag.id, {
        x: Math.round(box.x),
        y: Math.round(box.y),
        width: Math.round(box.width),
        height: Math.round(box.height)
      });
    } else {
      const rect = event.currentTarget.getBoundingClientRect();
      const point = toModel(event.clientX, event.clientY, rect, drag.camera);
      const angle = (Math.atan2(point.x - drag.centerX, drag.centerY - point.y) * 180) / Math.PI;
      next = updateLayerIn(drag.original, drag.id, { rotation: Math.round(angle) });
    }
    store.getState().previewModel(next);
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag) return;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // capture may already be released
    }
    const state = store.getState();
    if (state.model && state.model !== drag.original) state.commitFrom(drag.original, state.model);
  };

  const rotation = layer ? valueAt(layer.keyframes?.rotation, time, layer.rotation ?? 0) : 0;
  const box = layer ? layerBox(layer, time) : null;
  const projected = box
    ? projectPoint({ x: box.x + box.width / 2, y: box.y + box.height / 2 }, camera, model.canvas)
    : null;
  const width = box ? box.width * camera.zoom : 0;
  const height = box ? box.height * camera.zoom : 0;

  return (
    <div
      className="canvas-overlay"
      data-testid="canvas-overlay"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
    >
      {layer && box && projected && (
        <div
          className="bbox"
          data-role="bbox"
          data-testid="bbox"
          style={{
            left: `${((projected.x - width / 2) / model.canvas.width) * 100}%`,
            top: `${((projected.y - height / 2) / model.canvas.height) * 100}%`,
            width: `${(width / model.canvas.width) * 100}%`,
            height: `${(height / model.canvas.height) * 100}%`,
            transform: `rotate(${rotation - camera.rotation}deg)`
          }}
        >
          {HANDLES.map((handle) => (
            <span key={handle} className={`handle handle-${handle}`} data-handle={handle} />
          ))}
          <span className="handle handle-rotate" data-handle="rotate" />
        </div>
      )}
    </div>
  );
}
