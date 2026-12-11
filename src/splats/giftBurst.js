import * as THREE from 'three';
import { PackedSplats, SplatMesh, dyno } from '@sparkjsdev/spark';

// The world-space burst is adapted from artemis-original/src/splats.js (MIT, public/licenses/artemis-original.txt).

const STANDARD_SPLATS = 2304;
const SMOOTH_SPLATS = 640;
const SHARD_LIFETIME = .88;
const SHOW_LIFETIME = 1.76;
const TAU = Math.PI * 2;
const floorY = .022;

function randomFrom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function rawColor(value) {
  return new THREE.Color().set(value).convertLinearToSRGB();
}

function makeShrapnel(halfSize, colors, random, size = 1) {
  const capacity = Math.round(STANDARD_SPLATS * size);
  const packed = new PackedSplats({ maxSplats: capacity });
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const orientation = new THREE.Quaternion();
  const palette = colors.map(rawColor);
  const ink = new THREE.Color();

  for (let i = 0; i < capacity; i++) {
    const axis = i % 3;
    const side = random() < .5 ? -1 : 1;
    position.set((random() * 2 - 1) * halfSize.x, (random() * 2 - 1) * halfSize.y, (random() * 2 - 1) * halfSize.z);
    position.setComponent(axis, halfSize.getComponent(axis) * side);
    const stripe = Math.abs(position.x) < halfSize.x * .19 || Math.abs(position.z) < halfSize.z * .17;
    scale.setScalar(.0068 + random() ** 1.4 * .0135);
    ink.copy(palette[stripe ? 1 : i % 13 === 0 ? 2 : 0]).multiplyScalar(.73 + random() * .29);
    packed.pushSplat(position, scale, orientation, .60 + random() * .34, ink);
  }

  const progress = dyno.dynoFloat(-1);
  const pivot = dyno.dynoVec3(new THREE.Vector3());
  const gravity = dyno.dynoFloat(1);
  const reach = dyno.dynoFloat(size);
  const tint = dyno.dynoVec3(new THREE.Vector3(1, 1, 1));
  const tintMix = dyno.dynoFloat(size < 1 ? 1 : 0);
  const { Gsplat } = dyno;
  const modifier = dyno.dynoBlock({ gsplat: Gsplat }, { gsplat: Gsplat }, ({ gsplat }) => {
    const shard = new dyno.Dyno({
      inTypes: {
        source: Gsplat, progress: 'float', pivot: 'vec3', gravity: 'float', reach: 'float', tint: 'vec3', tintMix: 'float',
      },
      outTypes: { transformed: Gsplat },
      inputs: { source: gsplat, progress, pivot, gravity, reach, tint, tintMix },
      statements: ({ inputs, outputs }) => {
        const { source, progress: age, pivot: center, gravity: pull,
          reach: radius, tint: ballTint, tintMix: useBallTint } = inputs;
        const out = outputs.transformed;
        return [`
          ${out} = ${source};
          {
            float q = clamp(${age}, 0., 1.);
            float id = float(${out}.index);
            float a = fract(sin(id * 19.392 + 17.17) * 17413.83);
            float b = fract(sin(id * 71.158 + 54.89) * 12410.26);
            float c = fract(sin(id * 59.81 + 90.125) * 56607.12);
            vec3 scatter = vec3(a - .5, b - .45, c - .5);
            vec3 local = ${out}.center - ${center};
            vec3 travel = normalize(local + scatter * .46 + .0001);
            float rush = 1. - exp(-q * 6.);
            ${out}.center += (travel * (.27 + a * 1.32) * rush + scatter * q * .52) * ${radius};
            ${out}.center.y += (.43 * rush - ${pull} * .76 * q * q) * ${radius};
            ${out}.center.y = mix(${out}.center.y, max(.024, ${out}.center.y), ${useBallTint});
            ${out}.rgba.a *= (1. - smoothstep(.20 + b * .27, 1., q)) * step(0., ${age}) * mix(1., .84, ${useBallTint});
            ${out}.scales *= mix(.81 + c * .48, .35, q) * mix(1., .76, ${useBallTint});
            vec3 paper = mix(${out}.rgba.rgb, vec3(1., .73, .35), (.20 + b * .36) * (1. - q));
            vec3 glass = mix(${ballTint} * (.90 + a * .16), vec3(1., .96, .88), .23 + b * .37);
            ${out}.rgba.rgb = mix(paper, glass, ${useBallTint});
            if (${out}.rgba.a < .003) ${out}.flags = 0u;
          }
        `];
      },
    });
    return { gsplat: shard.outputs.transformed };
  });

  const mesh = new SplatMesh({
    packedSplats: packed, worldModifier: modifier, editable: false, raycastable: false, enableLod: false,
  });
  mesh.name = 'Gift Gaussian burst';
  mesh.visible = false;
  const ready = mesh.initialized.then(() => mesh.updateGenerator());
  let lastTick = -Infinity;
  let lastCount = -1;

  return {
    mesh,
    ready,
    reset(point, color) {
      pivot.value.copy(point);
      if (color) {
        ink.copy(color).convertLinearToSRGB();
        tint.value.set(ink.r, ink.g, ink.b);
      }
      lastTick = -Infinity;
    },
    update(age, high, falling) {
      const peak = high ? capacity : Math.round(SMOOTH_SPLATS * size);
      const count = age < .55 ? peak : Math.floor(peak / 3);
      const changed = count !== lastCount;
      if (changed) {
        lastCount = count;
        packed.numSplats = count;
        mesh.updateMappingVersion();
      }
      if (!changed && age - lastTick < 1 / 30 && gravity.value === falling) return;
      lastTick = age;
      progress.value = (age + .023) / SHARD_LIFETIME;
      gravity.value = falling;
      mesh.updateVersion();
    },
    dispose() { mesh.dispose(); },
  };
}

function makeGlints(random, paper, ribbon) {
  const count = 128;
  const anchors = [], velocities = [], spreads = [], shades = [];
  const palette = [0xffdca1, 0xffb362, 0xffefd4, ribbon, paper].map(value => new THREE.Color(value));
  for (let i = 0; i < count; i++) {
    const direction = i * 2.399963 + random() * .44;
    const speed = 1.2 + random() * 2.8;
    anchors.push((random() - .5) * .31, (random() - .5) * .12, (random() - .5) * .29);
    velocities.push(Math.cos(direction) * speed, .32 + random() * 3.1, Math.sin(direction) * speed);
    spreads.push(.007 + random() ** 2 * .014, .35 + random() * .55, random() * TAU);
    palette[i % palette.length].toArray(shades, i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  for (const [name, array] of [['position', anchors], ['velocity', velocities], ['spread', spreads], ['shade', shades]]) {
    geometry.setAttribute(name, new THREE.Float32BufferAttribute(array, 3));
  }
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { age: { value: 0 }, bounce: { value: 1 }, frameHeight: { value: 600 } },
    vertexShader: `
      attribute vec3 velocity;
      attribute vec3 spread;
      attribute vec3 shade;
      uniform float age;
      uniform float bounce;
      uniform float frameHeight;
      varying vec4 sparkle;
      varying float rays;
      void main() {
        float t = age + .027;
        float travel = (1.0 - exp(-3.05 * t)) / 2.65;
        vec3 at = position + velocity * travel;
        at.y -= bounce * 1.13 * t * t;
        vec4 view = modelViewMatrix * vec4(at, 1.0);
        gl_Position = projectionMatrix * view;
        gl_PointSize = clamp(frameHeight * projectionMatrix[1][1] * spread.x * (1.0 - .44 * age) / max(.09, -view.z), 2.0, 20.0);
        rays = step(4.85, spread.z);
        float twinkle = .70 + .30 * sin(spread.z + age * 22.0);
        sparkle = vec4(shade * (1.40 + .81 * rays), (1.0 - smoothstep(.10, spread.y, age)) * twinkle);
      }`,
    fragmentShader: `
      varying vec4 sparkle;
      varying float rays;
      void main() {
        vec2 p = 2.0 * gl_PointCoord - 1.0;
        float edge = 1.0 - smoothstep(.34, .94, length(p));
        float core = exp(-13.0 * dot(p, p));
        float spikes = exp(-42.0 * p.x * p.x-4.3*p.y*p.y) + exp(-42.0 * p.y * p.y-4.3*p.x*p.x);
        float light = max(core, rays * spikes * .54) * edge;
        gl_FragColor = vec4(sparkle.rgb, sparkle.a * light);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Points(geometry, material);
  mesh.name = 'Gift pinprick sparks';
  mesh.frustumCulled = false;
  const viewport = new THREE.Vector4();
  mesh.onBeforeRender = renderer => {
    material.uniforms.frameHeight.value = renderer.getCurrentViewport(viewport).w;
  };
  return {
    mesh,
    update(age, high, gravity) {
      geometry.setDrawRange(0, high ? count : 56);
      material.uniforms.age.value = age;
      material.uniforms.bounce.value = gravity;
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}

function heartGeometry() {
  const path = new THREE.Shape();
  path.moveTo(0, -.54);
  path.bezierCurveTo(-.19, -.31, -.60, -.07, -.57, .26);
  path.bezierCurveTo(-.54, .60, -.16, .62, 0, .32);
  path.bezierCurveTo(.16, .62, .54, .60, .57, .26);
  path.bezierCurveTo(.60, -.07, .19, -.31, 0, -.54);
  const geometry = new THREE.ExtrudeGeometry(path, {
    depth: .13, bevelEnabled: true, bevelSize: .046, bevelThickness: .048, bevelSegments: 2, curveSegments: 8,
  });
  return geometry.translate(0, 0, -.065);
}

function scatterPieces(geometry, material, random, origin, palette, hearts, reach = 1) {
  const capacity = Math.round((hearts ? 14 : 22) * reach);
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.name = hearts ? 'Gift rose-gold hearts' : 'Gift bouncing candy';
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const dummy = new THREE.Object3D();
  const rest = [];
  const hue = new THREE.Color();
  for (let i = 0; i < capacity; i++) {
    const angle = TAU * i / capacity + (random() - .5) * .47;
    const speed = (hearts ? 1.06 : 1.25) + random() * (hearts ? 1.4 : 1.92);
    const width = (hearts ? .070 : .023) + random() * (hearts ? .063 : .018);
    const lift = (hearts ? .40 : .74) + random() * (hearts ? .78 : 1.42);
    rest.push({ vx: Math.cos(angle) * speed, vz: Math.sin(angle) * speed, width, lift,
      turn: (random() - .5) * 4, phase: random() * TAU, life: (hearts ? 1.02 : 1.58) + random() * (hearts ? .45 : .56) });
    mesh.setColorAt(i, hue.set(palette[i % palette.length]));
  }

  return {
    mesh,
    reset() {
      for (const piece of rest) {
        piece.level = Math.max(piece.width + floorY, origin.y);
        piece.impact = (piece.lift + Math.sqrt(piece.lift ** 2 + 14.6 * (piece.level - piece.width - floorY))) / 7.3;
      }
    },
    update(age, high, falling) {
      const count = high ? capacity : (hearts ? 4 : 6);
      let active = 0;
      for (let i = 0; i < count; i++) {
        const piece = rest[i];
        if (age >= piece.life) {
          dummy.scale.setScalar(0);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
          continue;
        }
        const motion = 1 - Math.exp(-(hearts ? 3.7 : 2.8) * (age + .023));
        const ground = piece.width + floorY;
        let y = origin.y + (motion * piece.lift * .38 + age * (hearts ? .28 : .13)) * reach;
        if (!hearts && falling === 1) {
          if (age <= piece.impact) y = piece.level + piece.lift * age - 3.65 * age * age;
          else {
            const elapsed = age - piece.impact;
            const recoil = (7.3 * piece.impact - piece.lift) * .30;
            y = Math.max(ground, ground + recoil * elapsed - 3.65 * elapsed * elapsed);
          }
        }
        const horizontal = (motion * .45 + .045 * age) * (hearts ? 1 : 1.1) * reach;
        dummy.position.set(origin.x + piece.vx * horizontal, y, origin.z + piece.vz * horizontal);
        dummy.rotation.set((hearts ? .14 : .57) * Math.sin(age * 5 + piece.phase),
          piece.turn * age + .18 * Math.sin(piece.phase), .32 * Math.cos(age * 5 + piece.phase));
        const fade = 1 - THREE.MathUtils.smoothstep(age, piece.life * .62, piece.life);
        const pop = .7 + .3 * THREE.MathUtils.smoothstep(age, 0, .15);
        dummy.scale.setScalar(piece.width * pop * fade);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        active++;
      }
      mesh.count = count;
      mesh.visible = active > 0;
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() { mesh.dispose(); },
  };
}

function haloMap() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext('2d');
  const halo = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  halo.addColorStop(0, 'rgba(255,236,193,1)');
  halo.addColorStop(.14, 'rgba(255,205,133,.75)');
  halo.addColorStop(.41, 'rgba(255,153,74,.26)');
  halo.addColorStop(1, 'rgba(255,145,62,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 96, 96);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function createGiftBursts() {
  const glow = haloMap();
  const floorGeometry = new THREE.PlaneGeometry(1, 1);
  const heart = heartGeometry();
  const bead = new THREE.IcosahedronGeometry(1, 1);
  const candyFinish = new THREE.MeshStandardMaterial({ roughness: .27, metalness: .22 });
  const heartFinish = new THREE.MeshStandardMaterial({ roughness: .47, metalness: .13, emissive: 0x4c171c, emissiveIntensity: .28 });

  return {
    createContactShadow() {
      const shadow = new THREE.Mesh(floorGeometry, new THREE.MeshBasicMaterial({
        map: glow, color: 0x100906, transparent: true, depthWrite: false,
      }));
      shadow.rotation.x = -Math.PI / 2;
      return shadow;
    },
    createBall(seed) {
      const size = .56;
      const origin = new THREE.Vector3();
      const random = randomFrom(seed);
      const mesh = new THREE.Group();
      mesh.name = 'Ball detonation';
      mesh.visible = false;
      const shrapnel = makeShrapnel(new THREE.Vector3(.075, .075, .075), [0xffffff, 0xffe5cc, 0xffedf0], random, size);
      const hearts = scatterPieces(heart, heartFinish, random, origin, [0xf0a4b9, 0xf5c1c3, 0xfce2ca], true, size);
      const flash = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      }));
      const flashHighlight = new THREE.Color(0xffeed7);
      mesh.add(shrapnel.mesh, hearts.mesh, flash);
      let gravity = 1;
      let age = 0;

      function update(delta, high) {
        age += delta;
        if (age >= 1.55) return false;
        shrapnel.mesh.visible = age < SHARD_LIFETIME;
        if (shrapnel.mesh.visible) shrapnel.update(age, high, gravity);
        hearts.update(age, high, gravity);
        const pulse = 1 - THREE.MathUtils.smoothstep(age, .016, .22);
        flash.visible = pulse > 0;
        flash.material.opacity = pulse * .57;
        flash.scale.setScalar(.22 + .33 * THREE.MathUtils.smoothstep(age, 0, .18));
        return true;
      }

      return {
        mesh,
        splat: shrapnel.mesh,
        splatReady: shrapnel.ready,
        get hasSplats() { return shrapnel.mesh.visible; },
        start(point, color, weightless, high) {
          age = 0;
          gravity = weightless ? 0 : 1;
          origin.copy(point);
          shrapnel.mesh.position.copy(origin);
          shrapnel.reset(origin, color);
          hearts.reset();
          flash.material.color.copy(color).lerp(flashHighlight, .58);
          flash.position.copy(origin);
          flash.position.y += .035;
          mesh.visible = true;
          update(0, high);
        },
        update,
        stop() { mesh.visible = shrapnel.mesh.visible = false; },
        dispose() {
          mesh.removeFromParent();
          shrapnel.dispose();
          hearts.dispose();
          flash.material.dispose();
        },
      };
    },
    create({ halfSize, paper, ribbon, seed }) {
      const random = randomFrom(seed);
      const origin = new THREE.Vector3();
      const mesh = new THREE.Group();
      mesh.name = 'Gift detonation';
      mesh.visible = false;
      const shrapnel = makeShrapnel(halfSize, [paper, ribbon, 0xffe8b3, 0xe69358], random);
      const glints = makeGlints(random, paper, ribbon);
      const hearts = scatterPieces(heart, heartFinish, random, origin, [0xc66875, 0xe7969e, 0xf4c4aa, 0xf5b496], true);
      const candy = scatterPieces(bead, candyFinish, random, origin, [paper, ribbon, 0xc9905d, 0xa9ab89, 0xb7584c], false);
      const blend = { map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
      const flash = new THREE.Sprite(new THREE.SpriteMaterial(blend));
      flash.name = 'Gift warm flash';
      const pool = new THREE.Mesh(floorGeometry, new THREE.MeshBasicMaterial(blend));
      pool.name = 'Gift light spill';
      pool.rotation.x = -Math.PI / 2;
      mesh.add(shrapnel.mesh, glints.mesh, hearts.mesh, candy.mesh, pool, flash);

      let gravity = 1;
      let age = 0;

      function update(delta, high) {
        age += delta;
        if (age >= SHOW_LIFETIME) return false;
        shrapnel.mesh.visible = age < SHARD_LIFETIME;
        if (shrapnel.mesh.visible) shrapnel.update(age, high, gravity);
        glints.mesh.visible = age < .81;
        if (glints.mesh.visible) glints.update(age, high, gravity);
        hearts.update(age, high, gravity);
        candy.update(age, high, gravity);
        const impulse = 1 - THREE.MathUtils.smoothstep(age, .023, .30);
        flash.visible = pool.visible = impulse > 0;
        flash.material.opacity = impulse * .74;
        flash.scale.setScalar(.37 + .56 * THREE.MathUtils.smoothstep(age, 0, .24));
        pool.material.opacity = impulse * .33 * Math.exp(-origin.y * 1.7);
        pool.scale.setScalar(.78 + age * 1.8);
        return true;
      }

      return {
        mesh,
        splat: shrapnel.mesh,
        splatReady: shrapnel.ready,
        get hasSplats() { return shrapnel.mesh.visible; },
        start(point, orientation, weightless, high) {
          age = 0;
          gravity = weightless ? 0 : 1;
          origin.copy(point);
          shrapnel.mesh.position.copy(origin);
          shrapnel.mesh.quaternion.copy(orientation);
          shrapnel.reset(origin);
          glints.mesh.position.copy(origin);
          flash.position.copy(origin);
          flash.position.y += .075;
          pool.position.set(origin.x, .009, origin.z);
          hearts.reset();
          candy.reset();
          mesh.visible = true;
          update(0, high);
        },
        update,
        stop() { mesh.visible = shrapnel.mesh.visible = false; },
        dispose() {
          mesh.removeFromParent();
          shrapnel.dispose();
          glints.dispose();
          hearts.dispose();
          candy.dispose();
          flash.material.dispose();
          pool.material.dispose();
        },
      };
    },
    dispose() {
      glow.dispose();
      floorGeometry.dispose();
      heart.dispose();
      bead.dispose();
      candyFinish.dispose();
      heartFinish.dispose();
    },
  };
}

