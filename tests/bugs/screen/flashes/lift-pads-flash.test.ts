// Bug (2027-01-01): the rings over a lift pad ran faster the longer a match went on, up to 5.4 in a second, and a ring close to the camera lights up the whole picture.
// In Occupied it flashed up to 18 times a second. More than three can harm people with light-sensitive epilepsy.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { ARENAS } from '../../../../src/sim/arenas/arenas.ts';
import { shared } from '../../../../src/view/arenas/surfaces.ts';
import { World } from '../../../../src/view/arenas/world.ts';

const world = new World(new THREE.Scene()), arena = ARENAS.find((a) => a.name === 'Occupied')!;
world.build(arena, 0);
let rings!: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
world.arena.group.traverse((o) => { if (o instanceof THREE.Mesh && o.geometry.getAttribute('pad')) rings = o; });

test('at most three rings of a lift pad pass the same place in a second, also at the end of a match', () => {
  const high = rings.geometry.getAttribute('high'), many = high.count / arena.pads!.length;
  const way = /float t = fract\((.+) \+ high\.y\)/.exec(rings.material.vertexShader)?.[1];
  assert.ok(way && many > 1, 'the test does not find how the rings rise');
  const at = new Function('time', 'flow', 'heat', `return ${way}`) as (time: number, flow: number, heat: number) => number, now = (): number => at(shared.time.value, shared.flow.value, shared.heat.value);
  world.heat = 1;
  for (let i = 0; i <= 600; i++) world.update(i / 60); // until it is as wild as it gets
  assert.ok(shared.heat.value > 0.9, 'the match is not wild, so the test shows nothing');
  const before = now();
  for (let i = 601; i <= 660; i++) world.update(i / 60);
  const passed = (now() - before) * many;
  assert.ok(passed > 0.5 && passed <= 3, `${passed.toFixed(1)} rings in a second`);
  const light = /\bc = ([^;]+);/.exec(rings.material.vertexShader)?.[1];
  assert.ok(light && !/heat|flow/.test(light), `the rings get brighter when the match is wild: ${light}`);
});

test('a ring of a lift pad is dark close to the camera, and as bright as ever a few metres away', () => {
  const light = /smoothstep\((.+?), (.+?), length\(v\.xyz\)\)/.exec(rings.material.vertexShader);
  assert.ok(light, 'the rings have the same light at every distance');
  const [dark, full] = light.slice(1).map(Number);
  assert.ok(dark >= 1 && full > dark && full <= 6, `dark up to ${dark} m, full light from ${full} m`);
});
