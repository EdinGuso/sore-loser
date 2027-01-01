// Bug (2026-12-31): the first arena with lift pads that was drawn decided how many rings there can be. In every later one with more pads, some pads had none.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { ARENAS } from '../../../src/sim/arenas/arenas.ts';
import { ArenaView } from '../../../src/view/arenas/arena.ts';

test('every lift pad has its rings, also after an arena with fewer pads', () => {
  const view = new ArenaView(), few = ARENAS.find((a) => a.pads?.length === 1)!, many = ARENAS.find((a) => (a.pads?.length ?? 0) > 3)!;
  const rings = (): THREE.InstancedBufferGeometry & { _maxInstanceCount?: number } => {
    let found: THREE.InstancedBufferGeometry | undefined;
    view.group.traverse((o) => { if (o instanceof THREE.Mesh && o.geometry.getAttribute('pad')) found = o.geometry; });
    return found!;
  };
  view.build(few);
  // What three.js does when it draws them for the first time, see WebGLBindingStates.js and WebGLGeometries.js
  const first = rings(), drawn = first._maxInstanceCount = first.instanceCount;
  first.addEventListener('dispose', () => { delete first._maxInstanceCount; });
  view.build(many);
  assert.ok(rings().instanceCount > drawn, 'the second arena needs no more rings, so the test shows nothing');
  assert.ok((rings()._maxInstanceCount ?? Infinity) >= rings().instanceCount, `only ${drawn} of ${rings().instanceCount} rings are drawn`);
});
