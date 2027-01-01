// Bug (2026-12-30): two shapes of the podium stayed in the memory of the graphics card after every match.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type * as THREE from 'three';
import { Match } from '../../../../src/sim/match/match.ts';
import { cleanRules } from '../../../../src/sim/rules.ts';
import { bareView, mute } from '../../../helpers/view.ts';

test('the next match frees the podium of the one before', () => {
  const m = new Match(cleanRules({}), 1), podium = null as { mesh: THREE.Group } | null;
  const view = bareView({ podium, teams: [0, 1], me: 0, shots: mute(), crowd: mute(), dolls: mute(), world: mute(), cat: mute() });
  view.showPodium(m, 0);
  const steps = view.podium!.mesh.children as THREE.Mesh<THREE.BufferGeometry, THREE.Material>[], parts = steps.flatMap((s) => [s.geometry, s.material]);
  let freed = 0;
  for (const x of parts as THREE.EventDispatcher<{ dispose: object }>[]) x.addEventListener('dispose', () => freed++);
  view.setup(m, 0);
  assert.ok(parts.length > 0);
  assert.deepEqual([freed, view.podium], [parts.length, null]);
});
