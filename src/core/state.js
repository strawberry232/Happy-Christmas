const listeners = new Map();
const movableByObject = new WeakMap();

export const movableProps = [];

export function on(event, callback) {
  let subscribers = listeners.get(event);
  if (!subscribers) {
    subscribers = new Set();
    listeners.set(event, subscribers);
  }
  subscribers.add(callback);
  return () => {
    subscribers.delete(callback);
    if (subscribers.size === 0 && listeners.get(event) === subscribers) {
      listeners.delete(event);
    }
  };
}

export function emit(event, payload) {
  for (const callback of [...(listeners.get(event) ?? [])]) {
    callback(payload);
  }
}

export function registerMovableProp(object, {
  kind, radius, centerY = 0, halfExtents, initialPosition = object.position, fixedParent = false,
}) {
  const existing = movableByObject.get(object);
  if (existing) return existing;

  // 位姿在父级空间保存，固定父级下的道具由失重系统转换到舱室空间。
  const record = {
    object, kind, radius, centerY, fixedParent,
    halfExtents: halfExtents ? object.position.clone().fromArray(halfExtents) : undefined,
    initialPosition: initialPosition.clone(),
    gravityManaged: false,
    initialQuaternion: object.quaternion.clone(),
    velocity: object.position.clone().set(0, 0, 0),
    angularVelocity: object.position.clone().set(0, 0, 0),
  };
  movableByObject.set(object, record);
  movableProps.push(record);
  emit('props:registered', record);
  return record;
}

export function unregisterMovableProp(object) {
  const record = movableByObject.get(object);
  if (!record) return false;
  movableByObject.delete(object);
  const index = movableProps.indexOf(record);
  if (index >= 0) movableProps.splice(index, 1);
  emit('props:unregistered', record);
  return true;
}

const allowed = {
  mode: new Set(['IN_CABIN', 'IN_SPACE']),
  lightingPreset: new Set(['AMBER', 'PARTY', 'DEEP_BLUE']),
  quality: new Set(['HIGH', 'LOW']),
};

const values = {
  mode: 'IN_CABIN',
  autoPreview: false,
  zeroGravity: false,
  wireframe: false,
  lightingPreset: 'AMBER',
  quality: 'HIGH',
  deckReflection: true,
  hudHidden: false,
  audioMuted: false,
  audioLevel: 0,
};

export const state = Object.seal(Object.defineProperties({}, Object.fromEntries(
  Object.keys(values).map(key => [key, {
    enumerable: true,
    get: () => values[key],
    set(next) {
      if (allowed[key] && !allowed[key].has(next)) {
        throw new RangeError(`Unknown ${key}: ${next}`);
      }
      if (typeof next !== typeof values[key] || (key === 'audioLevel' && !Number.isFinite(next))) {
        throw new TypeError(`Invalid ${key}`);
      }
      if (key === 'audioLevel') next = Math.max(0, Math.min(1, next));
      if (values[key] === next) return;
      values[key] = next;
      emit(key, next);
    },
  }]),
)));
