import * as THREE from 'three';

const directLight = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
// Local lights outside their range or cone already contribute exactly zero.
const directLighting = THREE.ShaderChunk.lights_fragment_begin.replaceAll(directLight, `if (directLight.visible) { ${directLight} }`);
const lightParameters = THREE.ShaderChunk.lights_pars_begin.replace(
  'vec3 lVector = pointLight.position - geometryPosition;', /* glsl */ `
    vec3 lVector = pointLight.position - geometryPosition;
    if (pointLight.distance > 0.0 && dot(lVector, lVector) >= pointLight.distance * pointLight.distance) {
      light.direction = vec3(0.0);
      light.color = vec3(0.0);
      light.visible = false;
      return;
    }
  `);

// The cabin view has three point lights, the reflection layer only has the two tree lights.
const overflowLighting = /* glsl */ `
  ${directLighting}
  #if NUM_POINT_LIGHTS >= 3 && defined( RE_Direct )
   if (all(greaterThanEqual(geometryPosition, giftFillMin)) && all(lessThanEqual(geometryPosition, giftFillMax))) {
    for (int i = 0; i < giftFillCount; i++) {
      vec4 source = giftFillPositions[i];
      PointLight extraGiftFill;
      extraGiftFill.position = source.xyz;
      extraGiftFill.distance = source.w;
      extraGiftFill.color = giftFillColors[i];
      extraGiftFill.decay = 2.0;
      getPointLightInfo(extraGiftFill, geometryPosition, directLight);
      if (directLight.visible) {
        RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir,
          geometryClearcoatNormal, material, reflectedLight);
      }
    }
   }
  #endif
`;

export function createGiftLighting(camera) {
  const sources = [];
  const center = new THREE.Vector3();
  const corner = new THREE.Vector3();
  const min = { value: new THREE.Vector3() };
  const max = { value: new THREE.Vector3() };
  const count = { value: 0 };
  const positions = { value: Array.from({ length: 4 }, () => new THREE.Vector4()) };
  const colors = { value: Array.from({ length: 4 }, () => new THREE.Color()) };
  const installed = new WeakSet();

  function applyMaterial(material) {
    if (!material?.isMeshStandardMaterial || installed.has(material)) return;
    installed.add(material);
    const compile = material.onBeforeCompile;
    const cacheKey = material.customProgramCacheKey();
    material.customProgramCacheKey = () => `${cacheKey}/shared-gift-fills`;
    material.onBeforeCompile = function (shader, renderer) {
      compile.call(this, shader, renderer);
      shader.uniforms.giftFillCount = count;
      shader.uniforms.giftFillPositions = positions;
      shader.uniforms.giftFillColors = colors;
      shader.uniforms.giftFillMin = min;
      shader.uniforms.giftFillMax = max;
      shader.fragmentShader = /* glsl */ `
        uniform int giftFillCount;
        uniform vec4 giftFillPositions[4];
        uniform vec3 giftFillColors[4];
        uniform vec3 giftFillMin;
        uniform vec3 giftFillMax;
      ` + shader.fragmentShader
        .replace('#include <lights_pars_begin>', lightParameters)
        .replace('#include <lights_fragment_begin>', overflowLighting);
    };
    material.needsUpdate = true;
  }

  return {
    apply(root) {
      root.traverse(({ material }) => {
        if (Array.isArray(material)) material.forEach(applyMaterial);
        else applyMaterial(material);
      });
    },
    add({ color, distance }) {
      const source = { position: new THREE.Vector3(), color: new THREE.Color(color), intensity: 0, distance };
      sources.push(source);
      return source;
    },
    update(visible) {
      let used = 0;
      min.value.setScalar(Infinity);
      max.value.setScalar(-Infinity);
      for (const source of sources) {
        if (!visible || source.intensity === 0) continue;
        if (used === 0) camera.updateMatrixWorld();
        center.copy(source.position).applyMatrix4(camera.matrixWorldInverse);
        positions.value[used].set(center.x, center.y, center.z, source.distance);
        colors.value[used++].copy(source.color).multiplyScalar(source.intensity);
        min.value.min(corner.copy(center).addScalar(-source.distance));
        max.value.max(corner.copy(center).addScalar(source.distance));
      }
      if (used === 0) {
        min.value.setScalar(1);
        max.value.setScalar(-1);
      }
      count.value = used;
    },
  };
}
