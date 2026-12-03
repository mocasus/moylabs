const $ = (id) => document.getElementById(id);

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
  saving: false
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

async function init() {
  state.project = await json('/project.json');
  state.fps = state.project.fps || 24;
  state.scenes = state.project.scenes || [];
  buildScenes();
  buildAudio();
  setupMarks();
  connectEvents();
  await loadScene(0);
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

async function loadScene(index, atTime = 0) {
  state.index = index;
  const scene = state.scenes[index];
  $('scene-title').textContent = scene;
  [...$('scenes').children].forEach((button, i) => button.classList.toggle('active', i === index));
  const iframe = $('scene');
  const src = '/' + scene + '?t=' + Number(atTime).toFixed(3) + '&v=' + Date.now();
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
  state.total = Number(win.TOTAL) || 0;
  $('scrub').max = String(state.total);
  $('scrub').step = String(1 / state.fps);
  await fetchSelection();
  renderAt(Math.min(atTime, state.total));
  renderNotes();
}

async function fetchSelection() {
  try {
    const selection = await json('/api/selection');
    state.marks = selection && selection.scene === state.scenes[state.index] ? selection.marks : [];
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
  for (const track of state.audio) {
    const local = t - track.start;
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
  for (const mark of state.marks) {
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
}

function renderNotes() {
  const list = $('note-list');
  list.innerHTML = '';
  state.marks.forEach((mark, index) => {
    const row = document.createElement('div');
    row.className = 'note';
    const meta = document.createElement('div');
    meta.className = 'note-meta';
    meta.textContent = '#' + (index + 1) + ' · ' + mark.time.toFixed(2) + 's · frame ' + mark.frame;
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

function setupMarks() {
  const overlay = $('marks');
  let start = null;
  let temp = null;
  overlay.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    pause();
    const rect = overlay.getBoundingClientRect();
    start = {
      x: ((event.clientX - rect.left) / rect.width) * state.sceneW,
      y: ((event.clientY - rect.top) / rect.height) * state.sceneH
    };
    temp = document.createElement('div');
    temp.className = 'mark box temp';
    overlay.appendChild(temp);
    overlay.setPointerCapture(event.pointerId);
  });
  overlay.addEventListener('pointermove', (event) => {
    if (!start || !temp) return;
    const rect = overlay.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * state.sceneW;
    const y = ((event.clientY - rect.top) / rect.height) * state.sceneH;
    const box = { x: Math.min(start.x, x), y: Math.min(start.y, y), w: Math.abs(x - start.x), h: Math.abs(y - start.y) };
    temp.style.left = (box.x / state.sceneW) * 100 + '%';
    temp.style.top = (box.y / state.sceneH) * 100 + '%';
    temp.style.width = (box.w / state.sceneW) * 100 + '%';
    temp.style.height = (box.h / state.sceneH) * 100 + '%';
  });
  overlay.addEventListener('pointerup', (event) => {
    if (!start || !temp) return;
    const rect = overlay.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * state.sceneW;
    const y = ((event.clientY - rect.top) / rect.height) * state.sceneH;
    const box = { x: Math.min(start.x, x), y: Math.min(start.y, y), w: Math.abs(x - start.x), h: Math.abs(y - start.y) };
    temp.remove();
    const isPoint = box.w < 6 && box.h < 6;
    const note = prompt('Note for this mark:');
    start = null;
    temp = null;
    if (!note) return;
    state.marks.push({
      id: crypto.randomUUID(),
      type: isPoint ? 'point' : 'box',
      x: isPoint ? x : box.x,
      y: isPoint ? y : box.y,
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
