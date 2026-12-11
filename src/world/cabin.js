import * as THREE from 'three';
import { freezeTransform } from '../core/staticTransform.js';
import { batchStaticMeshes } from '../core/staticMeshes.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { on, state } from '../core/state.js';
import { createShipExterior } from './shipExterior.js';
import { compassRose, createWantedPosters } from './maritimeArt.js';
import { createNegativeHollows } from '../props/hollows.js';
import { createDeckReflection, deckReflectionLayer } from './deckReflection.js';
import { addAftFixtures } from './aftFixtures.js';
import { addRightEquipmentWall } from './equipmentWall.js';

export const CABIN_SIZE = Object.freeze({ width: 8, height: 3.4, depth: 7 });

const presets = {
  AMBER:     { key: 0xffe1ba, fill: 0xffd2a6, trim: 0xffd3a6, accent: 0xffbc79, power: 14, task: 11.8 },
  PARTY:     { key: 0xff8e9e, fill: 0xd0b3ff, trim: 0x60c59e, accent: 0xff73ae, power: 12, task: 11.5 },
  DEEP_BLUE: { key: 0x8daaff, fill: 0x8ba9ff, trim: 0x569dff, accent: 0x7dc9ff, power: 11, task: 11 },
};

const WINDOW = Object.freeze({ z: -CABIN_SIZE.depth / 2, y: CABIN_SIZE.height / 2,
  width: 5.82, height: 2.42, radius: 0.39 });

function seededRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function makeCanvas(width, height = width) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d');
}

function canvasMap(ctx, color = false) {
  const map = new THREE.CanvasTexture(ctx.canvas);
  if (color) map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

function archivalPanel(kind) {
  const size = 512;
  const paint = makeCanvas(size);
  const rough = makeCanvas(size);
  const bump = makeCanvas(size);
  const wood = kind === 'wood';
  const rand = seededRandom(wood ? 22749 : 71053);
  const gradient = paint.createLinearGradient(0, 0, 0, size);
  gradient.addColorStop(0, wood ? '#8b5539' : '#69584b');
  gradient.addColorStop(0.46, wood ? '#925f43' : '#746256');
  gradient.addColorStop(1, wood ? '#75462f' : '#5d5048');
  for (const [ctx, color] of [[paint, gradient], [rough, wood ? '#a7a7a7' : '#a9a9a9'], [bump, '#8a8a8a']]) {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, size, size);
  }

  for (let i = 0; i < (wood ? 900 : 1300); i++) {
    const y = rand() * size;
    const x = -43 + rand() * 555;
    const length = (wood ? 55 : 102) + rand() * (wood ? 240 : 398);
    const wave = wood ? (rand() - 0.5) * 22 : (rand() - 0.5) * 2.4;
    const light = rand() > 0.63;
    paint.strokeStyle = light ? 'rgba(238,198,151,.13)' : 'rgba(29,17,14,.22)';
    bump.strokeStyle = light ? 'rgba(205,205,205,.16)' : 'rgba(44,44,44,.17)';
    const path = new Path2D();
    path.moveTo(x, y);
    path.bezierCurveTo(x + length * 0.31, y + wave, x + length * 0.70, y - wave * 0.63, x + length, y + wave * 0.26);
    paint.lineWidth = bump.lineWidth = 0.35 + rand() * 1.55;
    paint.stroke(path);
    if (i % 2 === 0) bump.stroke(path);
  }
  for (let i = 0; i < 2200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const bright = i % 4 === 0;
    paint.fillStyle = bright ? 'rgba(227,185,132,.12)' : 'rgba(37,27,24,.13)';
    paint.fillRect(x, y, 0.6 + rand() * 1.65, 0.9);
    rough.fillStyle = bright ? 'rgba(228,228,228,.25)' : 'rgba(85,85,85,.19)';
    rough.fillRect(x, y, 1.5 + rand() * 1.9, 1.4);
  }
  if (wood) {
    for (const [x, y, span] of [[142, 119, 37], [382, 346, 51]]) {
      for (let i = 1; i < 8; i++) {
        paint.strokeStyle = i % 2 ? 'rgba(47,26,18,.24)' : 'rgba(185,118,76,.24)';
        paint.lineWidth = 0.9 + i * 0.10;
        paint.beginPath();
        paint.ellipse(x, y, span + i * 6.2, 2.2 + i * 1.62, 0.08, 0, 2 * Math.PI);
        paint.stroke();
      }
    }
  }

  for (const [x0, y0, x1, y1] of [[0, 0, 42, 0], [512, 0, 468, 0], [0, 0, 0, 38], [0, 512, 0, 472]]) {
    const edge = paint.createLinearGradient(x0, y0, x1, y1);
    edge.addColorStop(0, 'rgba(13,9,10,0.52)');
    edge.addColorStop(0.42, 'rgba(13,9,10,0.18)');
    edge.addColorStop(1, 'rgba(13,9,10,0)');
    paint.fillStyle = edge;
    paint.fillRect(0, 0, size, size);
  }
  const vignette = paint.createRadialGradient(256, 256, 124, 256, 256, 355);
  vignette.addColorStop(0, 'rgba(13,10,9,0)');
  vignette.addColorStop(1, 'rgba(13,10,9,0.33)');
  paint.fillStyle = vignette;
  paint.fillRect(0, 0, size, size);

  return new THREE.MeshStandardMaterial({
    map: canvasMap(paint, true), roughnessMap: canvasMap(rough), bumpMap: canvasMap(bump),
    roughness: 1, bumpScale: wood ? 0.013 : 0.010, metalness: wood ? 0.04 : 0.55,
  });
}

function compositeDeckMaterial(width, depth, envMap) {
  const tiles = 4;
  const tilePixels = 256;
  const size = tiles * tilePixels;
  const grout = 1;
  const paint = makeCanvas(size);
  const rough = makeCanvas(size);
  const bump = makeCanvas(size);
  const rand = seededRandom(123789);
  for (const [ctx, color] of [[paint, '#9a9298'], [rough, '#ebebeb'], [bump, '#707070']]) {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, size, size);
  }

  const faceSize = tilePixels - 2 * grout;
  for (let row = 0; row < tiles; row++) {
    for (let col = 0; col < tiles; col++) {
      const x = col * tilePixels + grout;
      const y = row * tilePixels + grout;
      const shade = 226 + Math.floor(rand() * 22);
      const grain = 48 + Math.floor(rand() * 12);
      const glaze = paint.createLinearGradient(x, y, x + faceSize, y + faceSize);
      glaze.addColorStop(0, `rgb(${shade - 2},${shade - 3},${shade + 1})`);
      glaze.addColorStop(.48, `rgb(${shade + 2},${shade + 1},${shade + 3})`);
      glaze.addColorStop(1, `rgb(${shade - 5},${shade - 6},${shade - 2})`);
      paint.fillStyle = glaze;
      rough.fillStyle = `rgb(${grain},${grain},${grain})`;
      bump.fillStyle = '#797979';
      for (const ctx of [paint, rough, bump]) ctx.fillRect(x, y, faceSize, faceSize);
      bump.fillStyle = '#919191';
      bump.fillRect(x + 1, y + 1, faceSize - 2, faceSize - 2);

      for (let i = 0; i < 1250; i++) {
        const fx = x + 2 + Math.floor(rand() * (faceSize - 4));
        const fy = y + 2 + Math.floor(rand() * (faceSize - 4));
        const fluctuation = grain + (i % 5) - 2;
        rough.fillStyle = `rgb(${fluctuation},${fluctuation},${fluctuation})`;
        rough.fillRect(fx, fy, 2, 1);
        paint.fillStyle = i % 2 ? 'rgba(65,57,72,.075)' : 'rgba(255,247,242,.16)';
        paint.fillRect(fx, fy, 2, 1);
        bump.fillStyle = i % 2 ? '#8e8e8e' : '#949494';
        bump.fillRect(fx, fy, 1, 1);
      }
    }
  }

  function tiledMap(ctx, color = false) {
    const map = canvasMap(ctx, color);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(width / (tiles * 1.2), depth / (tiles * 1.2));
    map.offset.set(.21 / tiles, .10 / tiles);
    return map;
  }

  return new THREE.MeshStandardMaterial({
    color: 0x060608, envMap, envMapIntensity: .22,
    map: tiledMap(paint, true), roughnessMap: tiledMap(rough), bumpMap: tiledMap(bump), bumpScale: .004,
    metalness: .08, roughness: 1,
  });
}

function roundedRect(path, width, height, radius) {
  const x = width / 2;
  const y = height / 2;
  path.moveTo(-x + radius, -y);
  path.lineTo(x - radius, -y);
  path.quadraticCurveTo(x, -y, x, -y + radius);
  path.lineTo(x, y - radius);
  path.quadraticCurveTo(x, y, x - radius, y);
  path.lineTo(-x + radius, y);
  path.quadraticCurveTo(-x, y, -x, y - radius);
  path.lineTo(-x, -y + radius);
  path.quadraticCurveTo(-x, -y, -x + radius, -y);
  return path;
}

function ring(outer, inner, depth) {
  const shape = roundedRect(new THREE.Shape(), ...outer);
  shape.holes.push(roundedRect(new THREE.Path(), ...inner));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 16 });
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + position.getX(i) / outer[0], 0.5 + position.getY(i) / outer[1]);
  return geometry;
}

function leafGeometry() {
  const outline = [
    [0, 0], [-0.27, 0.16], [-0.50, 0.41], [-0.25, 0.48],
    [-0.33, 0.78], [0, 1], [0.32, 0.77], [0.24, 0.48], [0.49, 0.40], [0.27, 0.15],
  ];
  const geometry = new THREE.BufferGeometry();
  const points = [0, 0.49, 0.12];
  const colors = [1, 1, 1];
  const indices = [];
  for (const [i, [x, y]] of outline.entries()) {
    points.push(x, y, 0);
    colors.push(0.7 + y * 0.18, 0.72 + y * 0.20, 0.69 + y * 0.16);
    indices.push(0, (i + 1) % outline.length + 1, i + 1);
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// The curved leaves and paired-frond arrangement are adapted from artemis-original/src/living-cabin.js (MIT).
function sillLeafGeometry() {
  const geometry = new THREE.PlaneGeometry(1, 1, 2, 7);
  const points = geometry.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const u = points.getX(i);
    const t = points.getY(i) + .5;
    const blade = Math.sin(t * Math.PI) ** .79 * (.93 + .12 * Math.sin(t * 17));
    points.setXYZ(i, u * .235 * blade,
      (.074 - .063 * u * u) * blade + .13 * Math.sin(t * 2.85) - .139 * t * t,
      t * .86 + .037 * Math.abs(u) * Math.sin(t * 3.4));
  }
  geometry.computeVertexNormals();
  return geometry;
}

function addSillGreenery(group, add) {
  const foliage = [];
  const trays = [
    [-2.49, .88, -3.258, .21], [-1.60, .73, -3.255, .20],
    [-.42, .58, -3.401, .081], [.25, .67, -3.400, .085],
    [1.04, .80, -3.263, .22], [1.89, .81, -3.261, .22], [2.61, .55, -3.253, .20],
  ];
  const rand = seededRandom(70);
  const trough = new THREE.MeshStandardMaterial({ color: 0x51443a, roughness: .76, metalness: .27 });
  const rim = new THREE.MeshStandardMaterial({ color: 0x78604a, roughness: .60, metalness: .38 });
  const soil = new THREE.MeshStandardMaterial({ color: 0x392c22, roughness: .98 });
  for (const [x, w, z, d] of trays) {
    add(new RoundedBoxGeometry(w, .093, d, 1, .020), trough, x, .488, z);
    add(new RoundedBoxGeometry(w + .018, .019, d + .012, 1, .005), rim, x, .538, z);
    add(new THREE.BoxGeometry(w - .045, .012, d - .021), soil, x, .548, z);
    for (let frond = 0; frond < 8; frond++) {
      const a = (frond + rand() * .6) * Math.PI / 4;
      const along = (frond - 3.5 + (rand() - .5) * .65) / 8;
      const origin = new THREE.Vector3(x + along * w, .555, z + (rand() - .5) * d * .57);
      const delta = new THREE.Vector3(Math.cos(a) * (.095 + rand() * .16), .13 + rand() * .20,
        Math.sin(a) * (.036 + rand() * .067));
      const curve = new THREE.QuadraticBezierCurve3(origin,
        origin.clone().addScaledVector(delta, .40).add(new THREE.Vector3(0, .087, 0)),
        origin.clone().add(delta));
      const size = .102 + rand() * .10;
      for (let k = 1; k <= 4; k++) {
        for (const side of [-1, 1]) {
          foliage.push({
            at: curve.getPoint(k / 4.9),
            direction: new THREE.Vector3(delta.x * .53 + side * Math.sin(a) * .25, .15 + rand() * .10,
              delta.z * .63 - side * Math.cos(a) * .13),
            size: size * (1 - k * .10),
            tint: (frond + k + (side > 0 ? 1 : 0)) % 5,
          });
        }
      }
      foliage.push({ at: curve.getPoint(.84), direction: delta.clone(), size: size * .84, tint: frond % 5 });
    }
  }

  const palette = [0x2b4a2b, 0x3b5330, 0x5e6a35, 0x34482b, 0x5c793d].map(color => new THREE.Color(color));
  const fern = new THREE.InstancedMesh(sillLeafGeometry(),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .84, side: THREE.DoubleSide }), foliage.length);
  fern.name = 'Continuous sill fern fronds';
  const forward = new THREE.Vector3(0, 0, 1);
  const matrix = new THREE.Matrix4();
  const rotation = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  foliage.forEach(({ at, direction, size, tint }, index) => {
    matrix.compose(at, rotation.setFromUnitVectors(forward, direction.normalize()), scale.set(size * 1.40, size, size));
    fern.setMatrixAt(index, matrix);
    fern.setColorAt(index, palette[tint]);
  });
  fern.computeBoundingSphere();
  group.add(fern);
}

function addGreenery(group, add) {
  const rand = seededRandom(26138);
  const leaves = [];
  const stems = [];
  const plantColors = [0x263d22, 0x3c4d2b, 0x203829, 0x485134, 0x2e4827].map(hex => new THREE.Color(hex));
  const hanging = [
    [-3.20, 3.12, -3.19, 1.32, 0], [-3.36, 3.12, -3.17, 0.97, 0],
    [-3.49, 3.11, -3.10, 1.51, 0], [-3.63, 3.14, -3.01, 1.72, 0.42],
    [-3.72, 3.12, -2.83, 1.21, Math.PI / 2], [-3.70, 3.12, -2.51, 1.49, Math.PI / 2],
    [-3.71, 3.13, -2.16, 0.86, Math.PI / 2], [-3.70, 3.12, -1.85, 1.20, Math.PI / 2],
    [-3.73, 3.13, -1.49, 1.35, Math.PI / 2], [-3.72, 3.12, -1.17, 0.95, Math.PI / 2],
    [-3.71, 3.11, -0.79, 1.03, Math.PI / 2], [-3.72, 3.12, -0.43, 0.74, Math.PI / 2],
    [-3.69, 3.11, -0.02, 1.15, Math.PI / 2], [-3.71, 3.13, 0.36, 0.82, Math.PI / 2],
    [-3.69, 3.10, 0.71, 0.96, Math.PI / 2],
  ];
  for (const [x, y, z, length, yaw] of hanging) {
    const vinePoints = Array.from({ length: 7 }, (_, i) => {
      const t = i / 6;
      const sway = Math.sin(t * 7.9 + z * 4) * 0.09 * t;
      return new THREE.Vector3(x + Math.cos(yaw) * sway + 0.065 * t * Math.sin(yaw),
        y - length * t, z - Math.sin(yaw) * sway + 0.068 * t * Math.cos(yaw));
    });
    const vine = new THREE.CatmullRomCurve3(vinePoints);
    stems.push(new THREE.TubeGeometry(vine, 15, 0.008, 4, false));
    for (let i = 0; i < 22; i++) {
      const t = 0.03 + i * 0.043;
      const point = vine.getPoint(t);
      const size = (0.145 + rand() * 0.094) * (1 - t * 0.42);
      leaves.push({ point, euler: new THREE.Euler((rand() - 0.5) * 0.55,
        yaw + (rand() - 0.5) * 0.63, (i % 2 ? 1 : -1) * (1.61 + rand() * 1.02), 'YXZ'),
      size, width: 0.94 + rand() * 0.3 });
    }
  }
  addSillGreenery(group, add);
  const vines = new THREE.Mesh(mergeGeometries(stems),
    new THREE.MeshStandardMaterial({ color: 0x475236, roughness: 0.92 }));
  for (const stem of stems) stem.dispose();
  group.add(vines);
  const batch = new THREE.InstancedMesh(leafGeometry(),
    new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.79 }), leaves.length);
  batch.name = 'Hanging ivy foliage';
  const matrix = new THREE.Matrix4();
  const orientation = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  leaves.forEach(({ point, euler, size, width }, i) => {
    matrix.compose(point, orientation.setFromEuler(euler), scale.set(size * width, size, size));
    batch.setMatrixAt(i, matrix);
    batch.setColorAt(i, plantColors[i % plantColors.length]);
  });
  batch.computeBoundingSphere();
  group.add(batch);
}

function createNavigationLantern(bumpMap) {
  const group = new THREE.Group();
  group.name = 'Antique brass navigation lantern';
  group.position.set(-.88, .441, -3.205);
  group.rotation.y = -.30;
  const brass = new THREE.MeshStandardMaterial({
    color: 0xa07645, metalness: .64, roughness: .49, bumpMap, bumpScale: .004,
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xe5b88b, transparent: true, opacity: .22, depthWrite: false,
    roughness: .20, metalness: .08, clearcoat: .65, side: THREE.DoubleSide,
  });
  const profile = points => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 24);
  const metalParts = [
    profile([[0, 0], [.089, 0], [.105, .010], [.105, .021], [.096, .025], [.092, .046], [.077, .051], [0, .051]]),
    profile([[0, .224], [.079, .224], [.094, .230], [.095, .238], [.081, .249], [.051, .262], [.048, .276], [0, .281]]),
    new THREE.TorusGeometry(.049, .004, 5, 20, Math.PI).translate(0, .268, 0),
  ];
  for (let i = 0; i < 4; i++) {
    const angle = Math.PI / 4 + i * Math.PI / 2;
    const points = [[.085, .043], [.094, .083], [.099, .147], [.093, .199], [.083, .235]]
      .map(([r, y]) => new THREE.Vector3(r * Math.sin(angle), y, r * Math.cos(angle)));
    metalParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 10, .0042, 5, false));
  }
  const cage = new THREE.Mesh(mergeGeometries(metalParts), brass);
  for (const part of metalParts) part.dispose();
  group.add(cage, new THREE.Mesh(profile([
    [.070, .047], [.082, .079], [.088, .131], [.086, .180], [.073, .230],
  ]), glass));

  const flame = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshStandardMaterial({
    color: 0x4e2719, roughness: .82, emissive: 0xffa24a, emissiveIntensity: 1.44,
  }));
  body.position.y = .043;
  body.scale.set(.022, .045, .016);
  const ember = new THREE.Mesh(body.geometry, new THREE.MeshStandardMaterial({
    color: 0x724122, roughness: .83, emissive: 0xffd492, emissiveIntensity: 1.61,
  }));
  ember.position.set(.006, .025, .010);
  ember.scale.set(.011, .023, .010);
  const ctx = makeCanvas(64);
  const gradient = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,174,88,.85)');
  gradient.addColorStop(.40, 'rgba(222,110,43,.28)');
  gradient.addColorStop(1, 'rgba(222,110,43,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: canvasMap(ctx, true), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .46,
  }));
  glow.position.y = .043;
  glow.scale.set(.18, .20, 1);
  flame.position.y = .062;
  flame.add(body, ember, glow);
  group.add(flame);

  let time = 0;
  return {
    group,
    update(delta) {
      time += delta;
      const pulse = Math.sin(time * 2.3) * .52 + Math.sin(time * 5.7 + .8) * .30;
      flame.rotation.z = Math.sin(time * 3.7) * .13;
      flame.scale.y = 1 + pulse * .09;
      glow.material.opacity = .46 + pulse * .08;
    },
  };
}

function addMaritimePosters(add, frame, wanted) {
  function printChart() {
    const ctx = makeCanvas(448, 594);
    const weathered = ctx.createRadialGradient(228, 254, 78, 224, 297, 342);
    weathered.addColorStop(0, '#d9bea0');
    weathered.addColorStop(.58, '#b88e6f');
    weathered.addColorStop(1, '#634638');
    ctx.fillStyle = weathered;
    ctx.fillRect(0, 0, 448, 594);
    const random = seededRandom(71239);
    for (let i = 0; i < 2900; i++) {
      ctx.fillStyle = i % 3 ? 'rgba(59,27,26,.12)' : 'rgba(238,218,184,.21)';
      ctx.fillRect(random() * 448, random() * 594, 1 + random() * 5, 1);
    }
    ctx.strokeStyle = '#764937';
    ctx.lineWidth = 3;
    ctx.strokeRect(20, 20, 408, 554);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(29, 29, 390, 536);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#45282e';

    ctx.font = 'bold 39px Georgia, serif';
    ctx.fillText('GRAND LINE', 224, 79);
    ctx.font = '21px "Microsoft YaHei", sans-serif';
    ctx.fillText('伟大航路 · 圣诞航线', 224, 117);
    ctx.strokeStyle = 'rgba(82,52,49,.36)';
    for (let i = 0; i < 10; i++) {
      ctx.beginPath();
      ctx.moveTo(52 + i * 38, 148);
      ctx.lineTo(52 + i * 38, 479);
      ctx.moveTo(52, 148 + i * 37);
      ctx.lineTo(396, 148 + i * 37);
      ctx.stroke();
    }
    const islands = [[80, 414], [144, 350], [205, 366], [248, 276], [320, 294], [347, 202]];
    for (const [x, y] of islands) {
      ctx.fillStyle = '#99745f';
      ctx.beginPath();
      ctx.ellipse(x, y, 16 + random() * 8, 10 + random() * 6, -.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#894758';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    islands.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.stroke();
    ctx.setLineDash([]);
    compassRose(ctx, 118, 216, 48, '#8b4056', '#684e46');
    ctx.fillStyle = '#523036';
    ctx.font = 'bold 18px Georgia, serif';
    ctx.fillText('WINTER LOG / SUNNY', 224, 531);
    return new THREE.MeshStandardMaterial({ map: canvasMap(ctx, true), roughness: .91 });
  }

  const poster = add(wanted.geometry(0, .46, .613), wanted.material, -3.785, 1.49, -.93);
  poster.rotation.set(0, Math.PI / 2, -.055, 'YXZ');
  poster.name = 'Perona WANTED parchment';
  const mount = add(new RoundedBoxGeometry(.68, .90, .047, 1, .018), frame, -3.805, 2.27, -.54);
  mount.rotation.set(0, Math.PI / 2, .04, 'YXZ');
  const chart = add(new THREE.PlaneGeometry(.626, .839), printChart(), -3.778, 2.27, -.54);
  chart.rotation.copy(mount.rotation);
  chart.name = 'Grand Line Christmas route parchment';
}

function consoleScreen() {
  const ctx = makeCanvas(512, 160);
  ctx.fillStyle = '#101a1d';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#293c3c';
  ctx.lineWidth = 1;
  for (let x = 13; x < 498; x += 17) {
    ctx.beginPath();
    ctx.moveTo(x, 13);
    ctx.lineTo(x, 147);
    ctx.stroke();
  }
  for (let y = 13; y < 148; y += 15) {
    ctx.beginPath();
    ctx.moveTo(13, y);
    ctx.lineTo(499, y);
    ctx.stroke();
  }
  for (const [index, color] of ['#6aada5', '#b98155'].entries()) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    for (let x = 12; x <= 399; x++) {
      const pulse = Math.sin(x * (0.040 + index * 0.016)) * (4 + 18 * Math.sin(x * 0.022) ** 4);
      ctx.lineTo(x, 49 + index * 49 + pulse + 3 * Math.sin(x * 0.17));
    }
    ctx.stroke();
  }

  for (let i = 0; i < 24; i++) {
    ctx.fillStyle = i % 7 === 0 ? '#b9784e' : i % 5 ? '#38524e' : '#6caa9c';
    ctx.fillRect(421 + (i % 4) * 17, 24 + Math.floor(i / 4) * 18, 7, 3);
  }
  return new THREE.MeshBasicMaterial({ map: canvasMap(ctx, true) });
}

function cabinSurfaceName({ position: { x, y, z } }) {
  const zone = Math.abs(x) > 3.55 ? (x < 0 ? 'left' : 'right') :
    y > 3.21 ? 'ceiling' : y < .15 ? 'deck' : z < -2.9 ? 'window' : 'aft';
  return `Cabin ${zone} surfaces`;
}

export function createCabin(scene, applyGiftLighting) {
  const { width, height, depth } = CABIN_SIZE;
  const cabin = new THREE.Group();
  cabin.name = 'Sunny cabin';
  scene.add(cabin);
  const exterior = createShipExterior(scene, WINDOW, applyGiftLighting);
  const collisionBoxes = [];

  const wood = archivalPanel('wood');
  const bronze = archivalPanel('bronze');
  const lightWood = wood.clone();
  lightWood.color.set(0xe2c6a9);
  const darkWood = wood.clone();
  darkWood.color.set(0xbca08c);
  const frame = bronze.clone();
  frame.color.set(0xae9680);
  frame.metalness = 0.64;
  const ceiling = new THREE.MeshStandardMaterial({
    color: 0xa18a77, map: bronze.map, bumpMap: bronze.bumpMap, bumpScale: 0.010, metalness: 0.36, roughness: 0.65,
  });
  const graphite = new THREE.MeshStandardMaterial({ color: 0x161518, metalness: 0.27, roughness: 0.79 });
  const panelGlow = new THREE.MeshStandardMaterial({
    color: 0x79613d, roughness: .82, emissive: 0xffe3bb, emissiveIntensity: .78,
  });
  const lampShade = new THREE.MeshBasicMaterial({ color: 0xd6b795 });
  const windowGlow = new THREE.MeshBasicMaterial();

  function add(geometry, material, x, y, z, castShadow = false) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    cabin.add(mesh);
    return mesh;
  }

  function box(material, x, y, z, w, h, d, castShadow = false) {
    return add(new THREE.BoxGeometry(w, h, d), material, x, y, z, castShadow);
  }

  function panel(material, w, h, d, x, y, z, yaw = 0, radius = .022, castShadow = false) {
    const mesh = add(new RoundedBoxGeometry(w, h, d, 1, radius), material, x, y, z, castShadow);
    mesh.rotation.y = yaw;
    return mesh;
  }

  const floor = add(new THREE.PlaneGeometry(width, depth), compositeDeckMaterial(width, depth, scene.environment), 0, 0, 0);
  floor.name = 'Charcoal composite deck';
  floor.rotation.x = -Math.PI / 2;
  const reflection = createDeckReflection(width, depth);
  cabin.add(reflection.mesh);
  box(graphite, 0, -0.06, 0, width, 0.10, depth);
  box(graphite, 0, height + 0.047, 0, width, 0.092, depth);
  box(graphite, 0, height / 2, depth / 2 + 0.06, width, height, 0.12);

  const rows = [
    { base: 0.30, height: 0.63 },
    { base: 0.93, height: 0.72 },
    { base: 1.65, height: 0.76 },
    { base: 2.41, height: 0.70 },
  ];
  const wallFinishes = [wood, bronze, lightWood, bronze, darkWood, wood, lightWood];
  const waveMaterial = consoleScreen();
  const seamMetal = new THREE.MeshStandardMaterial({ color: 0x090809, metalness: 0.64, roughness: 0.57 });
  const leftWood = wood.clone();
  leftWood.color.setRGB(1.06, 0.92, 0.77);
  for (const side of [-1, 1]) {
    box(side > 0 ? seamMetal : graphite, side * 4.03, height / 2, 0, 0.13, height, depth);
    box(frame, side * 3.943, 0.144, 0, 0.13, 0.275, depth - 0.21);
    const innerX = side * (side > 0 ? 3.778 : 3.794);
    collisionBoxes.push(new THREE.Box3(
      new THREE.Vector3(Math.min(side * 4.10, innerX), 0, -depth / 2),
      new THREE.Vector3(Math.max(side * 4.10, innerX), height, depth / 2),
    ));
  }
  box(frame, -3.918, 3.20, 0, 0.18, 0.17, depth - 0.23);
  const leftWidths = [0.89, 0.77, 0.91, 0.93, 0.81, 0.92, 0.80, 0.97];
  let leftEdge = -depth / 2;
  leftWidths.forEach((w, i) => {
    panel(i % 3 === 2 ? lightWood : leftWood, w - 0.012, 2.85, 0.152,
      -3.902, 1.702, leftEdge + w / 2, Math.PI / 2, .012, true).name = 'Left caramel wall board';
    leftEdge += w;
  });
  const rightWallLights = addRightEquipmentWall(add, box, panel, wood, seamMetal, scene.environment);

  const wanted = createWantedPosters();
  addMaritimePosters(add, frame, wanted);
  const hollows = createNegativeHollows(cabin, scene.environment, applyGiftLighting);

  const spanX = width / 4;
  const spanZ = depth / 4;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const plate = add(new RoundedBoxGeometry(spanX - 0.018, 0.101, spanZ - 0.018, 1, 0.025),
        ceiling, -width / 2 + (col + 0.5) * spanX, height - 0.030, -depth / 2 + (row + 0.5) * spanZ);
      plate.name = 'Copper ceiling panel';
    }
  }
  panel(frame, 0.346, 0.033, 0.346, -0.27, 3.303, -1.57, 0, 0.016);
  panel(lampShade, 0.275, 0.011, 0.275, -0.27, 3.283, -1.57, 0, 0.005).name = 'Soft ceiling fixture';
  panel(frame, 5.94, 0.025, 0.067, 0, 3.302, -2.80, 0, 0.005);
  box(panelGlow, 0, 3.287, -2.80, 5.76, 0.006, 0.015).name = 'Front ceiling light slot';

  const windowY = WINDOW.y;
  const aperture = [WINDOW.width, WINDOW.height, WINDOW.radius];
  add(ring([width, height, 0.045], aperture, 0.16), wood, 0, windowY, -3.69);
  add(ring([6.49, 2.99, 0.59], aperture, 0.30), frame, 0, windowY, -3.52, true);
  add(ring([6.27, 2.80, 0.54], [6.15, 2.68, 0.50], 0.042), bronze, 0, windowY, -3.234);
  add(ring([5.86, 2.46, 0.405], aperture, 0.013), windowGlow, 0, windowY, -3.216);
  for (const x of [-3.59, 3.59]) {
    panel(frame, 0.39, 3.27, 0.29, x, 1.65, -3.43, 0, 0.055);
    panel(bronze, 0.11, 2.82, 0.047, x, 1.65, -3.281, 0, 0.012);
    panel(frame, 0.37, 3.25, 0.26, x, 1.65, 3.47, Math.PI, 0.053);
    panel(bronze, 0.105, 2.81, 0.049, x, 1.65, 3.326, Math.PI, 0.012);
  }
  const glass = new THREE.MeshBasicMaterial({
    color: 0x83a7d1, transparent: true, opacity: 0.026, depthWrite: false, side: THREE.DoubleSide,
  });
  add(new THREE.ShapeGeometry(roundedRect(new THREE.Shape(), ...aperture), 16),
    glass, 0, windowY, -3.45);
  panel(frame, 5.98, 0.124, 0.43, 0, 0.379, -3.28, 0, 0.033);
  const consoleBody = panel(frame, 1.09, 0.147, 0.26, 0, 0.500, -3.19);
  consoleBody.rotation.x = -0.42;
  const monitor = add(new THREE.PlaneGeometry(0.91, 0.109), waveMaterial, 0, 0.555, -3.068);
  monitor.name = 'Navigation waveform console';
  monitor.rotation.x = -0.42;
  addGreenery(cabin, add);
  const lantern = createNavigationLantern(bronze.bumpMap);
  cabin.add(lantern.group);
  lantern.group.traverse(object => {
    if (object.isMesh) object.layers.enable(deckReflectionLayer);
  });

  const hatchX = 0.62;
  const hatchY = 1.41;
  const backSpans = [[-3.39, hatchX - 1.02], [hatchX + 1.02, 3.39]];
  rows.forEach(({ base, height: h }, row) => {
    backSpans.forEach(([start, end], side) => {
      const cut = THREE.MathUtils.lerp(start, end, 0.37 + ((row + side) % 3) * 0.12);
      for (const [index, [left, right]] of [[start, cut], [cut, end]].entries()) {
        const d = 0.095 + ((row + index) % 3) * 0.017;
        panel(wallFinishes[(row * 3 + side + index) % wallFinishes.length], right - left - 0.015,
          h - 0.015, d, (left + right) / 2, base + h / 2, 3.502 - d / 2, Math.PI);
      }
    });
  });
  box(wood, hatchX, 2.97, 3.446, 2.025, 0.467, 0.108);
  const hatch = add(ring([1.96, 2.76, 0.36], [1.67, 2.47, 0.24], 0.16), frame, hatchX, hatchY, 3.46, true);
  hatch.name = 'Thousand Sunny aft hatch';
  hatch.rotation.y = Math.PI;
  panel(bronze, 1.64, 2.43, 0.14, hatchX, hatchY, 3.408, Math.PI, 0.064);
  panel(frame, 0.34, 0.19, 0.097, hatchX - 1.20, 2.63, 3.349, Math.PI, 0.021);
  panel(lampShade, 0.26, 0.105, 0.012, hatchX - 1.20, 2.63, 3.294, Math.PI, 0.005);
  collisionBoxes.push(new THREE.Box3(new THREE.Vector3(hatchX - 1.0, 0, 3.265),
    new THREE.Vector3(hatchX + 1.0, 2.78, 3.6)));
  collisionBoxes.push(...addAftFixtures(cabin, add, panel, hatchX, { bronze, darkWood, frame, graphite }, wanted));

  const fill = new THREE.HemisphereLight(0xffd2a6, 0x241a14, 0.16);
  const key = new THREE.SpotLight(presets.AMBER.key, presets.AMBER.power, 4.9, .55, .82, 2);
  key.name = 'Bed warm raking spotlight';
  key.position.set(-3.50, 1.50, -3.06);
  key.target.position.set(-2.54, .69, -1.40);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = .18;
  key.shadow.camera.far = 5.2;
  key.shadow.normalBias = .012;
  key.shadow.bias = -.00010;
  const rim = new THREE.SpotLight(presets.AMBER.accent, presets.AMBER.task, 3.5, .48, .88, 2);
  rim.name = 'Starboard desk spotlight';
  rim.position.set(1.86, 2.03, .94);
  rim.target.position.set(3.86, 1.28, .32);
  const mainLights = new THREE.Group();
  mainLights.add(fill, key, key.target);
  scene.add(mainLights);
  cabin.add(rim, rim.target);

  const channels = [
    [key.color, 'key', 1],
    [fill.color, 'fill', 1],
    [rim.color, 'accent', 1],
    [windowGlow.color, 'trim', .77],
  ].map(([color, property, scale]) => ({
    color, property, scale, target: new THREE.Color(),
  }));
  let targetPower = 0;
  let targetTask = 0;

  function retarget(preset) {
    const palette = presets[preset];
    for (const { property, scale, target } of channels) {
      target.setHex(palette[property]).multiplyScalar(scale);
    }
    targetPower = palette.power;
    targetTask = palette.task;
  }

  function setLightingPreset(preset) {
    state.lightingPreset = preset;
  }

  function update(delta) {
    hollows.update(delta);
    lantern.update(delta);
    const blend = 1 - Math.exp(-4 * delta);
    for (const { color, target } of channels) color.lerp(target, blend);
    key.intensity = THREE.MathUtils.lerp(key.intensity, targetPower, blend);
    rim.intensity = THREE.MathUtils.lerp(rim.intensity, targetTask, blend);
  }

  retarget(state.lightingPreset);
  for (const { color, target } of channels) color.copy(target);
  key.intensity = targetPower;
  rim.intensity = targetTask;
  on('lightingPreset', retarget);
  batchStaticMeshes(cabin, cabinSurfaceName, mesh => mesh.children.length === 0);
  freezeTransform(cabin);
  mainLights.traverse(freezeTransform);
  for (const mesh of cabin.children) {
    freezeTransform(mesh);
    if (mesh.material === windowGlow || mesh.material === panelGlow || mesh.material === rightWallLights) {
      mesh.layers.enable(deckReflectionLayer);
    }
  }
  fill.layers.enable(deckReflectionLayer);

  function syncDeckReflection() {
    const enabled = state.deckReflection && state.mode === 'IN_CABIN' && !state.wireframe;
    reflection.setEnabled(enabled);
    if (floor.material.transparent === enabled) return;
    floor.material.transparent = enabled;
    floor.material.opacity = enabled ? .74 : 1;
    floor.material.depthWrite = !enabled;
    floor.material.needsUpdate = true;
    floor.renderOrder = enabled ? -2 : 0;
  }
  on('deckReflection', syncDeckReflection);
  on('mode', syncDeckReflection);
  on('wireframe', syncDeckReflection);
  syncDeckReflection();

  return { group: cabin, windowOpening: WINDOW, collisionBoxes, flightColliders: exterior.flightColliders,
    interactableTargets: hollows.targets, setLightingPreset, update,
    syncView(delta, position, interiorVisible) {
      cabin.visible = interiorVisible;
      mainLights.visible = state.mode === 'IN_CABIN' || !state.wireframe;
      exterior.update(delta, position);
    } };
}
