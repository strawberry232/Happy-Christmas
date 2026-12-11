import * as THREE from 'three';
import { registerMovableProp, state } from '../core/state.js';
import { deckReflectionLayer } from '../world/deckReflection.js';

// Curled-strip geometry adapted from artemis-original/src/festive-trim.js (MIT, public/licenses/artemis-original.txt).
function ribbonGeometry(length, twist, width) {
  const positions = [];
  const indices = [];
  const segments = 24;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const angle = t * Math.PI * 2 * twist;
    const curl = t ** 1.25;
    const x = length * (t - .5) + Math.sin(angle) * .047 * curl;
    const y = .016 + (1 - Math.cos(angle)) * .030 * curl + .014 * Math.sin(t * Math.PI);
    const z = Math.sin(angle) * .071 * (.25 + curl);
    const roll = angle * .71 + t * .43;
    const edge = width * (i === 0 || i === segments ? .72 : 1);
    for (const side of [-1, 1]) {
      positions.push(x + side * Math.sin(angle) * edge * .18, y + side * Math.sin(roll) * edge * .55,
        z + side * Math.cos(roll) * edge);
    }
    const j = i * 2;
    if (i < segments) indices.push(j, j + 1, j + 2, j + 1, j + 3, j + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  const bounds = geometry.boundingBox;
  const center = bounds.getCenter(new THREE.Vector3());
  geometry.translate(-center.x, -bounds.min.y, -center.z);
  return geometry;
}

export function createDeckRibbons({ width, height, depth }) {
  const group = new THREE.Group();
  group.name = 'Curled deck ribbons';
  const finish = new THREE.MeshStandardMaterial({ roughness: .40, metalness: .51, side: THREE.DoubleSide });
  const colors = [0xae647e, 0xc2985b, 0x7a374d].map(color => new THREE.Color(color));
  const placements = [
    [-1.91, -.36, .56], [-1.60, .42, -1.08], [-1.03, -.77, .94], [-.45, -1.77, -.92],
    [-.77, .43, 2.42], [.21, -1.95, 1.12], [.12, -.46, -.37], [.87, -.01, .77],
    [1.85, -.66, -1.38], [.88, -2.33, .72], [.43, .41, -1.21], [1.46, .49, 2.11],
  ];
  const batches = [[.29, 1.14, .016], [.37, 1.47, .015], [.48, 1.82, .018]].map((shape, variant) => {
    const geometry = ribbonGeometry(...shape);
    const halfSize = geometry.boundingBox.getSize(new THREE.Vector3()).multiplyScalar(.5);
    const mesh = new THREE.InstancedMesh(geometry, finish, placements.length / 3);
    mesh.name = `Ribbon instances ${variant + 1}`;
    mesh.receiveShadow = true;
    mesh.layers.enable(deckReflectionLayer);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, height / 2, 0), Math.hypot(width, height, depth) / 2);
    group.add(mesh);

    const bodies = [];
    for (let i = variant; i < placements.length; i += 3) {
      const [x, z, yaw] = placements[i];
      const obj = new THREE.Object3D();
      obj.name = `Deck ribbon ${i + 1}`;
      obj.position.set(x, .005, z);
      obj.rotation.y = yaw;
      obj.updateMatrix();
      mesh.setMatrixAt(bodies.length, obj.matrix);
      mesh.setColorAt(bodies.length, colors[(i + Math.floor(i / 3)) % colors.length]);
      group.add(obj);
      bodies.push(registerMovableProp(obj, {
        kind: 'ribbon', radius: halfSize.length(), centerY: halfSize.y, halfExtents: halfSize.toArray(),
      }));
    }
    return { mesh, bodies };
  });

  let moving = false;
  return {
    group,
    sync() {
      const floating = state.zeroGravity || batches.some(({ bodies }) => bodies.some(body => body.gravityManaged));
      if (!floating && !moving) return;
      moving = floating;
      for (const { mesh, bodies } of batches) {
        bodies.forEach(({ object }, index) => {
          object.updateMatrix();
          mesh.setMatrixAt(index, object.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
