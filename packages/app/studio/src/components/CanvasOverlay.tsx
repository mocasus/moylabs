import { useRef, type PointerEvent as ReactPointerEvent } from 'react';
import {
  hitTest,
  layerBox,
  resizeBox,
  valueAt,
  type Box,
  type ResizeHandle,
  type SceneModel
} from '@moylabs/sdk/browser';
import { layerById, updateLayerIn } from '../../../src/model-ops';
import { useStudio, useStudioStore } from '../store-context';

const HANDLES: ResizeHandle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

interface DragBase {
  original: SceneModel;
  id: string;
  scaleX: number;
  scaleY: number;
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

  const toModel = (clientX: number, clientY: number, rect: DOMRect) => ({
    x: ((clientX - rect.left) / rect.width) * model.canvas.width,
    y: ((clientY - rect.top) / rect.height) * model.canvas.height
  });

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const overlay = event.currentTarget;
    const target = event.target as HTMLElement;
    const rect = overlay.getBoundingClientRect();
    const handle = target.dataset.handle as ResizeHandle | 'rotate' | undefined;
    const scaleX = model.canvas.width / rect.width;
    const scaleY = model.canvas.height / rect.height;

    if (layer && handle === 'rotate') {
      const box = layerBox(layer, time);
      overlay.setPointerCapture(event.pointerId);
      dragRef.current = {
        mode: 'rotate',
        original: model,
        id: layer.id,
        scaleX,
        scaleY,
        startClientX: event.clientX,
        startClientY: event.clientY,
        centerX: box.x + box.width / 2,
        centerY: box.y + box.height / 2
      };
      return;
    }

    if (layer && handle && handle !== 'rotate') {
      overlay.setPointerCapture(event.pointerId);
      dragRef.current = {
        mode: 'resize',
        original: model,
        id: layer.id,
        handle,
        box: layerBox(layer, time),
        scaleX,
        scaleY,
        startClientX: event.clientX,
        startClientY: event.clientY
      };
      return;
    }

    if (layer && target.dataset.role === 'bbox') {
      const box = layerBox(layer, time);
      overlay.setPointerCapture(event.pointerId);
      dragRef.current = {
        mode: 'move',
        original: model,
        id: layer.id,
        scaleX,
        scaleY,
        startClientX: event.clientX,
        startClientY: event.clientY,
        startX: box.x,
        startY: box.y
      };
      return;
    }

    const point = toModel(event.clientX, event.clientY, rect);
    const hit = hitTest(model.layers, point.x, point.y, time);
    select(hit ? hit.id : null);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = (event.clientX - drag.startClientX) * drag.scaleX;
    const dy = (event.clientY - drag.startClientY) * drag.scaleY;

    let next: SceneModel;
    if (drag.mode === 'move') {
      next = updateLayerIn(drag.original, drag.id, {
        x: Math.round(drag.startX + dx),
        y: Math.round(drag.startY + dy)
      });
    } else if (drag.mode === 'resize') {
      const box = resizeBox(drag.box, drag.handle, dx, dy);
      next = updateLayerIn(drag.original, drag.id, {
        x: Math.round(box.x),
        y: Math.round(box.y),
        width: Math.round(box.width),
        height: Math.round(box.height)
      });
    } else {
      const rect = event.currentTarget.getBoundingClientRect();
      const point = toModel(event.clientX, event.clientY, rect);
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

  return (
    <div
      className="canvas-overlay"
      data-testid="canvas-overlay"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
    >
      {layer && box && (
        <div
          className="bbox"
          data-role="bbox"
          data-testid="bbox"
          style={{
            left: `${(box.x / model.canvas.width) * 100}%`,
            top: `${(box.y / model.canvas.height) * 100}%`,
            width: `${(box.width / model.canvas.width) * 100}%`,
            height: `${(box.height / model.canvas.height) * 100}%`,
            transform: `rotate(${rotation}deg)`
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
