import { HalfFloatType, Vector2, WebGLRenderTarget } from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

// Use the same bloom filters and mip chain as UnrealBloomPass, stopping at its
// bloom texture. The output pass blends that texture into the resolved scene.
class CabinBloomPass extends UnrealBloomPass {
  constructor() {
    super(new Vector2(1, 1), .38, .65, .90);
    for (const target of [this.renderTargetBright, ...this.renderTargetsHorizontal, ...this.renderTargetsVertical]) {
      target.depthBuffer = false;
    }
  }

  setSize(width, height) {
    super.setSize(Math.max(2, width * .50), Math.max(2, height * .50));
  }

  render(renderer, _writeBuffer, readBuffer) {
    const autoClear = renderer.autoClear;
    renderer.autoClear = false;
    try {
      this.buildBloom(renderer, readBuffer.texture);
    } finally {
      renderer.autoClear = autoClear;
    }
  }

  buildBloom(renderer, sceneTexture) {
    this.highPassUniforms.tDiffuse.value = sceneTexture;
    this.highPassUniforms.luminosityThreshold.value = this.threshold;
    this.draw(renderer, this.renderTargetBright, this.materialHighPassFilter);

    let input = this.renderTargetBright;
    for (let i = 0; i < this.nMips; i++) {
      const material = this.separableBlurMaterials[i];
      const horizontal = this.renderTargetsHorizontal[i];
      const vertical = this.renderTargetsVertical[i];
      material.uniforms.colorTexture.value = input.texture;
      material.uniforms.direction.value = UnrealBloomPass.BlurDirectionX;
      this.draw(renderer, horizontal, material);
      material.uniforms.colorTexture.value = horizontal.texture;
      material.uniforms.direction.value = UnrealBloomPass.BlurDirectionY;
      this.draw(renderer, vertical, material);
      input = vertical;
    }

    const uniforms = this.compositeMaterial.uniforms;
    uniforms.bloomStrength.value = this.strength;
    uniforms.bloomRadius.value = this.radius;
    uniforms.bloomTintColors.value = this.bloomTintColors;
    this.draw(renderer, this.renderTargetsHorizontal[0], this.compositeMaterial);
  }

  draw(renderer, target, material) {
    this._fsQuad.material = material;
    renderer.setRenderTarget(target);
    this._fsQuad.render(renderer);
  }
}

export function createComposer(renderer, scene, camera) {
  const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 2, resolveDepthBuffer: false });
  const composer = new EffectComposer(renderer, target);
  composer.writeBuffer.samples = 0;
  composer.writeBuffer.depthBuffer = false;
  const bloom = new CabinBloomPass();
  const output = new OutputPass();
  output.needsSwap = false;
  output.uniforms.cabinBloom = { value: bloom.renderTargetsHorizontal[0].texture };
  output.material.fragmentShader = output.material.fragmentShader
    .replace('uniform sampler2D tDiffuse;', 'uniform sampler2D tDiffuse; uniform sampler2D cabinBloom;')
    .replace('gl_FragColor = texture2D( tDiffuse, vUv );', /* glsl */ `
      vec4 glow = texture2D(cabinBloom, vUv);
      gl_FragColor = texture2D(tDiffuse, vUv) + vec4(glow.rgb * glow.a, glow.a);
    `);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(bloom);
  composer.addPass(output);
  return composer;
}
