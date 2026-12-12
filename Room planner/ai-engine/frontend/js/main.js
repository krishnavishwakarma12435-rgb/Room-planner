// Connect the form, API, 2D plan, and optional Three.js room viewer.
(() => {
  const catalog = {
    Sofa: [1.8, 0.8], Chair: [0.5, 0.5], Table: [1.4, 0.8],
    Bed: [2, 1.6], Desk: [1.2, 0.6], Wardrobe: [1.2, 0.6], Bookshelf: [1, 0.3]
  };
  const templates = {
    living: [6, 4, 'Sofa', 'Table', 'Chair', 'Chair'],
    bedroom: [5, 4, 'Bed', 'Desk', 'Wardrobe'],
    dining: [4, 4, 'Table', 'Chair', 'Chair', 'Chair', 'Chair']
  };
  const params = new URLSearchParams(location.search);
  const storageKey = 'roomwise.plans';
  let plans = [];
  try { plans = JSON.parse(sessionStorage.getItem(storageKey) || '[]'); }
  catch { /* Storage is optional. */ }
  const saved = plans.find(plan => plan.key === params.get('plan'));
  const template = params.get('template');
  const [length, width, ...names] = Object.hasOwn(templates, template)
    ? templates[template] : templates.bedroom;
  const picker = document.getElementById('piece');
  for (const name of Object.keys(catalog)) picker.add(new Option(name, name));
  const list = document.getElementById('furniture-list');
  const roomCanvas = document.getElementById('room-canvas');
  const threeCanvas = document.getElementById('room-3d-canvas');
  const viewControls = document.getElementById('viewer-controls');
  const cameraToolbar = document.getElementById('camera-toolbar');
  const selectionInfo = document.getElementById('furniture-selection');
  let nextId = 1;
  let currentLayout = null;
  let roomViewer = null;
  let threeModulePromise = null;
  let selectedView = '2d';

  function addFurniture(name, [w, d] = catalog[name]) {
    const row = document.createElement('div');
    row.className = 'furniture-row';
    row.dataset.id = `item-${nextId++}`;
    row.innerHTML = `<strong class="name-wrap"></strong>
      <label>Width (m)<input class="item-width" type="number" min="0.1" step="0.1" required></label>
      <label>Depth (m)<input class="item-depth" type="number" min="0.1" step="0.1" required></label>
      <button type="button" class="remove-item">×</button>`;
    row.querySelector('strong').textContent = name;
    row.querySelector('.item-width').value = w;
    row.querySelector('.item-depth').value = d;
    const remove = row.querySelector('button');
    remove.setAttribute('aria-label', 'Remove ' + name);
    remove.addEventListener('click', () => { row.remove(); invalidate(); });
    list.append(row);
  }

  const initial = saved?.room || { length, width };
  if (!saved && Object.hasOwn(templates,template)) {
    initial.window = {wall:'west', position:1.5, width:1.5};
    initial.door = {wall:'south', position:length-1.2, width:.9};
    document.querySelector('.opening-details').open = true;
  }
  document.getElementById('room-length').value = initial.length;
  document.getElementById('room-width').value = initial.width;
  if (saved) {
    saved.furniture.forEach(item => addFurniture(item.name, [item.width, item.depth]));
    document.getElementById('keep-center-open').checked = saved.preferences.keep_center_open;
    document.getElementById('group-furniture').checked = saved.preferences.group_furniture ?? true;
  } else names.forEach(name => addFurniture(name));
  document.getElementById('add-furniture').addEventListener('click', () => {
    addFurniture(picker.value);
    invalidate();
  });
  const form = document.getElementById('planner-form');
  const message = document.getElementById('message');
  const submit = document.getElementById('submit-button');

  const advice = document.getElementById('advice');
  let revision = 0;
  function invalidate() {
    revision++;
    currentLayout = null;
    viewControls.hidden = threeCanvas.hidden = selectionInfo.hidden = advice.hidden = true;
    roomCanvas.hidden = message.hidden = true;
    document.getElementById('result-heading').textContent = 'Ready to plan';
    document.getElementById('layout-summary').textContent = 'Choose Find my layout to update the plan.';
    document.getElementById('score-label').textContent = '';
    document.getElementById('scale-label').textContent = '';
  }
  form.addEventListener('input', event => {
    if (event.target !== picker) invalidate();
  });
  for (const prefix of ['door', 'window']) {
    const wall = document.getElementById(prefix + '-wall');
    wall.value = initial[prefix]?.wall || '';
    for (const field of ['position', 'width']) {
      const input = document.getElementById(prefix + '-' + field);
      if (initial[prefix]) input.value = initial[prefix][field];
      const sync = () => { input.disabled = !wall.value; input.required = !!wall.value; };
      wall.addEventListener('change', sync);
      sync();
    }
  }
  new ResizeObserver(() => {
    if (currentLayout && !roomCanvas.hidden) {
      window.RoomPlanner.render(currentLayout.room, currentLayout.furniture);
    }
  }).observe(roomCanvas);

  function setMessage(text, kind) {
    message.textContent = text;
    message.className = `message ${kind}`;
    message.hidden = false;
  }

  function readOpening(prefix) {
    const wall = document.getElementById(`${prefix}-wall`).value;
    return wall ? { wall, position: Number(document.getElementById(`${prefix}-position`).value),
      width: Number(document.getElementById(`${prefix}-width`).value) } : undefined;
  }

  function setSelection(item) {
    selectionInfo.hidden = !item;
    selectionInfo.textContent = item
      ? `${item.name} · ${item.width} × ${item.depth} m${item.rotated ? ' · turned 90°' : ''}`
      : 'Select a furniture item to see its dimensions.';
  }

  function setSelectedView(mode) {
    selectedView = mode;
    document.querySelectorAll('[data-view]').forEach(button => {
      const active = button.dataset.view === mode;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    roomCanvas.hidden = mode !== '2d';
    threeCanvas.hidden = mode !== '3d';
    cameraToolbar.hidden = mode !== '3d';
    selectionInfo.hidden = mode !== '3d';
    document.getElementById('scale-label').textContent = mode === '2d'
      ? `${currentLayout?.room.length ?? ''} × ${currentLayout?.room.width ?? ''} m · top-down view`
      : 'Drag to orbit · wheel or pinch to zoom · right-drag, shift-scroll, or two-finger drag to pan';
    if (mode === '3d' && roomViewer) roomViewer.resize();
  }

  async function show3d() {
    if (!currentLayout) return;
    setSelectedView('3d');
    try {
      // Load Three.js only when the user asks for 3D; the 2D planner has no dependency on it.
      if (!threeModulePromise) {
        threeModulePromise = import('/visualization/3d/scene.js');
      }
      const { createRoomViewer } = await threeModulePromise;
      if (!currentLayout || selectedView !== '3d') return;
      if (!roomViewer) roomViewer = createRoomViewer(threeCanvas, { onSelect: setSelection });
      roomViewer.updateLayout(currentLayout.room, currentLayout.furniture);
      roomViewer.resize();
      setSelection(null);
    } catch (error) {
      threeModulePromise = null;
      if (!currentLayout || selectedView !== '3d') return;
      roomCanvas.hidden = false;
      threeCanvas.hidden = true;
      cameraToolbar.hidden = true;
      selectedView = '2d';
      setSelectedView('2d');
      setMessage('The 3D viewer could not load. The 2D plan is still available; check your internet connection and WebGL support.', 'error');
      console.error('Could not initialize the Three.js room view:', error);
    }
  }

  document.querySelectorAll('[data-view]').forEach(button => {
    button.addEventListener('click', () => {
      if (button.dataset.view === '3d') void show3d();
      else setSelectedView('2d');
    });
  });

  cameraToolbar.addEventListener('click', event => {
    const button = event.target.closest('[data-camera]');
    if (!button || !roomViewer) return;
    const action = button.dataset.camera;
    if (action === 'zoom-in') roomViewer.zoom(1);
    else if (action === 'zoom-out') roomViewer.zoom(-1);
    else if (action === 'reset') roomViewer.resetView();
    else roomViewer.setCameraView(action);
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const room = { length: Number(document.getElementById('room-length').value),
      width: Number(document.getElementById('room-width').value) };
    const door = readOpening('door');
    const windowOpening = readOpening('window');
    if (door) room.door = door;
    if (windowOpening) room.window = windowOpening;
    const furniture = [...list.querySelectorAll('.furniture-row')].map(row => ({
      id: row.dataset.id,
      name: row.querySelector('.name-wrap').textContent,
      width: Number(row.querySelector('.item-width').value),
      depth: Number(row.querySelector('.item-depth').value)
    }));

    invalidate();
    if (!furniture.length) {
      setMessage('Add at least one piece of furniture first.', 'error');
      return;
    }
    const version = revision;
    const prefer3d = selectedView === '3d' || !form.dataset.generated;
    submit.disabled = true;
    submit.textContent = 'Finding a thoughtful fit…';
    message.hidden = true;
    try {
      const payload = { room, furniture,
        preferences: { keep_center_open: document.getElementById('keep-center-open').checked,
          group_furniture: document.getElementById('group-furniture').checked, prefer_walls: true } };
      const result = await window.RoomApi.optimize(payload);
      if (revision !== version) return;
      if (!result.success) {
        setMessage(result.message, 'error');
        document.getElementById('result-heading').textContent = 'Let’s try a little more space';
        return;
      }
      currentLayout = { room: result.room, furniture: result.furniture };
      setSelectedView('2d');
      window.RoomPlanner.render(result.room, result.furniture);
      viewControls.hidden = false;

      const tips = result.vastu.flatMap(item => item.recommendations);
      advice.hidden = !tips.length;
      advice.querySelector('ul').replaceChildren(...[...new Set(tips)].map(text => {
        const li = document.createElement('li');
        li.textContent = text;
        return li;
      }));
      const key = saved?.key || String(Date.now());
      plans = [{ ...payload, key },
        ...plans.filter(plan => plan.key !== key &&
          JSON.stringify({room:plan.room, furniture:plan.furniture, preferences:plan.preferences}) !== JSON.stringify(payload))].slice(0, 6);
      try { sessionStorage.setItem(storageKey, JSON.stringify(plans)); } catch { /* optional */ }
      setMessage(result.message, 'success');
      document.getElementById('result-heading').textContent = 'A place for everything.';
      document.getElementById('layout-summary').textContent = `${result.furniture.length} pieces arranged · ${room.length} × ${room.width} m room`;
      document.getElementById('score-label').textContent = `Layout fit ${result.score}/100`;
      form.dataset.generated = 'yes';
      if (prefer3d) void show3d();
    } catch (error) {
      if (version !== revision) return;
      setMessage(error.message || 'Could not reach the planner. Is the server running?', 'error');
    } finally {
      submit.disabled = false;
      submit.innerHTML = 'Find my layout <span aria-hidden="true">→</span>';
    }
  });
  if (saved || Object.hasOwn(templates,template)) form.requestSubmit();
})();
