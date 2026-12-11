import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

// Adapted from artemis-original/src/deck-reflection.js (MIT, public/licenses/artemis-original.txt).
export const deckReflectionLayer = 1;
const reflectionWidth = 256;
const reflectionHeight = 144;

const shader = {
  name: 'Soft deck reflection',
  uniforms: {
    tDiffuse: { value: null },
    color: { value: null },
    textureMatrix: { value: null },
    stepSize: { value: new THREE.Vector2(1 / reflectionWidth, 1 / reflectionHeight) },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 reflectedUV;
    varying vec2 deckUV;
    varying vec3 deckPoint;
    void main() {
      reflectedUV = textureMatrix * vec4(position, 1.0);
      deckUV = uv;
      deckPoint = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 stepSize;
    varying vec4 reflectedUV;
    varying vec2 deckUV;
    varying vec3 deckPoint;
    void main() {
      vec2 st = reflectedUV.xy / reflectedUV.w;
      vec2 spread = stepSize * vec2(2.1, 3.6);
      vec3 light = texture2D(tDiffuse, st).rgb * .32;
      light += texture2D(tDiffuse, st + vec2(spread.x, 0.)).rgb * .15;
      light += texture2D(tDiffuse, st - vec2(spread.x, 0.)).rgb * .15;
      light += texture2D(tDiffuse, st + vec2(0., spread.y)).rgb * .19;
      light += texture2D(tDiffuse, st - vec2(0., spread.y)).rgb * .19;
      vec2 edge = min(deckUV, 1. - deckUV);
      float border = smoothstep(0., .09, min(edge.x, edge.y));
      vec3 toCam = cameraPosition - deckPoint;
      float horizon = 1. - abs(toCam.y / max(length(toCam), 1e-4));
      vec3 tint = vec3(.86, .79, .77);
      vec3 sheen = min(light, vec3(1.65)) * tint * border * mix(.14, .67, horizon * horizon);
      gl_FragColor = vec4(sheen + vec3(.0016, .0014, .0017), 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
};

export function createDeckReflection(width, depth) {
  const mesh = new Reflector(new THREE.PlaneGeometry(width, depth), {
    textureWidth: reflectionWidth,
    textureHeight: reflectionHeight,
    multisample: 0,
    clipBias: .0002,
    shader,
  });
  mesh.name = 'Soft deck reflection';
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -.001;
  mesh.camera.layers.set(deckReflectionLayer);
  mesh.visible = false;

  const draw = mesh.onBeforeRender;
  let frame = 0;
  mesh.onBeforeRender = function (renderer, scene, camera, geometry, material, group) {
    if (frame++ % 3 !== 0) return;
    const shadowsPending = renderer.shadowMap.needsUpdate;
    renderer.shadowMap.needsUpdate = false;
    try {
      draw.call(this, renderer, scene, camera, geometry, material, group);
    } finally {
      renderer.shadowMap.needsUpdate = shadowsPending;
    }
  };

  return {
    mesh,
    setEnabled(enabled) {
      if (mesh.visible === enabled) return;
      mesh.visible = enabled;
      frame = 0;
    },
  };
}
