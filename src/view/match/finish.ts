import * as THREE from 'three';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Pass } from 'three/addons/postprocessing/Pass.js';
import type { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

const READ = 'texture2D( tDiffuse, vUv )', DECLARED = 'uniform sampler2D tDiffuse;';

/** The end of every picture: glow, colours of the screen, smooth edges. The glow is added while the colours are worked out and not in a step of its own, and the smoothing reads half as much: about 3 ms less at 1920 x 1080 on a weak graphics card, 2027-01. */
export class Finish extends Pass {
  private colors = new OutputPass();
  private smooth = new FXAAPass(); // much cheaper than MSAA on integrated graphics
  /** The finished picture before its edges are smooth, with 10 bits per colour. three.js has no name for that and takes the one of the graphics card. With 8 bits it is not faster, and see-through things get stripes. */
  private flat = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, type: 'UNSIGNED_INT_2_10_10_10_REV' as unknown as THREE.TextureDataType, internalFormat: 'RGB10_A2' });

  constructor(glow: UnrealBloomPass) {
    super();
    this.needsSwap = false; // so the scene always goes to the same place, and the second one is never made
    glow.blendMaterial.visible = false;
    const { material, uniforms } = this.colors;
    if (!material.fragmentShader.includes(READ) || !material.fragmentShader.includes(DECLARED)) throw new Error('three.js has another shader for the colours');
    uniforms.glow = { value: glow.renderTargetsHorizontal[0].texture };
    material.fragmentShader = material.fragmentShader.replace(DECLARED, `${DECLARED} uniform sampler2D glow;`).replace(READ, `${READ} + texture2D( glow, vUv )`);
    this.smooth.renderToScreen = true;
  }

  override setSize(w: number, h: number): void {
    this.flat.setSize(w, h);
    this.smooth.setSize(w, h);
  }

  override render(renderer: THREE.WebGLRenderer, _: THREE.WebGLRenderTarget, scene: THREE.WebGLRenderTarget, dt: number, mask: boolean): void {
    this.colors.render(renderer, this.flat, scene, dt, mask);
    this.smooth.render(renderer, this.flat, this.flat, dt, mask);
  }
}
