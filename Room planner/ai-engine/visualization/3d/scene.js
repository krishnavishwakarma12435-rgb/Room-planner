import * as THREE from 'three';
import { createRoom } from './room.js';
import { createFurniture } from './furniture3d.js';
import { createCameraControls } from './controls.js';

function disposeTree(root) {
  root.traverse(object => {
    object.geometry?.dispose();
    if (!object.material) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    materials.forEach(material => material?.dispose());
  });
}

/** Create a demand-rendered, selectable Three.js view of the AI's layout. */
export function createRoomViewer(container, callbacks = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe9e4d9);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.045, 250);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false,
    powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(container.clientWidth || 1, container.clientHeight || 1, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.domElement.tabIndex = 0;
  renderer.domElement.setAttribute('aria-label', 'Interactive 3D room. Drag to orbit; use two fingers to pan and zoom.');
  renderer.domElement.style.touchAction = 'none';
  container.replaceChildren(renderer.domElement);

  scene.add(new THREE.HemisphereLight(0xfff9ed, 0xc8ab95, 1.55));
  const keyLight = new THREE.DirectionalLight(0xffefd8, 2.25);
  keyLight.position.set(-6, 8, 4);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1536, 1536);
  keyLight.shadow.normalBias = .014;
  keyLight.shadow.bias = -.00016;
  keyLight.shadow.radius = 3;
  scene.add(keyLight);
  const fillLight = new THREE.DirectionalLight(0xd9e7f0, 0.5);
  fillLight.position.set(6, 5, -5);
  scene.add(fillLight);

  let roomRoot = null;
  let furnitureGroups = [];
  let selectedGroup = null;
  let pointerStart = null;
  let lastTouchTap = null;
  let animationFrame = 0;
  let renderingFrame = false;
  let needsRender = true;
  let destroyed = false;
  let roomDimensions = { length: 5, width: 4 };

  function drawFrame() {
    animationFrame = 0;
    if (destroyed) return;
    renderingFrame = true;
    const stillMoving = cameraController.controls.update();
    cameraController.keepCameraClear();
    if (needsRender || stillMoving) {
      roomRoot?.userData.cutaway(camera.position);
      renderer.render(scene, camera);
    }
    needsRender = false;
    renderingFrame = false;
    if (stillMoving && !animationFrame) animationFrame = requestAnimationFrame(drawFrame);
  }

  function invalidate() {
    needsRender = true;
    if (!destroyed && !animationFrame && !renderingFrame) {
      animationFrame = requestAnimationFrame(drawFrame);
    }
  }

  const cameraController = createCameraControls(camera, renderer.domElement, roomDimensions, invalidate);
  const resizeObserver = new ResizeObserver(() => {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    invalidate();
  });
  resizeObserver.observe(container);

  function resetHighlight(group) {
    if (!group) return;
    group.traverse(object => {
      const original = object.userData.originalEmissive;
      if (object.isMesh && original && object.material?.emissive) {
        object.material.emissive.copy(original);
        object.material.emissiveIntensity = object.userData.originalEmissiveIntensity;
      }
    });
  }

  function selectGroup(group, focusCamera = false) {
    if (selectedGroup !== group) {
      resetHighlight(selectedGroup);
      selectedGroup = group;
      if (selectedGroup) {
        selectedGroup.traverse(object => {
          if (!object.isMesh || !object.material?.emissive) return;
          object.userData.originalEmissive = object.material.emissive.clone();
          object.userData.originalEmissiveIntensity = object.material.emissiveIntensity;
          object.material.emissive.setHex(0x51401b);
          object.material.emissiveIntensity = 0.42;
        });
      }
    }
    callbacks.onSelect?.(selectedGroup?.userData.furniture || null);
    if (focusCamera && selectedGroup) {
      const bounds = new THREE.Box3().setFromObject(selectedGroup);
      const size = bounds.getSize(new THREE.Vector3()).length();
      cameraController.focus(bounds.getCenter(new THREE.Vector3()), size);
    }
    invalidate();
  }

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  function furnitureAt(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(furnitureGroups, true);
    return hits.find(hit => hit.object.userData.furnitureRoot)?.object.userData.furnitureRoot || null;
  }

  function onPointerDown(event) {
    pointerStart = { x: event.clientX, y: event.clientY, pointerType: event.pointerType,
      time: performance.now() };
  }

  function onPointerUp(event) {
    if (!pointerStart || pointerStart.pointerType !== event.pointerType) return;
    const moved = Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y);
    pointerStart = null;
    // A drag belongs to OrbitControls, so it never selects or moves furniture.
    if (moved > 6) return;
    const group = furnitureAt(event);
    selectGroup(group);
    if (event.pointerType === 'touch') {
      const now = performance.now();
      const isDoubleTap = lastTouchTap && now - lastTouchTap.time < 330
        && Math.hypot(event.clientX - lastTouchTap.x, event.clientY - lastTouchTap.y) < 26;
      lastTouchTap = { x: event.clientX, y: event.clientY, time: now };
      if (isDoubleTap && group) {
        selectGroup(group, true);
        lastTouchTap = null;
      }
    } else if (event.detail > 1 && group) {
      selectGroup(group, true);
    }
  }

  function onDoubleClick(event) {
    event.preventDefault();
    const group = furnitureAt(event);
    if (group) selectGroup(group, true);
  }

  function onContextMenu(event) {
    event.preventDefault();
  }

  function onShiftWheel(event) {
    // Shift + trackpad scroll is a predictable pan gesture; ordinary wheel and
    // trackpad pinch remain OrbitControls dolly/zoom gestures.
    if (!event.shiftKey) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    cameraController.controls.pan(event.deltaX || 0, event.deltaY || 0);
    cameraController.controls.update();
    invalidate();
  }

  const canvas = renderer.domElement;
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('dblclick', onDoubleClick);
  canvas.addEventListener('contextmenu', onContextMenu);
  canvas.addEventListener('wheel', onShiftWheel, { capture: true, passive: false });

  function updateLayout(room, furniture) {
    roomDimensions = { length: room.length, width: room.width };
    cameraController.setRoomDimensions(room);
    cameraController.setFurnitureGroups([]);
    if (roomRoot) {
      scene.remove(roomRoot);
      disposeTree(roomRoot);
    }
    furnitureGroups.forEach(group => {
      scene.remove(group);
      disposeTree(group);
    });
    furnitureGroups = [];
    selectedGroup = null;
    callbacks.onSelect?.(null);
    const extent = Math.hypot(room.length,room.width) * .5 + 1.8;
    keyLight.position.set(-6,8,4).setLength(extent + 9);
    Object.assign(keyLight.shadow.camera, {
      left:-extent, right:extent, top:extent, bottom:-extent, far:2*extent+18
    });
    keyLight.shadow.camera.updateProjectionMatrix();
    renderer.shadowMap.needsUpdate = true;
    roomRoot = createRoom(room, furniture);
    scene.add(roomRoot);
    furnitureGroups = furniture.map(item => createFurniture(item, room, furniture));
    furnitureGroups.forEach(group => scene.add(group));
    cameraController.setFurnitureGroups(furnitureGroups);
    cameraController.preset('perspective');
    invalidate();
  }

  function focusFurniture(id) {
    const group = furnitureGroups.find(item => item.userData.furniture.id === id);
    if (group) selectGroup(group, true);
  }

  function resize() {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    invalidate();
  }

  function getFurniturePositions() {
    return furnitureGroups.map(group => ({ ...group.userData.furniture,
      x: group.position.x, y: group.position.y, z: group.position.z }));
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    if (animationFrame) cancelAnimationFrame(animationFrame);
    resizeObserver.disconnect();
    cameraController.dispose();
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointerup', onPointerUp);
    canvas.removeEventListener('dblclick', onDoubleClick);
    canvas.removeEventListener('contextmenu', onContextMenu);
    canvas.removeEventListener('wheel', onShiftWheel, true);
    if (roomRoot) disposeTree(roomRoot);
    furnitureGroups.forEach(disposeTree);
    renderer.dispose();
    renderer.domElement.remove();
  }

  invalidate();
  return { updateLayout, focusFurniture, resize, zoom: cameraController.zoom,
    setCameraView: cameraController.preset, resetView: () => cameraController.preset('perspective'),
    getFurniturePositions, destroy };
}
