import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/** Configure damped orbit, dolly, pan, presets, and safe camera bounds. */
export function createCameraControls(camera, canvas, room, invalidate) {
  const controls = new OrbitControls(camera, canvas);
  let roomDimensions = { length: room.length, width: room.width };
  let minDistance = 2;
  let maxDistance = 12;
  const initialTarget = new THREE.Vector3(0, 0.8, 0);
  let tweenFrame = 0;
  let tweenToken = 0;
  let disposed = false;
  let furnitureGroups = [];

  controls.enableDamping = true;
  controls.dampingFactor = 0.075;
  controls.enablePan = true;
  controls.enableZoom = true;
  controls.screenSpacePanning = true;
  controls.minDistance = minDistance;
  controls.maxDistance = maxDistance;
  controls.minPolarAngle = 0.06;
  controls.maxPolarAngle = Math.PI * 0.48;
  controls.target.copy(initialTarget);
  controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
  controls.mouseButtons.MIDDLE = THREE.MOUSE.DOLLY;
  controls.mouseButtons.RIGHT = THREE.MOUSE.PAN;
  controls.touches.ONE = THREE.TOUCH.ROTATE;
  controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
  function updateDistanceBounds() {
    const maxRoomSide = Math.max(roomDimensions.length, roomDimensions.width);
    minDistance = Math.max(2, maxRoomSide * 0.22);
    maxDistance = Math.max(12, maxRoomSide * 4);
    controls.minDistance = minDistance;
    controls.maxDistance = maxDistance;
  }
  updateDistanceBounds();
  controls.update();
  controls.saveState();
  controls.addEventListener('change', invalidate);

  function cancelTween() {
    tweenToken += 1;
    if (tweenFrame) cancelAnimationFrame(tweenFrame);
    tweenFrame = 0;
  }

  controls.addEventListener('start', cancelTween);

  function moveCamera(target, position, duration = 330) {
    cancelTween();
    const token = tweenToken;
    const fromTarget = controls.target.clone();
    const fromPosition = camera.position.clone();
    const startTime = performance.now();
    function tick(now) {
      if (disposed || token !== tweenToken) return;
      const raw = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - raw, 3);
      controls.target.lerpVectors(fromTarget, target, eased);
      camera.position.lerpVectors(fromPosition, position, eased);
      controls.update();
      invalidate();
      if (raw < 1) tweenFrame = requestAnimationFrame(tick);
      else tweenFrame = 0;
    }
    tweenFrame = requestAnimationFrame(tick);
  }

  function preset(name) {
    const target = new THREE.Vector3(0, 0.8, 0);
    const maxRoomSide = Math.max(roomDimensions.length, roomDimensions.width);
    let position;
    if (name === 'inside') {
      target.set(0, 1.13, -roomDimensions.width * .32);
      position = new THREE.Vector3(roomDimensions.length*.18, 1.56, roomDimensions.width*.47);
    } else if (name === 'top') {
      position = new THREE.Vector3(0, maxRoomSide * 1.8, 0.001);
    } else if (name === 'front') {
      position = new THREE.Vector3(0, 3.0, maxRoomSide * 1.65);
    } else if (name === 'side') {
      position = new THREE.Vector3(maxRoomSide * 1.65, 3.0, 0);
    } else {
      const span = Math.max(4.45, maxRoomSide) * Math.max(1,1.24/camera.aspect);
      target.y = 1.02;
      position = new THREE.Vector3(span*.62, span*.92, span*1.18);
    }
    const offset = position.clone().sub(target);
    if (offset.length() < minDistance) position = target.clone().add(offset.setLength(minDistance));
    if (position.distanceTo(target) > maxDistance) {
      position = target.clone().add(position.sub(target).setLength(maxDistance));
    }
    moveCamera(target, position);
  }

  function zoom(direction) {
    cancelTween();
    const offset = camera.position.clone().sub(controls.target);
    const factor = direction > 0 ? 0.82 : 1.22;
    const nextDistance = THREE.MathUtils.clamp(offset.length() * factor, minDistance, maxDistance);
    camera.position.copy(controls.target).add(offset.setLength(nextDistance));
    controls.update();
    invalidate();
  }

  function focus(point, size) {
    const target = point.clone();
    const direction = camera.position.clone().sub(controls.target).normalize();
    const fitDistance = Math.max(minDistance, size * 2.2);
    const nextDistance = THREE.MathUtils.clamp(fitDistance, minDistance, maxDistance);
    moveCamera(target, target.clone().add(direction.multiplyScalar(nextDistance)));
  }

  function keepCameraClear() {
    // Keep the camera above the floor and outside furniture boxes where practical.
    camera.position.y = Math.max(0.16, camera.position.y);
    for (const group of furnitureGroups) {
      const bounds = new THREE.Box3().setFromObject(group).expandByScalar(0.10);
      if (!bounds.containsPoint(camera.position)) continue;
      const distances = [
        [Math.abs(camera.position.x - bounds.min.x), new THREE.Vector3(bounds.min.x - 0.03, camera.position.y, camera.position.z)],
        [Math.abs(bounds.max.x - camera.position.x), new THREE.Vector3(bounds.max.x + 0.03, camera.position.y, camera.position.z)],
        [Math.abs(camera.position.z - bounds.min.z), new THREE.Vector3(camera.position.x, camera.position.y, bounds.min.z - 0.03)],
        [Math.abs(bounds.max.z - camera.position.z), new THREE.Vector3(camera.position.x, camera.position.y, bounds.max.z + 0.03)],
        [Math.abs(camera.position.y - bounds.min.y), new THREE.Vector3(camera.position.x, Math.max(0.16, bounds.min.y - 0.03), camera.position.z)],
        [Math.abs(bounds.max.y - camera.position.y), new THREE.Vector3(camera.position.x, bounds.max.y + 0.03, camera.position.z)]
      ];
      distances.sort((a, b) => a[0] - b[0]);
      camera.position.copy(distances[0][1]);
    }

    // Keep the camera clear of the cutaway walls and their
    // thin physical bands if the user pans or focuses directly through one.
    const halfLength = roomDimensions.length / 2;
    const halfWidth = roomDimensions.width / 2;
    const band = 0.14;
    if (camera.position.y < 2.75) {
      if (Math.abs(camera.position.x) > halfLength - band
          && Math.abs(camera.position.x) < halfLength + band
          && Math.abs(camera.position.z) <= halfWidth + band) {
        camera.position.x = Math.sign(camera.position.x || 1) * (halfLength + band);
      }
      if (Math.abs(camera.position.z) > halfWidth - band
          && Math.abs(camera.position.z) < halfWidth + band
          && Math.abs(camera.position.x) <= halfLength + band) {
        camera.position.z = Math.sign(camera.position.z || 1) * (halfWidth + band);
      }
    }
  }

  function setFurnitureGroups(groups) {
    furnitureGroups = groups;
  }

  function setRoomDimensions(nextRoom) {
    roomDimensions = { length: nextRoom.length, width: nextRoom.width };
    updateDistanceBounds();
  }

  function dispose() {
    disposed = true;
    cancelTween();
    controls.removeEventListener('change', invalidate);
    controls.removeEventListener('start', cancelTween);
    controls.dispose();
  }

  return { controls, minDistance, maxDistance, preset, zoom, focus, keepCameraClear,
    setFurnitureGroups, setRoomDimensions, dispose };
}
