import * as THREE from 'three';

function box(group, width, height, depth, y, z, material, x = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  group.add(mesh);
  return mesh;
}

function material(color, roughness = 0.72) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.02 });
}

function makeBed(group, width, depth) {
  const frame = material(0x9b795f);
  const bedding = material(0xe7ded0);
  const pillow = material(0xf9f5eb);
  const headboard = material(0x745b49);
  box(group, width, 0.27, depth, 0.18, 0, frame);
  box(group, width * 0.94, 0.22, depth * 0.88, 0.41, 0.015, bedding);
  box(group, width * 0.94, 0.72, 0.09, 0.63, -depth / 2 + 0.045, headboard);
  const pillowWidth = width * 0.34;
  box(group, pillowWidth, 0.09, Math.min(0.38, depth * 0.22), 0.565,
    -depth * 0.28, pillow, -width * 0.22);
  box(group, pillowWidth, 0.09, Math.min(0.38, depth * 0.22), 0.565,
    -depth * 0.28, pillow, width * 0.22);
}

function makeSofa(group, width, depth) {
  const fabric = material(0x78917b);
  const cushion = material(0xa7b9a3);
  const backDepth = Math.min(depth * 0.28, Math.max(0.035, depth * 0.18));
  const armWidth = Math.min(width * 0.24, Math.max(0.025, width * 0.12));
  box(group, width, 0.26, depth, 0.30, 0, fabric);
  box(group, width - armWidth * 2, 0.17, depth * 0.66, 0.50, depth * 0.08, cushion);
  box(group, width, 0.58, backDepth, 0.62, -depth / 2 + backDepth / 2, fabric);
  box(group, armWidth, 0.55, depth, 0.53, 0, fabric, -width / 2 + armWidth / 2);
  box(group, armWidth, 0.55, depth, 0.53, 0, fabric, width / 2 - armWidth / 2);
}

function makeTable(group, width, depth) {
  const wood = material(0x9d8065);
  const topThickness = Math.min(0.09, Math.max(0.045, depth * 0.12));
  const legHeight = 0.72;
  const leg = Math.max(0.045, Math.min(0.075, Math.min(width, depth) * 0.08));
  box(group, width, topThickness, depth, legHeight, 0, wood);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const legMesh = new THREE.Mesh(new THREE.BoxGeometry(leg, legHeight, leg), wood);
    legMesh.position.set(x * (width / 2 - leg / 2), legHeight / 2, z * (depth / 2 - leg / 2));
    group.add(legMesh);
  }
}

function makeCupboard(group, width, depth) {
  const wood = material(0xc4ad91);
  const door = material(0xd4c2ab);
  const knob = material(0x6e7669, 0.35);
  const height = 2.05;
  box(group, width, height, depth, height / 2, 0, wood);
  box(group, width * 0.45, height * 0.9, 0.025, height * 0.5, depth / 2 - 0.0125, door, -width * 0.23);
  box(group, width * 0.45, height * 0.9, 0.025, height * 0.5, depth / 2 - 0.0125, door, width * 0.23);
  const knobGeometry = new THREE.SphereGeometry(0.025, 8, 6);
  const leftKnob = new THREE.Mesh(knobGeometry, knob);
  leftKnob.position.set(-width * 0.025, height * 0.5, depth / 2 + 0.05);
  group.add(leftKnob);
  const rightKnob = leftKnob.clone();
  rightKnob.position.x *= -1;
  group.add(rightKnob);
}

/** Create a simple selectable model whose floor footprint matches the AI result. */
export function createFurniture(item, room) {
  const group = new THREE.Group();
  group.name = item.name;
  group.position.set(item.x + item.width / 2 - room.length / 2, 0,
    item.y + item.depth / 2 - room.width / 2);
  group.userData.furniture = {
    id: item.id,
    name: item.name,
    width: item.width,
    depth: item.depth,
    rotated: Boolean(item.rotated)
  };

  const name = item.name.toLowerCase();
  if (name.includes('bed')) makeBed(group, item.width, item.depth);
  else if (name.includes('sofa') || name.includes('couch')) makeSofa(group, item.width, item.depth);
  else if (name.includes('wardrobe') || name.includes('cupboard')) makeCupboard(group, item.width, item.depth);
  else if (name.includes('desk') || name.includes('table')) makeTable(group, item.width, item.depth);
  else {
    const body = material(0xb89478);
    box(group, item.width, 0.74, item.depth, 0.37, 0, body);
  }
  group.traverse(child => {
    if (child.isMesh) child.userData.furnitureRoot = group;
  });
  return group;
}
