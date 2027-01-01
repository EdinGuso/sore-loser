// Bug (2026-12-29): who stood on a gate of Gatehouse or a bumper of Pinball when it sank was carried 5 cm into the floor beside it, and
// from there pushed to the far end of that floor: up to 21 m in one step, out over the edge of the arena.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS } from '../../../src/sim/arenas/arenas.ts';
import { DT, ROUND } from '../../../src/sim/config.ts';
import { len, v3 } from '../../../src/sim/math.ts';
import type { Box } from '../../../src/sim/math.ts';
import type { Player } from '../../../src/sim/match/match.ts';
import { online } from '../../helpers/online.ts';
import { fight, inside, step } from '../../helpers/fight.ts';

/** The places in the list of all blocks that sink into the floor. */
const sinking = (name: string): number[] => ARENAS.find((a) => a.name === name)!.boxes.flatMap((b, i) => (b.move && b.max.y < 0 ? [i] : []));
const mount = (p: Player, { min, max }: Box): void => { Object.assign(p, { pos: v3((min.x + max.x) / 2, max.y, (min.z + max.z) / 2), vel: v3(), grounded: true }); p.prev = { ...p.pos }; };

test('who stands on a block that sinks into the floor stands on the floor afterwards', () => {
  let ridden = 0;
  for (const name of ['Gatehouse', 'Pinball']) for (const i of sinking(name)) for (const size of [0.35, 1, 3]) for (const walks of [false, true]) {
    const m = fight(name), [me, other] = m.players, what = `${name}, block ${i}, size ${size}${walks ? ', walking' : ''}`;
    me.stats = { ...me.stats, size };
    other.stats = { ...other.stats, size: 0.35 };
    const block = (): Box => m.boxes.find((b) => b.src === i)!;
    const go = (moveX = 0): void => { other.pos = v3(0, 60, 0); step(m, { moveX }); };
    while (block().max.y < 2) go();
    mount(me, block());
    let top = block().max.y;
    for (let s = 0, more = 60; more > 0; s++) {
      const was = { ...me.pos };
      go(walks ? Math.sign(Math.sin(s / 6)) * 0.2 : 0);
      const { pos } = me;
      assert.ok(Math.hypot(pos.x - was.x, pos.z - was.z) < 12 * DT, `${what}: from ${JSON.stringify(was)} to ${JSON.stringify(pos)}`);
      assert.ok(!inside(m, me), `${what}: inside a block at ${JSON.stringify(pos)}`);
      if (block().max.y < 0) more--; else if (block().max.y < top && Math.abs(pos.y - block().max.y) < 0.01) ridden++;
      top = block().max.y;
    }
    assert.ok(me.grounded && me.pos.y === 0, `${what}: ends at ${JSON.stringify(me.pos)}`);
  }
  assert.ok(ridden > 500, `only ${ridden} steps on the way down`);
});

test('a guest with delay sees the same when it stands on a gate that sinks', () => {
  for (const delay of [3, 8]) {
    const o = online(delay), [gate] = sinking('Gatehouse'), block = (): Box => o.host.boxes.find((b) => b.src === gate)!;
    o.host.load({ ...o.host.save(), arenaIndex: ARENAS.findIndex((a) => a.name === 'Gatehouse'), phase: 'countdown', phaseT: ROUND.countdown });
    let worst = 0, down = 0;
    for (let s = 0, on = 0; s < 1500 && down < 90; s++) {
      o.host.players[0].hp = o.host.players[1].hp = 100;
      if (!on && o.host.phase === 'fight' && block().max.y > 3) { mount(o.host.players[1], block()); on = s; }
      o.step();
      if (!on || s < on + 40) continue; // the guest has to hear of it first
      worst = Math.max(worst, len(o.gs.offset[1]));
      if (block().max.y < 0) down++;
    }
    const [a, b] = [o.host.players[1].pos, o.guest.players[1].pos];
    assert.equal(down, 90, 'the gate did not sink');
    assert.ok(a.y === 0 && Math.hypot(a.x, a.z) < 1 && Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 0.02 && worst < 0.02, `delay ${delay}: ${JSON.stringify([a, b])}, corrected by ${worst} m`);
  }
});
