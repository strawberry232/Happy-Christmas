import * as THREE from 'three';
import { emit, on, state } from '../core/state.js';
import { pointerDragThreshold } from './controller.js';

const ignored = Symbol('ignored ray hit');
const tint = new THREE.Color(0xffe1ae).multiplyScalar(0.068);
const hoverInterval = 65;

function ownerOf(object, requireVisible = true) {
  let owner = null;
  for (let node = object; node; node = node.parent) {
    if ((requireVisible && !node.visible) || node.userData.ignorePicking) return ignored;
    if (!owner && node.userData.interactable) owner = node;
  }
  return owner;
}

function createProxy(mesh, owner) {
  const geometry = mesh.geometry;
  const { type, parameters } = geometry;
  let sphere, boxes, instances;
  if (type === 'SphereGeometry') {
    sphere = new THREE.Sphere(new THREE.Vector3(), parameters.radius);
  } else if (type === 'CylinderGeometry' && !mesh.material.visible) {
    // Follow the tree's taper so an empty corner beside its crown cannot block a gift.
    const { height, radiusBottom, radiusTop } = parameters;
    const steps = 5;
    boxes = Array.from({ length: steps }, (_, i) => {
      const radius = THREE.MathUtils.lerp(radiusBottom, radiusTop, (i + .5) / steps);
      return new THREE.Box3(new THREE.Vector3(-radius, height * (i / steps - .5), -radius),
        new THREE.Vector3(radius, height * ((i + 1) / steps - .5), radius));
    });
  } else {
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    boxes = [geometry.boundingBox.clone().expandByScalar(.004)];
  }
  if (mesh.isInstancedMesh) {
    instances = Array.from({ length: mesh.count }, (_, i) => {
      const matrix = new THREE.Matrix4();
      mesh.getMatrixAt(i, matrix);
      return { matrix, inverse: matrix.clone().invert() };
    });
  }
  return { mesh, owner, sphere, boxes, instances };
}

function highlight(target) {
  const originals = [];
  const copies = new Map();
  function accent(material) {
    if (!material.isMeshStandardMaterial) return material;
    if (!copies.has(material)) {
      const copy = material.clone();
      copy.onBeforeCompile = material.onBeforeCompile;
      copy.customProgramCacheKey = material.customProgramCacheKey;
      copy.emissive.multiplyScalar(copy.emissiveIntensity).add(tint);
      copy.emissiveIntensity = 1;
      copies.set(material, copy);
    }
    return copies.get(material);
  }
  target.traverse(mesh => {
    if (!mesh.isMesh || ownerOf(mesh) !== target) return;
    const original = mesh.material;
    const highlighted = Array.isArray(original) ? original.map(accent) : accent(original);
    if (highlighted === original) return;
    originals.push([mesh, original]);
    mesh.material = highlighted;
  });
  return () => {
    for (const [mesh, material] of originals) mesh.material = material;
    for (const material of copies.values()) material.dispose();
  };
}

export function createInteraction({ canvas, camera, interactableTargets }) {
  const raycaster = new THREE.Raycaster();
  const maxPickDistanceSq = 12 ** 2;
  const pointer = new THREE.Vector2();
  const cursor = new THREE.Vector2();
  const worldToMesh = new THREE.Matrix4();
  const meshRay = new THREE.Ray();
  const instanceRay = new THREE.Ray();
  const hit = new THREE.Vector3();
  const proxies = [];
  for (const mesh of interactableTargets) {
    if (!mesh.isMesh) continue;
    const owner = ownerOf(mesh, false);
    if (owner && owner !== ignored) proxies.push(createProxy(mesh, owner));
  }
  let active = false;
  let turning = false;
  let hasCursor = false;
  let pointerMoved = false;
  let press = null;
  let target = null;
  let label = '';
  let clearHighlight;
  let lastHoverCheck = -Infinity;

  const isLocked = () => document.pointerLockElement === canvas;
  const canPick = () => active && !turning && !state.autoPreview && state.mode === 'IN_CABIN';

  function proxyDistance(proxy, ray, instance) {
    if (proxy.sphere) {
      if (!ray.intersectSphere(proxy.sphere, hit)) return Infinity;
    } else {
      let distanceSq = Infinity;
      for (const box of proxy.boxes) {
        if (!ray.intersectBox(box, hit)) continue;
        if (instance) hit.applyMatrix4(instance.matrix);
        hit.applyMatrix4(proxy.mesh.matrixWorld);
        distanceSq = Math.min(distanceSq, hit.distanceToSquared(raycaster.ray.origin));
      }
      return distanceSq;
    }
    if (instance) hit.applyMatrix4(instance.matrix);
    hit.applyMatrix4(proxy.mesh.matrixWorld);
    return hit.distanceToSquared(raycaster.ray.origin);
  }

  function pick() {
    if (!canPick()) return null;
    if (isLocked()) pointer.set(0, 0);
    else {
      if (!hasCursor) return null;
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      pointer.set((cursor.x - rect.left) / rect.width * 2 - 1, 1 - (cursor.y - rect.top) / rect.height * 2);
      if (Math.abs(pointer.x) > 1 || Math.abs(pointer.y) > 1) return null;
    }

    camera.updateWorldMatrix(true, false);
    raycaster.setFromCamera(pointer, camera);
    let closest = maxPickDistanceSq;
    let picked = null;
    for (const proxy of proxies) {
      const { mesh, owner, instances } = proxy;
      if (ownerOf(mesh) === ignored) continue;
      mesh.updateWorldMatrix(true, false);
      meshRay.copy(raycaster.ray).applyMatrix4(worldToMesh.copy(mesh.matrixWorld).invert());
      let distanceSq = Infinity;
      if (instances) {
        for (const instance of instances) {
          instanceRay.copy(meshRay).applyMatrix4(instance.inverse);
          distanceSq = Math.min(distanceSq, proxyDistance(proxy, instanceRay, instance));
        }
      } else distanceSq = proxyDistance(proxy, meshRay);
      if (distanceSq >= closest) continue;
      closest = distanceSq;
      picked = owner;
    }
    return picked;
  }

  function update(time) {
    const enabled = canPick() && !state.hudHidden && !press?.dragged && (hasCursor || isLocked());
    if (enabled && (!pointerMoved || time - lastHoverCheck < hoverInterval)) return;
    if (!enabled && !target && !label) return;
    pointerMoved = false;
    if (enabled) lastHoverCheck = time;
    const next = enabled ? pick() : null;
    const targetChanged = next !== target;
    if (targetChanged) {
      clearHighlight?.();
      target = next;
      clearHighlight = target ? highlight(target) : undefined;
    }
    const nextLabel = target?.userData.interactable.label ?? '';
    if (targetChanged || nextLabel !== label || (enabled && nextLabel && !isLocked())) {
      label = nextLabel;
      const anchor = label && !isLocked() ? { x: cursor.x, y: cursor.y } : null;
      emit('interaction:hover', label ? { label, target, anchor } : null);
    }
  }

  function resetHighlight() {
    clearHighlight?.();
    clearHighlight = undefined;
    target = null;
    label = '';
    emit('interaction:hover', null);
    lastHoverCheck = -Infinity;
  }

  function track(event) {
    cursor.set(event.clientX, event.clientY);
    hasCursor = true;
    if (press?.id === event.pointerId) {
      press.dragged ||= Math.hypot(cursor.x - press.x, cursor.y - press.y) > pointerDragThreshold;
    }
  }

  on('navigation:board', () => { active = true; });
  on('autoPreview', () => { press = null; pointerMoved = false; });
  on('navigation:dragging', value => {
    turning = value;
    press = null;
    pointerMoved = false;
    lastHoverCheck = -Infinity;
  });
  on('navigation:lock', () => {
    hasCursor = false;
    pointerMoved = false;
    press = null;
  });
  canvas.addEventListener('pointermove', event => {
    track(event);
    if (canPick()) pointerMoved = true;
  });
  document.addEventListener('mousemove', event => {
    if (isLocked() && canPick() && (event.movementX || event.movementY)) pointerMoved = true;
  });
  canvas.addEventListener('pointerleave', () => { hasCursor = false; pointerMoved = false; });
  canvas.addEventListener('pointerdown', event => {
    if (!canPick() || event.button !== 0 || press) return;
    track(event);
    const owner = pick();
    if (owner) press = { id: event.pointerId, owner, x: event.clientX, y: event.clientY, locked: isLocked(), dragged: false };
  }, { capture: true });
  canvas.addEventListener('pointerup', event => {
    if (press?.id !== event.pointerId || event.button !== 0) return;
    const started = press;
    track(event);
    press = null;
    if (started.locked !== isLocked()) return;
    if (started.dragged || (!started.locked && document.elementFromPoint(cursor.x, cursor.y) !== canvas)) return;
    const owner = pick();
    if (owner !== started.owner) return;
    const action = owner.userData.interactable;
    const sound = action.sound;
    resetHighlight();
    action.onClick();
    if (sound) emit('audio:sfx', sound);
  });
  for (const event of ['pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(event, () => { press = null; });
  }
  return { update };
}
