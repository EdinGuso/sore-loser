import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { DT, POWER } from '../../../../src/sim/config.ts';
import { v3 } from '../../../../src/sim/math.ts';
import { Match, MODE } from '../../../../src/sim/match/match.ts';
import type { Bullet } from '../../../../src/sim/match/match.ts';
import { cleanRules } from '../../../../src/sim/rules.ts';
import { Shots } from '../../../../src/view/match/shots.ts';

// Bug (2027-01-01): around an open Vacuum Cleaner more than six bright rings a second ran into the middle, one after the other. Nearer than about 3 m they fill
// so much of the picture that each one is a flash, and more than three a second are too many for people with light-sensitive epilepsy.
test('at most three rings a second run into an open Vacuum Cleaner', () => {
  for (const calm of [false, true]) {
    const m = new Match(cleanRules({}), 1), pos = v3(0, 2), passed: number[] = [];
    let rings: number[] = [], before: number[] = [];
    const shots = new Shots(new THREE.Scene(), { calm, put: (shape: string, at: THREE.Matrix4) => { if (shape === 'ring') rings.push(new THREE.Vector3().setFromMatrixColumn(at, 0).length()); } } as never, { trail: () => {} } as never);
    const chars = m.players.map(() => ({ color: '#ffffff', muzzle: new THREE.Vector3(), style: { form: 'ball', colors: ['#ffffff'], patterns: [], pairs: new Set(), power: 5 } }));
    for (let life = POWER.vacuumTime, t = 0; life > 0; life -= DT, t += DT) {
      m.bullets = [{ id: 3, owner: 0, by: 0, pos, prev: pos, vel: v3(), size: 0.12, life, look: 0, mode: MODE.hole, back: 0 } as Bullet];
      [before, rings] = [rings, []];
      shots.update(m, 1, chars as never, 0, new THREE.Vector3(0, 2, 5), t, DT);
      if (t > 0.25) rings.forEach((r, i) => { if (r - before[i] > 0.8) passed.push(t); else assert.ok(r < before[i] + 1e-6, 'a ring grows again, so everything pulses'); }); // one that has reached the middle starts again outside. Before that they all open
    }
    assert.ok(rings.length >= 3 && passed.length >= 1, 'the rings have to move');
    for (const t of passed) assert.ok(passed.filter((x) => x >= t && x < t + 1).length <= 3, `calm: ${calm}, rings at ${passed.map((x) => x.toFixed(2)).join(' ')}`);
  }
});
