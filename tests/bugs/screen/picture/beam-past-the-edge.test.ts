// Bug (2027-01-02): a shot of Straight Answer hit the edge of a wall, but its beam went on past it, in about 5 of 100 shots at walls: it was measured without the thickness of the bullet.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { ARENAS } from '../../../../src/sim/arenas/arenas.ts';
import { cover, floor } from '../../../../src/sim/arenas/kit.ts';
import { DT } from '../../../../src/sim/config.ts';
import { dist, v3 } from '../../../../src/sim/math.ts';
import type { GameEvent } from '../../../../src/sim/match/match.ts';
import { fight, put, step } from '../../../helpers/fight.ts';
import { bareView } from '../../../helpers/view.ts';

test('the beam of Straight Answer ends where the shot hits an edge', () => {
  for (const [beside, hits] of [[0.05, true], [0.5, false]] as const) {
    const m = fight({ ...ARENAS[0], boxes: [floor(0, 0, 0, 200, 200, 3), cover(5 + beside, 0, -10, 10, 30, 1)], large: undefined, pads: undefined }, [['sniper']]), ends: THREE.Vector3[] = [];
    const view = bareView({ chars: [{ muzzle: new THREE.Vector3() }], shots: { beam: (_: THREE.Vector3, to: THREE.Vector3) => ends.push(to) } });
    put(m, v3(0, 0, 5), v3(80, 0, 80));
    const events = step(m, { aim: v3(0, 1.5, -60), fire: true }), shot = events.find((e) => e.type === 'shoot')!;
    view.beamFrom(m, shot, '#ffffff', 1, 1);
    for (let i = 0; i < 2 / DT && !events.some((e) => e.type === 'impact'); i++) { put(m, v3(0, 0, 5), v3(80, 0, 80)); events.push(...step(m)); }
    const end = events.find((e): e is Extract<GameEvent, { type: 'impact' | 'bounce' }> => e.type === 'impact');
    assert.equal(!!end && end.pos.z > -11, hits, 'the shot went elsewhere');
    if (hits) assert.ok(dist(ends[0], end!.pos) < 0.5, `the beam ends ${dist(ends[0], end!.pos)} m from the shot`);
    else assert.ok(ends[0].z < -50, 'the beam stops although the shot goes on');
  }
});
