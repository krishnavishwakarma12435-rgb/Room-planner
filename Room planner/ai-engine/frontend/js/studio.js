import { collection, dimensions, presets } from './collection.js';
import * as T from 'three';

export function setupStudio({ scene, camera, renderer, controls, shell, furniture, select, setView, part, mat, slats, decor, addPiece, clear, resize, decorate, fit }) {
    const sheet = document.createElement('link'); sheet.rel = 'stylesheet'; sheet.href = 'css/collection.css'; document.head.append(sheet);
    const $ = id => document.getElementById(id);
    const root = $('editor'), view = root.querySelector('.studio-view'), screen = renderer.domElement;
    const bar = root.querySelector('.view-switch');
    const status = $('studioStatus');
    const size = () => [shell.scale.x * 8, shell.scale.z * 8, shell.scale.y * 3.6];
    const bounds = g => new T.Box3().setFromObject(g);
    const caption = view.querySelector('.studio-caption');
    const original = caption.textContent;
    const button = (label, action, parent = bar) => {
        const b = document.createElement('button'); b.type = 'button'; b.textContent = label;
        b.onclick = action; parent.append(b); return b;
    };
    const results = document.createElement('output');
    results.className = 'analysis-result'; view.append(results);
    root.querySelector('.studio-heading h2').textContent = 'Room studio';
    document.body.append(root);

    const grid = root.querySelector('.editor-layout');
    function panel(name) { grid.dataset.panel = grid.dataset.panel === name ? '' : name; }
    button('Furniture', () => panel('pieces')).className = 'drawer';
    button('Details', () => panel('details')).className = 'drawer';
    const ai = button('AI arrange', () => optimize()); ai.className = 'ai-action';
    const walk = button('Walk inside', () => walking ? leave() : enter());
    walk.className = 'walk-toggle';
    const expand = button('Full screen', () => {
        root.classList.toggle('expanded'); expand.textContent = root.classList.contains('expanded') ? 'Exit full screen' : 'Full screen';
    });
    const door = document.createElement('label');
    door.innerHTML = 'Entry for AI routes<select><option value="south">South · centre</option><option value="north">North · centre</option><option value="east">East · centre</option><option value="west">West · centre</option></select>';
    $('applySize').after(door);
    const entry = door.querySelector('select');
    function shred(target) {
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const mask = document.createElement('div'); mask.className = 'shred'; target.append(mask);
        for (let i = 0; i < 16; i++) {
            const strip = document.createElement('i'); mask.append(strip);
            strip.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(' + (i % 2 ? 105 : -105) + '%)' }], { duration: 560, delay: 18 * i, fill: 'both', easing: 'cubic-bezier(.65,0,.22,1)' });
        }
        setTimeout(() => mask.remove(), 900);
    }
    shred(document.querySelector('.hero') || view);
    // Warm indirect light, fabric folds and a softly lit view beyond the glazing.
    const sky = document.createElement('canvas'); sky.width = 512; sky.height = 512;
    const ctx = sky.getContext('2d'), gradient = ctx.createLinearGradient(0, 0, 0, 512);
    ['#aac5d6', '#fff5df', '#94a78b', '#475e4c'].forEach((c, i) => gradient.addColorStop([0, .56, .68, 1][i], c));
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 95; i++) { ctx.fillStyle = ['#5c78584d', '#bbbf8344', '#42574555'][i % 3]; ctx.beginPath(); ctx.arc(i * 71 % 532, 340 + 56 * Math.sin(i * 3.6), 22 + i % 28, 0, Math.PI * 2); ctx.fill(); }
    ctx.filter = 'blur(8px)'; ctx.drawImage(sky, 0, 0);
    const tex = new T.CanvasTexture(sky); tex.colorSpace = T.SRGBColorSpace;
    const vista = new T.Mesh(new T.PlaneGeometry(5.86, 3.22), new T.MeshBasicMaterial({ map: tex, toneMapped: false }));
    vista.rotation.y = Math.PI / 2; vista.position.set(-4.09, 1.62, 0); shell.add(vista);
    const silk = mat(0xe4d8c5);
    for (const side of [-1, 1]) for (let i = 0; i < 9; i++)part(shell, .09, 3.18, .104, -3.78 + .05 * Math.cos(i * 3), 1.62, side * (2.62 + i * .091), silk, .04);
    const glow = new T.MeshBasicMaterial({ color: 0xffdfad });
    part(shell, 7.8, .035, .05, 0, 3.24, -3.88, glow, 0);
    const enclosure = new T.Group(); shell.add(enclosure); enclosure.visible = false;
    const plaster = mat(0xefe6d8);
    part(enclosure, 8, .08, 8, 0, 3.6, 0, plaster, 0);
    part(enclosure, .09, 3.6, 8, 4, 1.8, 0, plaster, 0);
    part(enclosure, 8, 3.6, .09, 0, 1.8, 4, plaster, 0);
    for (let x of [-2, 0, 2]) for (let z of [-2, 2]) part(enclosure, .26, .025, .26, x, 3.54, z, glow, .01);
    scene.background = new T.Color(0xe9e2d8);
    // Cut away walls between the orbit camera and the room.
    const rear = new T.Group(), left = new T.Group();
    for (const node of [...shell.children]) {
        if (node === slats || node.position.z <= -3.85) rear.add(node);
        else if (node.position.x <= -3.7) left.add(node);
    }
    shell.add(rear, left);
    function showRearWall(visible) {
        rear.visible = visible;
        // Wall art, shelves and upper cabinets use the shell's local coordinates.
        for (const group of [decor, accent]) {
            for (const item of group.children) {
                if (item.position.z <= -3.4) item.visible = visible;
            }
        }
    }
    let interior = false;
    function frame() {
        if (walking) {
            root.classList.remove('walking');
            root.classList.toggle('expanded', previousFull);
        }
        walking = interior = enclosure.visible = false;
        showRearWall(true);
        left.visible = true;
        keys.clear();
        drag = null;
        walk.textContent = 'Walk inside';
        caption.textContent = original;
        const [w, d, h] = size(); setView(false);
        const span = Math.hypot(w, d), distance = Math.max(span * .52, h * 1.01) / Math.tan(Math.PI / 8) / Math.min(1, camera.aspect);
        controls.target.set(0, h * .37, 0);
        camera.position.copy(controls.target).addScaledVector(new T.Vector3(.53, .52, 1).normalize(), distance);
        controls.update();
    }
    $('resetView').onclick = frame;
    // A connected worktop along the back wall, wrapping when width is limited.
    function kitchen() {
        const [w, d] = size(); clear(); decorate('Kitchen');
        const scale = Math.min(1, (w - .46) / 5.75);
        let x = -2.83 * scale;
        for (const kind of ['Fridge', 'Sink', 'Cabinet', 'Stove']) {
            const g = addPiece(kind, 0, 0, false); g.scale.x = scale;
            const b = bounds(g); g.position.set(x - b.min.x, 0, -d / 2 + .18 - b.min.z); x += b.max.x - b.min.x + .015; fit(g);
        }
    }
    // Work in metres. Scale a group only when the room cannot fit its normal footprint.
    function compose(type) {
        const [w, d, h] = size(), a = Math.PI / 2, back = -d / 2;
        if (type === 'Kitchen') {
            kitchen();
            if (w >= 5.6 && d >= 5.2) {
                for (const x of [-.798, .798]) addPiece('Cabinet', x, 0, false);
                for (const x of [-.78, .78]) addPiece('Chair', x, 1.05, false).rotation.y = Math.PI;
            }
            return;
        }
        if (type === 'Bedroom' && w >= 5.5 && d >= 5.4) {
            clear(); decorate(type);
            addPiece('Bed', 0, back + 1.91, false);
            for (const x of [-1.95, 1.95]) {
                const table = addPiece('Table', x, back + .87, false); table.scale.x = .76;
            }
            addPiece('Chair', -w / 2 + 1.14, d / 2 - 1.22, false).rotation.y = 2.45;
            addPiece('Plant', -w / 2 + .77, d / 2 - 2.55, false);
            addPiece('Wardrobe', w / 2 - .7, .65, false).rotation.y = -a;
            return;
        }
        const study = [['Table', 0, back + .8, 0, 1.5], ['Chair', 0, back + 1.81, Math.PI], ['Bookshelf', w / 2 - .45, back + 1.1, -a]];
        const rooms = {
            'Living Room': [['TV Unit', 0, back + .55, 0, 1.3], ['Sofa', 0, Math.min(1.55, d / 2 - 1), Math.PI], ['Table', 0, Math.min(-.15, d / 2 - 2.65), 0, 1.13, .68], ['Chair', -w / 2 + .95, -.42, a - .35]],
            'Dining Room': [['Table', 0, 0, 0, 1.72, 1.15], ['Chair', -.56, -.95], ['Chair', .56, -.95], ['Chair', -.56, .95, Math.PI], ['Chair', .56, .95, Math.PI], ['Cabinet', 0, back + .52]],
            'Study Room': study, 'Home Office': [...study, ['Sofa', 0, d / 2 - 1, Math.PI]],
            'Bathroom': [['Sink', -w * .22, back + .65], ['Bath', w / 2 - .78, .45, -a], ['Cabinet', -w * .23, d / 2 - .75, Math.PI]],
            'Kids Room': [['Bed', -w * .22, back + 1.95, 0, .78, .89, .87], ['Table', w * .26, back + .85], ['Chair', w * .26, back + 1.95, Math.PI], ['Bookshelf', -w * .22, d / 2 - .51, Math.PI]],
            'Balcony': [['Table', 0, 0, 0, .68], ['Chair', -1.12, 0, a], ['Chair', 1.12, 0, -a], ['Plant', 0, back + .53]]
        };
        if (!rooms[type]) return;
        const old = furniture.slice(), created = [];
        for (const [kind, x, z, angle = 0, sx = 1, sy = 1, sz = 1] of rooms[type]) {
            const g = addPiece(kind, x, z, false); g.scale.set(sx, sy, sz); g.rotation.y = angle; fit(g);
            const b = bounds(g);
            if (b.max.y > h || b.max.x > w / 2 || b.min.x < -w / 2 || b.max.z > d / 2 || b.min.z < -d / 2 || created.some(o => bounds(o).intersectsBox(b))) {
                for (const obj of [...created, g]) { scene.remove(obj); furniture.splice(furniture.indexOf(obj), 1); }
                return;
            }
            created.push(g);
        }
        select(null); for (const obj of old) { scene.remove(obj); furniture.splice(furniture.indexOf(obj), 1); }
        status.textContent = type + ' · ' + created.length + ' pieces';
    }
    function changed() {
        lastResult = ''; results.textContent = ''; shred(view); frame();
        if (!root.classList.contains('expanded')) requestAnimationFrame(() => root.scrollIntoView({ block: 'start', behavior: 'instant' }));
        if (!status.textContent.startsWith('Not fitted')) status.textContent = $('layoutType').value + ' · ' + furniture.length + ' pieces';
    }
    for (const id of ['layoutType', 'applyLayout', 'applySize', 'loadSuite']) $(id).addEventListener(id === 'layoutType' ? 'change' : 'click', () => {
        if (id === 'layoutType') { loadPreset($('layoutType').value); }
        else if (id === 'applyLayout') compose($('layoutType').value);
        if (id === 'loadSuite') loadPreset('Bedroom');
        if (draft && ['layoutType', 'loadSuite'].includes(id)) { draft.type = $('layoutType').value; draft.name = presets[draft.type][6] + ' · ' + draft.type; }
        styleRoom($('layoutType').value); changed();
    });
    window.addEventListener('roomly:open', changed);

    const stamp = () => JSON.stringify([size(), entry.value, ...furniture.map(g => [g.uuid, g.position, g.rotation.y, g.scale])]);
    let lastResult = '';
    async function optimize(save = false) {
        if (ai.disabled || walking) return;
        grid.dataset.panel = ''; lastResult = '';
        if (!furniture.length) { results.textContent = 'Add furniture first.'; return; }
        ai.disabled = true; const before = stamp(); const [w, d] = size();
        const side = entry.value, span = ['north', 'south'].includes(side) ? w : d;
        const pieces = furniture.map((g, i) => {
            const angle = g.rotation.y; g.rotation.y = 0; const b = bounds(g).getSize(new T.Vector3()); g.rotation.y = angle; g.updateMatrixWorld(true);
            return { id: 'piece-' + i, name: g.name, width: Math.ceil(b.x * 100) / 100, depth: Math.ceil(b.z * 100) / 100 };
        });
        results.textContent = 'Finding a layout and checking access…';
        try {
            const response = await fetch('/api/optimize', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(20000), body: JSON.stringify({ room: { type: $('layoutType').value, length: w, width: d, door: { wall: side, position: (span - .9) / 2, width: .9 } }, furniture: pieces }) });
            const data = await response.json();
            if (before !== stamp() || walking) throw Error('Room changed. Run AI arrange again.');
            if (!response.ok || !data.success) throw Error(data.message || 'No suitable arrangement found.');
            const placements = pieces.map(p => data.furniture.find(o => o.id === p.id));
            if (placements.some(o => !o || ![o.x, o.y, o.width, o.depth].every(Number.isFinite))) throw Error('Incomplete engine response.');
            select(null);
            placements.forEach((o, i) => {
                const g = furniture[i];// Flip by 180 degrees when needed without changing the optimized footprint.
                const rightHalf = o.x + o.width / 2 > w / 2, nearFront = o.y + o.depth / 2 > d / 2;
                g.rotation.y = o.rotated ? (rightHalf ? -Math.PI / 2 : Math.PI / 2) : (nearFront ? Math.PI : 0);
                const c = bounds(g).getCenter(new T.Vector3());
                g.position.x += o.x + o.width / 2 - w / 2 - c.x; g.position.z += o.y + o.depth / 2 - d / 2 - c.z;
            });
            if (save) {
                $('saveDesign').click();
                if (status.textContent.startsWith('Save failed')) return;
            }
            const routes = pieces.map(p => [p.name, data.walking_distances_m?.[p.id]]).filter(([, v]) => Number.isFinite(v)).map(([n, v]) => n + ' ' + v + ' m');
            results.textContent = 'AI score ' + data.score + '/100 · ' + side + ' entry (centre, 0.9 m) · ' + (routes.join(' · ') || 'No route distances returned');
            if (!root.classList.contains('expanded')) root.scrollIntoView({ block: 'start', behavior: 'instant' });
            lastResult = stamp(); status.textContent = 'Python engine · ' + pieces.length + ' items'; shred(view);
        } catch (err) { results.textContent = err.message === 'Failed to fetch'
            ? 'Cannot reach Roomly at ' + location.origin + '. Keep this tab open, restart the local server and retry AI arrange. Layout unchanged.'
            : err.message + ' Layout unchanged.'; }
        finally { ai.disabled = false; }
    }
    function localArrange(){
        if(!furniture.length){results.textContent='Add furniture first.';return}
        const [w,d,h]=size();
        const boxes=furniture.map(g=>bounds(g));
        const pieces=boxes.map(b=>({w:b.max.x-b.min.x,d:b.max.z-b.min.z}));
        const positions=boxes.some(b=>b.max.y>h+.001)?null:pack(pieces,w,d,entry.value);
        if(!positions){
            results.textContent='No clear placement found. Reduce furniture or enlarge the room. Layout unchanged.';
            return;
        }
        select(null);
        positions.forEach((p,i)=>{
            const piece=furniture[i];
            if(p.rotated)piece.rotation.y+=Math.PI/2;
            const box=p.rotated?bounds(piece):boxes[i];
            piece.position.x+=p.x-w/2-box.min.x;
            piece.position.z+=p.z-d/2-box.min.z;
        });
        lastResult=stamp();
        results.textContent='Local arrangement · '+entry.value+' entry kept clear. Check walking space before moving furniture.';
        status.textContent='Layout edited';
        frame();
    }
    function enableLocal(){
        ai.textContent='Arrange locally';
        ai.title='Uses furniture dimensions and keeps the entry clear';
    }
    window.addEventListener('roomly:local',enableLocal);
    if(document.body.dataset.roomlyMode==='local')enableLocal();
    ai.addEventListener('click',event=>{
        if(document.body.dataset.roomlyMode==='flask')return;
        event.preventDefault();event.stopImmediatePropagation();
        grid.dataset.panel='';
        localArrange();
    },true);
    const baseRecommend = window.roomlyRecommend;
    window.roomlyRecommend = data => {
        if (!guards.permit()) return false;
        window.dispatchEvent(new CustomEvent('roomly:new', {detail:data}));
        draft = null; baseRecommend(data); styleRoom(data.type); gallery.label();
        if (!data.items && data.mode === 'Balanced') compose(data.type);
        changed();
        guards.refresh();
        if (status.textContent.startsWith('Not fitted')) return;
        if (data.mode === 'AI' && document.body.dataset.roomlyMode==='flask') queueMicrotask(() => optimize(true));
        else $('saveDesign').click();
    };
    let walking = false, yaw = 0, pitch = 0, drag = null, obstacles = [], last = 0, previousFull = false;
    const keys = new Set(), position = camera.position;
    const pad = document.createElement('div'); pad.className = 'walkpad'; view.append(pad);
    for (const [code, label] of Object.entries({ KeyA: '←', KeyW: '↑', KeyS: '↓', KeyD: '→', Space: 'Rise', ShiftLeft: 'Lower' })) {
        const b = button(label, () => { }, pad);
        b.onpointerdown = e => { b.setPointerCapture(e.pointerId); keys.add(code); };
        b.onlostpointercapture = () => keys.delete(code);
    }
    function free(x, z) {
        const [w, d] = size(); return Math.abs(x) < w / 2 - .32 && Math.abs(z) < d / 2 - .32 &&
            obstacles.every(b => x < b.min.x || x > b.max.x || z < b.min.z || z > b.max.z);
    }
    $('interiorView').onclick = () => interior ? frame() : enter(false);
    screen.addEventListener('wheel', event => {
        if (!interior || !event.deltaY) return;
        event.preventDefault();
        camera.fov = T.MathUtils.clamp(camera.fov + Math.sign(event.deltaY) * 4, 35, 95);
        camera.updateProjectionMatrix();
    }, { passive: false });
    function enter(fullWalk = true) {
        if (ai.disabled) return;
        obstacles = furniture.map(g => bounds(g).expandByScalar(.23));
        const [w, d] = size(); let start;
        for (let z = d / 2 - .45; z > -d / 2 && !start; z -= .18)for (let i = 0; i < w / .16; i++) {
            const x = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .16; if (free(x, z)) { start = { x, z }; break; }
        }
        if (!start) { status.textContent = 'No free walking space'; return; }
        grid.dataset.panel = ''; previousFull = root.classList.contains('expanded'); select(null); setView(true);
        interior = enclosure.visible = true;
        showRearWall(true);
        left.visible = true;
        walking = fullWalk;
        if (walking) {
            root.classList.add('expanded', 'walking');
            walk.textContent = 'Exit walk';
        }
        position.set(start.x, 1.62, start.z); yaw = 0; pitch = -.12;
        caption.textContent = walking ? 'WASD · Drag to look · Space / Shift for height · Esc to exit'
            : 'Drag to look around · + / − to zoom · Esc to return to 3D editor';
        walk.blur(); shred(view);
    }
    function leave() { frame(); }
    window.addEventListener('keydown', e => {
        if (e.key === 'Escape') {
            if (interior) leave(); else if (root.classList.contains('expanded')) expand.click(); else grid.dataset.panel = ''; return;
        }
        if (!walking || e.ctrlKey || e.metaKey || e.altKey) return;
        if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) {
            e.preventDefault(); keys.add(e.code);
        }
    });
    window.addEventListener('keyup', e => keys.delete(e.code));
    window.addEventListener('blur', () => { keys.clear(); drag = null; });
    screen.addEventListener('pointerdown', e => {
        if (!interior) return; e.stopImmediatePropagation(); screen.setPointerCapture(e.pointerId); drag = e;
    }, true);
    screen.addEventListener('pointermove', e => {
        if (!interior || drag?.pointerId !== e.pointerId) return;
        yaw -= (e.clientX - drag.clientX) * .005; pitch -= (e.clientY - drag.clientY) * .005; drag = e;
    }, true);
    screen.addEventListener('lostpointercapture', () => drag = null);
    const down = k => Number(keys.has(k));
    let lastCheck = 0;

    const day = scene.children.find(o => o.isDirectionalLight), ambient = scene.children.find(o => o.isHemisphereLight);
    const lamps = scene.children.find(o => o.isPointLight);
    let evening = false;
    const lighting = button('Evening', () => {
        evening = !evening; lighting.textContent = evening ? 'Daylight' : 'Evening';
        day.intensity = evening ? .32 : 2; ambient.intensity = evening ? .52 : 1.7;
        if (lamps) lamps.intensity = evening ? 18 : 12;
        scene.background.set(evening ? 0x393737 : 0xe9e2d8); vista.material.color.set(evening ? 0x52628a : 0xffffff);
        renderer.toneMappingExposure = evening ? .94 : 1.15;
    }); lighting.className = 'mood';
    const accent = new T.Group(); shell.add(accent);
    const bronze = mat(0x786150), clay = mat(0xa86448), moss = mat(0x53634b);
    function cylinder(r, h, x, y, z, m) {
        const obj = new T.Mesh(new T.CylinderGeometry(r * .8, r, h, 24), m); obj.position.set(x, y, z); accent.add(obj); return obj;
    }
    function styleRoom(type) {
        for (const m of accent.children) m.geometry.dispose(); accent.clear();
        const balcony = type === 'Balcony'; slats.visible = !['Balcony', 'Bathroom', 'Kitchen', 'Kids Room'].includes(type);
        if (type === 'Dining Room' || type === 'Living Room' || type === 'Bedroom') {
            const count = type === 'Dining Room' ? 3 : 2;
            for (let i = 0; i < count; i++) {
                const x = (i - (count - 1) / 2) * (count === 3 ? 1.35 : 4.85), z = type === 'Dining Room' ? 0 : -2.96;
                cylinder(.015, .68, x, 3.26, z, bronze); cylinder(.28, .3, x, 2.8, z, bronze); cylinder(.23, .04, x, 2.64, z, glow);
            }
        }
        if (type === 'Study Room' || type === 'Home Office') {
            part(accent, 4.4, .08, .43, 0, 2.1, -3.57, bronze);
            for (let i = 0; i < 9; i++)part(accent, .14, .34 + i % 3 * .07, .23, -1.9 + i * .17, 2.31 + i % 3 * .035, -3.55, [moss, clay, silk][i % 3]);
        }
        if (type === 'Kids Room') for (let i = 0; i < 11; i++) {
            const disc = cylinder(.16 + i % 3 * .06, .04, -3.4 + i * .67, 2.85 + .25 * Math.sin(i), -3.78, [clay, moss, silk][i % 3]); disc.rotation.x = Math.PI / 2;
        }
        if (balcony) {
            for (let i = 0; i < 17; i++)part(accent, .035, 1.31, .045, -3.8 + i * .47, .66, 3.91, bronze, 0);
            part(accent, 8, .09, .1, 0, 1.32, 3.91, bronze, 0);
            for (const x of [-3.3, 3.3]) {
                cylinder(.33, .65, x, .33, -3, clay); for (let i = 0; i < 7; i++) {
                    const leaf = new T.Mesh(new T.SphereGeometry(.25, 12, 8), moss); leaf.scale.set(.6, 2, .6); leaf.position.set(x + .25 * Math.sin(i), 1.04, -3 + .26 * Math.cos(i)); leaf.rotation.z = .66 * Math.sin(i); accent.add(leaf);
                }
            }
        }
    }
    function finishes() {
        for (const id of ['floorColor', 'wallColor']) $(id).dispatchEvent(new Event('input'));
        $('floorMaterial').dispatchEvent(new Event('change'));
    }
    function loadPreset(type) {
        $('layoutType').value = type; dimensions(type); resize(); finishes(); clear(); decorate(type); compose(type); styleRoom(type);
        frame();
    }
    let draft = null;
    window.addEventListener('roomly:open', () => { draft = null; styleRoom($('layoutType').value); });
    const gallery = collection(type => {
        if (walking) leave();
        const project = { type, name: presets[type][6] + ' · ' + type, id: crypto.randomUUID() };
        window.dispatchEvent(new CustomEvent('roomly:open', { detail: {...project,fromGallery:true} })); draft = project;
        loadPreset(type); gallery.label(); changed(); grid.dataset.panel = '';
    });
    // Prepare independent snapshots before edits, then paint one thumbnail per frame.
    const queue = [];
    for (const [type, target] of gallery.previews) {
        const cacheKey = 'roomly-preview-v4:' + type;
        let cached; try { cached = sessionStorage.getItem(cacheKey); } catch { }
        if (cached) { const img = new Image(); img.onload = () => target.getContext('2d').drawImage(img, 0, 0); img.src = cached; continue; }
        camera.aspect = 600 / 390; loadPreset(type);
        const snapshot = scene.clone(), eye = camera.clone(); eye.zoom = 1; eye.updateProjectionMatrix();
        snapshot.background = new T.Color(presets[type][3]).lerp(new T.Color(0xfffaf1), .4);
        snapshot.traverse(o => { if (o.isMesh) o.material = o.material.clone(); });
        queue.push({ snapshot, eye, target, cacheKey });
    }
    camera.aspect = screen.clientWidth / Math.max(1, screen.clientHeight); camera.updateProjectionMatrix();
    loadPreset('Bedroom'); gallery.label(); status.textContent = 'Studio ready';
    draft = { id: root.dataset.draftId, type: 'Bedroom', name: 'Soft linen · Bedroom' };
    const guards=installGuards({root,scene,furniture,select,bounds,size,entry,status,stamp,
        restoreRoom(){
            shell.scale.set(+$('roomW').value/8,+$('roomH').value/3.6,+$('roomD').value/8);
            gallery.label();
            frame();
        }
    });
    if (queue.length) {
        const mini = new T.WebGLRenderer({ antialias: true }); mini.setSize(480, 312, false);
        mini.toneMapping = renderer.toneMapping; mini.toneMappingExposure = renderer.toneMappingExposure;
        mini.shadowMap.enabled = true; mini.shadowMap.type = T.PCFSoftShadowMap;
        function drawNext() {
            const item = queue.shift();
            if (!item) { mini.dispose(); mini.forceContextLoss(); return; }
            const { snapshot, eye, target, cacheKey } = item;
            snapshot.traverse(o => { if (o.isDirectionalLight) o.shadow.mapSize.set(512, 512); });
            mini.render(snapshot, eye); target.getContext('2d').drawImage(mini.domElement, 0, 0, target.width, target.height);
            try { sessionStorage.setItem(cacheKey, target.toDataURL('image/webp', .87)); } catch { }
            snapshot.traverse(o => { if (o.isMesh) o.material.dispose(); if (o.shadow) o.shadow.dispose(); });
            requestAnimationFrame(drawNext);
        }
        requestAnimationFrame(drawNext);
    }
    return function update() {
        const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now;
        if (lastResult && now - lastCheck > 200) { lastCheck = now; if (stamp() !== lastResult) { lastResult = ''; if (!ai.disabled) { results.textContent = ''; if (status.textContent.startsWith('Python')) status.textContent = 'Layout edited'; } } }
        if (!interior) {
            controls.update();
            showRearWall(position.z > -shell.scale.z * 3.8);
            left.visible = position.x > -shell.scale.x * 3.6;
            return;
        }
        // Guard against shrinking the room during a gesture.
        const [width, depth] = size();
        position.x = T.MathUtils.clamp(position.x, .32 - width / 2, width / 2 - .32);
        position.z = T.MathUtils.clamp(position.z, .32 - depth / 2, depth / 2 - .32);
        yaw += dt * 1.6 * (down('ArrowLeft') - down('ArrowRight'));
        pitch = T.MathUtils.clamp(pitch + dt * (down('ArrowUp') - down('ArrowDown')), -1.42, 1.42);
        const forward = down('KeyW') - down('KeyS'), right = down('KeyD') - down('KeyA');
        const scale = dt * 1.7 / Math.max(1, Math.hypot(forward, right));
        const x = position.x + scale * (right * Math.cos(yaw) - forward * Math.sin(yaw));
        const z = position.z - scale * (forward * Math.cos(yaw) + right * Math.sin(yaw));
        if (free(x, position.z)) position.x = x; if (free(position.x, z)) position.z = z;
        position.y = T.MathUtils.clamp(position.y + dt * (down('Space') - Number(keys.has('ShiftLeft') || keys.has('ShiftRight'))), .55, size()[2] - .32);
        camera.rotation.set(pitch, yaw, 0, 'YXZ');
    };
}
import {installGuards} from './studio-guards.js';
import {pack} from './local-layout.js';

