import * as THREE from 'three';
import type { Particles } from './particles.ts';

/** How much work a picture is. scale: dots for each dot of the screen, and pixels: at most. shadow: width of the shadow map. detail: how much decoration at most. */
interface Steps { pixels: number; scale: number; shadow: number; detail: number; format: THREE.PixelFormat; type: THREE.TextureDataType }
export type Quality = 'low' | 'normal' | 'high';

/**
 * What a person can choose. Whoever has a weak computer must see opponents, bullets and signs as well as everybody else, and not better either: so all have the same shadows, glow and things.
 * With 11 bits for each colour (low) what is just bright enough to glow does not, but a weak graphics card needs much less time. The numbers are in docs/research/picture-and-sound.md.
 */
export const QUALITY: Record<Quality, Steps> = {
  low: { pixels: 1.3e6, scale: 1, shadow: 768, detail: 0.5, format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type },
  normal: { pixels: 2e6, scale: 1, shadow: 1536, detail: 1, format: THREE.RGBAFormat, type: THREE.HalfFloatType },
  high: { pixels: 8.3e6, scale: 1.5, shadow: 3072, detail: 1, format: THREE.RGBAFormat, type: THREE.HalfFloatType },
};

/** scene: where the scene is drawn. The resolution is up to View. */
export function use({ shadow, detail, format, type }: Steps, scene: THREE.WebGLRenderTarget, sun: THREE.DirectionalLight, fx: Particles): void {
  scene.dispose(); // the next picture makes it anew
  Object.assign(scene.texture, { format, type });
  sun.shadow.mapSize.setScalar(shadow);
  fx.most = fx.detail = detail;
}
