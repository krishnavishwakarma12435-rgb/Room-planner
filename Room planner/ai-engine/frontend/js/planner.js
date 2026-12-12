// Draw the recommended furniture as simple scale-proportional top-down blocks.
window.RoomPlanner = {
  render(room, furniture) {
    const canvas = document.getElementById('room-canvas');
    canvas.classList.remove('empty');
    canvas.replaceChildren();
    const padding = 32;
    const scale = Math.min((canvas.clientWidth - padding * 2) / room.length,
      (canvas.clientHeight - padding * 2) / room.width);
    const roomWidth = room.length * scale;
    const roomHeight = room.width * scale;
    const left = (canvas.clientWidth - roomWidth) / 2;
    const top = (canvas.clientHeight - roomHeight) / 2;
    const outline = document.createElement('div');
    outline.className = 'room-outline';
    Object.assign(outline.style, { left: `${left}px`, top: `${top}px`,
      width: `${roomWidth}px`, height: `${roomHeight}px` });
    canvas.append(outline);
    this.drawOpening(canvas, room, 'door', left, top, scale, .75, 'door-clearance');
    this.drawOpening(canvas, room, 'window', left, top, scale, .06, 'window-line');
    furniture.forEach((item, index) => {
      const block = document.createElement('div');
      block.className = 'furniture-block';
      block.setAttribute('aria-label', `${item.name}, ${item.width} by ${item.depth} meters`);
      block.innerHTML = `<span>${this.escape(item.name)}<small>${item.width} × ${item.depth} m</small></span>`;
      Object.assign(block.style, { left: `${left + item.x * scale + 2}px`,
        top: `${top + item.y * scale + 2}px`,
        width: `${Math.max(8, item.width * scale - 4)}px`,
        height: `${Math.max(8, item.depth * scale - 4)}px`, zIndex: String(5 + index) });
      canvas.append(block);
    });
    document.getElementById('scale-label').textContent = `${room.length} × ${room.width} m · top-down view`;
  },
  drawOpening(canvas, room, key, left, top, scale, clearance, className) {
    const opening = room[key];
    if (!opening) return;
    const strip = document.createElement('div');
    strip.className = className;
    const p = opening.position, end = opening.width;
    if (key === 'door') {
      if (opening.wall === 'north') Object.assign(strip.style, { left: `${left + p * scale}px`, top: `${top}px`, width: `${end * scale}px`, height: `${clearance * scale}px` });
      if (opening.wall === 'south') Object.assign(strip.style, { left: `${left + p * scale}px`, top: `${top + room.width * scale - clearance * scale}px`, width: `${end * scale}px`, height: `${clearance * scale}px` });
      if (opening.wall === 'west') Object.assign(strip.style, { left: `${left}px`, top: `${top + p * scale}px`, width: `${clearance * scale}px`, height: `${end * scale}px` });
      if (opening.wall === 'east') Object.assign(strip.style, { left: `${left + room.length * scale - clearance * scale}px`, top: `${top + p * scale}px`, width: `${clearance * scale}px`, height: `${end * scale}px` });
    } else {
      if (opening.wall === 'north') Object.assign(strip.style, { left: `${left + p * scale}px`, top: `${top - 2}px`, width: `${end * scale}px`, height: '4px' });
      if (opening.wall === 'south') Object.assign(strip.style, { left: `${left + p * scale}px`, top: `${top + room.width * scale - 2}px`, width: `${end * scale}px`, height: '4px' });
      if (opening.wall === 'west') Object.assign(strip.style, { left: `${left - 2}px`, top: `${top + p * scale}px`, width: '4px', height: `${end * scale}px` });
      if (opening.wall === 'east') Object.assign(strip.style, { left: `${left + room.length * scale - 2}px`, top: `${top + p * scale}px`, width: '4px', height: `${end * scale}px` });
    }
    canvas.append(strip);
  },
  escape(value) {
    return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  }
};
