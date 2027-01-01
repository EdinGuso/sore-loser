// Bug (2027-01-01): the energy field threw people away from every platform near them, also from one that stands in the field and that nobody can be below. Beside the
// street of Bad Neighbours that led below the house: they hit it from below, steered back to the street and were thrown below the house again, until they were dead.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, layouts } from '../../../src/sim/arenas/arenas.ts';
import { BODY, FALL } from '../../../src/sim/config.ts';
import { v3 } from '../../../src/sim/math.ts';
import { fight, inside, put, step } from '../../helpers/fight.ts';

test('whoever falls right beside the street of Bad Neighbours is thrown straight up, and back on it after one fall', () => {
  for (const a of layouts(ARENAS.find((x) => x.name === 'Bad Neighbours')!)) {
    const m = fight(a), [me] = m.players, street = a.boxes.find((b) => b.kind === 'floor' && !b.skin && b.max.y === 0)!;
    assert.ok(street.min.y < FALL.y, 'the street does not stand in the energy field');
    for (const side of [1, -1]) for (let z = street.min.z + 0.5; z < street.max.z; z += 0.5) {
      const what = `for ${a.fits}, side ${side}, z ${z}`;
      put(m, v3(side * (street.max.x + BODY.half + 0.05), -7, z));
      me.grounded = false;
      me.coyote = 0;
      assert.ok(!inside(m, me), `${what}: no room to fall`);
      let falls = 0, back = false;
      for (let s = 0; s < 300 && !back; s++) {
        me.hp = 100;
        // Back to the middle of the street, but only once they are above it. A lift pad there throws them up again at once.
        const events = step(m, me.pos.y > 0 ? { moveX: -me.pos.x } : {}).filter((e) => 'id' in e && e.id === 0);
        falls += events.filter((e) => e.type === 'fallBounce').length;
        back = me.grounded || events.some((e) => e.type === 'pad');
      }
      assert.ok(back && falls === 1, `${what}: ${falls} falls, at ${JSON.stringify(me.pos)}`);
    }
  }
});
