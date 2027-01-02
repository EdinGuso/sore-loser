import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { DT, POWER } from '../../../../src/sim/config.ts';
import { v3 } from '../../../../src/sim/math.ts';
import { Match, MODE } from '../../../../src/sim/match/match.ts';
import type { Bullet } from '../../../../src/sim/match/match.ts';
import { cleanRules } from '../../../../src/sim/rules.ts';
import { Shots } from '../../../../src/view/match/shots.ts';

// Bug (2027-01-01): the light of slime was to blink faster and faster. But the speed was multiplied with the time since the page was opened, so each small
// change of the speed moved the light on by many blinks: it flickered more than 10 times a second, and 13 to 21 times in the last one. Too much for people with light-sensitive epilepsy.

/** How bright the light of a slime is, picture by picture, from the throw to the explosion. start: how long the page was open before, in seconds. */
function lightOf(start: number, calm = false): number[] {
  const m = new Match(cleanRules({}), 1), puts: number[] = [], lights: number[] = [], pos = v3(0, 2);
  const shots = new Shots(new THREE.Scene(), { calm, put: (_shape: string, _m: object, _color: object, glow: number) => puts.push(glow) } as never, { trail: () => {} } as never);
  const chars = m.players.map(() => ({ color: '#ffffff', muzzle: new THREE.Vector3(), style: { form: 'ball', colors: ['#ffffff'], patterns: [], pairs: new Set(), power: 5 } }));
  for (let life = POWER.clingTime, t = start; life > 0; life -= DT, t += DT) {
    m.bullets = [{ id: 3, owner: 0, by: 0, pos, prev: pos, vel: v3(), size: 0.12, life, look: 0, mode: MODE.stuck, back: 0 } as Bullet];
    puts.length = 0;
    shots.update(m, 1, chars as never, 0, new THREE.Vector3(0, 2, 5), t, DT);
    lights.push(puts.at(-1)!); // it is drawn last
  }
  return lights;
}
/** How often the light goes on between these seconds. */
const blinks = (lights: number[], from: number, to: number): number => lights.slice(from / DT, to / DT).filter((x, i, all) => i && x > all[i - 1]).length;

test('the light of slime blinks faster and faster, but never more than three times a second', () => {
  for (const start of [0, 5, 300, 3000]) {
    const lights = lightOf(start);
    for (let s = 0; s + 1 <= POWER.clingTime; s += 0.1) assert.ok(blinks(lights, s, s + 1) <= 3, `${blinks(lights, s, s + 1)} times in the second after ${s.toFixed(1)}, page open for ${start} s`);
    const [first, last] = [blinks(lights, 0, 2), blinks(lights, 2, 4)];
    assert.ok(first >= 1 && last > first, `${first}, then ${last} times in two seconds`);
  }
});

test('with calm effects the light of slime only gets brighter, slowly and without a step', () => {
  const lights = lightOf(300, true);
  assert.ok(lights.length > 200 && lights[0] > 0 && lights.at(-1)! > 3 * lights[0], `from ${lights[0]} to ${lights.at(-1)}`);
  for (const [i, x] of lights.entries()) if (i) assert.ok(x >= lights[i - 1] && x - lights[i - 1] < 0.01, `${lights[i - 1]} to ${x}`);
});
