import * as THREE from 'three';
import { PackedSplats, SplatMesh } from '@sparkjsdev/spark';

const up = new THREE.Vector3(0, 1, 0);
const identity = new THREE.Quaternion();
const encoding = { rgbMax: 1.35 };

function seededRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const figures = {
  'gift-1': (ball, bar) => {
    ball(0xe8f1f4, 740, [0, .125, 0], [.114, .121, .105]);
    ball(0xf5f7f1, 620, [0, .295, 0], [.088, .086, .08]);
    ball(0xb52e3e, 250, [0, .223, 0], [.091, .022, .088]);
    bar(0xc23949, 105, [.06, .226, .072], [.09, .151, .093], .017);
    ball(0x342f3c, 210, [0, .364, 0], [.102, .015, .089]);
    ball(0x302837, 225, [0, .406, -.006], [.067, .046, .061]);
    ball(0xce5660, 120, [0, .388, -.005], [.071, .013, .064]);
    bar(0xf7a14f, 96, [0, .286, .065], [0, .277, .131], .018);
    for (const sign of [-1, 1]) {
      ball(0x352936, 55, [sign * .031, .321, .072], [.012, .014, .009]);
      bar(0x7e493a, 98, [sign * .084, .162, 0], [sign * .177, .248, .012], .012);
      bar(0x9b6350, 46, [sign * .145, .218, .008], [sign * .154, .269, .009], .009);
    }
    for (const y of [.10, .156]) ball(0x283245, 45, [0, y, .101], [.014, .014, .011]);
  },
  'gift-2': (ball, bar) => {
    ball(0xdccaba, 650, [0, .208, 0], [.102, .112, .071]);
    ball(0x9daab9, 260, [0, .221, -.065], [.097, .101, .037]);
    ball(0xf1e7d8, 750, [0, .366, 0], [.118, .109, .105]);
    ball(0xccaf83, 290, [0, .367, .071], [.093, .073, .046]);
    ball(0x233c53, 430, [0, .371, .092], [.084, .061, .038]);
    bar(0x91b6c8, 100, [-.054, .395, .12], [.022, .41, .128], .011);
    ball(0xc27f50, 140, [0, .216, .067], [.052, .036, .020]);
    for (const sign of [-1, 1]) {
      bar(0xf3e3ce, 190, [sign * .087, .240, 0], [sign * .146, .143, .015], .036);
      ball(0xa68267, 95, [sign * .145, .141, .023], [.032, .033, .03]);
      bar(0xe6d7c4, 200, [sign * .044, .163, 0], [sign * .062, .042, .006], .04);
      ball(0xa4948f, 130, [sign * .064, .04, .027], [.049, .031, .065]);
      ball(0xb49973, 107, [sign * .107, .369, 0], [.024, .034, .041]);
    }
    ball(0x6ee4ef, 48, [-.02, .222, .089], [.011, .01, .008]);
    ball(0xfb865a, 48, [.019, .218, .089], [.009, .009, .008]);
  },
  'gift-3': (ball, bar) => {
    ball(0x44789e, 835, [0, .160, 0], [.118, .141, .105]);
    ball(0xe6ebdf, 480, [0, .149, .062], [.081, .108, .063]);
    ball(0x4d8ab3, 580, [0, .324, 0], [.099, .094, .091]);
    ball(0xd4743d, 145, [0, .301, .101], [.039, .021, .040]);
    for (const sign of [-1, 1]) {
      ball(0xeef2e9, 135, [sign * .039, .339, .071], [.043, .043, .026]);
      ball(0x1e2c3d, 65, [sign * .034, .349, .098], [.014, .017, .009]);
      bar(0x2e577b, 200, [sign * .092, .199, -.006], [sign * .156, .09, -.007], .026);
      ball(0xf0a759, 135, [sign * .062, .032, .061], [.047, .026, .061]);
    }
    ball(0x8fb7d1, 300, [0, .394, -.011], [.09, .044, .079]);
    ball(0xeee7dc, 135, [0, .445, -.011], [.032, .034, .031]);
    ball(0x38648f, 200, [0, .38, -.005], [.102, .014, .090]);
  },
  'gift-4': (ball, bar) => {
    ball(0xbd785b, 330, [0, .065, 0], [.088, .057, .085]);
    ball(0xe0a47a, 140, [0, .091, 0], [.095, .016, .087]);
    for (let tier = 0; tier < 4; tier++) {
      const radius = .141 - .027 * tier;
      const y = .156 + tier * .071;
      ball(0x365e52, 285, [0, y + .026, 0], [radius * .79, .069, radius * .77]);
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4 + tier * .49;
        const x = Math.cos(angle), z = Math.sin(angle);
        bar(i % 2 ? 0x4c8067 : 0x72a281, 48,
          [x * radius * .25, y + .025, z * radius * .25],
          [x * radius, y - .019, z * radius], .025 - tier * .003);
        if ((i + tier) % 3 === 0) {
          ball(i % 2 ? 0xe9b15e : 0xc94c4f, 55, [x * radius, y, z * radius], [.018, .019, .017]);
        }
      }
    }
    for (let i = 0; i < 5; i++) {
      const angle = Math.PI / 2 + i * Math.PI * 2 / 5;
      bar(0xffd684, 88, [0, .428, 0], [.046 * Math.cos(angle), .428 + .046 * Math.sin(angle), 0], .013);
    }
  },
  'gift-5': (ball, bar) => {
    ball(0xbb754b, 710, [0, .201, 0], [.108, .106, .048]);
    ball(0xd18c59, 645, [0, .356, 0], [.093, .092, .046]);
    for (const sign of [-1, 1]) {
      bar(0xc68555, 240, [sign * .068, .226, 0], [sign * .155, .269, 0], .038);
      bar(0xc17a50, 220, [sign * .051, .141, 0], [sign * .099, .053, 0], .043);
      bar(0xffe6c0, 73, [sign * .116, .247, .032], [sign * .134, .28, .032], .009);
      bar(0xffe6c0, 73, [sign * .067, .062, .037], [sign * .106, .083, .037], .009);
      ball(0x493133, 60, [sign * .033, .375, .038], [.014, .016, .011]);
      bar(0xc53a51, 105, [0, .26, .048], [sign * .035, .276, .051], .018);
      bar(0xf8e0b6, 60, [0, .329, .046], [sign * .035, .348, .036], .009);
    }
    for (const y of [.151, .196]) ball(0x587a5b, 65, [0, y, .046], [.018, .018, .012]);
  },
};

export function makeProceduralGift(id, high) {
  const packed = new PackedSplats({ splatEncoding: encoding });
  const rng = seededRandom(742 + Number(id.slice(-1)));
  const center = new THREE.Vector3();
  const scales = new THREE.Vector3();
  const ink = new THREE.Color();
  const tint = new THREE.Color();
  const direction = new THREE.Vector3();
  const rotation = new THREE.Quaternion();

  function ellipsoid(hex, samples, origin, radii, orientation = identity) {
    const count = Math.round(samples * (high ? 1 : .49));
    ink.setHex(hex, THREE.LinearSRGBColorSpace);
    for (let i = 0; i < count; i++) {
      const y = 1 - (2 * i + 1) / count;
      const radial = Math.sqrt(1 - y * y);
      const angle = i * 2.399963 + rng() * .18;
      const x = radial * Math.cos(angle);
      const z = radial * Math.sin(angle);
      const loft = .88 + rng() * .17;
      center.set(x * radii[0], y * radii[1], z * radii[2]).multiplyScalar(loft).applyQuaternion(orientation);
      center.x += origin[0];
      center.y += origin[1];
      center.z += origin[2];
      const thickness = (high ? .007 : .009) * (.75 + rng() * .61);
      scales.set(thickness * 1.26, thickness, thickness * .97);
      direction.set(x, y, z).applyQuaternion(orientation);
      const shade = .77 + .2 * direction.y + .10 * direction.z - .07 * direction.x + rng() * .13;
      packed.pushSplat(center, scales, identity, .74 + rng() * .24, tint.copy(ink).multiplyScalar(shade));
    }
  }

  function bar(hex, samples, start, end, radius) {
    direction.fromArray(end).sub(new THREE.Vector3().fromArray(start));
    const half = direction.length() / 2;
    rotation.setFromUnitVectors(up, direction.normalize());
    const midpoint = start.map((value, i) => (value + end[i]) / 2);
    ellipsoid(hex, samples, midpoint, [radius, half + radius * .54, radius], rotation);
  }

  figures[id](ellipsoid, bar);
  const node = new SplatMesh({ packedSplats: packed, splatEncoding: encoding, raycastable: false, editable: false });
  node.name = 'Procedural gift ' + id;
  return { node, dispose: () => node.dispose() };
}

function disposeObjects(objects, sharedEnvironment) {
  const geometries = new Set(), materials = new Set(), textures = new Set(), images = new Set(), skeletons = new Set();
  for (const object of objects) {
    object.traverse(child => {
      if (child.geometry) geometries.add(child.geometry);
      if (child.skeleton) skeletons.add(child.skeleton);
      for (const material of [].concat(child.material ?? [])) {
        materials.add(material);
        for (const value of Object.values(material)) {
          if (!value?.isTexture || value === sharedEnvironment) continue;
          textures.add(value);
          if (value.image instanceof ImageBitmap) images.add(value.image);
        }
      }
    });
  }
  geometries.forEach(item => item.dispose());
  skeletons.forEach(item => item.dispose());
  materials.forEach(item => item.dispose());
  textures.forEach(item => item.dispose());
  images.forEach(item => item.close());
}

function fitted(node, bounds) {
  const size = bounds.getSize(new THREE.Vector3());
  const span = Math.max(size.x, size.y, size.z);
  if (!Number.isFinite(span) || span <= 0) throw new Error('Gift asset has no visible bounds');
  const fittedRoot = new THREE.Group();
  const center = bounds.getCenter(new THREE.Vector3());
  const scale = .52 / span;
  fittedRoot.scale.setScalar(scale);
  fittedRoot.position.set(-center.x * scale, -bounds.min.y * scale + .012, -center.z * scale);
  fittedRoot.add(node);
  const mount = new THREE.Group();
  mount.add(fittedRoot);
  return mount;
}

function fitGlb(scene, { targetHeight = .42, rotationY = 0, offsetY = 0, revealLight = {} }, {
  environment, fillLight = true, environmentIntensity = fillLight ? .75 : undefined, sourceRotationY = 0,
  emissive = 0, emissiveIntensity,
}) {
  if (!Number.isFinite(targetHeight) || targetHeight <= 0) throw new Error('Gift height must be positive');
  const aligned = new THREE.Group();
  aligned.name = 'Custom GLTF gift';
  const turn = new THREE.Group();
  turn.rotation.y = Number.isFinite(rotationY) ? rotationY : 0;
  scene.rotateY(sourceRotationY);
  turn.add(scene);
  const bounds = new THREE.Box3().setFromObject(turn, true);
  const height = bounds.max.y - bounds.min.y;
  if (!Number.isFinite(height) || height <= 0) throw new Error('Gift model has no visible height');

  const scale = targetHeight / height;
  const center = bounds.getCenter(new THREE.Vector3());
  const floor = Number.isFinite(offsetY) ? offsetY : 0;
  turn.scale.setScalar(scale);
  turn.position.set(-center.x * scale, floor - bounds.min.y * scale, -center.z * scale);
  aligned.add(turn);

  if (environmentIntensity !== undefined || emissiveIntensity !== undefined) {
    scene.traverse(mesh => {
      if (!mesh.isMesh) return;
      for (const material of [].concat(mesh.material)) {
        if (!material?.isMeshStandardMaterial) continue;
        if (environmentIntensity !== undefined) {
          if (environment) material.envMap = environment;
          material.envMapIntensity = environmentIntensity;
        }
        if (emissiveIntensity !== undefined) {
          material.emissive.setHex(emissive);
          material.emissiveIntensity = emissiveIntensity;
        }
      }
    });
  }
  if (fillLight) aligned.add(createGiftFill({ targetHeight, offsetY: floor, revealLight }));
  return { aligned, bounds: new THREE.Box3().setFromObject(turn, true) };
}

export function giftFillSettings({ targetHeight = .42, offsetY = 0, revealLight = {} }) {
  const { color = 0xffeddb, intensity = .8, distance = 1.2, offset = [.10, .35, .30] } = revealLight;
  return { color, intensity, distance, position: new THREE.Vector3(offset[0], offsetY + targetHeight + offset[1], offset[2]) };
}

function createGiftFill(config) {
  const { color, intensity, distance, position } = giftFillSettings(config);
  const light = new THREE.PointLight(color, intensity, distance, 2);
  light.name = 'Gift warm-white fill';
  light.position.copy(position);
  return light;
}

function photoFrame(map) {
  const frame = new THREE.Group();
  frame.name = 'Holographic photo';
  map.colorSpace = THREE.SRGBColorSpace;
  const { width, height } = map.image;
  const scale = Math.min(.49 / width, .41 / height);
  const w = width * scale, h = height * scale;
  const y = h * .5 + .032;
  const ink = new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, color: 0xfff2e5 });
  const shell = new THREE.MeshStandardMaterial({ color: 0xa66534, roughness: .37, metalness: .62 });
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc37b).multiplyScalar(2.4) });
  const photo = new THREE.Mesh(new THREE.PlaneGeometry(w, h), ink);
  photo.position.set(0, y, .015);
  frame.add(photo);

  function member(material, dx, dy, dz, x, heightAt, z) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(dx, dy, dz), material);
    mesh.position.set(x, heightAt, z);
    frame.add(mesh);
  }

  member(shell, w + .04, h + .04, .022, 0, y, -.004);
  for (const sign of [-1, 1]) {
    member(glow, w + .032, .006, .008, 0, y + sign * (h * .5 + .013), .017);
    member(glow, .006, h + .03, .008, sign * (w * .5 + .013), y, .017);
    const line = new THREE.MeshBasicMaterial({ color: 0xffbd77, transparent: true, opacity: .22, depthWrite: false });
    member(line, w + .059, .002, .003, 0, y + sign * (h * .5 + .031), .022);
    member(line, .002, h + .06, .003, sign * (w * .5 + .031), y, .022);
  }

  return frame;
}

export async function loadGiftAsset(config, options = {}) {
  const { mode, assetUrl } = config;
  const { environment } = options;
  if (!/^\/?gifts\/.+/i.test(assetUrl)) throw new Error('Gift asset path must be under public/gifts');
  const url = new URL(assetUrl.replace(/^\//, ''), new URL(import.meta.env.BASE_URL, document.baseURI)).href;
  if (mode === 'splat') {
    const splat = new SplatMesh({ url, raycastable: false, editable: false, lod: true, nonLod: true, lodAbove: 24000 });
    try {
      await splat.initialized;
      const node = fitted(splat, splat.getBoundingBox());
      node.name = 'Custom splat gift';
      return { node, dispose: () => splat.dispose() };
    } catch (error) {
      splat.dispose();
      throw error;
    }
  }
  if (mode === 'glb') {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const model = await new GLTFLoader().loadAsync(url);
    try {
      const { aligned: node, bounds } = fitGlb(model.scene, config, options);
      return { node, bounds, dispose: () => disposeObjects(model.scenes, environment) };
    } catch (error) {
      disposeObjects(model.scenes, environment);
      throw error;
    }
  }
  if (mode === 'photo') {
    const map = await new THREE.TextureLoader().loadAsync(url);
    const node = photoFrame(map);
    return { node, dispose: () => disposeObjects([node]) };
  }
  throw new Error('Unknown gift mode');
}

