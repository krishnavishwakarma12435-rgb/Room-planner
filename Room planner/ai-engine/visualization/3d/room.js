import * as THREE from 'three';

const WALL_HEIGHT = 2.7;
const WALL_THICKNESS = 0.1;

function addBox(parent, size, position, material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  parent.add(mesh);
  return mesh;
}

function wallAnchor(room, opening) {
  const along = opening.position + opening.width / 2;
  if (opening.wall === 'north') return [along - room.length / 2, -room.width / 2];
  if (opening.wall === 'south') return [along - room.length / 2, room.width / 2];
  if (opening.wall === 'west') return [-room.length / 2, along - room.width / 2];
  return [room.length / 2, along - room.width / 2];
}

function addDoorway(group, room, opening, frameMaterial) {
  const [x, z] = wallAnchor(room, opening);
  const openingHeight = 2.1;
  const postWidth = 0.06;
  const sideWall = opening.wall === 'north' || opening.wall === 'south';
  const span = opening.width;
  if (sideWall) {
    const wallZ = z;
    addBox(group, [postWidth, openingHeight, 0.14], [x - span / 2, openingHeight / 2, wallZ], frameMaterial);
    addBox(group, [postWidth, openingHeight, 0.14], [x + span / 2, openingHeight / 2, wallZ], frameMaterial);
    addBox(group, [span + postWidth, postWidth, 0.14], [x, openingHeight, wallZ], frameMaterial);
  } else {
    addBox(group, [0.14, openingHeight, postWidth], [x, openingHeight / 2, z - span / 2], frameMaterial);
    addBox(group, [0.14, openingHeight, postWidth], [x, openingHeight / 2, z + span / 2], frameMaterial);
    addBox(group, [0.14, postWidth, span + postWidth], [x, openingHeight, z], frameMaterial);
  }

  // Match the backend's 0.75 m inward strip and along-wall side margins.
  const clearance = 0.75;
  const marginStart = Math.max(0, opening.position - clearance);
  const marginEnd = Math.min(sideWall ? room.length : room.width, opening.position + span + clearance);
  const stripWidth = marginEnd - marginStart;
  const stripDepth = Math.min(clearance, sideWall ? room.width : room.length);
  const patch = new THREE.Mesh(
    new THREE.PlaneGeometry(sideWall ? stripWidth : stripDepth, sideWall ? stripDepth : stripWidth),
    new THREE.MeshBasicMaterial({ color: 0xdcb783, transparent: true, opacity: 0.24,
      side: THREE.DoubleSide, depthWrite: false })
  );
  patch.rotation.x = -Math.PI / 2;
  if (sideWall) {
    const patchX = marginStart + stripWidth / 2 - room.length / 2;
    const patchZ = opening.wall === 'north' ? -room.width / 2 + stripDepth / 2
      : room.width / 2 - stripDepth / 2;
    patch.position.set(patchX, 0.018, patchZ);
  } else {
    const patchZ = marginStart + stripWidth / 2 - room.width / 2;
    const patchX = opening.wall === 'west' ? -room.length / 2 + stripDepth / 2
      : room.length / 2 - stripDepth / 2;
    patch.position.set(patchX, 0.018, patchZ);
  }
  group.add(patch);
}

function addWindow(group, room, opening, frameMaterial, glassMaterial) {
  const [x, z] = wallAnchor(room, opening);
  const windowHeight = 1.05;
  const windowY = 1.45;
  const frame = 0.055;
  const sideWall = opening.wall === 'north' || opening.wall === 'south';
  if (sideWall) {
    addBox(group, [opening.width, windowHeight, 0.045], [x, windowY, z], glassMaterial);
    addBox(group, [opening.width + frame, frame, 0.12], [x, windowY - windowHeight / 2, z], frameMaterial);
    addBox(group, [opening.width + frame, frame, 0.12], [x, windowY + windowHeight / 2, z], frameMaterial);
    addBox(group, [frame, windowHeight, 0.12], [x - opening.width / 2, windowY, z], frameMaterial);
    addBox(group, [frame, windowHeight, 0.12], [x + opening.width / 2, windowY, z], frameMaterial);
  } else {
    addBox(group, [0.045, windowHeight, opening.width], [x, windowY, z], glassMaterial);
    addBox(group, [0.12, frame, opening.width + frame], [x, windowY - windowHeight / 2, z], frameMaterial);
    addBox(group, [0.12, frame, opening.width + frame], [x, windowY + windowHeight / 2, z], frameMaterial);
    addBox(group, [0.12, windowHeight, frame], [x, windowY, z - opening.width / 2], frameMaterial);
    addBox(group, [0.12, windowHeight, frame], [x, windowY, z + opening.width / 2], frameMaterial);
  }
}

/** Build a lightweight room shell around the backend's unchanged meter dimensions. */
export function createRoom(room) {
  const group = new THREE.Group();
  group.name = 'Room shell';
  const floorMaterial = new THREE.MeshStandardMaterial({ color: 0xd9d4c8, roughness: 0.88 });
  const wallMaterial = new THREE.MeshStandardMaterial({ color: 0xeeeae0, roughness: 0.92,
    transparent: true, opacity: 0.48, side: THREE.DoubleSide, depthWrite: false });
  const frameMaterial = new THREE.MeshStandardMaterial({ color: 0xfaf8f0, roughness: 0.65 });
  const glassMaterial = new THREE.MeshStandardMaterial({ color: 0x9ebdc0, transparent: true,
    opacity: 0.5, roughness: 0.25, metalness: 0.05 });
  addBox(group, [room.length, 0.12, room.width], [0, -0.06, 0], floorMaterial);
  addBox(group, [room.length, WALL_HEIGHT, WALL_THICKNESS], [0, WALL_HEIGHT / 2, -room.width / 2], wallMaterial);
  addBox(group, [room.length, WALL_HEIGHT, WALL_THICKNESS], [0, WALL_HEIGHT / 2, room.width / 2], wallMaterial);
  addBox(group, [WALL_THICKNESS, WALL_HEIGHT, room.width], [-room.length / 2, WALL_HEIGHT / 2, 0], wallMaterial);
  addBox(group, [WALL_THICKNESS, WALL_HEIGHT, room.width], [room.length / 2, WALL_HEIGHT / 2, 0], wallMaterial);

  if (room.door) addDoorway(group, room, room.door, frameMaterial);
  if (room.window) addWindow(group, room, room.window, frameMaterial, glassMaterial);

  // A fine floor grid helps users judge scale without adding a heavy texture.
  const gridSize = Math.min(room.length, room.width);
  const divisions = Math.max(2, Math.ceil(gridSize * 2));
  const grid = new THREE.GridHelper(gridSize, divisions, 0xb8b8aa, 0xcac8bc);
  grid.position.y = 0.004;
  group.add(grid);
  return group;
}

export { WALL_HEIGHT };
