// Dimensions in metres. These are editable starting points, not minimum room sizes.
export const presets = {
    'Living Room': [6.5, 5.5, 3.2, '#dad4bd', '#c5a17d', 'Wood', 'Olive & oak'],
    'Bedroom': [6, 6, 3.1, '#e1d2c2', '#c59c78', 'Wood', 'Soft linen'],
    'Kitchen': [6, 5.5, 3, '#dbded3', '#e7ded2', 'Tile', 'Porcelain & ash'],
    'Dining Room': [5, 5, 3.2, '#cfb39c', '#915f45', 'Wood', 'Warm walnut'],
    'Study Room': [3.5, 4, 2.8, '#afbdad', '#ba926b', 'Wood', 'Garden study'],
    'Home Office': [4.5, 5, 3, '#abbac1', '#bb9975', 'Wood', 'Slate & birch'],
    'Kids Room': [4.5, 5.5, 3, '#c6d7d3', '#e6c799', 'Wood', 'Apricot & mint'],
    'Bathroom': [3.5, 3.5, 2.8, '#b7c4bf', '#dfddd6', 'Marble', 'Pale stone'],
    'Balcony': [4.5, 3, 2.8, '#dfc2a7', '#bc8a66', 'Tile', 'Terracotta']
};
const $ = id => document.getElementById(id);
export function dimensions(type, form = false) {
    const [w, d, h, wall, floor, material] = presets[type];
    const ids = form ? ['designW', 'designD', 'designH', 'designWall', 'designFloor'] : ['roomW', 'roomD', 'roomH', 'wallColor', 'floorColor'];
    ids.forEach((id, i) => $(id).value = [w, d, h, wall, floor][i]);
    if (!form) $('floorMaterial').value = material;
}
export function collection(open) {
    const work = $('workspace'), projects = $('projects'), cards = $('projectGrid');
    const mode = $('designModes');
    work.after(mode);
    const heroLink = document.querySelector('.hero-action');
    heroLink.href = '#workspace'; heroLink.textContent = 'Explore rooms ↘';
    const homeNav = document.querySelector('.hero-nav a[href="#projects"]');
    if (homeNav) { homeNav.href = '#workspace'; homeNav.textContent = 'Dashboard'; }
    const back = $('editor').querySelector('.studio-heading a'); back.href = '#workspace'; back.textContent = '← Dashboard';
    const link = document.createElement('a'); link.textContent = 'Design your own'; link.href = '#designModes'; link.className = 'custom-link'; heroLink.after(link);
    const gallery = document.createElement('section'); gallery.className = 'collection';
    gallery.innerHTML = '<div class="collection-head"><div><small>ROOMLY &nbsp; / &nbsp; DESIGN LIBRARY</small><h2>Choose your space.</h2></div><a href="#designModes">＋ New design</a></div><div class="filters" aria-label="Filter rooms"></div><div class="room-cards"></div>';
    projects.before(gallery);
    const grid = gallery.querySelector('.room-cards'), filters = gallery.querySelector('.filters');
    const previews = new Map();
    for (const [name, [w, d, h, wall, floor, material, style]] of Object.entries(presets)) {
        const card = document.createElement('button'); card.type = 'button'; card.className = 'room-tile'; card.dataset.room = name;
        const color = wall; card.style.setProperty('--swatch', color);
        card.innerHTML = '<div class="visual"><canvas width="600" height="390"></canvas><span>' + Number((w * d).toFixed(2)) + ' m²</span><b>↗</b></div><div class="tile-title">' + name + '</div><div class="tile-foot"><span>' + style + '</span><span>' + w + ' × ' + d + ' m</span></div>';
        card.onclick = () => open(name); grid.append(card); previews.set(name, card.querySelector('canvas'));
    }
    const groups = { 'All rooms': Object.keys(presets), 'Living': ['Bedroom', 'Living Room', 'Kids Room', 'Balcony'], 'Cooking & dining': ['Kitchen', 'Dining Room'], 'Work': ['Home Office', 'Study Room'], 'Bath': ['Bathroom'] };
    for (const [name, items] of Object.entries(groups)) {
        const filter = document.createElement('button'); filter.textContent = name; filter.setAttribute('aria-pressed', String(name === 'All rooms'));
        filter.onclick = () => {
            for (const b of filters.children) b.setAttribute('aria-pressed', String(b === filter));
            for (const c of grid.children) c.hidden = !items.includes(c.dataset.room);
        }; filters.append(filter);
    }
    for (const c of [...cards.children]) if (!c.querySelector('button')) c.remove();
    const sidebar = work.querySelector('nav'); sidebar.prepend(work.querySelector('.logo'));
    sidebar.querySelector('h2').innerHTML = '<a href="#home">Roomly</a>';
    work.prepend(sidebar); work.querySelector('.sidebar').hidden = true;
    const start = $('createProjectBtn'); start.textContent = 'Create a room';
    start.addEventListener('click', e => { e.stopImmediatePropagation(); mode.scrollIntoView(); }, true);
    const more = projects.querySelector('.text-btn'); more.textContent = 'New design ↗'; more.onclick = () => mode.scrollIntoView();
    function empty() { projects.querySelector('.section-heading p').textContent = cards.children.length ? 'Saved in this browser' : 'Your saved designs will appear here.'; }
    new MutationObserver(empty).observe(cards, { childList: true }); empty();
    const type = $('designType'); type.addEventListener('change', () => dimensions(type.value, true)); dimensions(type.value, true);
    $('layoutType').addEventListener('change', () => dimensions($('layoutType').value), true);
    const editorTitle = $('editor').querySelector('h2');
    const label = () => editorTitle.textContent = $('layoutType').value + ' · ' + $('roomW').value + ' × ' + $('roomD').value + ' m';
    for (const id of ['layoutType', 'applySize', 'applyLayout', 'loadSuite']) $(id).addEventListener(id === 'layoutType' ? 'change' : 'click', label);
    window.addEventListener('roomly:open', label);
    if (!location.hash || location.hash === '#editor') {
        history.scrollRestoration = 'manual'; history.replaceState(null, '', location.pathname + location.search);
        window.scrollTo({ top: 0, behavior: 'instant' });
    }
    return { previews, label };
}
