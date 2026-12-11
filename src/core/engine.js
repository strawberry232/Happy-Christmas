import * as THREE from 'three';
import { SparkRenderer } from '@sparkjsdev/spark';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createComposer } from './postprocessing.js';
import { on, state } from './state.js';

const shadeStops = [
  [0, 'rgba(4,3,6,0)'],
  [0.52, 'rgba(4,3,6,0)'],
  [0.80, 'rgba(4,3,6,0.22)'],
  [1, 'rgba(4,3,6,0.61)'],
];

export function createEngine(canvas, scene, camera) {
  const vignette = document.createElement('div');
  vignette.dataset.sceneVignette = '';
  vignette.setAttribute('aria-hidden', 'true');
  const shade = shadeStops.map(([stop, color]) => `${color} ${stop * 100}%`).join(', ');
  Object.assign(vignette.style, {
    position: 'fixed', inset: '0', zIndex: '0', pointerEvents: 'none',
    background: `radial-gradient(ellipse farthest-corner at 50% 46%, ${shade})`,
  });
  canvas.after(vignette);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.info.autoReset = false;

  const studio = new RoomEnvironment();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(studio, 0.045, 0.1, 100, { size: 128 }).texture;
  scene.environmentIntensity = 0.18;
  studio.dispose();
  pmrem.dispose();

  // Preserve explicit render ordering while filling opaque depth from front to back.
  renderer.setOpaqueSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder ||
    a.z - b.z || a.material.id - b.material.id || a.id - b.id);

  const spark = new SparkRenderer({ renderer, minSortIntervalMs: 42, lodSplatCount: 60_000 });
  scene.add(spark);

  const composer = createComposer(renderer, scene, camera);

  function invalidateShadows() {
    renderer.shadowMap.needsUpdate = true;
  }

  let composerRatio = 1;
  let shadowCastersVisible = true;
  function resize() {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    const high = state.quality === 'HIGH';
    const ratio = Math.min(window.devicePixelRatio || 1, high ? 1.5 : 1);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    if (high) {
      if (ratio !== composerRatio) composer.setPixelRatio(ratio);
      composerRatio = ratio;
      composer.setSize(width, height);
    }
  }

  function watchPixelRatio() {
    const resolution = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    resolution.addEventListener('change', () => {
      resize();
      watchPixelRatio();
    }, { once: true });
  }

  const warmedTextures = new WeakSet();
  async function warmMeshes(root) {
    root.traverse(object => {
      for (const material of [].concat(object.material ?? [])) {
        for (const texture of Object.values(material)) {
          if (!texture?.isTexture || texture.isRenderTargetTexture || warmedTextures.has(texture)) continue;
          renderer.initTexture(texture);
          warmedTextures.add(texture);
        }
      }
    });
    for (const target of [composer.readBuffer, null]) {
      const previous = renderer.getRenderTarget();
      let compilation;
      try {
        renderer.setRenderTarget(target);
        compilation = renderer.compileAsync(root, camera, scene);
      } finally {
        renderer.setRenderTarget(previous);
      }
      await compilation;
    }
  }

  async function warmSplats(nodes) {
    if (nodes.length === 0) return;
    await Promise.all(nodes.map(node => node.initialized));
    await warmMeshes(spark);
    const warmScene = new THREE.Scene();
    // Prime the live renderer's sort worker as well when it isn't processing a visible effect.
    const warmer = spark.visible ? new SparkRenderer({ renderer, autoUpdate: false, enableLod: false }) : spark;
    const mounts = nodes.map(node => ({ node, parent: node.parent, visible: node.visible, opacity: node.opacity }));
    try {
      let updating;
      try {
        // Spark submits the compute shaders synchronously before sorting on its worker.
        for (const { node } of mounts) {
          node.visible = true;
          node.opacity = 0;
          warmScene.add(node);
        }
        warmScene.updateMatrixWorld(true);
        updating = warmer.update({ scene: warmScene, camera });
      } finally {
        for (const { node, parent, visible, opacity } of mounts) {
          if (parent) parent.add(node);
          else node.removeFromParent();
          node.visible = visible;
          node.opacity = opacity;
        }
      }
      await updating;
    } finally {
      if (warmer !== spark) warmer.dispose();
      else if (!spark.visible) spark.clearSplats();
    }
  }

  function render(delta = 0) {
    renderer.info.reset();
    const deferShadows = renderer.shadowMap.needsUpdate && !shadowCastersVisible;
    if (deferShadows) renderer.shadowMap.needsUpdate = false;
    try {
      if (state.quality === 'HIGH') composer.render(delta);
      else renderer.render(scene, camera);
    } finally {
      if (deferShadows) renderer.shadowMap.needsUpdate = true;
    }
    return renderer.info.render.calls;
  }

  function captureScreenshot() {
    render();
    const photo = document.createElement('canvas');
    photo.width = canvas.width;
    photo.height = canvas.height;
    const ctx = photo.getContext('2d');
    if (ctx) {
      ctx.drawImage(canvas, 0, 0);
      ctx.scale(photo.width, photo.height);
      const shade = ctx.createRadialGradient(0.5, 0.46, 0, 0.5, 0.46, Math.hypot(0.5, 0.54));
      for (const [stop, color] of shadeStops) shade.addColorStop(stop, color);
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, 1, 1);
    }
    const png = (ctx ? photo : canvas).toDataURL('image/png');
    const link = document.createElement('a');
    link.href = png;
    link.download = 'artemis-christmas.png';
    link.click();
    return png;
  }

  on('quality', resize);
  on('lightingPreset', invalidateShadows);
  window.addEventListener('resize', resize);
  resize();
  watchPixelRatio();
  invalidateShadows();

  return { renderer, spark, render, warmMeshes, warmSplats, captureScreenshot,
    setShadowCastersVisible(visible) { shadowCastersVisible = visible; } };
}
