export const MODEL_RUNTIME_SCRIPT = `(function () {
  function ease(name, p) {
    var x = Math.min(1, Math.max(0, p));
    if (!name || name === 'linear') return x;
    if (name === 'easeIn') return x * x * x;
    if (name === 'easeOut') return 1 - Math.pow(1 - x, 3);
    if (name === 'easeInOut') return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    if (Array.isArray(name)) {
      var x1 = name[0], y1 = name[1], x2 = name[2], y2 = name[3];
      function bez(a, b, t) { return 3 * a * (1 - t) * (1 - t) * t + 3 * b * (1 - t) * t * t + t * t * t; }
      var lo = 0, hi = 1, t = x;
      for (var i = 0; i < 20; i++) {
        var cx = bez(x1, x2, t);
        if (Math.abs(cx - x) < 1e-5) break;
        if (cx < x) lo = t; else hi = t;
        t = (lo + hi) / 2;
      }
      return bez(y1, y2, t);
    }
    return x;
  }
  function valueAt(frames, t, fallback) {
    if (!frames || !frames.length) return fallback;
    if (t <= frames[0].t) return frames[0].value;
    var last = frames[frames.length - 1];
    if (t >= last.t) return last.value;
    for (var i = 0; i < frames.length - 1; i++) {
      var a = frames[i], b = frames[i + 1];
      if (t >= a.t && t <= b.t) {
        var span = (b.t - a.t) || 1;
        var p = ease(b.ease !== undefined ? b.ease : a.ease, (t - a.t) / span);
        return a.value + (b.value - a.value) * p;
      }
    }
    return last.value;
  }
  var images = {};
  function preload(model) {
    var pending = [];
    function walk(layers) {
      for (var i = 0; i < layers.length; i++) {
        var layer = layers[i];
        if (layer.type === 'image' && layer.src && !images[layer.src]) {
          pending.push(new Promise((function (src) {
            return function (resolve) {
              var img = new Image();
              img.onload = function () { images[src] = img; resolve(); };
              img.onerror = function () { resolve(); };
              img.src = src;
            };
          })(layer.src)));
        }
        if (layer.children) walk(layer.children);
      }
    }
    walk(model.layers || []);
    return Promise.all(pending).then(function () {});
  }
  function prop(layer, name, t, fallback) {
    var frames = layer.keyframes && layer.keyframes[name];
    var base = layer[name] === undefined ? fallback : layer[name];
    return frames ? valueAt(frames, t, base) : base;
  }
  function draw(ctx, layer, t) {
    var timing = layer.timing || {};
    if (timing.in !== undefined && t < timing.in) return;
    if (timing.out !== undefined && t > timing.out) return;
    var x = prop(layer, 'x', t, 0);
    var y = prop(layer, 'y', t, 0);
    var scale = prop(layer, 'scale', t, 1);
    var rotation = prop(layer, 'rotation', t, 0);
    var opacity = prop(layer, 'opacity', t, 1);
    var w = layer.width || 0;
    var h = layer.height || 0;
    ctx.save();
    ctx.globalAlpha *= opacity;
    ctx.translate(x, y);
    if (rotation) ctx.rotate((rotation * Math.PI) / 180);
    if (scale !== 1) ctx.scale(scale, scale);
    if (layer.type === 'rect') {
      ctx.fillStyle = layer.fill || '#000';
      if (layer.radius && ctx.roundRect) {
        ctx.beginPath();
        ctx.roundRect(0, 0, w, h, layer.radius);
        ctx.fill();
      } else {
        ctx.fillRect(0, 0, w, h);
      }
      if (layer.stroke) {
        ctx.strokeStyle = layer.stroke;
        ctx.lineWidth = layer.strokeWidth || 1;
        ctx.strokeRect(0, 0, w, h);
      }
    } else if (layer.type === 'ellipse') {
      ctx.fillStyle = layer.fill || '#000';
      ctx.beginPath();
      ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (layer.type === 'text') {
      ctx.font = layer.font || '48px sans-serif';
      ctx.fillStyle = layer.color || layer.fill || '#000';
      ctx.textAlign = layer.align || 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(layer.text || '', 0, 0);
    } else if (layer.type === 'image') {
      var img = images[layer.src];
      if (img) ctx.drawImage(img, 0, 0, w || img.width, h || img.height);
    } else if (layer.type === 'group') {
      var children = layer.children || [];
      for (var j = 0; j < children.length; j++) draw(ctx, children[j], t);
    }
    ctx.restore();
  }
  function render(model, t) {
    var canvas = document.getElementById('c');
    if (!canvas) return;
    if (canvas.width !== model.canvas.width) canvas.width = model.canvas.width;
    if (canvas.height !== model.canvas.height) canvas.height = model.canvas.height;
    var ctx = canvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (model.background) {
      ctx.fillStyle = model.background;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    var layers = model.layers || [];
    for (var i = 0; i < layers.length; i++) draw(ctx, layers[i], t);
  }
  window.__moylabsModel = { preload: preload, render: render };
})();`;
