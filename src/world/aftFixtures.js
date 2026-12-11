import * as THREE from 'three';
import { compassRose, ghostCrest } from './maritimeArt.js';

// Aft hatch, wreath and lockers adapted from artemis-original (MIT).
// Attribution is included in public/licenses/artemis-original.txt.
function label(add, x, y, z, width, title, subtitle = '') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = subtitle ? 144 : 88;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#221916';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#896446';
  ctx.lineWidth = 3;
  ctx.strokeRect(5, 5, canvas.width - 10, canvas.height - 10);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#e6bc8f';
  ctx.font = '600 43px monospace';
  ctx.fillText(title, 256, subtitle ? 53 : 46, 470);
  if (subtitle) {
    ctx.fillStyle = '#ad8f73';
    ctx.font = '23px monospace';
    ctx.fillText(subtitle, 256, 108, 460);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const sign = add(new THREE.PlaneGeometry(width, width * canvas.height / 512),
    new THREE.MeshBasicMaterial({ map, color: 0xc9b49a }), x, y, z);
  sign.name = title;
  sign.rotation.y = Math.PI;
}

function makeWreath(add, hatchX) {
  const centerY = 2.01;
  const frontZ = 3.236;
  const stem = new THREE.MeshStandardMaterial({
    color: 0x263525, roughness: 0.92, emissive: 0x2e4c2a, emissiveIntensity: 0.28,
  });
  const ribbon = new THREE.MeshStandardMaterial({
    color: 0x682933, metalness: 0.12, roughness: 0.65, emissive: 0x522029, emissiveIntensity: 0.5,
  });
  const berries = new THREE.MeshBasicMaterial({ color: 0xc78f57 });
  add(new THREE.TorusGeometry(0.29, 0.041, 8, 36), stem, hatchX, centerY, frontZ);

  const leafCount = 144;
  const needles = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), stem, leafCount);
  needles.name = 'Thousand Sunny evergreen wreath';
  const lights = new THREE.InstancedMesh(new THREE.SphereGeometry(0.012, 7, 5), berries, 15);
  const item = new THREE.Object3D();
  const tint = new THREE.Color();
  for (let i = 0; i < leafCount; i++) {
    const angle = i * 2.399963;
    const variety = (i * 37 % 53) / 52;
    const radius = 0.263 + variety * 0.066;
    item.position.set(hatchX + Math.cos(angle) * radius, centerY + Math.sin(angle) * radius,
      frontZ - 0.019 - variety * 0.038);
    item.rotation.set(0.45 * Math.sin(i * 1.91), 0.32 * Math.cos(i * 1.43), angle + 0.72);
    item.scale.set(0.045 + variety * 0.025, 0.014 + variety * 0.005, 0.017);
    item.updateMatrix();
    needles.setMatrixAt(i, item.matrix);
    needles.setColorAt(i, tint.setRGB(0.49 + variety * 0.44, 0.66 + variety * 0.32, 0.45 + variety * 0.43));
  }
  for (let i = 0; i < lights.count; i++) {
    const angle = i * (Math.PI * 2 / lights.count) + 0.13 * Math.sin(i * 5);
    const radius = 0.29 + 0.022 * Math.sin(i * 7);
    item.position.set(hatchX + Math.cos(angle) * radius, centerY + Math.sin(angle) * radius, frontZ - 0.078);
    item.rotation.set(0, 0, 0);
    item.scale.setScalar(0.71 + (i % 3) * 0.17);
    item.updateMatrix();
    lights.setMatrixAt(i, item.matrix);
  }
  const bowShape = new THREE.SphereGeometry(1, 12, 8);
  const knot = add(bowShape, ribbon, hatchX, centerY - 0.295, frontZ - 0.083);
  knot.scale.set(0.047, 0.038, 0.029);
  for (const side of [-1, 1]) {
    const loop = add(bowShape, ribbon, hatchX + side * 0.072, centerY - 0.293, frontZ - 0.076);
    loop.scale.set(0.086, 0.036, 0.024);
    loop.rotation.z = side * 0.4;
    const tail = add(bowShape, ribbon, hatchX + side * 0.049, centerY - 0.361, frontZ - 0.062);
    tail.scale.set(0.024, 0.077, 0.014);
    tail.rotation.z = side * 0.36;
  }
  return [needles, lights];
}

function addPirateFlag(add, brass) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  const cloth = ctx.createLinearGradient(0, 0, 512, 320);
  cloth.addColorStop(0, '#392b32');
  cloth.addColorStop(.60, '#50343e');
  cloth.addColorStop(1, '#2a252c');
  ctx.fillStyle = cloth;
  ctx.fillRect(0, 0, 512, 320);
  ctx.fillStyle = 'rgba(161,124,116,.14)';
  for (let x = 0; x < 512; x += 3) ctx.fillRect(x, 0, 1, 320);
  for (let y = 0; y < 320; y += 4) ctx.fillRect(0, y, 512, 1);
  ctx.strokeStyle = '#a57d69';
  ctx.lineWidth = 2.3;
  ctx.strokeRect(15, 15, 482, 290);
  ctx.setLineDash([5, 5]);
  ctx.strokeRect(23, 23, 466, 274);
  ghostCrest(ctx, 256, 177, 207, { paper: '#cbb5a4', ink: '#3c2931', rose: '#a46d7c' });

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const canvasGeometry = new THREE.PlaneGeometry(1.19, .74, 16, 10);
  const { position, uv } = canvasGeometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const fall = 1 - uv.getY(i);
    position.setY(i, position.getY(i) - fall * .031 * Math.sin(x * 5 + .6));
    position.setZ(i, .022 + fall * .028 * Math.sin(x * 14 + fall * 1.6));
  }
  canvasGeometry.computeVertexNormals();
  const flag = add(canvasGeometry, new THREE.MeshStandardMaterial({
    map, roughness: .97, emissiveMap: map, emissive: 0xffd2bc, emissiveIntensity: .29,
  }), -1.87, 2.37, 3.319);
  flag.name = 'Crowned ghost pirate flag';
  flag.rotation.y = Math.PI;
  const pole = add(new THREE.CylinderGeometry(.017, .017, 1.30, 8), brass, -1.87, 2.746, 3.295);
  pole.rotation.z = Math.PI / 2;
}

function addEternalPose(add, brass, x, z) {
  const diskY = 1.021;
  const tilt = -.34;
  add(new THREE.CylinderGeometry(.19, .218, .042, 18), brass, x, .943, z);
  add(new THREE.CylinderGeometry(.151, .167, .074, 18), brass, x, diskY - .023, z).rotation.x = tilt;
  const mapCanvas = document.createElement('canvas');
  mapCanvas.width = mapCanvas.height = 256;
  const ctx = mapCanvas.getContext('2d');
  ctx.fillStyle = '#a88450';
  ctx.fillRect(0, 0, 256, 256);
  compassRose(ctx, 128, 128, 94, '#5b4630', '#724e3d');
  ctx.fillStyle = '#6f373a';
  ctx.beginPath();
  ctx.moveTo(128, 43);
  ctx.lineTo(146, 125);
  ctx.lineTo(128, 138);
  ctx.lineTo(110, 125);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#dcc393';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', 128, 28);
  ctx.fillText('S', 128, 241);
  const map = new THREE.CanvasTexture(mapCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const dial = add(new THREE.CircleGeometry(.144, 24), new THREE.MeshBasicMaterial({
    color: 0xc3ad95, map,
  }), x, diskY + .014, z - .013);
  dial.name = 'Eternal Pose compass dial';
  dial.rotation.set(-Math.PI / 2 + tilt, 0, .31);

  const dome = new THREE.LatheGeometry([
    new THREE.Vector2(.186, 0), new THREE.Vector2(.190, .08), new THREE.Vector2(.178, .155),
    new THREE.Vector2(.135, .223), new THREE.Vector2(.073, .255), new THREE.Vector2(0, .265),
  ], 20);
  const glass = add(dome, new THREE.MeshStandardMaterial({
    color: 0xc3b997, roughness: .22, metalness: .10, opacity: .23, transparent: true, depthWrite: false,
  }), x, .959, z);
  glass.name = 'Eternal Pose glass dome';
  add(new THREE.SphereGeometry(.021, 10, 7), brass, x, 1.238, z);
}

function addTreasureChest(cabin, add, panel, wood, brass) {
  const x = 2.22;
  const z = 2.585;
  const width = .61;
  const depth = .40;
  const hinge = new THREE.Vector3(x, .303, z + depth / 2);
  panel(wood, width, .068, depth, x, .042, z, 0, .018);
  for (const side of [-1, 1]) {
    panel(wood, width, .245, .046, x, .183, z + side * .177, 0, .013);
    panel(wood, .050, .245, .35, x + side * .28, .183, z, 0, .013);
    panel(brass, .038, .225, .026, x + side * .238, .174, z - .209, 0, .008);
  }
  for (const y of [.075, .282]) {
    panel(brass, width, .024, .025, x, y, z - .209, 0, .006);
  }
  panel(brass, .071, .076, .026, x, .226, z - .218, 0, .010);
  const angle = THREE.MathUtils.degToRad(20);
  const axis = new THREE.Vector3(1, 0, 0);
  const top = add(new THREE.BoxGeometry(width + .025, .052, depth + .02), wood, ...hinge);
  top.name = 'Treasure chest open lid';
  top.position.add(new THREE.Vector3(0, .024, -depth / 2).applyAxisAngle(axis, angle));
  top.rotation.x = angle;
  const lidEdge = add(new THREE.BoxGeometry(width + .035, .026, .025), brass, ...hinge);
  lidEdge.position.add(new THREE.Vector3(0, .030, -depth - .012).applyAxisAngle(axis, angle));
  lidEdge.rotation.x = angle;
  for (const side of [-1, 1]) {
    const band = add(new THREE.BoxGeometry(.039, .012, depth + .022), brass, ...hinge);
    band.position.add(new THREE.Vector3(side * .238, .053, -depth / 2).applyAxisAngle(axis, angle));
    band.rotation.x = angle;
  }

  const coinCount = 23;
  const coinMaterial = new THREE.MeshStandardMaterial({
    color: 0xd6ad67, metalness: .60, roughness: .48, emissive: 0xb07637, emissiveIntensity: .18,
  });
  const coins = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, .13, 10), coinMaterial, coinCount);
  coins.name = 'Treasure chest coins';
  const disk = new THREE.Object3D();
  const tint = new THREE.Color();
  for (let i = 0; i < coinCount; i++) {
    const angle = i * 2.399963;
    const distance = Math.sqrt(i / coinCount);
    disk.position.set(x + Math.cos(angle) * distance * .217,
      .288 - distance * .043 + .014 * Math.sin(i * 5), z + Math.sin(angle) * distance * .132);
    disk.scale.setScalar(.035 + (i % 7) * .0021);
    disk.rotation.set(.34 * Math.cos(i * 7), i * .71, .42 * Math.sin(i * 3));
    disk.updateMatrix();
    coins.setMatrixAt(i, disk.matrix);
    coins.setColorAt(i, tint.setRGB(.69 + i % 4 * .10, .67 + i % 5 * .062, .63 + i % 7 * .05));
  }
  cabin.add(coins);
  return new THREE.Box3(new THREE.Vector3(x - .318, 0, z - .24),
    new THREE.Vector3(x + .318, .485, z + .223));
}

export function addAftFixtures(cabin, add, panel, hatchX, { bronze, darkWood, frame, graphite }, wanted) {
  const brass = new THREE.MeshStandardMaterial({
    color: 0x997252, metalness: 0.56, roughness: 0.46, emissive: 0x916039, emissiveIntensity: 0.23,
  });
  const pressureSkin = bronze.clone();
  pressureSkin.emissive.setHex(0x6b4b35);
  pressureSkin.emissiveIntensity = 0.28;
  const lockerWood = darkWood.clone();
  lockerWood.emissive.setHex(0x633a23);
  lockerWood.emissiveIntensity = 0.32;
  const backPanel = (material, width, height, depth, x, y, z, radius = 0.022) =>
    panel(material, width, height, depth, x, y, z, Math.PI, radius);

  for (const side of [-1, 1]) {
    const x = hatchX + side * 0.374;
    backPanel(pressureSkin, 0.723, 2.23, 0.054, x, 1.41, 3.306, 0.047);
    backPanel(frame, 0.091, 1.86, 0.026, hatchX + side * 0.681, 1.41, 3.267, 0.013);
    for (const y of [0.57, 2.36]) {
      backPanel(brass, 0.196, 0.044, 0.032, hatchX + side * 0.57, y, 3.256, 0.01);
    }
  }
  backPanel(graphite, 0.022, 2.16, 0.012, hatchX, 1.39, 3.276, 0.004);
  backPanel(graphite, 0.38, 0.35, 0.075, hatchX, 1.24, 3.261, 0.051);
  add(new THREE.TorusGeometry(0.135, 0.016, 8, 28), brass, hatchX, 1.24, 3.204);
  const hub = add(new THREE.CylinderGeometry(0.052, 0.057, 0.034, 16), brass, hatchX, 1.24, 3.191);
  hub.rotation.x = Math.PI / 2;
  const spoke = new THREE.BoxGeometry(0.095, 0.019, 0.018);
  for (let i = 0; i < 5; i++) {
    const angle = i * Math.PI * 2 / 5;
    add(spoke, brass, hatchX + Math.cos(angle) * 0.071, 1.24 + Math.sin(angle) * 0.071, 3.205).rotation.z = angle;
  }
  label(add, hatchX, 2.819, 3.299, 1.12, 'THOUSAND SUNNY · 02', 'GRAND LINE');
  cabin.add(...makeWreath(add, hatchX));
  addPirateFlag(add, brass);

  const storageX = 2.64;
  const storageZ = 3.271;
  backPanel(graphite, 1.91, 2.57, 0.447, storageX, 1.382, storageZ, 0.083);
  backPanel(pressureSkin, 1.85, 0.29, 0.095, storageX, 2.61, 3.05, 0.028);
  backPanel(pressureSkin, 1.84, 0.12, 0.09, storageX, 0.21, 3.071, 0.019);
  label(add, storageX, 2.61, 2.99, 0.94, 'STRAW HAT CREW');
  for (let i = 0; i < 3; i++) {
    const x = storageX + (i - 1) * 0.588;
    backPanel(pressureSkin, 0.566, 2.1, 0.093, x, 1.365, 3.048, 0.032);
    backPanel(lockerWood, 0.506, 1.993, 0.043, x, 1.365, 2.996, 0.022);
    backPanel(graphite, 0.391, 0.21, 0.026, x, 2.154, 2.967, 0.019);
    for (let slat = 0; slat < 4; slat++) {
      backPanel(brass, 0.35, 0.011, 0.016, x, 2.096 + slat * 0.036, 2.952, 0.004);
    }
    backPanel(graphite, 0.105, 0.261, 0.041, x - 0.152, 1.39, 2.96, 0.018);
    backPanel(brass, 0.025, 0.187, 0.038, x - 0.162, 1.39, 2.92, 0.009);
    label(add, x, 1.87, 2.963, 0.171, `0${i + 1}`);
  }
  const luffy = add(wanted.geometry(1, .34, .453), wanted.material, storageX + .65, 1.55, 2.967);
  luffy.rotation.set(0, Math.PI, -.085, 'YXZ');
  luffy.name = 'Locker WANTED parchments';
  const zoro = add(wanted.geometry(2, .35, .467), wanted.material, storageX - .52, 1.64, 2.967);
  zoro.rotation.set(0, Math.PI, .063, 'YXZ');
  zoro.name = luffy.name;

  const standX = 3.16;
  const standZ = 2.275;
  backPanel(graphite, 0.68, 0.12, 0.58, standX, 0.063, standZ, 0.034);
  backPanel(lockerWood, 0.6, 0.72, 0.51, standX, 0.458, standZ, 0.059);
  backPanel(pressureSkin, 0.71, 0.097, 0.61, standX, 0.847, standZ, 0.034);
  backPanel(graphite, 0.53, 0.03, 0.46, standX, 0.907, standZ, 0.014);
  label(add, standX, 0.659, standZ - 0.261, 0.42, 'ETERNAL POSE');
  addEternalPose(add, brass, standX, standZ);

  return [
    new THREE.Box3(new THREE.Vector3(storageX - 0.955, 0, 2.904),
      new THREE.Vector3(storageX + 0.955, 2.667, 3.5)),
    new THREE.Box3(new THREE.Vector3(standX - 0.355, 0, standZ - 0.305),
      new THREE.Vector3(standX + 0.355, 1.259, standZ + 0.305)),
    addTreasureChest(cabin, add, panel, lockerWood, brass),
  ];
}
