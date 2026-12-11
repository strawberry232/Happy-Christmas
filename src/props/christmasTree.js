import * as THREE from 'three';
import { freezeTransform } from '../core/staticTransform.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { on, registerMovableProp, state } from '../core/state.js';
import { createFloorContact } from '../world/floorContact.js';
import { deckReflectionLayer } from '../world/deckReflection.js';

const X = 2.13;
const Z = -2.61;
const treeWidthScale = 1.15;
const treeHeightScale = 1.035;
const BELL_RADIUS = 0.079;
const whorls = 21;
const tau = Math.PI * 2;
const goldAngle = Math.PI * (3 - Math.sqrt(5));
const upright = new THREE.Quaternion();

function seededRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function crownRadius(y) {
  const t = THREE.MathUtils.clamp((y - 0.29) / 2.38, 0, 1);
  return 0.94 * (1 - 0.92 * t) ** 0.87;
}

function pineSprig(detail = true) {
  const vertices = [];
  const colors = [];
  const indices = [];
  const addNeedle = (x, y, z, dx, dy, dz, width, brightness) => {
    const side = width / Math.hypot(dx, dz);
    const index = vertices.length / 3;
    vertices.push(x - dz * side, y, z + dx * side,
      x + dz * side, y, z - dx * side,
      x + dx * 0.44, y + dy * 0.39 + width, z + dz * 0.46,
      x + dx, y + dy, z + dz);
    for (const strength of [0.63, 0.68, 0.86, 1]) {
      const value = strength * brightness;
      colors.push(value * 0.93, value, value * 0.94);
    }
    indices.push(index, index + 1, index + 2, index, index + 2, index + 3, index + 1, index + 3, index + 2);
  };
  const rand = seededRandom(39201);
  addNeedle(0, -0.015, 0, 0, 0.025, 1.02, 0.024, 0.63);
  for (let i = 0; i < 10; i++) {
    const z = 0.08 + 0.083 * i;
    const span = (0.24 + Math.sin(z * Math.PI) * 0.14) * (1 - z * 0.55);
    for (const sign of [-1, 1]) {
      const y = (rand() - 0.5) * 0.05;
      addNeedle(sign * 0.013, y, z + rand() * 0.055, sign * span, -0.047 + rand() * 0.07,
        0.19 + rand() * 0.10, 0.023, 0.73 + rand() * 0.27);
      const tilt = 0.072 + rand() * 0.11;
      const length = 0.21 + rand() * 0.07;
      const gloss = 0.77 + rand() * 0.23;
      if (detail) addNeedle(0, y + 0.018, z + 0.009, sign * span * 0.61, tilt, length, 0.017, gloss);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function snowflakeGeometry() {
  const vertices = [];
  const indices = [];
  const line = (from, to, width) => {
    const side = new THREE.Vector2(to.y - from.y, from.x - to.x).normalize().multiplyScalar(width);
    const offset = vertices.length / 3;
    vertices.push(from.x + side.x, from.y + side.y, 0, from.x - side.x, from.y - side.y, 0,
      to.x + side.x, to.y + side.y, 0, to.x - side.x, to.y - side.y, 0);
    indices.push(offset, offset + 1, offset + 2, offset + 1, offset + 3, offset + 2);
  };
  for (let arm = 0; arm < 6; arm++) {
    const angle = arm * tau / 6;
    const axis = new THREE.Vector2(Math.cos(angle), Math.sin(angle));
    line(new THREE.Vector2(), axis, 0.052);
    for (const start of [0.40, 0.67]) {
      const base = axis.clone().multiplyScalar(start);
      for (const sign of [-1, 1]) {
        const fork = angle + sign * 0.74;
        line(base, base.clone().addScaledVector(new THREE.Vector2(Math.cos(fork), Math.sin(fork)), 0.32), 0.036);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function decorationTexture(size, draw, useColor = true) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d'));
  const map = new THREE.CanvasTexture(canvas);
  if (useColor) map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function makeRug() {
  const shape = new THREE.Shape();
  const radius = 1.13;
  for (let i = 0; i < 60; i++) {
    const angle = i * tau / 60;
    const edge = radius * (1 + 0.045 * Math.cos(angle * 5 + 0.8) + 0.027 * Math.sin(angle * 9));
    const x = Math.cos(angle) * edge;
    const y = Math.sin(angle) * edge * 0.89;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geometry = new THREE.ShapeGeometry(shape);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / 2.45 + 0.5, position.getY(i) / 2.18 + 0.5);
  const weave = (relief, ctx) => {
    const rand = seededRandom(2029);
    ctx.fillStyle = relief ? '#898989' : '#6f4b35';
    ctx.fillRect(0, 0, 512, 512);
    for (let ring = 3; ring < 178; ring++) {
      ctx.strokeStyle = relief ? 'rgba(36,36,36,0.3)' : ring % 8 ? 'rgba(40,24,20,0.22)' : 'rgba(199,141,89,0.28)';
      ctx.lineWidth = 0.5 + rand() * 0.8;
      ctx.beginPath();
      ctx.arc(256, 256, ring * 1.49, 0, tau);
      ctx.stroke();
    }
    for (let i = 0; i < 8500; i++) {
      ctx.fillStyle = relief ? 'rgba(236,236,236,0.28)' : 'rgba(213,165,112,0.16)';
      ctx.fillRect(rand() * 512, rand() * 512, 0.9 + rand() * 2, 1);
    }
  };
  const material = new THREE.MeshStandardMaterial({ map: decorationTexture(512, ctx => weave(false, ctx)),
    bumpMap: decorationTexture(512, ctx => weave(true, ctx), false), bumpScale: 0.012, roughness: 0.98 });
  return new THREE.Mesh(geometry, material);
}

function batchDecorations(parent, name, geometry, material, entries, palette) {
  const batch = new THREE.InstancedMesh(geometry, material, entries.length);
  const matrix = new THREE.Matrix4();
  const scale = new THREE.Vector3();
  batch.name = name;
  entries.forEach((entry, index) => {
    matrix.compose(entry.position, entry.rotation ?? upright, scale.setScalar(entry.scale));
    batch.setMatrixAt(index, matrix);
    if (palette) batch.setColorAt(index, palette[entry.palette]);
  });
  batch.computeBoundingSphere();
  parent.add(batch);
  return batch;
}

function crownGeometry() {
  const baseProfile = [
    [.127, .012], [.144, .012], [.150, .020], [.146, .030],
    [.143, .031], [.146, .051], [.153, .055], [.154, .062],
    [.145, .069], [.132, .066], [.130, .051], [.127, .012],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const pieces = [new THREE.LatheGeometry(baseProfile, 36)];
  const point = (angle, y, radius) => new THREE.Vector3(radius * Math.sin(angle), y, radius * Math.cos(angle));
  const step = tau / 8;

  for (let i = 0; i < 8; i++) {
    const angle = i * step;
    const tall = i % 2 === 0;
    const tipHeight = tall ? .286 : .218;
    const tip = point(angle, tipHeight, .173);
    const rails = [
      point(angle - step * .5, .060, .149), point(angle - step * .34, .107, .155),
      point(angle - step * .16, tipHeight - .052, .166), tip,
      point(angle + step * .16, tipHeight - .052, .166), point(angle + step * .34, .107, .155),
      point(angle + step * .5, .060, .149),
    ];
    pieces.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rails), 18, .009, 6, false));
    pieces.push(new THREE.SphereGeometry(tall ? .016 : .013, 10, 7).translate(tip.x, tip.y + .004, tip.z));
    if (!tall) continue;
    const tracery = [
      point(angle, .066, .151), point(angle - .096, .119, .160),
      point(angle, .173, .168), point(angle + .096, .119, .160),
    ];
    pieces.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tracery, true), 16, .0055, 5, true));
  }
  const geometry = mergeGeometries(pieces);
  for (const piece of pieces) piece.dispose();
  return geometry;
}

export function createChristmasTree(camera) {
  const group = new THREE.Group();
  group.name = 'Christmas tree';
  const tree = new THREE.Group();
  tree.name = 'Tree branches';
  tree.position.set(X, .13 * treeHeightScale, Z);
  tree.scale.set(treeWidthScale, treeHeightScale, treeWidthScale);
  group.add(tree);

  const bark = new THREE.MeshStandardMaterial({ color: 0x46291b, roughness: 0.94 });
  const pine = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.90 });
  const gold = new THREE.MeshStandardMaterial({
    color: 0xeeaa42, metalness: 0.53, roughness: 0.24, emissive: 0x503206, emissiveIntensity: 0.23,
  });
  const potMetal = new THREE.MeshStandardMaterial({ color: 0x402623, metalness: 0.51, roughness: 0.42 });

  function add(parent, geometry, material, x, y, z, castShadow = false) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  const rug = makeRug();
  rug.name = 'Woven tree rug';
  rug.rotation.x = -Math.PI / 2;
  rug.scale.set(treeWidthScale, treeWidthScale, 1);
  rug.position.set(X - 0.07, 0.008, Z + 0.05);
  rug.receiveShadow = true;
  group.add(rug);
  const potContact = createFloorContact('Tree pot contact shadow', .90 * treeWidthScale, .89 * treeWidthScale, .64);
  potContact.position.set(X, .010, Z);
  group.add(potContact);
  add(group, new THREE.CylinderGeometry(.265, .233, .23, 28), potMetal, X, .123 * treeHeightScale, Z, true)
    .scale.set(treeWidthScale, treeHeightScale, treeWidthScale);
  add(group, new THREE.CylinderGeometry(.276, .276, .019, 28), gold, X, .222 * treeHeightScale, Z)
    .scale.set(treeWidthScale, treeHeightScale, treeWidthScale);
  add(tree, new THREE.CylinderGeometry(0.031, 0.115, 2.48, 10), bark, 0, 1.20, 0);
  const hullMaterial = new THREE.MeshBasicMaterial();
  hullMaterial.visible = false;
  const pickHull = add(tree, new THREE.CylinderGeometry(0.075, 0.89, 2.48, 12), hullMaterial, 0, 1.42, 0);
  const interactableTargets = [pickHull];

  const rand = seededRandom(142391);
  const branchColors = [0x234e37, 0x315d40, 0x375b41, 0x446447, 0x274735, 0x3a684c].map(hex => new THREE.Color(hex));
  const branches = [];
  const innerBranches = [];
  for (let level = 0; level < whorls; level++) {
    const t = level / (whorls - 1);
    const y = 0.35 + t * 2.25;
    const radius = crownRadius(y);
    const count = Math.round(34 - t * 16);
    for (let i = 0; i < count; i++) {
      const angle = i * tau / count + level * goldAngle + (rand() - 0.5) * 0.14;
      const root = radius * (0.16 + rand() * 0.26);
      const pitch = .15 + rand() * .35 - t * .19;
      const roll = (rand() - 0.5) * 1.94;
      branches.push({
        position: new THREE.Vector3(root * Math.sin(angle), y + (rand() - 0.5) * 0.13, root * Math.cos(angle)),
        rotation: new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, angle, roll, 'YXZ')),
        scale: (radius - root) * (1.12 + (rand() - .5) * .31),
        palette: Math.floor(rand() * branchColors.length),
      });
      if (i % 3 === 1) {
        const inner = angle + 0.38;
        innerBranches.push({
          position: new THREE.Vector3(0.05 * Math.sin(inner), y - 0.023, 0.05 * Math.cos(inner)),
          rotation: new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch - 0.29, inner, roll + 0.27, 'YXZ')),
          scale: radius * (0.52 + rand() * 0.29),
          palette: Math.floor(rand() * branchColors.length),
        });
      }
    }
    for (let i = 0; i < 7; i++) {
      const angle = level * goldAngle + i * tau / 7 + (rand() - 0.5) * 0.42;
      innerBranches.push({
        position: new THREE.Vector3(0, y - 0.062 + (rand() - 0.5) * 0.12, 0),
        rotation: new THREE.Quaternion().setFromEuler(new THREE.Euler(
          -0.30 + rand() * 0.45, angle, (rand() - 0.5) * 2.1, 'YXZ',
        )),
        scale: radius * (0.60 + rand() * 0.23),
        palette: Math.floor(rand() * branchColors.length),
      });
    }
  }
  const fullSprig = pineSprig();
  const simpleSprig = pineSprig(false);
  // Resolve the dense, overlapping needles in depth before running their PBR shader.
  const depthMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false });
  function addFoliage(name, entries) {
    const foliage = batchDecorations(tree, name, fullSprig, pine, entries, branchColors);
    foliage.receiveShadow = true;
    const depth = new THREE.InstancedMesh(fullSprig, depthMaterial, entries.length);
    depth.name = name + ' depth';
    depth.instanceMatrix = foliage.instanceMatrix;
    depth.boundingSphere = foliage.boundingSphere;
    depth.renderOrder = -1;
    depth.userData.ignorePicking = true;
    tree.add(depth);
    return { foliage, depth };
  }
  const outer = addFoliage('Tree branch instances', branches);
  const inner = addFoliage('Interior tree sprigs', innerBranches);
  const treeCenter = new THREE.Vector3(X, 1.3, Z);
  function setBranchDetail() {
    const high = state.quality === 'HIGH';
    const close = camera.position.distanceToSquared(treeCenter) < 3 ** 2;
    outer.foliage.geometry = outer.depth.geometry = high ? fullSprig : simpleSprig;
    inner.foliage.geometry = inner.depth.geometry = high && close ? fullSprig : simpleSprig;
    outer.depth.visible = inner.depth.visible = high;
  }
  on('quality', setBranchDetail);
  setBranchDetail();

  const crown = add(tree, crownGeometry(), new THREE.MeshStandardMaterial({
    color: 0xefc479, metalness: .55, roughness: .31, emissive: 0xffbe68, emissiveIntensity: 1.56,
  }), 0, 2.61, 0);
  crown.name = 'Gothic gold tree crown';
  crown.rotation.y = -.22;
  crown.layers.enable(deckReflectionLayer);
  const crownTarget = add(tree, new THREE.CylinderGeometry(.18, .15, .31, 12), hullMaterial, 0, 2.76, 0);
  interactableTargets.push(crownTarget);
  const haloMap = decorationTexture(128, ctx => {
    const gradient = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(255,228,170,0.86)');
    gradient.addColorStop(0.22, 'rgba(255,203,117,0.43)');
    gradient.addColorStop(0.55, 'rgba(245,146,51,0.14)');
    gradient.addColorStop(1, 'rgba(224,105,23,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  });
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: haloMap, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .54,
  }));
  halo.name = 'Golden crown halo';
  halo.position.set(.032, 2.76, -.15);
  halo.scale.set(.88, .88, 1);
  tree.add(halo);
  const amber = 0xffb85c;
  const lowerLight = new THREE.PointLight(amber, 5.35, 4.2, 2);
  lowerLight.name = 'Tree amber light at the presents';
  lowerLight.position.set(1.77, 1.06, -1.45);
  const upperLight = new THREE.PointLight(amber, 1.85, 3.2, 2);
  upperLight.name = 'Tree amber light near the crown';
  upperLight.position.set(2.01, 2.61, -1.71);
  lowerLight.layers.enable(deckReflectionLayer);
  upperLight.layers.enable(deckReflectionLayer);
  group.add(lowerLight, upperLight);

  const bulbBases = [0xfff3e6, 0xffe8cc, 0xffffff, 0xfff6e5, 0xffedd2].map(hex => new THREE.Color(hex));
  const ornamentColors = [0x913852, 0xd7a14d, 0x40323b, 0x763247, 0xe9b965].map(hex => new THREE.Color(hex));
  const bulbs = [];
  const ornaments = [];
  const shellPoint = (angle, y, offset) => {
    const radius = crownRadius(y + 0.08) + offset;
    return new THREE.Vector3(radius * Math.sin(angle), y, radius * Math.cos(angle));
  };
  function addBulbs(count, random, offset) {
    for (let i = 0; i < count; i++) {
      const y = .24 + i / (count - 1) * 2.38 + (random() - .5) * .061;
      const angle = goldAngle * i + (random() - .5) * .60 + offset;
      bulbs.push({ position: shellPoint(angle, y, .030 + (random() - .38) * .13),
        scale: .68 + random() * .55, palette: i % bulbBases.length, phase: random() * tau });
    }
  }
  addBulbs(416, rand, 0);
  addBulbs(112, seededRandom(927401), 1.37);
  for (let i = 0; i < 32; i++) {
    const y = 0.33 + i / 31 * 2.07 + (rand() - 0.5) * 0.15;
    const angle = goldAngle * i + 0.84;
    ornaments.push({ position: shellPoint(angle, y, -0.025 + rand() * 0.044),
      scale: 0.065 + rand() * 0.029, palette: i % ornamentColors.length });
  }
  const bulbFinish = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffcf75).multiplyScalar(1.89) });
  const lights = batchDecorations(tree, 'Tree light instances', new THREE.IcosahedronGeometry(.008, 0),
    bulbFinish, bulbs, bulbBases);
  lights.instanceColor.setUsage(THREE.DynamicDrawUsage);
  lights.layers.enable(deckReflectionLayer);
  const ornamentSphere = new THREE.SphereGeometry(1, 20, 14);
  const fruitMap = decorationTexture(384, ctx => {
    ctx.fillStyle = '#793b62';
    ctx.fillRect(0, 0, 384, 384);
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 5; col++) {
        ctx.save();
        ctx.translate(36 + col * 78 + row % 2 * 14, 36 + row * 78);
        ctx.rotate(row * .39 + col * .59);
        for (const [width, color] of [[9, '#442842'], [4.6, '#b76f8b']]) {
          ctx.strokeStyle = color;
          ctx.lineWidth = width;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(29, 9);
          ctx.bezierCurveTo(21, 35, -26, 28, -25, -4);
          ctx.bezierCurveTo(-25, -30, 16, -22, 15, -4);
          ctx.bezierCurveTo(15, 10, -3, 12, -4, 1);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  });
  const baubles = batchDecorations(tree, 'Tree ornament instances', ornamentSphere,
    new THREE.MeshStandardMaterial({ metalness: .72, roughness: .22 }), ornaments.filter((_, i) => i % 5 !== 2), ornamentColors);
  const fruit = batchDecorations(tree, 'Tree devil fruit ornaments', ornamentSphere,
    new THREE.MeshStandardMaterial({ map: fruitMap, metalness: .49, roughness: .28 }),
    ornaments.filter((_, i) => i % 5 === 2));
  for (const batch of [baubles, fruit]) {
    batch.userData.interactable = { label: '点击圣诞树装饰球', sound: 'ornament', onClick: shakeTree };
    interactableTargets.push(batch);
  }
  const caps = ornaments.map(({ position, scale }) => ({
    position: position.clone().add(new THREE.Vector3(0, scale * 0.98, 0)), scale,
  }));
  batchDecorations(tree, 'Gold ornament caps', new THREE.CylinderGeometry(0.26, 0.30, 0.31, 8), gold, caps);
  const bulbTint = new THREE.Color();

  const snowflakes = [];
  const candyCanes = [];
  const hangingPose = (angle, y, size) => ({
    position: shellPoint(angle, y, 0.035), scale: size,
    rotation: new THREE.Quaternion().setFromEuler(new THREE.Euler(
      (rand() - 0.5) * 0.34, angle, (rand() - 0.5) * 0.53, 'YXZ',
    )),
  });
  for (let i = 0; i < 7; i++) {
    snowflakes.push(hangingPose(0.58 + i * goldAngle, 0.48 + i * 0.26, 0.057 + rand() * 0.023));
  }
  for (let i = 0; i < 6; i++) {
    candyCanes.push(hangingPose(1.72 + i * goldAngle, 0.42 + i * 0.29, 0.20 + rand() * 0.047));
  }
  batchDecorations(tree, 'Snowflake ornaments', snowflakeGeometry(),
    new THREE.MeshStandardMaterial({ color: 0xf4ece1, roughness: 0.79, side: THREE.DoubleSide }), snowflakes);
  const caneProfile = new THREE.CatmullRomCurve3([
    [0, -0.57, 0], [0, -0.24, 0], [0, 0.19, 0], [0.04, 0.41, 0],
    [0.18, 0.53, 0], [0.37, 0.50, 0], [0.48, 0.36, 0], [0.48, 0.21, 0],
  ].map(point => new THREE.Vector3(...point)));
  const candyMap = decorationTexture(128, ctx => {
    ctx.fillStyle = '#f5e8d0';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#b42129';
    for (let x = 1; x < 128; x += 16) ctx.fillRect(x, 0, 7, 128);
  });
  batchDecorations(tree, 'Striped candy canes', new THREE.TubeGeometry(caneProfile, 30, 0.063, 7, false),
    new THREE.MeshStandardMaterial({ map: candyMap, roughness: 0.48 }), candyCanes);

  const bellShell = new THREE.LatheGeometry([
    [0, 0.061], [0.026, 0.059], [0.037, 0.042], [0.045, 0.005], [0.061, -0.028],
    [0.067, -0.040], [0.061, -0.049], [0.050, -0.047], [0.043, -0.018], [0.024, 0.032],
  ].map(([x, y]) => new THREE.Vector2(x, y)), 20);
  const bellLoop = new THREE.TorusGeometry(0.019, 0.005, 6, 12);
  const striker = new THREE.SphereGeometry(0.016, 8, 6);
  const bellGeometry = mergeGeometries([bellShell, bellLoop.translate(0, .064, 0), striker.translate(0, -.049, 0)]);
  bellShell.dispose();
  bellLoop.dispose();
  striker.dispose();
  const hanging = [];
  for (const [index, angle] of [1.4, 0.27, 2.53, 0.98, 3.2, 5.05].entries()) {
    const y = 0.35 + index * 0.27;
    const bell = new THREE.Group();
    bell.name = 'Gold bell';
    bell.position.copy(shellPoint(angle, y, 0.025));
    bell.rotation.set(0.10 * Math.sin(index), 0, 0.08 * Math.cos(index));
    add(bell, bellGeometry, gold, 0, 0, 0);
    bell.visible = false;
    tree.add(bell);
    hanging.push(bell);
  }
  const mountedBells = hanging.slice();
  const bellBatch = batchDecorations(tree, 'Hanging bell instances', bellGeometry, gold,
    mountedBells.map(bell => ({ position: bell.position, rotation: bell.quaternion, scale: 1 })));
  bellBatch.receiveShadow = true;
  const bellMatrix = new THREE.Matrix4();

  const pending = [];
  const falling = [];
  const spin = new THREE.Vector3();
  let energy = 0;
  let phase = 0;
  let elapsed = 0;
  let spectrum = 0;
  let lastLightingUpdate = -Infinity;
  let swaying = false;
  for (const child of group.children) if (child !== tree) freezeTransform(child);
  for (const child of tree.children) {
    if (child.isGroup) {
      for (const mesh of child.children) freezeTransform(mesh);
    } else freezeTransform(child);
  }
  freezeTransform(tree);

  function shakeTree() {
    energy = Math.min(1.4, energy + 0.94);
    if (phase === 0) phase = 0.08;
    const count = Math.min(hanging.length, 2 + Math.floor(Math.random() * 2));
    for (let i = 0; i < count; i++) {
      const [bell] = hanging.splice(Math.floor(Math.random() * hanging.length), 1);
      pending.push({ bell, release: elapsed + 0.12 + i * 0.09 + Math.random() * 0.07 });
    }
  }

  function dropBell(bell) {
    const slot = mountedBells.indexOf(bell);
    const last = mountedBells.pop();
    if (last !== bell) {
      mountedBells[slot] = last;
      bellBatch.getMatrixAt(mountedBells.length, bellMatrix);
      bellBatch.setMatrixAt(slot, bellMatrix);
    }
    bellBatch.count = mountedBells.length;
    bellBatch.instanceMatrix.needsUpdate = true;
    group.attach(bell);
    bell.visible = true;
    const body = registerMovableProp(bell, { kind: 'bell', radius: BELL_RADIUS * treeWidthScale });
    const dx = bell.position.x - X;
    const dz = bell.position.z - Z;
    body.velocity.set(dx * 0.83 + (Math.random() - 0.5) * 0.53, 0.14, dz * 0.91 + 0.22);
    body.angularVelocity.set(2 + Math.random() * 3, Math.random() * 4 - 2, dx * -4.2);
    falling.push(body);
  }

  function updateBell({ object, velocity, angularVelocity, radius }, delta) {
    const p = object.position;
    if (p.y === radius && velocity.lengthSq() < 0.0001 && angularVelocity.lengthSq() < 0.0001) return;
    velocity.y -= 9.81 * delta;
    p.addScaledVector(velocity, delta);
    if (p.y <= radius) {
      p.y = radius;
      velocity.y = velocity.y < -0.72 ? -velocity.y * 0.36 : 0;
      const friction = Math.exp(-2.8 * delta);
      velocity.x *= friction;
      velocity.z *= friction;
      angularVelocity.y *= Math.exp(-4.2 * delta);
      angularVelocity.x = THREE.MathUtils.damp(angularVelocity.x, velocity.z / radius, 11, delta);
      angularVelocity.z = THREE.MathUtils.damp(angularVelocity.z, -velocity.x / radius, 11, delta);
    }
    const xLimit = 4 - radius;
    const zLimit = 3.5 - radius;
    if (Math.abs(p.x) >= xLimit) {
      p.x = Math.sign(p.x) * xLimit;
      velocity.x *= -0.51;
    }
    if (Math.abs(p.z) >= zLimit) {
      p.z = Math.sign(p.z) * zLimit;
      velocity.z *= -0.51;
    }
    const angularSpeed = angularVelocity.length();
    if (angularSpeed > 0.001) object.rotateOnWorldAxis(spin.copy(angularVelocity).normalize(), angularSpeed * delta);
  }

  function update(delta) {
    setBranchDetail();
    elapsed += delta;
    spectrum = THREE.MathUtils.damp(spectrum, state.audioLevel, 6, delta);
    if (group.visible && elapsed - lastLightingUpdate >= 1 / 30) {
      lastLightingUpdate = elapsed;
      bulbs.forEach(({ palette, phase }, index) => {
        const breath = .092 * Math.sin(elapsed * (1.35 + palette * .13) + phase);
        const flicker = .026 * Math.sin(elapsed * 4.2 + phase * 2.5);
        lights.setColorAt(index, bulbTint.copy(bulbBases[palette]).multiplyScalar(.98 + breath + flicker + spectrum * .062));
      });
      lights.instanceColor.needsUpdate = true;
    }
    if (energy > 0.006) {
      swaying = true;
      phase += delta * 13;
      energy *= Math.exp(-3.0 * delta);
      tree.rotation.z = Math.sin(phase) * energy * 0.13;
      tree.rotation.x = Math.sin(phase * 1.25 + 0.6) * energy * 0.07;
      tree.updateMatrix();
    } else if (swaying) {
      swaying = false;
      energy = phase = 0;
      tree.rotation.set(0, 0, 0);
      tree.updateMatrix();
    }
    for (let i = pending.length - 1; i >= 0; i--) {
      if (elapsed >= pending[i].release) dropBell(pending.splice(i, 1)[0].bell);
    }
    if (!state.zeroGravity) {
      for (const bell of falling) {
        if (!bell.gravityManaged) updateBell(bell, delta);
      }
    }
  }

  tree.userData.interactable = { label: '点击摇晃圣诞树', sound: 'bells', onClick: shakeTree };
  const collider = new THREE.Box3(
    new THREE.Vector3(X - .75 * treeWidthScale, 0, Z - .77 * treeWidthScale),
    new THREE.Vector3(X + .75 * treeWidthScale, 2.85 * treeHeightScale, Z + .77 * treeWidthScale),
  );
  return { group, collider, interactableTargets, shakeTree, update };
}
