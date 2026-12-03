const $ = (id) => document.getElementById(id);
const SVG_NS = 'http://www.w3.org/2000/svg';
const TOOL_KEYS = { '1': 'point', '2': 'box', '3': 'pencil', '4': 'range' };

const state = {
  project: null,
  scenes: [],
  index: 0,
  total: 0,
  fps: 24,
  time: 0,
  playing: false,
  raf: 0,
  startedAt: 0,
  startedTime: 0,
  marks: [],
  win: null,
  sceneW: 1920,
  sceneH: 1080,
  audio: [],
  saving: false,
  tool: 'point',
  loadingScene: false,
  timeline: null,
  sceneStart: 0
};

async function json(url, options) {
  const res = await fetch(url, options);
  const text = await res.text();
  if (!res.ok) throw new Error(text || res.statusText);
  return text ? JSON.parse(text) : {};
}

function setStatus(text) {
  $('status').textContent = text;
}

function setWorking(text) {
  const el = $('working');
  if (!el) return;
  el.textContent = text ? 'working · ' + text : '';
  el.title = text || '';
}

async function init() {
  state.project = await json('/project.json');
  state.fps = state.project.fps || 24;
  state.scenes = state.project.scenes || [];
  buildScenes();
  buildAudio();
  await loadTimeline();
  setupTools();
  setupMarks();
  setupRange();
  connectEvents();
  pollWorking();
  setInterval(pollWorking, 2000);
  const requested = Number(new URLSearchParams(location.search).get('scene'));
  const initial = Number.isInteger(requested) && requested >= 0 ? Math.min(requested, state.scenes.length - 1) : 0;
  await loadScene(initial);
}

function buildScenes() {
  const list = $('scenes');
  list.innerHTML = '';
  state.scenes.forEach((scene, index) => {
    const button = document.createElement('button');
    button.textContent = scene.split('/').pop();
    button.className = index === state.index ? 'active' : '';
    button.onclick = () => loadScene(index);
    list.appendChild(button);
  });
}

function buildAudio() {
  for (const track of state.audio) track.el.remove();
  state.audio = (state.project.audio || []).map((track) => {
    const el = new Audio('/' + track.file);
    el.preload = 'auto';
    el.volume = track.volume ?? 1;
    document.body.appendChild(el);
    return { el, start: track.start ?? 0, volume: track.volume ?? 1 };
  });
}

function sceneSrc(scene, atTime) {
  if (scene.endsWith('.model.json')) {
    return '/__model?scene=' + encodeURIComponent(scene) + '&v=' + Date.now();
  }
  return '/' + scene + '?t=' + Number(atTime).toFixed(3) + '&v=' + Date.now();
}

async function loadTimeline() {
  try {
    state.timeline = await json('/.moylabs/timeline.json');
  } catch {
    state.timeline = null;
  }
}

async function loadScene(index, atTime = 0) {
  pause();
  state.index = index;
  await loadTimeline();
  state.sceneStart = state.timeline?.scenes?.find((entry) => entry.path === state.scenes[index])?.start ?? 0;
  document.body.dataset.sceneStart = String(state.sceneStart);
  state.loadingScene = true;
  document.body.dataset.sceneLoading = 'true';
  state.marks = [];
  renderMarks();
  renderNotes();
  const scene = state.scenes[index];
  $('scene-title').textContent = scene;
  [...$('scenes').children].forEach((button, i) => button.classList.toggle('active', i === index));
  const iframe = $('scene');
  const src = sceneSrc(scene, atTime);
  await new Promise((resolve) => {
    iframe.onload = resolve;
    iframe.src = src;
  });
  const win = iframe.contentWindow;
  state.win = win;
  try {
    if (win.ready) await win.ready;
  } catch (error) {
    setStatus('ready failed: ' + error.message);
  }
  const doc = iframe.contentDocument;
  const style = doc.createElement('style');
  style.textContent =
    'html,body{margin:0;background:#111;overflow:hidden} canvas#c{width:100%!important;height:100%!important;display:block}';
  doc.head.appendChild(style);
  const canvas = doc.getElementById('c');
  state.sceneW = canvas ? canvas.width : 1920;
  state.sceneH = canvas ? canvas.height : 1080;
  $('frame-wrap').style.aspectRatio = state.sceneW + ' / ' + state.sceneH;
  $('ink').setAttribute('viewBox', '0 0 ' + state.sceneW + ' ' + state.sceneH);
  state.total = Number(win.TOTAL) || 0;
  $('scrub').max = String(state.total);
  $('scrub').step = String(1 / state.fps);
  await fetchSelection(scene);
  renderAt(Math.min(atTime, state.total));
  renderNotes();
  state.loadingScene = false;
  document.body.dataset.sceneLoading = 'false';
  document.body.dataset.scene = scene;
}

async function fetchSelection(scene) {
  try {
    const selection = await json('/api/selection?scene=' + encodeURIComponent(scene));
    state.marks = selection && selection.scene === scene ? selection.marks : [];
  } catch {
    state.marks = [];
  }
}

function renderAt(t) {
  state.time = Math.max(0, Math.min(t, state.total));
  try {
    state.win.renderAt(state.time);
  } catch (error) {
    setStatus('renderAt error: ' + error.message);
  }
  $('scrub').value = String(state.time);
  $('time').textContent = state.time.toFixed(2) + 's / ' + state.total.toFixed(2) + 's';
  syncAudio(state.time, state.playing);
  renderMarks();
}

function play() {
  if (state.playing) return;
  if (state.time >= state.total) state.time = 0;
  state.playing = true;
  $('play').textContent = 'Pause';
  state.startedAt = performance.now();
  state.startedTime = state.time;
  const tick = (now) => {
    if (!state.playing) return;
    const t = state.startedTime + (now - state.startedAt) / 1000;
    if (t >= state.total) {
      renderAt(state.total);
      pause();
      return;
    }
    renderAt(t);
    state.raf = requestAnimationFrame(tick);
  };
  state.raf = requestAnimationFrame(tick);
}

function pause() {
  state.playing = false;
  $('play').textContent = 'Play';
  cancelAnimationFrame(state.raf);
  syncAudio(state.time, false);
}

function toggle() {
  if (state.playing) pause();
  else play();
}

function syncAudio(t, playing) {
  const globalTime = state.sceneStart + t;
  for (const track of state.audio) {
    const local = globalTime - track.start;
    if (playing && local >= 0) {
      if (Math.abs(track.el.currentTime - local) > 0.3) track.el.currentTime = local;
      track.el.volume = track.volume;
      if (track.el.paused) track.el.play().catch(() => {});
    } else if (!track.el.paused) {
      track.el.pause();
    }
  }
}

function renderMarks() {
  const container = $('marks');
  container.innerHTML = '';
  $('ink').innerHTML = '';
  for (const mark of state.marks) {
    if (mark.type === 'range') continue;
    if (mark.type === 'pencil') {
      const points = mark.points || [];
      if (points.length < 2) continue;
      const line = document.createElementNS(SVG_NS, 'polyline');
      line.setAttribute('class', 'ink-line');
      line.setAttribute('points', points.map((point) => point.join(',')).join(' '));
      const title = document.createElementNS(SVG_NS, 'title');
      title.textContent = mark.note || 'pencil mark';
      line.appendChild(title);
      $('ink').appendChild(line);
      continue;
    }
    const el = document.createElement('div');
    el.className = 'mark ' + mark.type;
    el.title = mark.note;
    el.style.left = (mark.x / state.sceneW) * 100 + '%';
    el.style.top = (mark.y / state.sceneH) * 100 + '%';
    if (mark.type === 'box') {
      el.style.width = (mark.w / state.sceneW) * 100 + '%';
      el.style.height = (mark.h / state.sceneH) * 100 + '%';
    }
    container.appendChild(el);
  }
  renderRanges();
}

function renderRanges() {
  const box = $('range-marks');
  box.innerHTML = '';
  if (!state.total) return;
  for (const mark of state.marks) {
    if (mark.type !== 'range') continue;
    const start = Math.min(mark.time, mark.endTime ?? mark.time);
    const end = Math.max(mark.time, mark.endTime ?? mark.time);
    const el = document.createElement('div');
    el.className = 'range-span';
    el.style.left = (start / state.total) * 100 + '%';
    el.style.width = ((end - start) / state.total) * 100 + '%';
    el.title = (mark.note || 'range') + ' · ' + start.toFixed(2) + '–' + end.toFixed(2) + 's';
    el.onclick = (event) => {
      event.stopPropagation();
      pause();
      renderAt(start);
    };
    box.appendChild(el);
  }
}

function renderNotes() {
  const list = $('note-list');
  list.innerHTML = '';
  state.marks.forEach((mark, index) => {
    const row = document.createElement('div');
    row.className = 'note';
    const meta = document.createElement('div');
    meta.className = 'note-meta';
    const when =
      mark.type === 'range'
        ? mark.time.toFixed(2) + '–' + (mark.endTime ?? mark.time).toFixed(2) + 's'
        : mark.time.toFixed(2) + 's';
    meta.textContent = '#' + (index + 1) + ' · ' + mark.type + ' · ' + when + ' · frame ' + mark.frame;
    const body = document.createElement('div');
    body.className = 'note-body';
    body.textContent = mark.note || '(no note)';
    const remove = document.createElement('button');
    remove.textContent = 'Delete';
    remove.className = 'ghost';
    remove.onclick = (event) => {
      event.stopPropagation();
      state.marks.splice(index, 1);
      renderMarks();
      renderNotes();
      save();
    };
    row.append(meta, body, remove);
    row.onclick = () => {
      pause();
      renderAt(mark.time);
    };
    list.appendChild(row);
  });
}

function scenePoint(event, rect) {
  return {
    x: ((event.clientX - rect.left) / rect.width) * state.sceneW,
    y: ((event.clientY - rect.top) / rect.height) * state.sceneH
  };
}

function setupMarks() {
  const overlay = $('marks');
  let start = null;
  let temp = null;
  let pencilPoints = null;
  let pencilLine = null;

  overlay.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    if (state.loadingScene) return;
    if (state.tool === 'range') return;
    pause();
    const rect = overlay.getBoundingClientRect();
    const point = scenePoint(event, rect);
    start = point;
    overlay.setPointerCapture(event.pointerId);

    if (state.tool === 'pencil') {
      pencilPoints = [point];
      pencilLine = document.createElementNS(SVG_NS, 'polyline');
      pencilLine.setAttribute('class', 'ink-line temp');
      pencilLine.setAttribute('points', point.x + ',' + point.y);
      $('ink').appendChild(pencilLine);
      return;
    }

    temp = document.createElement('div');
    temp.className = 'mark box temp';
    overlay.appendChild(temp);
  });

  overlay.addEventListener('pointermove', (event) => {
    if (!start) return;
    const rect = overlay.getBoundingClientRect();
    const point = scenePoint(event, rect);

    if (state.tool === 'pencil') {
      if (!pencilLine || !pencilPoints) return;
      const last = pencilPoints[pencilPoints.length - 1];
      if (Math.hypot(point.x - last.x, point.y - last.y) < 2) return;
      pencilPoints.push(point);
      pencilLine.setAttribute('points', pencilPoints.map((p) => p.x + ',' + p.y).join(' '));
      return;
    }

    if (!temp) return;
    const box = {
      x: Math.min(start.x, point.x),
      y: Math.min(start.y, point.y),
      w: Math.abs(point.x - start.x),
      h: Math.abs(point.y - start.y)
    };
    temp.style.left = (box.x / state.sceneW) * 100 + '%';
    temp.style.top = (box.y / state.sceneH) * 100 + '%';
    temp.style.width = (box.w / state.sceneW) * 100 + '%';
    temp.style.height = (box.h / state.sceneH) * 100 + '%';
  });

  overlay.addEventListener('pointerup', (event) => {
    if (!start) return;
    const rect = overlay.getBoundingClientRect();
    const point = scenePoint(event, rect);

    if (state.tool === 'pencil') {
      if (!pencilLine || !pencilPoints) return;
      pencilPoints.push(point);
      pencilLine.remove();
      const points = pencilPoints.map((p) => [Math.round(p.x), Math.round(p.y)]).slice(0, 2000);
      start = null;
      pencilLine = null;
      pencilPoints = null;
      if (points.length < 2) return;
      const note = prompt('Note for this mark:');
      if (!note) return;
      state.marks.push({
        id: crypto.randomUUID(),
        type: 'pencil',
        x: 0,
        y: 0,
        points,
        note,
        frame: Math.round(state.time * state.fps),
        time: state.time
      });
      renderMarks();
      renderNotes();
      save();
      return;
    }

    if (!temp) return;
    const box = {
      x: Math.min(start.x, point.x),
      y: Math.min(start.y, point.y),
      w: Math.abs(point.x - start.x),
      h: Math.abs(point.y - start.y)
    };
    temp.remove();
    temp = null;
    start = null;
    const isPoint = state.tool === 'point' || (box.w < 6 && box.h < 6);
    const note = prompt('Note for this mark:');
    if (!note) return;
    state.marks.push({
      id: crypto.randomUUID(),
      type: isPoint ? 'point' : 'box',
      x: isPoint ? point.x : box.x,
      y: isPoint ? point.y : box.y,
      ...(isPoint ? {} : { w: box.w, h: box.h }),
      note,
      frame: Math.round(state.time * state.fps),
      time: state.time
    });
    renderMarks();
    renderNotes();
    save();
  });
}

function setupRange() {
  const track = $('range');
  const fill = $('range-fill');
  let startTime = null;

  const timeAt = (event) => {
    const rect = track.getBoundingClientRect();
    const t = ((event.clientX - rect.left) / rect.width) * state.total;
    return Math.max(0, Math.min(t, state.total));
  };

  track.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    pause();
    startTime = timeAt(event);
    fill.style.left = (startTime / state.total) * 100 + '%';
    fill.style.width = '0%';
    track.setPointerCapture(event.pointerId);
    event.preventDefault();
  });

  track.addEventListener('pointermove', (event) => {
    if (startTime === null) return;
    const end = timeAt(event);
    const start = Math.min(startTime, end);
    const stop = Math.max(startTime, end);
    fill.style.left = (start / state.total) * 100 + '%';
    fill.style.width = ((stop - start) / state.total) * 100 + '%';
  });

  track.addEventListener('pointerup', (event) => {
    if (startTime === null) return;
    const end = timeAt(event);
    const start = Math.min(startTime, end);
    const stop = Math.max(startTime, end);
    startTime = null;
    fill.style.left = '0%';
    fill.style.width = '0%';
    if (stop - start < 1 / state.fps) return;
    const note = prompt('Note for this range:');
    if (!note) return;
    state.marks.push({
      id: crypto.randomUUID(),
      type: 'range',
      x: 0,
      y: 0,
      time: start,
      endTime: stop,
      note,
      frame: Math.round(start * state.fps)
    });
    renderMarks();
    renderNotes();
    save();
  });
}

function setTool(tool) {
  state.tool = tool;
  document.querySelectorAll('[data-tool]').forEach((button) => {
    const active = button.dataset.tool === tool;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  $('marks').style.cursor = tool === 'range' ? 'default' : 'crosshair';
}

function setupTools() {
  document.querySelectorAll('[data-tool]').forEach((button) => {
    button.onclick = () => setTool(button.dataset.tool);
  });
  setTool(state.tool);
}

async function pollWorking() {
  try {
    const working = await json('/api/working');
    setWorking(working && working.text ? working.text : '');
  } catch {
    setWorking('');
  }
}

async function save() {
  if (state.saving) return;
  state.saving = true;
  setStatus('Saving…');
  try {
    let snapshot = null;
    try {
      const canvas = state.win.document.getElementById('c');
      snapshot = canvas ? canvas.toDataURL('image/png') : null;
    } catch {
      snapshot = null;
    }
    await json('/api/selection', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        project: 'project.json',
        scene: state.scenes[state.index],
        frame: Math.round(state.time * state.fps),
        time: state.time,
        marks: state.marks,
        snapshot
      })
    });
    setStatus('Saved ' + state.scenes[state.index]);
  } catch (error) {
    setStatus('Save failed: ' + error.message);
  } finally {
    state.saving = false;
  }
}

function connectEvents() {
  const events = new EventSource('/api/events');
  events.onmessage = async () => {
    const time = state.time;
    await loadScene(state.index, time);
    setStatus('Reloaded ' + state.scenes[state.index]);
  };
}

async function exportVideo() {
  pause();
  setStatus('Rendering…');
  $('export').disabled = true;
  try {
    const result = await json('/api/render', { method: 'POST' });
    setStatus('Exported: ' + result.out);
  } catch (error) {
    setStatus('Export failed: ' + error.message);
  } finally {
    $('export').disabled = false;
  }
}

$('play').onclick = toggle;
$('prev').onclick = () => {
  pause();
  renderAt(state.time - 1 / state.fps);
};
$('next').onclick = () => {
  pause();
  renderAt(state.time + 1 / state.fps);
};
$('scrub').oninput = (event) => {
  pause();
  renderAt(Number(event.target.value));
};
$('export').onclick = exportVideo;
$('clear').onclick = () => {
  state.marks = [];
  renderMarks();
  renderNotes();
  save();
};
window.addEventListener('keydown', (event) => {
  if (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA') return;
  const key = event.key.toLowerCase();
  if (TOOL_KEYS[key]) {
    event.preventDefault();
    setTool(TOOL_KEYS[key]);
  }
  if (key === 'p') setTool('pencil');
  if (key === 'r') setTool('range');
  if (event.code === 'Space') {
    event.preventDefault();
    toggle();
  }
  if (event.code === 'ArrowLeft') {
    pause();
    renderAt(state.time - 1 / state.fps);
  }
  if (event.code === 'ArrowRight') {
    pause();
    renderAt(state.time + 1 / state.fps);
  }
});

init().catch((error) => setStatus('Failed to load: ' + error.message));
