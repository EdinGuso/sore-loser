import { registerHooks } from 'node:module';
import * as THREE from 'three';
import { Lens } from '../../src/view/match/lens.ts';

// Node cannot read styles, and nobody needs them here.
registerHooks({ load: (url, context, next) => (url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, context)) });
const file = '../../src/view/match/view.ts'; // as a value, or the type-check of the tests would want a page
const { View } = await import(file) as { View: { prototype: object } };

/** The view without a graphics card and a page. It has only what a test puts into it, also its private parts. */
export const bareView = <T extends object>(parts: T): T & Record<string, (...args: unknown[]) => void> => Object.assign(Object.create(View.prototype), { scene: new THREE.Scene(), chars: [], lens: new Lens(), fx: { calm: false }, warm: () => {} }, parts);
/** Something whose methods all do nothing. */
export const mute = (parts: object = {}): object => new Proxy(parts, { get: (o, k) => Reflect.get(o, k) ?? (() => {}) });
