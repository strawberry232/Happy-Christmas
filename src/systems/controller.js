import * as THREE from 'three';
import { emit, on, state } from '../core/state.js';
import { createAutoPreview, manualFov } from './autoPreview.js';

export const pointerDragThreshold = 6;

const UP = new THREE.Vector3(0, 1, 0);
const RIGHT = new THREE.Vector3(1, 0, 0);
const flightAxes = ['x', 'y', 'z'];
const RADIUS = 0.23;
const EYE = 1.48;
const movementKeys = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight',
  'Space', 'ShiftLeft', 'ShiftRight', 'KeyQ', 'KeyC',
]);

const shots = [
  { position: [-.23, 1.34, 1.54], target: [-.25, 1.12, -3.25] },
  { position: [-0.04, 1.48, 0.57], target: [2.16, 1.39, -2.24] },
  { position: [0.14, 1.46, 0.48], target: [-2.36, 0.82, 2.26] },
];

export function createController({
  canvas, camera, bounds, windowOpening, collisionBoxes, flightBodies, flightColliders, previewActions,
}) {
  const { width, height, depth } = bounds;
  const port = windowOpening;
  const windowApproachZ = port.z - 1.35;
  const windowApproachExitZ = windowApproachZ - .15;
  const obstacles = new Set(collisionBoxes);
  const bodies = flightBodies.map(({ object, radius }) => ({ object, radius, center: new THREE.Vector3() }));
  const hull = new THREE.Box3(
    new THREE.Vector3(-width / 2 - 0.36, -0.36, port.z - 0.36),
    new THREE.Vector3(width / 2 + 0.36, height + 0.36, depth / 2 + 0.36),
  );

  const flightObstacles = [hull, ...flightColliders].map(box => box.clone().expandByScalar(RADIUS));
  const envelope = flightObstacles.reduce((total, box) => total.union(box), new THREE.Box3());
  const flightRay = new THREE.Ray();
  const intersection = new THREE.Vector3();
  const keys = new Set();
  const position = new THREE.Vector3();
  const walker = { position, velocity: new THREE.Vector3(), radius: RADIUS };
  const orientation = new THREE.Euler(0, 0, 0, 'YXZ');
  const lookGoal = new THREE.Quaternion();
  const walkingVelocity = new THREE.Vector3();
  const velocity = new THREE.Vector3();
  const motion = new THREE.Vector3();
  const probe = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const sightline = new THREE.Line3();
  const preview = createAutoPreview(camera, port.z, {
    ...previewActions,
    reset() {
      state.zeroGravity = false;
      previewActions.reset();
    },
    gravity(value) { state.zeroGravity = value; },
  });
  let drag;
  let active = false;
  let sensitivity = 1;
  let walkingPhase = 0;
  let driftPhase = 0;
  let driftStrength = 0;
  let bob = 0;
  let forwardHold = 0;
  let windowHint = '';
  let transit = null;
  let queued = null;
  let rollSpeed = 0;
  let previewFade = 0;
  let previousWireframe = false;
  let restoringHeight = false;

  const cabinMode = () => state.mode === 'IN_CABIN';
  const locked = () => document.pointerLockElement === canvas;
  const pressed = code => Number(keys.has(code));
  const shifting = () => keys.has('ShiftLeft') || keys.has('ShiftRight');
  const axis = (positive, alias, negative, negativeAlias) =>
    Number(keys.has(positive) || keys.has(alias)) - Number(keys.has(negative) || keys.has(negativeAlias));
  const lane = x => THREE.MathUtils.clamp(x, -port.width / 2 + 0.38, port.width / 2 - 0.38);

  function aim(point, target) {
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(point, target, UP));
  }

  function requestPointerLock() {
    if (!active || locked() || typeof canvas.requestPointerLock !== 'function') return;
    try {
      const request = canvas.requestPointerLock();
      if (request) request.catch(() => {});
    } catch {
      // 浏览器拒绝锁定时，左键拖拽仍可转头。
    }
  }

  function look(dx, dy) {
    if (!active || transit || state.autoPreview) return;
    const gain = 0.0022 * sensitivity;
    if (cabinMode()) {
      orientation.y -= dx * gain;
      orientation.x = THREE.MathUtils.clamp(orientation.x - dy * gain, -1.54, 1.54);
      orientation.z = 0;
      lookGoal.setFromEuler(orientation);
    } else {
      lookGoal.multiply(turn.setFromAxisAngle(UP, -dx * gain));
      lookGoal.multiply(turn.setFromAxisAngle(RIGHT, -dy * gain)).normalize();
    }
  }

  function insideOpening(x, y, margin = 0) {
    const dx = Math.max(0, Math.abs(x) - port.width / 2 + port.radius);
    const dy = Math.max(0, Math.abs(y - port.y) - port.height / 2 + port.radius);
    return Math.hypot(dx, dy) <= port.radius - margin;
  }

  function inWindowApproach(point) {
    return point.z <= port.z && point.z >= windowApproachZ && insideOpening(point.x, point.y, RADIUS);
  }

  function publishWindowHint() {
    let nearPort = false;
    if (!transit && !state.autoPreview) {
      camera.getWorldDirection(forward);
      const t = (port.z - camera.position.z) / forward.z;
      nearPort = t > 0 && t < 2.6 && insideOpening(
        camera.position.x + forward.x * t, camera.position.y + forward.y * t,
      );
    }
    const next = nearPort ? (cabinMode() ? '按住 W 向前出舱' : '按 R 或向前回舱') : '';
    if (next === windowHint) return;
    windowHint = next;
    emit('navigation:window', next);
  }

  function deckOverlap(point) {
    let depth = 0;
    for (const box of obstacles) {
      if (point.y + RADIUS <= box.min.y || point.y - EYE >= box.max.y) continue;
      depth = Math.max(depth, Math.min(
        point.x - box.min.x + RADIUS, box.max.x + RADIUS - point.x,
        point.z - box.min.z + RADIUS, box.max.z + RADIUS - point.z,
      ));
    }
    return depth;
  }

  function slideAlongDeck(delta) {
    const steps = Math.max(1, Math.ceil(walkingVelocity.length() * delta / .075));
    const step = delta / steps;
    const edgeX = width / 2 - RADIUS;
    const backZ = depth / 2 - RADIUS;
    const frontZ = insideOpening(position.x, position.y, RADIUS)
      ? Math.min(position.z, port.z + .32) : port.z + .32;
    for (let i = 0; i < steps; i++) {
      position.addScaledVector(walkingVelocity, step);
      for (const box of obstacles) {
        if (box.isEmpty() || position.y + RADIUS <= box.min.y || position.y - EYE >= box.max.y) continue;
        const x = position.x - THREE.MathUtils.clamp(position.x, box.min.x, box.max.x);
        const z = position.z - THREE.MathUtils.clamp(position.z, box.min.z, box.max.z);
        const squared = x * x + z * z;
        if (squared >= RADIUS * RADIUS) continue;
        let push;
        if (squared > 1e-10) {
          const length = Math.sqrt(squared);
          probe.set(x / length, 0, z / length);
          push = RADIUS - length;
        } else {
          // A moving drawer can enclose the player between frames.
          const left = position.x - box.min.x, right = box.max.x - position.x;
          const fore = position.z - box.min.z, aft = box.max.z - position.z;
          const nearest = Math.min(left, right, fore, aft);
          if (nearest === left) probe.set(-1, 0, 0);
          else if (nearest === right) probe.set(1, 0, 0);
          else probe.set(0, 0, nearest === fore ? -1 : 1);
          push = Math.min(RADIUS + nearest, .06);
        }
        position.addScaledVector(probe, push + .0002);
        walkingVelocity.addScaledVector(probe, -Math.min(0, walkingVelocity.dot(probe)));
      }
      position.x = THREE.MathUtils.clamp(position.x, -edgeX, edgeX);
      position.z = THREE.MathUtils.clamp(position.z, frontZ, backZ);
      if (position.x * walkingVelocity.x > 0 && Math.abs(position.x) === edgeX) walkingVelocity.x = 0;
      if (position.z === frontZ) walkingVelocity.z = Math.max(0, walkingVelocity.z);
      else if (position.z === backZ) walkingVelocity.z = Math.min(0, walkingVelocity.z);
    }
  }

  function walk(delta) {
    if (restoringHeight) {
      position.y = THREE.MathUtils.damp(position.y, EYE, 6, delta);
      if (Math.abs(position.y - EYE) < .002) {
        position.y = EYE;
        restoringHeight = false;
      }
    }
    motion.set(axis('KeyD', 'ArrowRight', 'KeyA', 'ArrowLeft'), 0, axis('KeyS', 'ArrowDown', 'KeyW', 'ArrowUp'))
      .normalize().applyAxisAngle(UP, orientation.y).multiplyScalar(shifting() ? 4.18 : 2.65);
    walkingVelocity.lerp(motion, 1 - Math.exp(-(motion.lengthSq() > 0 ? 19 : 26) * delta));
    const x = position.x;
    const z = position.z;
    slideAlongDeck(delta);

    if (delta > 0) walker.velocity.set((position.x - x) / delta, 0, (position.z - z) / delta);
    const walking = Math.hypot(position.x - x, position.z - z) > 0.0001;
    if (walking) walkingPhase += delta * (shifting() ? 13 : 10);
    bob = THREE.MathUtils.damp(bob, walking ? Math.sin(walkingPhase) * 0.029 : 0, 14, delta);
    camera.position.copy(position);
    driftPhase += delta;
    driftStrength = THREE.MathUtils.damp(driftStrength, state.zeroGravity ? 1 : 0, 2.4, delta);
    camera.position.y += bob * (1 - driftStrength * .70) + Math.sin(driftPhase * 1.35) * .021 * driftStrength;
    camera.position.x += Math.cos(driftPhase * .91) * .009 * driftStrength;

    const approaching = (keys.has('KeyW') || keys.has('ArrowUp')) && motion.z < -.69 && position.z < port.z + 0.78 &&
      insideOpening(position.x, position.y, RADIUS);
    forwardHold = approaching ? forwardHold + delta : 0;
    if (forwardHold >= 0.24) depart(position.x);
  }

  function refreshBodies() {
    for (const { object, center } of bodies) object.getWorldPosition(center);
  }

  function fly(delta) {
    const lift = Number(keys.has('Space')) - Number(shifting());
    rollSpeed = THREE.MathUtils.damp(rollSpeed, (pressed('KeyQ') - pressed('KeyC')) * 1.35, 7, delta);
    lookGoal.multiply(turn.setFromAxisAngle(forward.set(0, 0, 1), rollSpeed * delta)).normalize();
    camera.quaternion.slerp(lookGoal, 1 - Math.exp(-30 * delta));
    motion.set(axis('KeyD', 'ArrowRight', 'KeyA', 'ArrowLeft'), lift, axis('KeyS', 'ArrowDown', 'KeyW', 'ArrowUp'))
      .normalize().applyQuaternion(camera.quaternion).multiplyScalar(12);
    velocity.lerp(motion, 1 - Math.exp(-2.8 * delta));

    probe.copy(position).addScaledVector(velocity, delta);
    if (velocity.z > 0.25 && position.z < port.z && probe.z >= windowApproachZ &&
        insideOpening(probe.x, probe.y, RADIUS)) {
      returnToCabin(lane(probe.x));
      return;
    }

    for (const axis of flightAxes) {
      probe.copy(position);
      probe[axis] += velocity[axis] * delta;
      if (!inWindowApproach(probe) && flightObstacles.some(box => box.containsPoint(probe))) velocity[axis] = 0;
      else position[axis] = probe[axis];
    }
    for (const { center, radius } of bodies) {
      probe.subVectors(position, center);
      const clearance = radius + RADIUS;
      if (probe.lengthSq() >= clearance * clearance) continue;
      if (probe.lengthSq() < 1e-8) probe.copy(UP);
      probe.normalize();
      position.copy(center).addScaledVector(probe, clearance);
      velocity.addScaledVector(probe, -Math.min(0, velocity.dot(probe)));
    }
    camera.position.copy(position);
  }

  function waypoint(point, target, speed, crossesWindow = false) {
    return { point, target, speed, crossesWindow };
  }

  function advance() {
    const leg = transit.legs.shift();
    if (!leg) {
      transit = null;
      position.copy(camera.position);
      lookGoal.copy(camera.quaternion);
      if (cabinMode()) orientation.setFromQuaternion(camera.quaternion);
      const next = queued;
      queued = null;
      next?.();
      return;
    }
    transit.leg = leg;
    transit.start = camera.position.clone();
    transit.from = camera.quaternion.clone();
    transit.to = aim(leg.point, leg.target);
    transit.elapsed = 0;
    transit.duration = Math.max(0.42, transit.start.distanceTo(leg.point) / leg.speed);
  }

  function begin(legs) {
    velocity.set(0, 0, 0);
    walkingVelocity.set(0, 0, 0);
    restoringHeight = false;
    bob = forwardHold = rollSpeed = 0;
    transit = { legs };
    advance();
  }

  function moveAlongTransit(delta) {
    transit.elapsed += delta;
    const t = Math.min(1, transit.elapsed / transit.duration);
    const blend = t * t * (3 - 2 * t);
    const { leg, start, from, to } = transit;
    camera.position.lerpVectors(start, leg.point, blend);
    camera.quaternion.slerpQuaternions(from, to, blend);
    if (leg.crossesWindow) state.mode = camera.position.z < port.z ? 'IN_SPACE' : 'IN_CABIN';
    if (t === 1) advance();
  }

  // 机位切换和出舱的镜头路径也绕开床体与礼盒，不只检查手动行走。
  function deckRoute(start, end) {
    const ray = new THREE.Ray();
    const volume = new THREE.Box3();
    const hit = new THREE.Vector3();
    const solids = [];
    for (const box of obstacles) {
      if (box.max.y <= 0 || box.min.y >= EYE + RADIUS) continue;
      const clearance = RADIUS - 0.001;
      solids.push(new THREE.Box3(
        new THREE.Vector3(box.min.x - clearance, EYE - 0.1, box.min.z - clearance),
        new THREE.Vector3(box.max.x + clearance, EYE + 0.1, box.max.z + clearance),
      ));
    }
    const open = (a, b) => {
      ray.origin.set(a.x, EYE, a.z);
      ray.direction.set(b.x - a.x, 0, b.z - a.z);
      const length = ray.direction.length();
      if (length < 0.0001) return true;
      ray.direction.multiplyScalar(1 / length);
      return solids.every(bounds => {
        if (bounds.containsPoint(ray.origin)) {
          // Rounded walking contacts can rest inside a route's square clearance.
          const left = a.x - bounds.min.x, right = bounds.max.x - a.x;
          const fore = a.z - bounds.min.z, aft = bounds.max.z - a.z;
          const nearest = Math.min(left, right, fore, aft);
          return (left === nearest && ray.direction.x < 0) || (right === nearest && ray.direction.x > 0) ||
            (fore === nearest && ray.direction.z < 0) || (aft === nearest && ray.direction.z > 0);
        }
        const impact = ray.intersectBox(bounds, hit);
        return !impact || ray.origin.distanceToSquared(impact) >= length * length;
      });
    };
    if (open(start, end)) return [end];
    const points = [start, end];
    for (const bounds of solids) {
      volume.copy(bounds).expandByScalar(0.027);
      for (const x of [volume.min.x, volume.max.x]) {
        for (const z of [volume.min.z, volume.max.z]) {
          if (Math.abs(x) > width / 2 - RADIUS || z < port.z + 0.32 || z > depth / 2 - RADIUS) continue;
          const corner = new THREE.Vector3(x, EYE, z);
          if (deckOverlap(corner) === 0) points.push(corner);
        }
      }
    }
    const distance = points.map((_, i) => i === 0 ? 0 : Infinity);
    const previous = points.map(() => -1);
    const visited = new Set();
    for (let i = 0; i < points.length; i++) {
      let next = -1;
      for (let j = 0; j < points.length; j++) {
        if (!visited.has(j) && distance[j] < (next < 0 ? Infinity : distance[next])) next = j;
      }
      if (next < 0 || next === 1) break;
      visited.add(next);
      for (let j = 1; j < points.length; j++) {
        if (visited.has(j)) continue;
        const length = distance[next] + points[next].distanceTo(points[j]);
        if (length < distance[j] && open(points[next], points[j])) {
          distance[j] = length;
          previous[j] = next;
        }
      }
    }
    if (previous[1] < 0) return null;
    const route = [];
    for (let index = 1; index > 0; index = previous[index]) route.unshift(points[index]);
    return route;
  }

  function cabinLegs(start, leg) {
    const route = deckRoute(start, leg.point);
    return route?.map(point => waypoint(point, leg.target, leg.speed));
  }

  function depart(x = 0) {
    if (transit || !cabinMode()) return;
    refreshBodies();
    x = clearLandingLane(lane(x));
    const muster = new THREE.Vector3(x, EYE, port.z + 0.65);
    const outside = new THREE.Vector3(x, EYE, port.z - 2.3);
    const target = bodies[0]?.center.clone() ?? new THREE.Vector3(x, EYE, port.z - 20);
    const legs = [];
    if (camera.position.z > muster.z + 0.15 || Math.abs(camera.position.x - x) > 0.14) {
      const route = cabinLegs(camera.position, waypoint(muster, outside, 4.1));
      if (!route) return;
      legs.push(...route);
    }
    legs.push(waypoint(outside, target, 4.0, true));
    begin(legs);
  }

  function flightPath(start, end) {
    function clear(a, b) {
      flightRay.origin.copy(a);
      flightRay.direction.subVectors(b, a);
      const length = flightRay.direction.length();
      if (length < .0001) return true;
      flightRay.direction.divideScalar(length);
      for (const box of flightObstacles) {
        if (box.containsPoint(a)) return false;
        const impact = flightRay.intersectBox(box, intersection);
        if (impact && a.distanceToSquared(impact) < length * length) return false;
      }
      sightline.set(a, b);
      return bodies.every(({ center, radius }) =>
        sightline.closestPointToPoint(center, true, probe).distanceTo(center) >= radius + RADIUS - .001);
    }
    if (clear(start, end)) return [end];

    let shortest = null;
    let best = Infinity;
    for (const axis of ['y', 'x', 'z']) {
      for (const sign of [1, -1]) {
        const edge = sign > 0 ? envelope.max[axis] : -envelope.min[axis];
        const near = Math.max(edge, sign * start[axis], sign * end[axis]) + .95;
        const far = Math.max(near, ...bodies.map(({ center, radius }) => sign * center[axis] + radius + 1.5));
        for (const room of [near, far]) {
          const a = start.clone();
          const b = end.clone();
          a[axis] = b[axis] = sign * room;
          if (!clear(start, a) || !clear(a, b) || !clear(b, end)) continue;
          const length = start.distanceTo(a) + a.distanceTo(b) + b.distanceTo(end);
          if (length < best) {
            best = length;
            shortest = [a, b, end];
          }
        }
      }
    }
    return shortest;
  }

  function clearLandingLane(x) {
    const sign = Math.sign(x);
    for (let offset = Math.abs(x); offset > 0; offset -= 0.15) {
      const candidate = offset * sign;
      let blocked = false;
      for (const z of [0.34, 0.71, 1.10]) {
        if (deckOverlap(probe.set(candidate, EYE, port.z + z)) > 0) {
          blocked = true;
          break;
        }
      }
      if (!blocked) return candidate;
    }
    return 0;
  }

  function returnToCabin(x = 0, lastLeg) {
    if (transit) {
      queued = () => returnToCabin(x, lastLeg);
      return;
    }
    if (cabinMode()) {
      const route = lastLeg && cabinLegs(camera.position, lastLeg);
      if (route) begin(route);
      return;
    }
    refreshBodies();
    x = clearLandingLane(x);
    const start = camera.position.clone();
    const outside = new THREE.Vector3(x, EYE, windowApproachExitZ);
    const inside = new THREE.Vector3(x, EYE, port.z + 1.10);
    const lookIn = new THREE.Vector3(0, EYE, 2);
    const points = inWindowApproach(start) ? [] : flightPath(start, outside);
    if (!points) return;
    const legs = points.map((point, i) => waypoint(point, points[i + 1] ?? inside, 15));
    legs.push(waypoint(inside, lookIn, 3.65, true));
    if (lastLeg) legs.push(...(cabinLegs(inside, lastLeg) ?? []));
    begin(legs);
  }

  function selectShot(index) {
    const shot = shots[index];
    const leg = waypoint(new THREE.Vector3(...shot.position), new THREE.Vector3(...shot.target), 3.5);
    returnToCabin(0, leg);
  }

  function setPreviewFade(value) {
    if (previewFade === value) return;
    previewFade = value;
    emit('preview:fade', value);
  }

  function finishPreview() {
    if (!state.autoPreview) return;
    transit = queued = null;
    position.copy(camera.position);
    lookGoal.copy(camera.quaternion);
    orientation.setFromQuaternion(camera.quaternion);
    walkingVelocity.set(0, 0, 0);
    velocity.set(0, 0, 0);
    rollSpeed = bob = forwardHold = driftStrength = 0;
    restoringHeight = cabinMode();
    state.autoPreview = false;
    state.wireframe = previousWireframe;
    setPreviewFade(0);
  }

  function togglePreview() {
    if (!active) return;
    if (state.autoPreview) {
      finishPreview();
      return;
    }
    previousWireframe = state.wireframe;
    state.wireframe = false;
    transit = queued = null;
    keys.clear();
    preview.start();
    state.autoPreview = true;
  }

  function update(delta) {
    walker.velocity.set(0, 0, 0);
    if (!active) return;
    let fov = manualFov(camera.aspect);
    if (transit) moveAlongTransit(delta);
    else if (state.autoPreview) {
      const shot = preview.update(delta);
      fov = shot.fov;
      if (shot.exterior !== undefined) state.mode = shot.exterior ? 'IN_SPACE' : 'IN_CABIN';
      setPreviewFade(shot.fade);
    } else if (cabinMode()) {
      camera.quaternion.slerp(lookGoal, 1 - Math.exp(-30 * delta));
      walk(delta);
    }
    else {
      refreshBodies();
      fly(delta);
    }
    if (Math.abs(camera.fov - fov) > .005) {
      camera.fov = THREE.MathUtils.damp(camera.fov, fov, 11, delta);
      camera.updateProjectionMatrix();
    }
    publishWindowHint();
  }

  on('navigation:board', () => {
    active = true;
  });
  on('navigation:preview', togglePreview);
  on('navigation:return', () => {
    if (!active) return;
    finishPreview();
    returnToCabin();
  });
  on('navigation:sensitivity', value => {
    if (Number.isFinite(value)) sensitivity = THREE.MathUtils.clamp(value, 0.25, 2.5);
  });

  document.addEventListener('keydown', event => {
    if (!active || event.altKey || event.ctrlKey || event.metaKey ||
        event.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
    const code = event.code;
    if (code === 'Space' && event.target.closest?.('button, summary')) return;
    const manualInput = movementKeys.has(code) || code === 'Escape' || code === 'KeyF' ||
      /^(Digit|Numpad)[1-3]$/.test(code);
    if (manualInput) finishPreview();
    if (movementKeys.has(code)) {
      event.preventDefault();
      keys.add(code);
    }
    if (event.repeat) return;
    if (code === 'KeyP') togglePreview();
    if (code === 'KeyF') {
      event.preventDefault();
      if (locked()) document.exitPointerLock();
      else requestPointerLock();
    }
    if (code === 'KeyR') emit('navigation:return');
    if (code === 'KeyN') emit('vinyl:next');
    if (/^(Digit|Numpad)[1-3]$/.test(code)) selectShot(Number(code.at(-1)) - 1);
  });
  document.addEventListener('keyup', event => keys.delete(event.code));
  function endDrag() {
    if (!drag) return;
    const { id, turning } = drag;
    drag = null;
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    if (!turning) return;
    canvas.style.cursor = '';
    emit('navigation:dragging', false);
  }

  window.addEventListener('blur', () => { keys.clear(); endDrag(); });
  document.addEventListener('pointerlockchange', () => {
    keys.clear();
    endDrag();
    if (!locked() && state.autoPreview) finishPreview();
    emit('navigation:lock', locked());
  });
  document.addEventListener('mousemove', event => {
    if (locked()) look(event.movementX, event.movementY);
  });
  canvas.addEventListener('pointerdown', event => {
    if (!active || event.button !== 0) return;
    finishPreview();
    if (locked() || event.pointerType === 'touch' || drag) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, turning: false };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId || locked()) return;
    if (!(event.buttons & 1)) {
      endDrag();
      return;
    }
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!drag.turning) {
      if (Math.hypot(dx, dy) <= pointerDragThreshold) return;
      drag.turning = true;
      canvas.style.cursor = 'grabbing';
      emit('navigation:dragging', true);
    }
    look(dx, dy);
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(eventName, event => { if (drag?.id === event.pointerId) endDrag(); });
  }

  const firstShot = shots[0];
  camera.position.fromArray(firstShot.position);
  camera.quaternion.copy(aim(camera.position, new THREE.Vector3(...firstShot.target)));
  lookGoal.copy(camera.quaternion);
  position.copy(camera.position);
  orientation.setFromQuaternion(camera.quaternion);
  canvas.style.touchAction = 'none';
  return {
    update, walker,
    addCollider(box) {
      obstacles.add(box);
      return () => obstacles.delete(box);
    },
  };
}
