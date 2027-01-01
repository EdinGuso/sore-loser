import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { QUALITY } from '../../../../src/view/match/quality.ts';
import { bareView } from '../../../helpers/view.ts';

/** Something that is drawn into: its size times the dots for each of them, as three.js works it out. */
const surface = (): { size: number[]; setPixelRatio: (r: number) => void; setSize: (w: number, h: number) => void } => {
  let ratio = 1;
  return { size: [], setPixelRatio(r) { ratio = r; }, setSize(w, h) { this.size = [w * ratio, h * ratio]; } };
};

// Bug (2027-01-01): at 1920 x 1080 the picture was to have 1885.6 x 1060.7 dots. three.js made a canvas of 1885 x 1060, but 1886 x 1061 for its last step, which then read beside the dots.
test('the canvas and the last step of a picture have the same whole numbers of dots', () => {
  let broken = 0;
  for (const steps of Object.values(QUALITY)) for (const [innerWidth, innerHeight, devicePixelRatio] of [[1920, 1080, 1], [2560, 1440, 1], [1536, 730, 1.25], [1366, 768, 1], [1, 1, 1]]) for (let quality = 1; quality > 0.4; quality -= 0.1) {
    Object.assign(globalThis, { innerWidth, innerHeight, devicePixelRatio });
    const renderer = surface(), composer = surface();
    bareView({ renderer, composer, steps, quality, camera: new THREE.PerspectiveCamera() }).resize();
    assert.deepEqual(renderer.size, composer.size);
    assert.ok(renderer.size.every((n) => Number.isInteger(n) && n > 0), `${innerWidth} x ${innerHeight}: ${renderer.size.join(' x ')}`);
    if (!Number.isInteger(innerWidth * quality)) broken++;
  }
  assert.ok(broken > 10, 'every size was whole anyway, so the test shows nothing');
});
