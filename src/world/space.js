import * as THREE from 'three';
import { on, state } from '../core/state.js';
import { deckReflectionLayer } from './deckReflection.js';

// 光源位于无穷远处，所有表面采样使用同一个世界空间光向量。
const sunAzimuth = THREE.MathUtils.degToRad(-50);
const sunElevation = THREE.MathUtils.degToRad(44);
const SUN = new THREE.Vector3(
  Math.sin(sunAzimuth) * Math.cos(sunElevation), Math.sin(sunElevation),
  Math.cos(sunAzimuth) * Math.cos(sunElevation),
);
const ATMOSPHERE_SCALE = 1.19;
const CONTINENTS = [
  [[-168,66],[-150,72],[-122,72],[-97,76],[-72,79],[-60,61],[-79,52],[-57,47],
    [-67,42],[-80,27],[-88,30],[-97,22],[-85,15],[-79,8],[-87,12],[-109,25],
    [-117,32],[-124,49],[-140,59],[-162,58]],
  [[-81,12],[-69,11],[-58,6],[-35,-6],[-39,-16],[-51,-28],[-65,-55],[-75,-49],
    [-74,-34],[-72,-21],[-79,-8]],
  [[-73,60],[-59,60],[-45,65],[-26,71],[-20,81],[-42,84],[-61,80]],
  [[-17,15],[-10,29],[1,36],[15,37],[31,31],[43,13],[51,11],[40,-8],[35,-22],
    [21,-35],[15,-34],[11,-22],[9,-2],[-4,5],[-13,7]],
  [[-10,36],[-9,43],[-2,48],[-10,54],[6,57],[19,70],[38,68],[57,72],[88,76],
    [117,73],[151,72],[179,66],[167,55],[145,57],[141,46],[126,39],[122,24],
    [108,20],[104,3],[98,9],[90,22],[78,8],[72,22],[60,26],[54,16],[43,13],
    [34,29],[25,35],[16,40],[9,43],[3,42]],
  [[113,-24],[115,-34],[131,-35],[145,-39],[153,-28],[151,-19],[142,-11],[136,-16],
    [126,-14],[119,-19]],
  [[95,5],[105,0],[119,6],[132,-3],[143,-5],[151,-10],[131,-9],[120,-9],[109,-7]],
  [[47,-12],[50,-16],[47,-25],[43,-24],[44,-17]],
  [[-8,50],[-6,58],[0,57],[2,52],[-3,50]],
  [[130,34],[137,36],[142,45],[145,44],[141,35],[133,32]],
  [[166,-47],[169,-42],[175,-40],[178,-37],[176,-43],[170,-47]],
  [[-180,-72],[-140,-73],[-100,-75],[-64,-65],[-49,-78],[0,-71],[50,-68],[100,-66],
    [145,-70],[180,-72],[180,-90],[-180,-90]],
];

function surface(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d');
}

function texture(ctx) {
  const map = new THREE.CanvasTexture(ctx.canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

function hash(x, y, seed) {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ seed;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function noise(u, v, frequency, seed) {
  const x = u * frequency;
  const y = v * frequency / 2;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const left = ((ix % frequency) + frequency) % frequency;
  const right = (left + 1) % frequency;
  const sx = THREE.MathUtils.smoothstep(x - ix, 0, 1);
  const sy = THREE.MathUtils.smoothstep(y - iy, 0, 1);
  const a = THREE.MathUtils.lerp(hash(left, iy, seed), hash(right, iy, seed), sx);
  const b = THREE.MathUtils.lerp(hash(left, iy + 1, seed), hash(right, iy + 1, seed), sx);
  return THREE.MathUtils.lerp(a, b, sy);
}

function planetMaps() {
  const width = 1024;
  const height = 512;
  const mask = surface(width, height);
  for (const coast of CONTINENTS) {
    mask.beginPath();
    for (const [lon, lat] of coast) {
      mask.lineTo((lon + 180) / 360 * width, (90 - lat) / 180 * height);
    }
    mask.closePath();
    mask.fill();
  }
  const land = mask.getImageData(0, 0, width, height).data;
  const terrain = surface(width, height);
  const clouds = surface(width, height);
  const ground = terrain.createImageData(width, height);
  const vapor = clouds.createImageData(width, height);

  for (let y = 0; y < height; y++) {
    const v = y / height;
    const latitude = 90 - 180 * v;
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const i = (y * width + x) * 4;
      const coarse = noise(u, v, 32, 129);
      const fine = noise(u, v, 128, 931);
      const xx = (x + Math.round((coarse - 0.5) * 19 + (fine - 0.5) * 6) + width) % width;
      const yy = Math.max(0, Math.min(height - 1, y + Math.round((fine - 0.5) * 11)));
      const isLand = land[(yy * width + xx) * 4 + 3] > 100;
      const detail = (0.64 * coarse + 0.36 * fine - 0.5) * 50;
      const desert = THREE.MathUtils.smoothstep(latitude, 10, 25) *
        (1 - THREE.MathUtils.smoothstep(latitude, 31, 49));
      const ice = THREE.MathUtils.smoothstep(Math.abs(latitude) + detail / 3, 65, 86);
      const red = isLand ? 53 + 119 * desert : 10 + 3 * detail / 10;
      const green = isLand ? 99 + 31 * desert : 46 + detail;
      const blue = isLand ? 67 - 4 * desert : 126 + detail;
      ground.data.set([
        THREE.MathUtils.lerp(red + detail, 226, ice),
        THREE.MathUtils.lerp(green + detail / 2, 240, ice),
        THREE.MathUtils.lerp(blue + detail / 2, 249, ice),
        255,
      ], i);

      const wind = Math.sin(v * 38) * 0.036 + (coarse - 0.5) * 0.035;
      const cloud = 0.59 * noise(u + wind, v, 18, 447) +
        0.28 * noise(u + wind, v, 54, 815) + 0.13 * fine;
      const opacity = THREE.MathUtils.smoothstep(cloud, 0.49, 0.74);
      vapor.data.set([223, 238, 251, Math.round(opacity * 224)], i);
    }
  }
  terrain.putImageData(ground, 0, 0);
  clouds.putImageData(vapor, 0, 0);
  return { terrain: texture(terrain), clouds: texture(clouds) };
}

function moonMap() {
  const ctx = surface(512, 256);
  ctx.fillStyle = '#aaa6a9';
  ctx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 220; i++) {
    const x = hash(i, 1, 879) * 512;
    const y = hash(i, 2, 879) * 256;
    const radius = 2 + hash(i, 3, 879) ** 4 * 34;
    for (const offset of [-512, 0, 512]) {
      const px = x + offset;
      const fade = ctx.createRadialGradient(px, y, 0, px, y, radius);
      fade.addColorStop(0, 'rgba(46, 42, 48, 0.55)');
      fade.addColorStop(0.68, 'rgba(66, 60, 65, 0.42)');
      fade.addColorStop(0.83, 'rgba(219, 213, 208, 0.38)');
      fade.addColorStop(1, 'rgba(219, 213, 208, 0)');
      ctx.fillStyle = fade;
      ctx.fillRect(px - radius, y - radius, radius * 2, radius * 2);
    }
  }
  return texture(ctx);
}

const planetVertex = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vEye;
  varying vec3 vCenter;
  varying vec2 vPlanetUv;

  void main() {
    vec4 p = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalMatrix * normal;
    vEye = -p.xyz;
    vCenter = modelViewMatrix[3].xyz;
    vPlanetUv = uv;
    gl_Position = projectionMatrix * p;
  }
`;

function planetMaterial(map, transparent = false, exposure = 1) {
  return new THREE.ShaderMaterial({
    transparent,
    depthWrite: !transparent,
    uniforms: {
      map: { value: map }, sun: { value: SUN },
      roughness: { value: 0.85 }, metalness: { value: 0.04 }, exposure: { value: exposure },
      normalMap: { value: null }, specularMap: { value: null }, bumpMap: { value: null },
      useNormal: { value: false }, useSpecular: { value: false }, useBump: { value: false },
    },
    vertexShader: planetVertex,
    fragmentShader: /* glsl */ `
      uniform sampler2D map;
      uniform sampler2D normalMap;
      uniform sampler2D specularMap;
      uniform sampler2D bumpMap;
      uniform bool useNormal;
      uniform bool useSpecular;
      uniform bool useBump;
      uniform float roughness;
      uniform float metalness;
      uniform float exposure;
      uniform vec3 sun;
      varying vec3 vNormal;
      varying vec3 vEye;
      varying vec2 vPlanetUv;

      vec3 tangentNormal(vec3 n, vec3 point, vec2 uv) {
        vec3 dx = dFdx(point);
        vec3 dy = dFdy(point);
        vec2 tx = dFdx(uv);
        vec2 ty = dFdy(uv);
        vec3 tangent = cross(dy, n) * tx.x + cross(n, dx) * ty.x;
        vec3 bitangent = cross(dy, n) * tx.y + cross(n, dx) * ty.y;
        float scale = inversesqrt(max(max(dot(tangent, tangent), dot(bitangent, bitangent)), 1e-14));
        vec3 detail = texture2D(normalMap, uv).xyz * 2.0 - 1.0;
        detail.xy *= 0.36;
        return normalize(mat3(tangent * scale, bitangent * scale, n) * detail);
      }

      vec3 craterNormal(vec3 n, vec3 point, vec2 uv) {
        float elevation = texture2D(bumpMap, uv).r * 0.016;
        vec3 dx = dFdx(point);
        vec3 dy = dFdy(point);
        vec3 rx = cross(dy, n);
        vec3 ry = cross(n, dx);
        float det = dot(dx, rx);
        if (abs(det) < 1e-10) return n;
        vec3 gradient = sign(det) * (dFdx(elevation) * rx + dFdy(elevation) * ry);
        return normalize(abs(det) * n - gradient);
      }

      void main() {
        vec4 albedo = texture2D(map, vPlanetUv);
        vec3 base = normalize(vNormal);
        vec3 n = base;
        if (useNormal) n = tangentNormal(base, -vEye, vPlanetUv);
        if (useBump) n = craterNormal(n, -vEye, vPlanetUv);

        vec3 sunlight = normalize(mat3(viewMatrix) * sun);
        float daylight = smoothstep(-0.095, 0.105, dot(base, sunlight));
        float diffuse = max(dot(n, sunlight), 0.0);
        vec3 lit = albedo.rgb * (0.044 + daylight * (0.37 + 1.17 * diffuse));
        if (useSpecular) {
          vec3 halfVector = normalize(sunlight + normalize(vEye));
          float ocean = texture2D(specularMap, vPlanetUv).r;
          float shininess = mix(34.0, 5.0, roughness);
          float reflectance = mix(0.04, 0.12, metalness);
          float glint = 0.065 * reflectance * ocean * pow(max(dot(n, halfVector), 0.0), shininess) * daylight;
          lit += vec3(0.77, 0.91, 1.0) * glint;
        }
        gl_FragColor = vec4(lit * exposure, albedo.a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function usePlanetTextures(earth, clouds, moon) {
  const loader = new THREE.TextureLoader();
  const base = import.meta.env.BASE_URL + 'textures/';
  function load(name, color, apply) {
    const pending = loader.load(base + name, texture => {
      if (color) texture.colorSpace = THREE.SRGBColorSpace;
      texture.wrapS = THREE.RepeatWrapping;
      texture.anisotropy = 4;
      apply(texture);
    }, undefined, () => pending.dispose());
  }

  function replaceMap(material, texture) {
    const uniform = material.uniforms.map;
    uniform.value.dispose();
    uniform.value = texture;
  }

  load('earth_atmos_2048.jpg', true, texture => replaceMap(earth.material, texture));
  load('earth_normal_2048.jpg', false, texture => {
    earth.material.uniforms.normalMap.value = texture;
    earth.material.uniforms.useNormal.value = true;
  });
  load('earth_specular_2048.jpg', false, texture => {
    earth.material.uniforms.specularMap.value = texture;
    earth.material.uniforms.useSpecular.value = true;
  });
  load('earth_clouds_1024.png', true, texture => replaceMap(clouds.material, texture));
  load('moon_1024.jpg', true, texture => {
    const bump = texture.clone();
    bump.colorSpace = THREE.NoColorSpace;
    bump.needsUpdate = true;
    replaceMap(moon.material, texture);
    moon.material.uniforms.bumpMap.value = bump;
    moon.material.uniforms.useBump.value = true;
  });
}

function atmosphere(radius) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    forceSinglePass: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { sun: { value: SUN }, radius: { value: radius },
      shellScale: { value: ATMOSPHERE_SCALE } },
    vertexShader: planetVertex,
    fragmentShader: /* glsl */ `
      uniform vec3 sun;
      uniform float radius;
      uniform float shellScale;
      varying vec3 vEye;
      varying vec3 vCenter;

      void main() {
        bool outside = length(vCenter) > radius * shellScale;
        if (gl_FrontFacing != outside) discard;
        vec3 ray = normalize(-vEye);
        vec3 limb = ray * dot(ray, vCenter) - vCenter;
        float distanceToCenter = length(limb);
        float impact = distanceToCenter / radius;
        float inside = smoothstep(0.76, 1.0, impact);
        float outsideFade = exp(-max(impact - 1.0, 0.0) * 25.0);
        float edge = 1.0 - smoothstep(shellScale - 0.065, shellScale, impact);
        vec3 sunward = normalize(mat3(viewMatrix) * sun);
        float day = smoothstep(-0.25, 0.8, dot(limb, sunward) / max(distanceToCenter, 0.0001));
        float haze = inside * outsideFade * edge * mix(.043, .34, day);
        gl_FragColor = vec4(vec3(0.065, 0.42, 1.45), haze);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function starLayer(radius, count, size, seed) {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const blue = new THREE.Color(0xb1d9ff);
  const gold = new THREE.Color(0xffe4ba);
  const tint = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const y = hash(i, 8, seed) * 2 - 1;
    const angle = hash(i, 9, seed) * Math.PI * 2;
    const ringRadius = Math.sqrt(1 - y * y);
    positions.set([radius * ringRadius * Math.cos(angle), radius * y,
      radius * ringRadius * Math.sin(angle)], i * 3);
    tint.copy(blue).lerp(gold, hash(i, 10, seed))
      .multiplyScalar(0.20 + hash(i, 11, seed) * 0.85);
    tint.toArray(colors, i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return new THREE.Points(geometry, new THREE.PointsMaterial({
    size, sizeAttenuation: false, vertexColors: true,
  }));
}

function engineeringGlobe(radius, rings, meridians, material, name) {
  const points = [];
  const tau = Math.PI * 2;

  function vertex(polar, angle) {
    const tangent = Math.sin(polar) * radius;
    points.push(tangent * Math.cos(angle), Math.cos(polar) * radius, tangent * Math.sin(angle));
  }

  const slices = meridians * 2;
  for (let i = 1; i < rings; i++) {
    const polar = Math.PI * i / rings;
    for (let j = 0; j < slices; j++) {
      vertex(polar, tau * j / slices);
      vertex(polar, tau * (j + 1) / slices);
    }
  }
  for (let i = 0; i < meridians; i++) {
    const heading = tau * i / meridians;
    for (let j = 0; j < rings * 2; j++) {
      vertex(Math.PI * j / (rings * 2), heading);
      vertex(Math.PI * (j + 1) / (rings * 2), heading);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  const globe = new THREE.LineSegments(geometry, material);
  globe.name = name;
  return globe;
}

export function createSpace(scene) {
  const space = new THREE.Group();
  space.name = 'Deep space';
  scene.background = new THREE.Color(0x020409);
  scene.add(space);
  const stars = [
    starLayer(420, 11000, 1, 31),
    starLayer(300, 2700, 1.7, 183),
    starLayer(205, 410, 2.2, 971),
  ];
  space.add(...stars);

  const maps = planetMaps();
  const sphere = new THREE.SphereGeometry(1, 96, 64);
  const lighterSphere = new THREE.SphereGeometry(1, 56, 36);
  const earthSystem = new THREE.Group();
  earthSystem.position.set(5.7, 2.9, -36.7);
  space.add(earthSystem);
  const radius = 3.30;
  const earth = new THREE.Mesh(sphere, planetMaterial(maps.terrain, false, .82));
  earth.name = 'Earth';
  earth.layers.enable(deckReflectionLayer);
  earth.scale.setScalar(radius);
  earth.rotation.set(0.11, -1.91, 0.16);
  const clouds = new THREE.Mesh(sphere, planetMaterial(maps.clouds, true, .84));
  clouds.name = 'Earth cloud layer';
  clouds.scale.setScalar(radius * 1.008);
  clouds.rotation.copy(earth.rotation);
  clouds.rotation.y += 0.06;
  const air = new THREE.Mesh(sphere, atmosphere(radius));
  air.scale.setScalar(radius * ATMOSPHERE_SCALE);

  const orbit = new THREE.Group();
  orbit.rotation.z = -0.18;
  const pivot = new THREE.Group();
  pivot.rotation.y = -2.83;
  const moon = new THREE.Mesh(sphere, planetMaterial(moonMap()));
  moon.name = 'Moon';
  const moonRadius = 0.81;
  moon.position.set(8.85, 0, 0);
  moon.scale.setScalar(moonRadius);
  pivot.add(moon);
  orbit.add(pivot);
  earthSystem.add(earth, clouds, air, orbit);
  usePlanetTextures(earth, clouds, moon);
  const gold = new THREE.LineBasicMaterial({
    color: 0xf6bd79, transparent: true, opacity: .73, depthWrite: false,
  });
  const wireEarth = engineeringGlobe(radius, 19, 32, gold, 'Earth engineering wireframe');
  const wireMoon = engineeringGlobe(moonRadius, 12, 18, gold, 'Moon engineering wireframe');
  wireMoon.position.copy(moon.position);
  earthSystem.add(wireEarth);
  pivot.add(wireMoon);

  function syncView() {
    const schematic = state.wireframe;
    earth.visible = clouds.visible = air.visible = moon.visible = !schematic;
    wireEarth.visible = wireMoon.visible = schematic;
    scene.background.setHex(schematic ? 0x010102 : 0x020409);
    for (const field of stars) field.material.color.setRGB(...(schematic ? [.33, .30, .28] : [1, 1, 1]));
  }

  on('wireframe', syncView);
  syncView();

  function setPlanetDetail(quality) {
    const geometry = quality === 'HIGH' ? sphere : lighterSphere;
    for (const body of [earth, clouds, air, moon]) body.geometry = geometry;
  }
  on('quality', setPlanetDetail);
  setPlanetDetail(state.quality);

  function update(delta) {
    earth.rotation.y += delta * 0.035;
    wireEarth.rotation.copy(earth.rotation);
    clouds.rotation.y += delta * 0.047;
    pivot.rotation.y += delta * 0.075;
  }

  return { group: space, flightBodies: [{ object: earth, radius },
    { object: moon, radius: moonRadius }], update };
}
