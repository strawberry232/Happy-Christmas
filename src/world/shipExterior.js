import * as THREE from 'three';
import { state } from '../core/state.js';
import { freezeTransform } from '../core/staticTransform.js';
import { deckReflectionLayer } from './deckReflection.js';
import { coolEdge, exhaustMaterial } from './shipExteriorArt.js';

// The measured GLB opening is 0.17196 × 0.08185 model units. At this scale
// its rounded perimeter clears the cabin aperture and overlaps its outer frame.
const scale = 36;
const opening = new THREE.Vector3(.220, .27106975, .00644385);
const shellRecess = .59;
const shipYaw = -Math.PI / 2;

function createFlightColliders(toWorld) {
  // Boxes follow the hull stations, then cover the raised decks, sail and mast.
  // Coordinates here use the original GLB axes and include the surface extrema.
  return [
    [[-.139, .017, -.478], [.139, .555, -.380]],
    [[-.189, .017, -.380], [.186, .541, -.280]],
    [[-.225, .003, -.280], [.224, .496, -.150]],
    [[-.233, -.003, -.150], [.232, .478, .150]],
    [[-.220, .000, .150], [.219, .491, .270]],
    [[-.173, .039, .270], [.172, .544, .380]],
    [[-.120, .237, .380], [.118, .564, .495]],
    [[-.211, .434, -.166], [.209, .805, .096]],
    [[-.020, .799, -.089], [.070, .893, .029]],
  ].map(([min, max]) => new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max))
    .applyMatrix4(toWorld));
}

export function createShipExterior(scene, window, applyGiftLighting) {
  const root = new THREE.Group();
  root.name = 'Sunny exterior';
  const ship = new THREE.Group();
  ship.name = 'Sunny window alignment';
  ship.rotation.y = shipYaw;
  ship.scale.setScalar(scale);
  ship.position.set(opening.z * scale, window.y - opening.y * scale,
    window.z - shellRecess + opening.x * scale);
  root.add(ship);
  scene.add(root);

  // A -90° yaw sends bow +Z to -X. Reflect the asset across its local X
  // axis so its port faces world -Z without changing the yaw or cabin.
  const mirrored = new THREE.Group();
  mirrored.scale.x = -1;
  ship.add(mirrored);
  const solid = new THREE.Group();
  solid.name = 'Sunny GLB plating';
  const drawing = new THREE.Group();
  drawing.name = 'Sunny engineering wireframe';
  mirrored.add(solid, drawing);
  mirrored.updateWorldMatrix(true, false);
  const flightColliders = createFlightColliders(mirrored.matrixWorld);

  // Keep the existing lighting direction in world space.
  const lights = new THREE.Group();
  const sun = new THREE.DirectionalLight(0xe2ecff, 2.7);
  const fill = new THREE.DirectionalLight(0xffd2a1, 1.49);
  sun.position.set(-8, 12, -13);
  fill.position.set(7, 5, 12);
  lights.add(sun, fill);
  root.add(lights);

  // The nozzle lip is tilted down by about 11° in the asset.
  const nozzle = new THREE.Vector3(-.0008, .2555, -.455);
  const exhaustAxis = new THREE.Vector3(0, -.196, -1).normalize();
  const propulsion = new THREE.Group();
  propulsion.name = 'Coup de Burst exhaust';
  const exhaust = [[exhaustMaterial(true), .028, .071], [exhaustMaterial(false), .019, .056]];
  const plume = new THREE.SphereGeometry(1, 24, 14);
  const forward = new THREE.Vector3(0, 0, 1);
  for (const [material, radius, length] of exhaust) {
    const flame = new THREE.Mesh(plume, material);
    flame.quaternion.setFromUnitVectors(forward, exhaustAxis);
    flame.position.copy(nozzle).addScaledVector(exhaustAxis, length - .012);
    flame.scale.set(radius, radius, length);
    propulsion.add(flame);
  }
  root.traverse(freezeTransform);
  propulsion.traverse(freezeTransform);
  root.visible = false;

  const wire = new THREE.LineBasicMaterial({ color: 0xefbf80, transparent: true, opacity: .72 });
  void import('three/addons/loaders/GLTFLoader.js').then(async ({ GLTFLoader }) => {
    const { scene: model } = await new GLTFLoader().loadAsync('/models/sunny.glb');
    model.name = 'Sunny GLB';
    solid.add(model, propulsion);
    model.updateMatrixWorld(true);
    const modelInverse = mirrored.matrixWorld.clone().invert();
    model.traverse(mesh => {
      if (!mesh.isMesh) return;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.layers.disable(deckReflectionLayer);
      for (const material of [].concat(mesh.material)) {
        if (!material.isMeshStandardMaterial) continue;
        material.envMap = scene.environment;
        material.envMapIntensity = .53;
        material.onBeforeCompile = coolEdge;
      }
      const lines = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 16), wire);
      lines.applyMatrix4(new THREE.Matrix4().multiplyMatrices(modelInverse, mesh.matrixWorld));
      freezeTransform(lines);
      drawing.add(lines);
    });
    model.traverse(freezeTransform);
    applyGiftLighting(model);
  }).catch(error => console.error('万里阳光号模型加载失败', error));

  return {
    flightColliders,
    update(delta, { x, y, z }) {
      const exterior = state.mode === 'IN_SPACE';
      const nearWindow = z <= window.z + 1.05 && Math.abs(x) <= window.width / 2 + .45 &&
        Math.abs(y - window.y) <= window.height / 2 + .35;
      root.visible = exterior || nearWindow;
      solid.visible = !exterior || !state.wireframe;
      drawing.visible = exterior && state.wireframe;
      // Directional lights affect the whole scene, including the cabin.
      lights.visible = exterior && !state.wireframe;
      propulsion.visible = exterior;
      if (!root.visible || !solid.visible) return;
      for (const [material] of exhaust) material.uniforms.time.value += delta;
    },
  };
}

