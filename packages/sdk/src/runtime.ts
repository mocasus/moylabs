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
  var videos = {};
  var videoPromises = {};
  var mediaPromise = null;
  function media() {
    if (window.__moylabsMedia) return Promise.resolve(window.__moylabsMedia);
    if (!mediaPromise) mediaPromise = import('/moylabs-media.mjs');
    return mediaPromise;
  }
  function loadVideo(src) {
    if (Object.prototype.hasOwnProperty.call(videos, src)) return Promise.resolve(videos[src]);
    if (videoPromises[src]) return videoPromises[src];
    var url = new URL(src, document.baseURI).href;
    var promise = fetch(url)
      .then(function (response) {
        if (!response.ok) throw new Error('footage not found: ' + src);
        return response.arrayBuffer();
      })
      .then(function (buffer) {
        return media().then(function (Media) {
          var input = new Media.Input({ formats: Media.ALL_FORMATS, source: new Media.BlobSource(new Blob([buffer])) });
          return input.getPrimaryVideoTrack().then(function (track) {
            if (!track) return null;
            return track.canDecode().then(function (decodable) {
              return decodable ? { sink: new Media.CanvasSink(track), input: input } : null;
            });
          });
        });
      })
      .catch(function () { return null; })
      .then(function (value) {
        videos[src] = value;
        return value;
      });
    videoPromises[src] = promise;
    return promise;
  }
  function preload(model) {
    var pending = [];
    function walk(layers) {
      for (var i = 0; i < layers.length; i++) {
        var layer = layers[i];
        if ((layer.type === 'image' || layer.type === 'sprite') && layer.src && !images[layer.src]) {
          pending.push(new Promise((function (src) {
            return function (resolve) {
              var img = new Image();
              img.onload = function () { images[src] = img; resolve(); };
              img.onerror = function () { resolve(); };
              img.src = src;
            };
          })(layer.src)));
        }
        if (layer.type === 'video' && layer.src) pending.push(loadVideo(layer.src));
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
  function draw(ctx, layer, t, frames) {
    var timing = layer.timing || {};
    if (timing.in !== undefined && t < timing.in) return;
    if (timing.out !== undefined && t > timing.out) return;
    var x = prop(layer, 'x', t, 0);
    var y = prop(layer, 'y', t, 0);
    var scale = prop(layer, 'scale', t, 1);
    var rotation = prop(layer, 'rotation', t, 0);
    var opacity = prop(layer, 'opacity', t, 1);
    if (layer.fadeIn) {
      var fadeStart = timing.in !== undefined ? timing.in : 0;
      opacity *= Math.min(1, Math.max(0, (t - fadeStart) / layer.fadeIn));
    }
    if (layer.fadeOut && timing.out !== undefined) {
      opacity *= Math.min(1, Math.max(0, (timing.out - t) / layer.fadeOut));
    }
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
    } else if (layer.type === 'sprite') {
      var sheet = images[layer.src];
      var fw = layer.frameWidth || layer.width || 0;
      var fh = layer.frameHeight || layer.height || 0;
      var count = layer.frames || 1;
      var rate = layer.frameRate || 12;
      if (sheet && fw > 0 && fh > 0) {
        var index = 0;
        if (count > 1 && rate > 0) {
          index = Math.floor(Math.max(0, t - (layer.start || 0)) * rate) % count;
        }
        var cols = layer.columns || count;
        if (cols < 1) cols = 1;
        var col = index % cols;
        var row = Math.floor(index / cols);
        ctx.drawImage(sheet, col * fw, row * fh, fw, fh, 0, 0, w || fw, h || fh);
      }
    } else if (layer.type === 'video') {
      var clip = frames && frames[layer.id];
      if (clip) ctx.drawImage(clip, 0, 0, w || clip.width, h || clip.height);
    } else if (layer.type === 'group') {
      var children = layer.children || [];
      for (var j = 0; j < children.length; j++) draw(ctx, children[j], t, frames);
    }
    ctx.restore();
  }
  function copyCanvas(canvas) {
    var copy = document.createElement('canvas');
    copy.width = canvas.width;
    copy.height = canvas.height;
    copy.getContext('2d').drawImage(canvas, 0, 0);
    return copy;
  }
  function resetCanvas(ctx, canvas) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  function tintCanvas(source, color) {
    var copy = document.createElement('canvas');
    copy.width = source.width;
    copy.height = source.height;
    var c = copy.getContext('2d');
    c.drawImage(source, 0, 0);
    c.globalCompositeOperation = 'multiply';
    c.fillStyle = color;
    c.fillRect(0, 0, copy.width, copy.height);
    return copy;
  }
  function effectRandom(seed) {
    var state = seed >>> 0;
    return function () {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }
  function applyEffects(ctx, canvas, effects, t) {
    var w = canvas.width;
    var h = canvas.height;
    for (var i = 0; i < effects.length; i++) {
      var effect = effects[i] || {};
      if (effect.type === 'vignette') {
        var amount = effect.amount === undefined ? 0.35 : effect.amount;
        var radius = effect.radius === undefined ? 0.75 : effect.radius;
        var softness = effect.softness === undefined ? 0.5 : effect.softness;
        var inner = Math.min(w, h) * 0.5 * radius;
        var outer = Math.max(w, h) * (radius + softness * 0.5);
        var gradient = ctx.createRadialGradient(w / 2, h / 2, inner, w / 2, h / 2, outer);
        gradient.addColorStop(0, 'rgba(0,0,0,0)');
        gradient.addColorStop(1, 'rgba(0,0,0,' + amount + ')');
        ctx.save();
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      } else if (effect.type === 'scanlines') {
        var strength = effect.amount === undefined ? 0.2 : effect.amount;
        var spacing = effect.spacing === undefined ? 3 : effect.spacing;
        var speed = effect.speed || 0;
        var offset = ((t * speed * spacing) % spacing + spacing) % spacing;
        ctx.save();
        ctx.globalAlpha = strength;
        ctx.fillStyle = '#000';
        for (var y = offset; y < h; y += spacing) ctx.fillRect(0, y, w, 1);
        ctx.restore();
      } else if (effect.type === 'blur') {
        var blurRadius = effect.radius === undefined ? 8 : effect.radius;
        var mix = effect.amount === undefined ? 1 : effect.amount;
        var blurCopy = copyCanvas(canvas);
        ctx.save();
        ctx.globalAlpha = mix;
        ctx.filter = 'blur(' + blurRadius + 'px)';
        ctx.drawImage(blurCopy, 0, 0);
        ctx.restore();
        ctx.filter = 'none';
      } else if (effect.type === 'bloom') {
        var glow = effect.strength === undefined ? 0.35 : effect.strength;
        var glowRadius = effect.radius === undefined ? 18 : effect.radius;
        var glowCopy = copyCanvas(canvas);
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = glow;
        ctx.filter = 'blur(' + glowRadius + 'px)';
        ctx.drawImage(glowCopy, 0, 0);
        ctx.restore();
        ctx.filter = 'none';
      } else if (effect.type === 'chromatic') {
        var shift = effect.amount === undefined ? 2 : effect.amount;
        var angle = ((effect.angle || 0) * Math.PI) / 180;
        var base = copyCanvas(canvas);
        var red = tintCanvas(base, '#ff0000');
        var green = tintCanvas(base, '#00ff00');
        var blue = tintCanvas(base, '#0000ff');
        var dx = Math.cos(angle) * shift;
        var dy = Math.sin(angle) * shift;
        resetCanvas(ctx, canvas);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(red, -dx, -dy);
        ctx.drawImage(green, 0, 0);
        ctx.drawImage(blue, dx, dy);
        ctx.restore();
      } else if (effect.type === 'glitch') {
        var glitchAmount = effect.amount === undefined ? 0.2 : effect.amount;
        var bands = effect.bands === undefined ? 8 : effect.bands;
        var random = effectRandom((effect.seed === undefined ? 1 : effect.seed) + Math.floor(t * 1000));
        var source = copyCanvas(canvas);
        for (var band = 0; band < bands; band++) {
          var bandY = Math.floor(random() * h);
          var bandH = Math.max(2, Math.floor(random() * (h / bands)));
          var bandX = (random() * 2 - 1) * glitchAmount * Math.min(40, w * 0.08);
          ctx.drawImage(source, 0, bandY, w, bandH, bandX, bandY, w, bandH);
        }
      }
    }
  }
  var noise = null;
  function drawGrain(ctx, canvas, amount, t) {
    if (!amount || amount <= 0) return;
    var seed = (Math.floor(Math.max(0, t) * 1000) + 1) >>> 0;
    var w = Math.max(1, Math.floor(canvas.width / 3));
    var h = Math.max(1, Math.floor(canvas.height / 3));
    if (!noise || noise.width !== w || noise.height !== h) {
      noise = document.createElement('canvas');
      noise.width = w;
      noise.height = h;
    }
    var nctx = noise.getContext('2d');
    var image = nctx.createImageData(w, h);
    for (var i = 0; i < image.data.length; i += 4) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      var value = seed & 255;
      image.data[i] = value;
      image.data[i + 1] = value;
      image.data[i + 2] = value;
      image.data[i + 3] = 255;
    }
    nctx.putImageData(image, 0, 0);
    ctx.save();
    ctx.globalAlpha = Math.min(1, amount * 0.25);
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(noise, 0, 0, canvas.width, canvas.height);
    ctx.restore();
  }
  function drawLight(ctx, canvas, light) {
    if (!light) return;
    var x = light.x === undefined ? canvas.width / 2 : light.x;
    var y = light.y === undefined ? canvas.height / 2 : light.y;
    var radius = light.radius || Math.max(canvas.width, canvas.height) / 2;
    var strength = light.strength === undefined ? 0.3 : light.strength;
    if (strength <= 0 || radius <= 0) return;
    var gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, light.color || '#ffffff');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.save();
    ctx.globalAlpha = Math.min(1, strength);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  }
  function camAt(camera, t, canvas) {
    var frames = camera && camera.keyframes;
    var zoom = valueAt(frames && frames.zoom, t, camera && camera.zoom !== undefined ? camera.zoom : 1);
    return {
      x: valueAt(frames && frames.x, t, camera && camera.x !== undefined ? camera.x : canvas.width / 2),
      y: valueAt(frames && frames.y, t, camera && camera.y !== undefined ? camera.y : canvas.height / 2),
      zoom: zoom > 0 ? zoom : 1,
      rotation: valueAt(frames && frames.rotation, t, camera && camera.rotation !== undefined ? camera.rotation : 0)
    };
  }
  function videoFrame(layer, t) {
    var entry = videos[layer.src];
    if (!entry || !entry.sink) return Promise.resolve(null);
    var time = Math.max(0, (layer.start || 0) + t);
    return entry.sink.getCanvas(time).then(function (result) {
      return result ? result.canvas : null;
    }).catch(function () { return null; });
  }
  function collectFrames(model, t) {
    var frames = {};
    var pending = [];
    function walk(layers) {
      for (var i = 0; i < layers.length; i++) {
        var layer = layers[i];
        if (layer.type === 'video' && layer.src) {
          (function (target) {
            pending.push(videoFrame(target, t).then(function (canvas) {
              if (canvas) frames[target.id] = canvas;
            }));
          })(layer);
        }
        if (layer.children) walk(layer.children);
      }
    }
    walk(model.layers || []);
    return Promise.all(pending).then(function () { return frames; });
  }
  function render(model, t) {
    var canvas = document.getElementById('c');
    if (!canvas) return Promise.resolve();
    return collectFrames(model, t).then(function (frames) {
      if (canvas.width !== model.canvas.width) canvas.width = model.canvas.width;
      if (canvas.height !== model.canvas.height) canvas.height = model.canvas.height;
      var ctx = canvas.getContext('2d');
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (model.background) {
        ctx.fillStyle = model.background;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      var cam = camAt(model.camera, t, canvas);
      ctx.save();
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((-cam.rotation * Math.PI) / 180);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-cam.x, -cam.y);
      var layers = model.layers || [];
      for (var i = 0; i < layers.length; i++) draw(ctx, layers[i], t, frames);
      ctx.restore();
      if (model.comp) {
        if (Array.isArray(model.comp.effects) && model.comp.effects.length > 0) {
          applyEffects(ctx, canvas, model.comp.effects, t);
        }
        drawLight(ctx, canvas, model.comp.light);
        drawGrain(ctx, canvas, model.comp.grain, t);
      }
    });
  }
  window.__moylabsModel = { preload: preload, render: render };
})();`;
