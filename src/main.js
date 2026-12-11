import * as THREE from 'three';
import { createAudio } from './core/audio.js';
import { createEngine } from './core/engine.js';
import { state } from './core/state.js';
import { freezeTransform } from './core/staticTransform.js';
import { createChristmasTree } from './props/christmasTree.js';
import { createDeckRibbons } from './props/deckRibbons.js';
import { createFurniture } from './props/furniture.js';
import { createToys } from './props/toys.js';
import { createVinylCorner } from './props/vinylPlayer.js';
import { createGiftLighting } from './splats/giftLighting.js';
import { createSplatEffects } from './splats/splatEffects.js';
import { manualFov } from './systems/autoPreview.js';
import { createController } from './systems/controller.js';
import { createInteraction } from './systems/interaction.js';
import { createZeroGravity } from './systems/zeroGravity.js';
import { createHud } from './ui/hud.js';
import { CABIN_SIZE, createCabin } from './world/cabin.js';
import { createSpace } from './world/space.js';

const desktopFov = 57;
const canvas = document.querySelector('#viewport');
const scene = new THREE.Scene();
freezeTransform(scene);
const camera = new THREE.PerspectiveCamera(desktopFov, 1, 0.06, 600);

const engine = createEngine(canvas, scene, camera);
const giftLighting = createGiftLighting(camera);
const cabin = createCabin(scene, giftLighting.apply);
const space = createSpace(scene);
const furniture = createFurniture(scene.environment, giftLighting.apply);
const christmasTree = createChristmasTree(camera);
const audio = createAudio();
const vinyl = createVinylCorner(audio);
const obstacles = [...furniture.colliders, christmasTree.collider, ...vinyl.colliders];
let giftPreload;
let giftsWarmed = false;
const controller = createController({
  canvas, camera, bounds: CABIN_SIZE, windowOpening: cabin.windowOpening,
  collisionBoxes: [...cabin.collisionBoxes, ...obstacles], flightBodies: space.flightBodies,
  flightColliders: cabin.flightColliders,
  previewActions: {
    reset() {
      toys.resetGifts();
      preloadGifts();
    },
    gift(id) {
      if (!giftsWarmed) return false;
      toys.openGift(id);
    },
    blanket: furniture.revealBedCard,
    stocking: furniture.shakeStocking,
  },
});
const effects = createSplatEffects(CABIN_SIZE, scene.environment, camera, giftLighting);
const toys = createToys({ walker: controller.walker, bounds: CABIN_SIZE, obstacles, effects });
const ribbons = createDeckRibbons(CABIN_SIZE);
const zeroGravity = createZeroGravity({ bounds: CABIN_SIZE, obstacles: [...obstacles] });
obstacles.push(...toys.colliders);
for (const collider of toys.colliders) controller.addCollider(collider);

const interiorProps = [furniture.group, christmasTree.group, toys.group, vinyl.group, effects.group, ribbons.group];
scene.add(...interiorProps);
for (const props of interiorProps) freezeTransform(props);
giftLighting.apply(scene);

const port = cabin.windowOpening;
const portBounds = new THREE.Box3(
  new THREE.Vector3(-port.width / 2, port.y - port.height / 2, port.z - .34),
  new THREE.Vector3(port.width / 2, port.y + port.height / 2, port.z + .29),
);
const viewProjection = new THREE.Matrix4();
const viewFrustum = new THREE.Frustum();

function canSeeCabin() {
  if (state.mode === 'IN_CABIN') return true;
  if (state.wireframe || camera.position.z >= port.z) return false;
  camera.updateMatrixWorld();
  viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  return viewFrustum.setFromProjectionMatrix(viewProjection).intersectsBox(portBounds);
}

function syncInterior(delta) {
  const visible = canSeeCabin();
  cabin.syncView(delta, camera.position, visible);
  for (const props of interiorProps) props.visible = visible;
  engine.setShadowCastersVisible(visible);
}
syncInterior(0);
const interaction = createInteraction({
  canvas, camera,
  interactableTargets: [
    ...cabin.interactableTargets, ...furniture.interactableTargets, ...christmasTree.interactableTargets,
    ...toys.interactableTargets, ...vinyl.interactableTargets,
  ],
});
const hud = createHud({ captureScreenshot: engine.captureScreenshot });

function fitCamera() {
  if (state.autoPreview) return;
  const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
  camera.fov = manualFov(aspect);
  camera.updateProjectionMatrix();
}

fitCamera();
window.addEventListener('resize', fitCamera);

let previousTime;
engine.renderer.setAnimationLoop((time) => {
  const elapsed = (time - (previousTime ?? time)) / 1000;
  const delta = Math.min(elapsed, 0.05);
  previousTime = time;
  cabin.update(delta);
  space.update(delta);
  furniture.update(delta);
  audio.update(delta);
  christmasTree.update(delta);
  vinyl.update(delta);
  controller.update(delta);
  syncInterior(delta);
  toys.update(delta, elapsed);
  effects.update(elapsed);
  zeroGravity.update(delta);
  furniture.syncKumashi();
  ribbons.sync();
  interaction.update(time);
  const splatsVisible = effects.hasSplats;
  if (engine.spark.visible !== splatsVisible) {
    engine.spark.visible = splatsVisible;
    if (!splatsVisible) engine.spark.clearSplats();
  }
  hud.update(time, engine.render(delta));
});

function preloadGifts() {
  giftPreload ??= effects.preload(engine)
    .catch(error => console.warn('礼盒预热失败', error))
    .finally(() => { giftsWarmed = true; });
}
if ('requestIdleCallback' in window) window.requestIdleCallback(preloadGifts, { timeout: 420 });
else window.setTimeout(preloadGifts, 0);
