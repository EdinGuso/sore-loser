// Bug (2027-01-02), found with 400 bullets for each player in the air: with more than about 400 slimes there was no room for all their parts, and some that
// still exploded were hardly to be seen.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { v3 } from '../../../../src/sim/math.ts';
import { Match, MODE } from '../../../../src/sim/match/match.ts';
import type { Bullet } from '../../../../src/sim/match/match.ts';
import { cleanRules } from '../../../../src/sim/rules.ts';
import { ROOM } from '../../../../src/view/characters/crowd.ts';
import { Shots } from '../../../../src/view/match/shots.ts';

test('every slime can be seen, however many there are', () => {
  const m = new Match(cleanRules({}), 1), size = 0.12;
  let parts = 0;
  const shots = new Shots(new THREE.Scene(), { calm: false, put: () => parts++ } as never, { trail: () => {} } as never), { cores } = shots as unknown as { cores: THREE.InstancedMesh };
  const chars = m.players.map(() => ({ color: '#ffffff', muzzle: new THREE.Vector3(), style: { form: 'ball', colors: ['#ffffff'], patterns: [], pairs: new Set(), power: 5 } }));
  for (const many of [1, 100, 400, 757, 3200]) {
    m.bullets = Array.from({ length: many }, (_, id) => ({ id, owner: 0, by: 0, pos: v3(id % 20, 2), prev: v3(id % 20, 2), vel: v3(), size, life: 2, look: 0, mode: MODE.stuck, back: 0 }) as Bullet);
    parts = 0;
    shots.update(m, 1, chars as never, 0, new THREE.Vector3(0, 2, 5), 1, 1 / 60);
    assert.ok(parts <= ROOM.ball - 500, `${many} slimes have ${parts} parts, no room is left for the players`);
    if (many <= 100) assert.equal(parts, 6 * many, 'a few have all their parts');
    const at = new THREE.Matrix4(), large = Array.from({ length: many }, (_, i) => { cores.getMatrixAt(i, at); return at.getMaxScaleOnAxis() > size * 0.9; }).filter((x) => x).length;
    assert.ok(large + parts / 2 >= many, `${many} slimes: ${large} have a large core, ${parts} parts`);
  }
});
