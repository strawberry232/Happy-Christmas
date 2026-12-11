import { Mesh } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function batchStaticMeshes(root, zoneOf, canBatch) {
  const groups = new Map();
  for (const mesh of root.children) {
    const { material, geometry } = mesh;
    if (!mesh.isMesh || mesh.isInstancedMesh || Array.isArray(material) ||
        !material.visible || material.transparent || material.isShaderMaterial || !canBatch(mesh)) continue;
    const zone = zoneOf(mesh);
    const format = Object.keys(geometry.attributes).sort().join(',');
    const key = `${zone}/${material.id}/${mesh.castShadow}/${mesh.receiveShadow}/${mesh.layers.mask}/${format}`;
    if (!groups.has(key)) groups.set(key, { zone, meshes: [] });
    groups.get(key).meshes.push(mesh);
  }

  const unused = new Set();
  for (const { zone, meshes } of groups.values()) {
    if (meshes.length < 2) continue;
    const indexed = meshes.every(mesh => mesh.geometry.index !== null);
    const parts = meshes.map(mesh => {
      mesh.updateMatrix();
      const geometry = mesh.geometry;
      return (!indexed && geometry.index ? geometry.toNonIndexed() : geometry.clone()).applyMatrix4(mesh.matrix);
    });
    const geometry = mergeGeometries(parts);
    for (const part of parts) part.dispose();
    if (!geometry) continue;
    const [first] = meshes;
    const batch = new Mesh(geometry, first.material);
    batch.name = first.name && meshes.every(mesh => mesh.name === first.name) ? first.name : zone;
    batch.castShadow = first.castShadow;
    batch.receiveShadow = first.receiveShadow;
    batch.layers.mask = first.layers.mask;
    root.add(batch);
    for (const mesh of meshes) {
      unused.add(mesh.geometry);
      mesh.removeFromParent();
    }
  }

  root.traverse(mesh => unused.delete(mesh.geometry));
  for (const geometry of unused) geometry.dispose();
}
