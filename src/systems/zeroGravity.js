import * as THREE from 'three';
import { movableProps, on, state } from '../core/state.js';

const { clamp, damp } = THREE.MathUtils;
const phaseStep = Math.PI * (3 - Math.sqrt(5));

// Nominal world-space lift, vertical bob, horizontal sway, and tilt in radians.
const profiles = {
  'gift-box': [.44, .06, .044, .045],
  gift: [.44, .06, .040, .042],
  kumashi: [.23, .04, .031, .024],
  pillow: [.32, .045, .031, .035],
  ball: [.39, .055, .046, .065],
  ribbon: [.29, .045, .035, .055],
  bell: [.32, .05, .035, .055],
};
const deskProfile = [.33, .045, .034, .045];

export function createZeroGravity({ bounds, obstacles }) {
  const entries = new Map();
  const wallX = bounds.width / 2 - .22;
  const wallZ = bounds.depth / 2 - .21;
  const ceiling = bounds.height - .13;
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const tilt = new THREE.Euler(0, 0, 0, 'YXZ');
  const frame = new THREE.Matrix4();
  let elapsed = 0;
  let nextPhase = 0;

  function track(body) {
    entries.set(body, {
      body,
      anchor: body.initialPosition.clone(),
      orientation: body.initialQuaternion.clone(),
      center: new THREE.Vector3(),
      worldAnchor: new THREE.Vector3(),
      toLocal: body.fixedParent ? new THREE.Matrix4() : null,
      phase: nextPhase,
      floating: false,
    });
    nextPhase += phaseStep;

    // A reveal may finish loading just after G is switched off.
    if (body.kind === 'gift' && body.object.position.distanceToSquared(body.initialPosition) > 1e-8) {
      body.gravityManaged = true;
    }
  }

  function startFloat(entry) {
    const { body, anchor, orientation, center, worldAnchor, toLocal } = entry;
    const { object, halfExtents, radius, centerY, kind } = body;
    // Detached bells can already be falling or rolling when G is pressed.
    if (kind === 'bell' && !body.gravityManaged) {
      anchor.copy(object.position);
      orientation.copy(object.quaternion);
    }

    let [lift, bob, sway, angle] = profiles[kind] ?? deskProfile;
    if (kind === 'gift') lift = clamp(.54 - .26 * (halfExtents?.y ?? radius), .35, .46);
    worldAnchor.copy(anchor);
    center.set(0, centerY, 0).applyQuaternion(orientation).add(anchor);
    frame.makeRotationFromQuaternion(orientation);
    if (toLocal && object.parent) {
      object.parent.updateWorldMatrix(true, false);
      const parent = object.parent.matrixWorld;
      worldAnchor.applyMatrix4(parent);
      center.applyMatrix4(parent);
      frame.premultiply(parent);
      toLocal.copy(parent).invert();
    }

    const m = frame.elements;
    const padding = halfExtents ? radius * angle * 2 : 0;
    const ex = halfExtents ? Math.abs(m[0]) * halfExtents.x + Math.abs(m[4]) * halfExtents.y +
      Math.abs(m[8]) * halfExtents.z + padding : radius;
    const ey = halfExtents ? Math.abs(m[1]) * halfExtents.x + Math.abs(m[5]) * halfExtents.y +
      Math.abs(m[9]) * halfExtents.z + padding : radius;
    const ez = halfExtents ? Math.abs(m[2]) * halfExtents.x + Math.abs(m[6]) * halfExtents.y +
      Math.abs(m[10]) * halfExtents.z + padding : radius;
    const left = center.x - ex, right = center.x + ex;
    const front = center.z - ez, back = center.z + ez;
    const bottom = center.y - ey, top = center.y + ey;
    let swayX = Math.max(0, Math.min(sway, wallX - right, wallX + left));
    let swayZ = Math.max(0, Math.min(sway, wallZ - back, wallZ + front));
    let headroom = ceiling - top;

    // Limit the swept volume near fixtures. A prop resting on or against
    // a fixture retains its anchor even when their coarse boxes overlap.
    for (const box of obstacles) {
      if (box.isEmpty() || box.max.y <= bottom || box.min.y >= top + lift + bob) continue;
      const overlapsX = box.max.x > left - swayX && box.min.x < right + swayX;
      const overlapsZ = box.max.z > front - swayZ && box.min.z < back + swayZ;
      if (!overlapsX || !overlapsZ) continue;
      if (box.min.y >= top) {
        headroom = Math.min(headroom, box.min.y - top - .015);
      } else {
        if (box.min.x >= right) swayX = Math.min(swayX, box.min.x - right);
        if (box.max.x <= left) swayX = Math.min(swayX, left - box.max.x);
        if (box.min.z >= back) swayZ = Math.min(swayZ, box.min.z - back);
        if (box.max.z <= front) swayZ = Math.min(swayZ, front - box.max.z);
      }
    }

    headroom = Math.max(0, headroom);
    bob = Math.min(bob, headroom * .35);
    entry.lift = Math.min(lift, headroom - bob);
    entry.bob = bob;
    entry.swayX = swayX;
    entry.swayZ = swayZ;
    entry.angle = angle;
    entry.floating = true;
    body.gravityManaged = true;
    body.velocity.set(0, 0, 0);
    body.angularVelocity.set(0, 0, 0);
  }

  function float(entry, positionEase, rotationEase) {
    const { body, phase, lift, bob, swayX, swayZ, angle, worldAnchor, orientation, toLocal } = entry;
    // Anchored sine targets and damped lift follow artemis-original/src/gifts.js.
    position.copy(worldAnchor);
    position.x += swayX * Math.sin(elapsed * .69 + phase);
    position.y += lift + bob * Math.sin(elapsed * 1.14 + phase);
    position.z += swayZ * Math.sin(elapsed * .81 + phase + 1.7);
    if (toLocal) position.applyMatrix4(toLocal);
    body.object.position.lerp(position, positionEase);

    tilt.set(angle * Math.sin(elapsed * .91 + phase), angle * 1.6 * Math.sin(elapsed * .57 + phase),
      angle * .82 * Math.cos(elapsed * .86 + phase));
    rotation.setFromEuler(tilt).premultiply(orientation);
    body.object.quaternion.slerp(rotation, rotationEase);
  }

  function settle(entry, positionEase, rotationEase) {
    const { body, anchor, orientation } = entry;
    const { object } = body;
    entry.floating = false;
    object.position.lerp(anchor, positionEase);
    object.quaternion.slerp(orientation, rotationEase);
    if (object.position.distanceToSquared(anchor) > 1e-7 || object.quaternion.angleTo(orientation) > .001) return;
    object.position.copy(anchor);
    object.quaternion.copy(orientation);
    body.gravityManaged = false;
  }

  for (const body of movableProps) track(body);
  on('props:registered', track);
  on('props:unregistered', body => entries.delete(body));

  return {
    update(delta) {
      if (delta <= 0) return;
      elapsed += delta;
      const positionEase = damp(0, 1, 4.1, delta);
      const rotationEase = damp(0, 1, 4.8, delta);
      const enabled = state.zeroGravity;
      for (const entry of entries.values()) {
        const { body } = entry;
        if (enabled) {
          if (!body.object.visible) continue;
          if (!entry.floating) startFloat(entry);
          float(entry, positionEase, rotationEase);
        } else if (body.gravityManaged) settle(entry, positionEase, rotationEase);
      }
    },
  };
}

