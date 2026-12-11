import * as THREE from 'three';

export function coolEdge(shader) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
    float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.5);
    vec3 starlight = normalize((viewMatrix * vec4(0.76, 0.62, 0.34, 0.0)).xyz);
    float sky = mix(0.19, 1.0, smoothstep(-0.42, 0.82, dot(normal, starlight)));
    outgoingLight += vec3(0.10, 0.19, 0.32) * rim * sky * 0.58;
    #include <opaque_fragment>
  `);
}

export function exhaustMaterial(cold) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {
      time: { value: 0 },
      throat: { value: new THREE.Color(cold ? 0xb2dfff : 0xffe7a2) },
      tail: { value: new THREE.Color(cold ? 0x78b9f5 : 0xe8a15c) },
      strength: { value: cold ? .36 : .76 },
    },
    vertexShader: `
      varying float axial;
      varying vec3 surfaceNormal, towardCamera;
      void main() {
        axial = position.z;
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        surfaceNormal = normalMatrix * normal;
        towardCamera = -view.xyz;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform float time, strength;
      uniform vec3 throat, tail;
      varying float axial;
      varying vec3 surfaceNormal, towardCamera;
      void main() {
        float q = clamp(0.5 + axial * 0.5, 0.0, 1.0);
        float face = max(0.0, dot(normalize(surfaceNormal), normalize(towardCamera)));
        float veil = pow(face, 1.30) * smoothstep(0.0, 0.15, q) * (1.0 - smoothstep(0.40, 1.0, q));
        float pulse = 0.88 + 0.12 * sin(time * 7.2 - q * 15.0);
        vec3 tint = mix(throat, tail, q) * (1.12 + 0.43 * (1.0 - q));
        gl_FragColor = vec4(tint, strength * pulse * veil);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
