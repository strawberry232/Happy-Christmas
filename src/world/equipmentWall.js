import * as THREE from 'three';
import { TRACKS } from '../core/audio.js';
import { on } from '../core/state.js';
import { compassRose } from './maritimeArt.js';

// Adapted from equipmentWall() in artemis-original/src/ship.js (MIT).
// Attribution is included in public/licenses/artemis-original.txt.
const modules = [
  [0, 2.50, 1.10, 1.47],
  [1.10, 2.50, .53, .72], [1.63, 2.50, .61, .72], [2.24, 2.50, .78, .72],
  [1.10, 3.22, .90, .75], [2, 3.22, 1.02, .75],
  [0, 3.97, 1.16, .44], [1.16, 3.97, .54, .44], [1.70, 3.97, 1.32, .44],
  [0, 1.72, .65, .78], [.65, 1.72, .84, .78], [1.49, 1.72, .74, .78], [2.23, 1.72, .79, .78],
  [0, .77, 1.19, .95], [1.19, .77, .85, .95], [2.04, .77, .98, .95],
  [0, .21, .84, .56], [.84, .21, 1.03, .56], [1.87, .21, 1.15, .56],
  [0, 4.41, .69, .35], [.69, 4.41, 1.24, .35], [1.93, 4.41, 1.09, .35],
];
const fittings = [
  { 0: 'rack', 4: 'vertical', 8: 'light', 10: 'vent', 11: 'light', 15: 'light' },
  { 5: 'vent', 8: 'light', 9: 'readout', 12: 'vertical', 19: 'light' },
];

function statusScreen() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#09070a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#49362d';
  ctx.strokeRect(8, 8, 496, 176);
  ctx.fillStyle = '#8e775f';
  ctx.font = 'bold 38px monospace';
  ctx.fillText('LOG POSE', 27, 61);
  ctx.fillStyle = '#746459';
  ctx.font = '24px "Microsoft YaHei", sans-serif';
  ctx.fillText('GRAND LINE · 航行日志', 27, 102);
  compassRose(ctx, 430, 91, 49, '#7b5b5b', '#645147');
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const writeTrack = ({ title }) => {
    ctx.fillStyle = '#09070a';
    ctx.fillRect(23, 117, 346, 47);
    ctx.fillStyle = '#80636b';
    ctx.font = '24px "Microsoft YaHei", sans-serif';
    ctx.fillText(`黑胶 · ${title}`, 27, 148, 338);
    map.needsUpdate = true;
  };
  writeTrack(TRACKS[0]);
  on('audio:track', writeTrack);
  return new THREE.MeshBasicMaterial({ map });
}

function colorFaces(geometry, tint) {
  const color = new Float32Array(geometry.attributes.position.count * 3);
  for (let i = 0; i < color.length; i += 3) tint.toArray(color, i);
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
}

function coveLightMap() {
  // A static warm wash on the top course keeps its edge readable in the dark.
  const height = 64;
  const data = new Uint8Array(height * 4);
  for (let y = 0; y < height; y++) {
    const sheen = (y / (height - 1)) ** 2.6;
    data.set([Math.round(sheen * 120), Math.round(sheen * 58), Math.round(sheen * 20), 255], y * 4);
  }
  const map = new THREE.DataTexture(data, 1, height);
  map.channel = 1;
  map.minFilter = THREE.LinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export function addRightEquipmentWall(add, box, panel, wood, black, environment) {
  const yaw = -Math.PI / 2;
  const instruments = statusScreen();
  const casing = new THREE.MeshStandardMaterial({
    color: 0x2e1c15, roughness: .67, metalness: .18, envMap: environment, envMapIntensity: .14,
  });
  const veneer = new THREE.MeshStandardMaterial({
    map: wood.map, bumpMap: wood.bumpMap, bumpScale: .010,
    roughness: .63, metalness: .025, envMap: environment, envMapIntensity: .16, vertexColors: true,
    lightMap: coveLightMap(),
  });
  const hardware = new THREE.MeshStandardMaterial({
    color: 0x816044, roughness: .58, metalness: .58, emissive: 0x584032, emissiveIntensity: .10,
  });
  const warm = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffdfa8).multiplyScalar(1.17) });
  const cove = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffcf89).multiplyScalar(.10) });
  const indicator = new THREE.MeshBasicMaterial({ vertexColors: true });
  const lampTints = [0x886544, 0x536c60, 0x805967, 0x382b2d].map(code => new THREE.Color(code));
  const faceTints = [0xc9b6a1, 0xefc8ad].map(code => new THREE.Color(code));

  function insert(material, x, y, z, width, height, depth) {
    return box(material, x, y, z, depth, height, width);
  }

  // Keep all equipment faces behind x = 3.78, including the pushers and screw heads.
  box(black, 3.980, 1.691, 0, .071, 2.88, 7);
  panel(black, 6.83, .255, .278, 3.908, 3.236, 0, yaw, .022).name = 'Starboard structural beam';
  insert(casing, 3.895, 3.108, 0, 6.70, .031, .151);
  for (const x of [3.790, 3.909]) insert(black, x, 3.101, 0, 6.62, .021, .030);
  insert(cove, 3.847, 3.101, 0, 6.48, .006, .017).name = 'Recessed starboard cove light';

  const bolt = new THREE.CylinderGeometry(.012, .012, .009, 6).rotateZ(Math.PI / 2);
  const widthScale = 1.087;
  const heightScale = .609;
  for (const [bay, start] of [[0, -3.31], [1, .025]]) {
    for (const [i, [offset, level, rawWidth, rawHeight]] of modules.entries()) {
      const type = fittings[bay][i];
      const width = rawWidth * widthScale;
      const height = rawHeight * heightScale;
      const z = start + offset * widthScale + width / 2;
      const y = .19 + (level + rawHeight / 2) * heightScale;
      const variety = ((i * 17 + bay * 13) % 29) / 28;
      const depth = .043 + variety * .022;
      const face = 3.933 - depth;
      panel(casing, width - .027, height - .021, .040, 3.95, y, z, yaw, .016);
      const plate = panel(veneer, width - .073, height - .056, depth, face + depth / 2, y, z, yaw, .019, true);
      plate.name = 'Starboard beveled wooden panels';
      const { position } = plate.geometry.attributes;
      const washUv = new Float32Array(position.count * 2);
      for (let v = 0; v < position.count; v++) {
        washUv[v * 2] = .5;
        washUv[v * 2 + 1] = THREE.MathUtils.smoothstep(y + position.getY(v), 2.79, 3.11);
      }
      plate.geometry.setAttribute('uv1', new THREE.BufferAttribute(washUv, 2));
      colorFaces(plate.geometry, faceTints[variety < .5 ? 0 : 1]);
      if (!type) continue;
      for (const side of [-1, 1]) {
        for (const edge of [-1, 1]) {
          add(bolt, hardware, face - .004, y + side * (height / 2 - .046), z + edge * (width / 2 - .053));
        }
      }

      const inset = (material, insetDepth, v, u, w, h, thickness) =>
        insert(material, face - insetDepth, y + v, z + u, w, h, thickness);
      if (type === 'light' || type === 'vertical') {
        const vertical = type === 'vertical';
        const w = vertical ? .018 : width * (.37 + .17 * variety);
        const h = vertical ? height * .45 : .010;
        panel(black, w + .039, h + .034, .027, face - .006, y + .008, z, yaw, .009);
        inset(warm, .022, .008, 0, w, h, .006).name = 'Starboard warm light slots';
      } else if (type === 'vent') {
        panel(black, width * .69, height * .56, .030, face - .011, y, z, yaw, .013);
        for (let row = 0; row < 6; row++) {
          const slat = inset(casing, .026, (row - 2.5) * height * .072, 0, width * .60, height * .032, .014);
          slat.name = 'Starboard cooling louvers';
          slat.rotation.z = -.31;
        }
      } else if (type === 'readout') {
        panel(black, width * .78, height * .53, .036, face - .014, y, z, yaw, .013);
        const surface = add(new THREE.PlaneGeometry(width * .67, height * .42), instruments, face - .034, y, z);
        surface.rotation.y = yaw;
        surface.name = 'Wall instrument panel';
      } else if (type === 'rack') {
        panel(hardware, width * .85, height * .88, .039, face - .013, y, z, yaw, .019);
        panel(black, width * .79, height * .81, .034, face - .028, y, z, yaw, .014);
        for (let col = 0; col < 6; col++) {
          for (let row = 0; row < 2; row++) {
            const diode = inset(indicator, .046, height * (.24 - row * .052),
              (col - 2.5) * width * .084, .013, .008, .004);
            colorFaces(diode.geometry, lampTints[(col + row * 3) % 4]);
          }
        }
        for (let track = 0; track < 4; track++) {
          const u = (track - 1.5) * width * .157;
          inset(casing, .046, -height * .121, u, .016, height * .32, .007);
          const knobY = -height * (.22 - ((track * 3 + bay) % 5) * .046);
          inset(hardware, .062, knobY, u, .074, .035, .026).name = 'Starboard fader handles';
          inset(black, .077, knobY, u, .048, .004, .004);
        }
        for (let button = 0; button < 5; button++) {
          inset(button === 4 ? hardware : casing, .051, -height * .338,
            (button - 2) * width * .13, .053, .018, .012);
        }
      }
    }
  }

  return warm;
}
