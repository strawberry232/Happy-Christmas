import * as THREE from 'three';
import { SplatMesh } from '@sparkjsdev/spark';
import { emit, registerMovableProp, state, unregisterMovableProp } from '../core/state.js';
import { freezeTransform } from '../core/staticTransform.js';
import { giftFillSettings, loadGiftAsset, makeProceduralGift } from './giftModels.js';
import { createGiftBursts } from './giftBurst.js';

const maxActiveEffects = 2;

export function createSplatEffects(bounds, environment, camera, lighting) {
  const group = new THREE.Group();
  group.name = 'Gaussian holiday effects';
  const activeEffects = new Set();
  const giftBursts = createGiftBursts();
  const ballBursts = Array.from({ length: maxActiveEffects }, (_, index) => giftBursts.createBall(2891 + index * 317));
  group.add(...ballBursts.map(effect => effect.mesh));
  const revealMin = new THREE.Vector3(-bounds.width / 2 + .68, .044, -bounds.depth / 2 + .68);
  const revealMax = new THREE.Vector3(bounds.width / 2 - .68, bounds.height - .96, bounds.depth / 2 - .68);
  const gifts = new Set();
  const hitGeometry = new THREE.BoxGeometry(.58, .51, .50);
  const hitMaterial = new THREE.MeshBasicMaterial({ visible: false });

  function stop(effect) {
    if (activeEffects.delete(effect)) effect.stop();
  }

  function activate(effect) {
    if (activeEffects.size >= maxActiveEffects) stop(activeEffects.values().next().value);
    activeEffects.add(effect);
  }

  function createGiftReveal(config, anchor, shell) {
    const root = new THREE.Group();
    root.name = 'Revealed ' + config.id;
    root.position.copy(anchor);
    root.visible = false;
    const display = new THREE.Group();
    const target = new THREE.Mesh(hitGeometry, hitMaterial);
    target.position.set(0, .252, 0);
    display.add(target);
    root.add(display);
    const shadow = giftBursts.createContactShadow();
    shadow.visible = false;
    const burst = giftBursts.create(shell);
    group.add(root, shadow, burst.mesh);

    const fillSettings = config.mode === 'glb' ? giftFillSettings(config) : null;
    const fill = fillSettings && lighting.add(fillSettings);

    let active = false;
    let visibleAt = -1;
    let age = 0;
    let hop = 1;
    let lastTap = -10;
    let facingYaw = 0;
    let revealLift = 0;
    let asset = config.mode === 'procedural' ? makeProceduralGift(config.id, false) : undefined;
    let loading;
    let disposed = false;

    function prepareAsset() {
      if (asset) return Promise.resolve(asset);
      loading ??= loadGiftAsset(config, {
        environment, fillLight: false, environmentIntensity: config.environmentIntensity ?? .75,
      }).catch(() => makeProceduralGift(config.id, false)).then(result => {
        if (disposed) result.dispose();
        else {
          asset = result;
          lighting.apply(result.node);
          if (result.bounds) result.node.traverse(freezeTransform);
        }
        return asset;
      });
      return loading;
    }

    function open(origin, orientation) {
      active = true;
      age = 0;
      visibleAt = -1;
      hop = 1;
      lastTap = -10;
      facingYaw = 0;
      root.position.copy(origin);
      root.position.y -= shell.halfSize.y - .05;
      root.position.clamp(revealMin, revealMax);
      if (state.zeroGravity) {
        root.position.x = anchor.x;
        root.position.z = anchor.z;
      }
      root.quaternion.identity();
      root.visible = true;
      display.position.set(0, .025, 0);
      display.rotation.set(0, 0, 0);
      display.scale.setScalar(1);
      target.position.set(0, .252, 0);
      target.scale.setScalar(1);
      activate(burst);
      burst.start(origin, orientation, state.zeroGravity, state.quality === 'HIGH');
      void prepareAsset();
    }

    function close() {
      if (!active) return;
      active = false;
      visibleAt = -1;
      stop(burst);
      root.visible = false;
      shadow.visible = false;
      unregisterMovableProp(root);
      if (fill) fill.intensity = 0;
      asset?.node.removeFromParent();
      emit('gift:repack', config.id);
    }

    function tap() {
      if (visibleAt < 0) return;
      if (age - lastTap < 1.2) close();
      else {
        lastTap = age;
        if (!state.zeroGravity) hop = 0;
      }
    }

    function placeFill(brightness) {
      if (!fill || !asset.bounds) return;
      display.localToWorld(fill.position.copy(fillSettings.position));
      fill.intensity = fillSettings.intensity * brightness;
    }

    function update(delta) {
      if (!active) return;
      age += delta;
      if (visibleAt < 0) {
        if (age < .18 || !asset) return;
        visibleAt = age;
        revealLift = state.zeroGravity ? 0 : .14;
        display.add(asset.node);
        const volume = { kind: 'gift', radius: .43, centerY: .40, halfExtents: [.32, .41, .34], initialPosition: anchor };
        if (asset.bounds) {
          const size = asset.bounds.getSize(new THREE.Vector3());
          asset.bounds.getCenter(target.position);
          target.scale.set((size.x + .05) / .58, (size.y + .05) / .51, (size.z + .05) / .50);
          const base = Math.min(asset.bounds.min.y, 0) - .025;
          const top = asset.bounds.max.y + .19;
          volume.centerY = (top + base) / 2;
          let halfWidth = size.x / 2;
          let halfDepth = size.z / 2;
          if (config.frontYaw !== undefined) {
            const heading = Math.atan2(camera.position.x - root.position.x, camera.position.z - root.position.z);
            facingYaw = heading - config.frontYaw - (config.rotationY ?? 0);
            halfWidth = halfDepth = Math.hypot(halfWidth, halfDepth);
          }
          volume.halfExtents = [halfWidth + .055, (top - base) / 2, halfDepth + .055];
          volume.radius = Math.hypot(...volume.halfExtents);
        }
        registerMovableProp(root, volume);
        emit('gift:reveal', config);
      }

      const progress = Math.min((age - visibleAt) / .48, 1);
      const arrival = 1 - (1 - progress) ** 3;
      hop = Math.min(hop + Math.min(delta, .15) / .66, 1);
      const jump = hop < 1 ? .16 * Math.sin(hop * Math.PI) : 0;
      const lift = Math.sin(Math.PI * progress) * revealLift;
      display.position.y = .025 + lift + jump;
      display.scale.setScalar(.40 + .60 * arrival);
      display.rotation.set(-.14 * (1 - arrival) + jump * .75, facingYaw,
        .12 * (1 - arrival) - jump * .5);
      if (asset.node instanceof SplatMesh) asset.node.opacity = .22 + .78 * arrival;
      if (group.visible) placeFill(arrival);

      const feet = (asset.bounds?.min.y ?? 0) * display.scale.y;
      const height = Math.max(0, root.position.y + display.position.y + feet);
      shadow.visible = height < 1.30;
      if (shadow.visible) {
        shadow.position.set(root.position.x, .007, root.position.z);
        shadow.scale.set(.73 + height * .24, .62 + height * .22, 1);
        shadow.material.opacity = arrival * .65 * Math.exp(-height * 2.8);
      }
    }

    const reveal = {
      root, target, open, close, tap, update, burst,
      preload: () => config.mode === 'splat' ? Promise.resolve() : prepareAsset(),
      get proceduralSplat() { return config.mode === 'procedural' ? asset.node : undefined; },
      get hasSplats() { return visibleAt >= 0 && asset.node instanceof SplatMesh; },
      get active() { return active; },
      get ready() { return visibleAt >= 0; },
      dispose() {
        disposed = true;
        close();
        asset?.dispose();
        burst.dispose();
        shadow.material.dispose();
      },
    };
    gifts.add(reveal);
    return reveal;
  }

  return {
    group,
    createGiftReveal,
    async preload({ warmMeshes, warmSplats }) {
      const bursts = [...ballBursts, ...Array.from(gifts, gift => gift.burst)];
      const splats = bursts.map(burst => burst.splat);
      const generators = bursts.map(burst => burst.splatReady);
      const jobs = bursts.map(burst => warmMeshes(burst.mesh));
      for (const gift of gifts) {
        if (gift.proceduralSplat) splats.push(gift.proceduralSplat);
        jobs.push(gift.preload().then(asset => asset && warmMeshes(asset.node)));
      }
      await Promise.all([Promise.all(generators).then(() => warmSplats(splats)), ...jobs]);
    },
    burstBall(origin, color) {
      const burst = ballBursts.find(effect => !activeEffects.has(effect)) ?? activeEffects.values().next().value;
      activate(burst);
      burst.start(origin, color, state.zeroGravity, state.quality === 'HIGH');
    },
    get hasSplats() {
      if (!group.visible) return false;
      for (const effect of activeEffects) if (effect.hasSplats) return true;
      for (const gift of gifts) if (gift.hasSplats) return true;
      return false;
    },
    update(elapsed) {
      const delta = Math.min(elapsed, .05);
      const high = state.quality === 'HIGH';
      for (const effect of activeEffects) {
        if (!effect.update(delta, high)) stop(effect);
      }
      for (const gift of gifts) gift.update(delta);
      lighting.update(group.visible);
    },
    dispose() {
      for (const gift of gifts) gift.dispose();
      gifts.clear();
      for (const effect of activeEffects) stop(effect);
      for (const burst of ballBursts) burst.dispose();
      hitGeometry.dispose();
      hitMaterial.dispose();
      giftBursts.dispose();
      group.clear();
      group.removeFromParent();
    },
  };
}

