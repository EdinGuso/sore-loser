// Glass: what breaks it and what does not.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dist, v3 } from '../../src/sim/math.ts';
import type { Box } from '../../src/sim/math.ts';
import { Match } from '../../src/sim/match/match.ts';
import type { Rules } from '../../src/sim/rules.ts';
import { idleCmd } from '../../src/sim/online/sync.ts';
import { fightIn, wait, bullet } from '../helpers/arena-fight.ts';

const floors = (m: Match): Box[] => m.boxes.filter((b) => b.glass && b.kind === 'floor');

test('glass stops two bullets, then it is gone until the next fight', () => {
  const m = fightIn('Glass House', [v3(-14, 0, 5), v3(0, 0, 2.5)]), all = m.boxes.length;
  const shoot = (): void => { m.bullets = [bullet(v3(0, 5, 7.5), v3(0, -60, 0))]; m.events = []; wait(m, 8); };
  shoot();
  assert.deepEqual([m.boxes.length, m.panes.map((p) => p[1])], [all, [25]]);
  assert.ok(m.players[1].grounded);
  shoot();
  assert.equal(m.boxes.length, all - 1);
  assert.deepEqual(m.events.filter((e) => e.type === 'glass').map((e) => e.type === 'glass' && e.broken), [true]);
  shoot();
  assert.equal(m.boxes.length, all - 1, 'the bullet hit a pane that is gone');
  assert.ok(m.panes.length === 1 && m.players[1].grounded, 'another pane broke');
  const guest = new Match(m.rules, 2);
  guest.load(m.save());
  assert.equal(guest.boxes.length, all - 1);
  // A guest does not decide by itself.
  guest.predict = true;
  guest.bullets = [bullet(v3(4.7, 5, 7.5), v3(0, -60, 0), { damage: 99 })];
  for (let i = 0; i < 8; i++) guest.step(guest.players.map(idleCmd));
  assert.equal(guest.boxes.length, all - 1);
  m.load({ ...m.save(), players: m.save().players.map((p) => ({ ...p, alive: p.id === 0 })) });
  while (m.fight === 1) wait(m);
  assert.deepEqual(m.panes, []);
});

test('a blast breaks several panes', () => {
  const m = fightIn('Glass House', [v3(-14, 0, 5), v3(14, 0, 5)]), before = floors(m).length;
  m.bullets = [bullet(v3(2.3, 2, 2.5), v3(0, -60, 0), { damage: 200, blast: 4 })];
  wait(m, 20);
  assert.ok(floors(m).length <= before - 2, `${before - floors(m).length} panes broke`);
});

test('who stands on a pane that breaks falls', () => {
  const m = fightIn('Glass House', [v3(-14, 0, 5), v3(0, 0, 2.5)]);
  wait(m, 30);
  assert.ok(m.players[1].grounded);
  m.panes = [[m.arena.boxes.findIndex((b) => b.glass && b.min.x < 0 && b.max.x > 0 && b.min.z < 2.5 && b.max.z > 2.5), 0]];
  wait(m, 30);
  assert.ok(m.players[1].pos.y < -2);
});

// Low gravity makes everything that is thrown up slower, but not a jump. So the speed alone does not tell them apart.
test('with any gravity, thrown up players break the glass above, and a jump against a wall of glass does not', () => {
  for (const rules of [{}, { gravity: 60 }, { gravity: 120 }, { fun: ['moon'] }] as Partial<Rules>[]) {
    for (const size of [0.35, 1, 1.7]) {
      const m = fightIn('Glass House', [v3(-14, 0, 5), v3(0, -5, 2.5)], rules), before = floors(m).length, p = m.players[1];
      p.stats = { ...p.stats, size };
      let top = -9;
      for (let i = 0; i < 180; i++) { wait(m); top = Math.max(top, p.pos.y); }
      assert.ok(top > 1 && floors(m).length < before, `${JSON.stringify(rules)}, size ${size}: only ${top} m high`);
    }
    const m = fightIn('Glass House', [v3(-10, 0, -5)], rules), high = [0, 0];
    for (let i = 0; i < 120; i++) { wait(m, 1, { moveX: 1, jump: i % 40 === 0 }); high[0] = Math.max(high[0], m.players[0].vel.y); high[1] = Math.max(high[1], m.players[0].pos.x); }
    assert.ok(high[0] > 9 && high[1] > -9.1, 'the test did not jump against the wall');
    assert.deepEqual(m.panes, [], JSON.stringify(rules));
  }
});

test('on the screen of a guest, someone thrown up goes through the glass although the host has not said yet that it broke', () => {
  const m = fightIn('Glass House', [v3(-14, 0, 5), v3(0, -5, 2.5)]), guest = new Match(m.rules, 2);
  while (m.players[1].vel.y <= 0) wait(m);
  guest.load(m.save());
  guest.predict = true;
  for (let i = 0; i < 60; i++) { wait(m); wait(guest); assert.ok(dist(m.players[1].pos, guest.players[1].pos) < 0.01, `step ${i}: ${JSON.stringify([m.players[1].pos, guest.players[1].pos])}`); }
  assert.ok(m.panes.length && !guest.panes.length, 'no glass broke');
});
