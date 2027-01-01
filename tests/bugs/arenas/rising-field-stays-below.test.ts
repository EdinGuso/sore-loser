// Bug (2026-12-31): at the end of a long fight the energy field rises, but in the picture it stayed where it was. People were burnt by a field far below them.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { ARENAS } from '../../../src/sim/arenas/arenas.ts';
import { World } from '../../../src/view/arenas/world.ts';

test('the energy field is drawn as high as it is, also when it rises', () => {
  const scene = new THREE.Scene(), world = new World(scene), drawn = new Set<string>();
  for (const arena of [ARENAS[0], ARENAS.find((a) => a.palette.lava)!]) {
    world.build(arena, 0);
    const field = scene.children.find((o) => o instanceof THREE.Mesh && o.geometry instanceof THREE.PlaneGeometry) as THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
    const { vertexShader } = field.material, height = /vec4\(p\.x, (.+), p\.y, 1\.\)/.exec(vertexShader)?.[1];
    assert.ok(height, 'the test does not find the height in the shader');
    drawn.add(field.material.fragmentShader);
    for (const y of [-9, -4, 6]) {
      world.setField(y, y > -9);
      field.updateMatrixWorld();
      const at: number = Number(new Function('modelMatrix', 'y', `return ${height}`)([0, 0, 0, { y: field.matrixWorld.elements[13] }], 0));
      assert.ok(Math.abs(at - y) < 0.01, `${arena.name}: drawn at ${at} and not at ${y}`);
    }
  }
  assert.equal(drawn.size, 2, 'the lava looks like the field of every arena');
});
