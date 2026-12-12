document.getElementById('createProjectBtn').addEventListener('click', () => {
  location.assign('/planner.html#planner');
});

function showProjects() {
  const recent = document.getElementById('recent');
  recent.replaceChildren();
  let projects;
  try {
    projects = JSON.parse(sessionStorage.getItem('roomwise.plans') || '[]');
  } catch {
    recent.textContent = 'Session storage is unavailable. You can still plan a room.';
    return;
  }
  if (!projects.length) {
    recent.innerHTML = '<p>Generate a layout to see it here. The last six plans stay in this tab.</p>';
  }
  projects.forEach(({room, furniture, key}) => {
    const card = document.createElement('a');
    card.className = 'project-card';
    card.href = 'planner.html?plan=' + encodeURIComponent(key) + '#planner';
    const title = document.createElement('h3');
    title.textContent = room.length + ' × ' + room.width + ' m';
    const summary = document.createElement('p');
    summary.textContent = furniture.map(item => item.name).join(', ');
    card.append(title, summary);
    recent.append(card);
  });
}
window.addEventListener('pageshow', showProjects);
