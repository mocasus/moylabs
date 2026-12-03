# Scene page contract (frozen)

A scene is a plain HTML page. The engine, viewer, and studio all drive the same functions. Do not rename or replace any of these.

```html
<canvas id="c" width="1920" height="1080"></canvas>
<script>
  window.TOTAL = 3;                 // length in seconds
  window.ready = Promise.resolve(); // resolves when assets are loaded

  window.renderAt = (t) => {        // draw the frame at t seconds; may be async
    const ctx = document.getElementById('c').getContext('2d');
    ctx.fillStyle = '#F4F2ED';
    ctx.fillRect(0, 0, 1920, 1080);
  };
</script>
```

- `<canvas id="c">` — width and height must be even integers (H.264/HEVC).
- `window.renderAt(t)` — draws the frame at `t`; it may return a promise.
- `window.TOTAL` — scene length in seconds.
- `window.ready` — a promise that resolves when images/fonts are loaded.
- optional `window.EVENTS` — `[{ "name": "intro", "t": 0.5 }]`.
- optional `window.SCENE_START` — global start offset.
- optional `?t=` and `?scale=` query parameters — the engine, viewer, and studio may pass them.

Freeform pages written for motlab already satisfy this contract and render unchanged.
