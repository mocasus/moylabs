import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { valueAt, type Layer, type SceneModel } from '@moylabs/sdk/browser';
import {
  layerById,
  removeKeyframeIn,
  setKeyframeIn,
  setTimingIn,
  snapTime,
  type KeyframeProp
} from '../../../src/model-ops';
import { useStudio, useStudioStore } from '../store-context';

const PROPS: KeyframeProp[] = ['x', 'y', 'scale', 'rotation', 'opacity'];

type ClipEdge = 'body' | 'in' | 'out';

type Drag =
  | {
      mode: 'clip';
      original: SceneModel;
      id: string;
      edge: ClipEdge;
      startClientX: number;
      pxPerSecond: number;
      in: number;
      out: number;
    }
  | {
      mode: 'keyframe';
      original: SceneModel;
      id: string;
      prop: KeyframeProp;
      oldT: number;
      value: number;
      startClientX: number;
      pxPerSecond: number;
    };

function fallbackFor(layer: Layer, prop: KeyframeProp): number {
  if (prop === 'scale' || prop === 'opacity') return layer[prop] ?? 1;
  return layer[prop] ?? 0;
}

export function Timeline() {
  const store = useStudioStore();
  const model = useStudio((state) => state.model);
  const selectedId = useStudio((state) => state.selectedId);
  const time = useStudio((state) => state.time);
  const fps = useStudio((state) => state.fps);
  const setTime = useStudio((state) => state.setTime);
  const [prop, setProp] = useState<KeyframeProp>('x');
  const tracksRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<Drag | null>(null);

  if (!model) return <section className="timeline" data-testid="timeline" />;

  const duration = model.duration;
  const selectedLayer = selectedId ? layerById(model, selectedId) : undefined;

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const tracks = tracksRef.current;
    if (!tracks) return;
    const target = event.target as HTMLElement;
    const rect = tracks.getBoundingClientRect();
    const pxPerSecond = rect.width / duration;

    const row = target.closest('[data-layer-id]') as HTMLElement | null;
    const id = row?.dataset.layerId;
    const layer = id ? layerById(model, id) : undefined;

    const kfProp = target.dataset.kfProp as KeyframeProp | undefined;
    if (layer && id && kfProp) {
      const oldT = Number(target.dataset.kfT);
      const value =
        layer.keyframes?.[kfProp]?.find((frame) => Math.abs(frame.t - oldT) < 1e-6)?.value ??
        fallbackFor(layer, kfProp);
      tracks.setPointerCapture(event.pointerId);
      dragRef.current = {
        mode: 'keyframe',
        original: model,
        id,
        prop: kfProp,
        oldT,
        value,
        startClientX: event.clientX,
        pxPerSecond
      };
      return;
    }

    const edgeAttr = target.dataset.edge as 'in' | 'out' | undefined;
    const isClip = target.dataset.role === 'clip';
    if (layer && id && (edgeAttr || isClip)) {
      tracks.setPointerCapture(event.pointerId);
      dragRef.current = {
        mode: 'clip',
        original: model,
        id,
        edge: edgeAttr ?? 'body',
        startClientX: event.clientX,
        pxPerSecond,
        in: layer.timing?.in ?? 0,
        out: layer.timing?.out ?? duration
      };
      return;
    }

    setTime(((event.clientX - rect.left) / rect.width) * duration);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const delta = (event.clientX - drag.startClientX) / drag.pxPerSecond;
    const total = drag.original.duration;

    let next: SceneModel;
    if (drag.mode === 'clip') {
      let inT = drag.in;
      let outT = drag.out;
      if (drag.edge === 'body') {
        inT += delta;
        outT += delta;
      } else if (drag.edge === 'in') {
        inT += delta;
      } else {
        outT += delta;
      }
      inT = Math.max(0, Math.min(total, inT));
      outT = Math.max(0, Math.min(total, outT));
      const snappedIn = snapTime(inT, fps);
      const snappedOut = snapTime(outT, fps);
      if (snappedOut <= snappedIn) return;
      next = setTimingIn(drag.original, drag.id, { in: snappedIn, out: snappedOut });
    } else {
      const nextT = Math.max(0, Math.min(total, snapTime(drag.oldT + delta, fps)));
      let updated = removeKeyframeIn(drag.original, drag.id, drag.prop, drag.oldT);
      updated = setKeyframeIn(updated, drag.id, drag.prop, nextT, drag.value);
      next = updated;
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

  const addKeyframe = () => {
    const state = store.getState();
    const layer = state.model && state.selectedId ? layerById(state.model, state.selectedId) : undefined;
    if (!layer) return;
    const t = snapTime(state.time, state.fps);
    state.setKeyframe(layer.id, prop, t, valueAt(layer.keyframes?.[prop], t, fallbackFor(layer, prop)));
  };

  const removeKeyframe = () => {
    const state = store.getState();
    const layer = state.model && state.selectedId ? layerById(state.model, state.selectedId) : undefined;
    const frames = layer?.keyframes?.[prop];
    if (!layer || !frames || frames.length === 0) return;
    const nearest = frames.reduce(
      (best, frame) => (Math.abs(frame.t - state.time) < Math.abs(best.t - state.time) ? frame : best),
      frames[0]
    );
    state.removeKeyframe(layer.id, prop, nearest.t);
  };

  return (
    <section className="timeline">
      <div className="timeline-tools">
        <strong>Timeline</strong>
        <select
          data-testid="kf-prop"
          value={prop}
          onChange={(event) => setProp(event.target.value as KeyframeProp)}
        >
          {PROPS.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <button data-testid="add-keyframe" disabled={!selectedLayer} onClick={addKeyframe}>
          + Keyframe
        </button>
        <button data-testid="remove-keyframe" disabled={!selectedLayer} onClick={removeKeyframe}>
          − Keyframe
        </button>
      </div>
      <div className="timeline-body">
        <div className="timeline-labels">
          <div className="timeline-spacer" />
          {model.layers.map((layer) => (
            <div key={layer.id} className={layer.id === selectedId ? 'timeline-label active' : 'timeline-label'}>
              {layer.id}
            </div>
          ))}
        </div>
        <div
          className="timeline-tracks"
          data-testid="timeline"
          ref={tracksRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
        >
          <div className="timeline-ruler" data-role="ruler" />
          {model.layers.map((layer) => {
            const inT = layer.timing?.in ?? 0;
            const outT = layer.timing?.out ?? duration;
            return (
              <div key={layer.id} className="timeline-track" data-layer-id={layer.id}>
                <div
                  className="clip"
                  data-role="clip"
                  data-testid={`clip-${layer.id}`}
                  style={{
                    left: `${(inT / duration) * 100}%`,
                    width: `${((outT - inT) / duration) * 100}%`
                  }}
                >
                  <span className="clip-edge left" data-edge="in" />
                  <span className="clip-edge right" data-edge="out" />
                </div>
                {PROPS.flatMap((item) =>
                  (layer.keyframes?.[item] ?? []).map((frame, index) => (
                    <span
                      key={`${item}-${index}`}
                      className="kf"
                      data-testid={`kf-${layer.id}-${item}-${index}`}
                      data-kf-prop={item}
                      data-kf-t={frame.t}
                      style={{ left: `${(frame.t / duration) * 100}%` }}
                    />
                  ))
                )}
              </div>
            );
          })}
          <div className="playhead" data-testid="playhead" style={{ left: `${(time / duration) * 100}%` }} />
        </div>
      </div>
    </section>
  );
}
