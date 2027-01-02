// Bug (2027-01-01, old): the outer walls of a closed room go on far above what one sees of them, to keep people in. Slime of Clingy stuck there, too,
// and hung in the empty air: in Occupied above its tiles, in Hourglass above its glass.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { ARENAS, layouts } from '../../../src/sim/arenas/arenas.ts';
import type { CardId } from '../../../src/sim/cards/cards.ts';
import { add, scale, segBoxes, v3 } from '../../../src/sim/math.ts';
import { MODE } from '../../../src/sim/match/match.ts';
import { ArenaView } from '../../../src/view/arenas/arena.ts';
import { bullet, fight, put, step } from '../../helpers/fight.ts';

test('slime sticks to the outer walls of a closed room as far up as one sees them, and not above', () => {
  const above: string[] = [];
  for (const a of ARENAS.flatMap(layouts).filter((x) => x.boxes.some((b) => b.max.y > 90))) {
    const m = fight(a, [['cling']]), view = new ArenaView(), seen = new THREE.Raycaster(undefined, undefined, 0, 1), count = [0, 0];
    view.build(a);
    view.follow(0, []);
    view.group.updateMatrixWorld(true);
    const solid: THREE.Object3D[] = [];
    view.group.traverse((o) => { if (o instanceof THREE.Mesh && !(o.material instanceof THREE.ShaderMaterial) && o.material.customProgramCacheKey() !== 'steam') solid.push(o); });
    for (const n of [v3(1), v3(-1), v3(0, 0, 1), v3(0, 0, -1)]) for (let y = 0.5; y < 22; y += 0.3) {
      const from = v3(n.x ? 0 : 4, y, n.z ? 0 : 4), hit = segBoxes(from, scale(n, -60), m.boxes, 0.1);
      if (!hit || hit.box.max.y < 90 || m.boxes.some(({ min, max }) => from.x > min.x && from.x < max.x && from.y > min.y && from.y < max.y && from.z > min.z && from.z < max.z)) continue;
      const b = bullet(add(add(from, n, -60 * hit.t), n, 0.3), scale(n, -40));
      m.bullets = [b];
      put(m, v3(0, 40), v3(0, 60));
      const [e] = step(m).flatMap((x) => (x.type === 'impact' ? [x] : []));
      assert.ok(e, `${a.name}: no wall at ${JSON.stringify(b.pos)}`);
      seen.set(new THREE.Vector3().copy(add(e.pos, n, 0.5)), new THREE.Vector3(-n.x, 0, -n.z));
      const drawn = seen.intersectObjects(solid, false).length > 0;
      count[Number(drawn)]++;
      assert.deepEqual(m.bullets.map((x) => x.mode), drawn ? [MODE.stuck] : [], `${a.name} for ${a.fits}, ${e.pos.y.toFixed(1)} m high, drawn: ${drawn}`);
    }
    assert.ok(count[1] > 10, `${a.name}: only ${count[1]} bullets hit what one sees`);
    if (count[0] > 20) above.push(a.name);
  }
  assert.deepEqual(above, ['Occupied', 'Occupied', 'Hourglass', 'Hourglass'], 'the test did not get above these walls');
});

test('above what one sees of a wall, a bullet with Clingy does just what it does without', () => {
  const ends = new Set<string>();
  for (const cards of [[], ['boom.e'], ['bounce.r'], ['pierce'], ['bounce', 'pierce'], ['back'], ['pack'], ['buck.e'], ['boom', 'bounce', 'back', 'pack', 'buck.e']] as CardId[][]) {
    const [without, sticky] = [cards, [...cards, 'cling' as CardId]].map((all) => {
      const m = fight('Occupied', [all]), seen: string[] = [];
      for (let i = 0; i < 40; i++) {
        put(m, v3(-10, 20), v3(0, 90));
        const events = step(m, { fire: !i, aim: v3(-13, 20.9) });
        for (const e of events) if (e.type === 'explode' || e.type === 'impact' || e.type === 'bounce') ends.add(e.type);
        seen.push(JSON.stringify([events, m.bullets]));
      }
      assert.ok(m.bullets.every((b) => b.pos.y > 4), 'a bullet is down at the tiles');
      return seen;
    });
    without.forEach((one, i) => assert.equal(sticky[i], one, `${cards}: step ${i}`));
  }
  assert.deepEqual([...ends].sort(), ['bounce', 'explode', 'impact'], 'the bullets did not get to the wall');
});
