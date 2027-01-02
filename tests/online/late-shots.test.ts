// What somebody with delay fires starts in the past and catches up at once: see catchUp in src/sim/match/bullets.ts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CardId } from '../../src/sim/cards/cards.ts';
import { ARENAS } from '../../src/sim/arenas/arenas.ts';
import { cover, floor } from '../../src/sim/arenas/kit.ts';
import { dist, v3 } from '../../src/sim/math.ts';
import type { Box } from '../../src/sim/math.ts';
import { centre } from '../../src/sim/match/match.ts';
import type { GameEvent, Match } from '../../src/sim/match/match.ts';
import { idleCmd } from '../../src/sim/online/sync.ts';
import { fight, put, step } from '../helpers/fight.ts';

/** An open place with these blocks. */
const place = (...boxes: Box[]) => ({ ...ARENAS[0], boxes: [floor(0, 0, 0, 120, 120, 3), ...boxes], large: undefined, pads: undefined });
const wall = (far: number): Box => cover(0, 0, -far - 0.5, 60, 30, 1);

test('from its first step on, a late shot and all that it leaves at a wall are exactly where the same shot without delay is', () => {
  const slides = { ...wall(2), move: { x: 0, y: 0, z: -6, period: 2, phase: 0, rest: 0 } }; // the late shot has to meet it where it was
  for (const cards of [['pack'], ['pack', 'bounce', 'pierce', 'cling', 'echo']] as CardId[][]) for (const block of [wall(2), wall(4), slides]) for (const lag of [1, 6, 12]) {
    const late = fight(place(block), [cards]), now = fight(place(block), [cards]), aim = v3(0.4, 1.9, -9), name = `${cards}, wall at ${-block.max.z} m${block.move ? ' that slides' : ''}, ${lag} steps late`;
    const both = (i: number): void => {
      for (const m of [late, now]) put(m, v3(), v3(40, 0, 50 + i)); // the other one is somewhere else in each step
      step(now, { aim, fire: !i });
      step(late, { aim, fire: i === lag, lag });
    };
    for (let i = -20; i < lag; i++) both(i);
    const places = (m: Match) => m.bullets.map(({ id, pos, mode }) => ({ id, pos, mode })).sort((a, b) => a.id - b.id);
    let most = 0;
    for (let i = lag; i < lag + 30; i++) {
      both(i);
      const a = places(late), b = places(now);
      assert.deepEqual(a.map((x) => [x.id, x.mode]), b.map((x) => [x.id, x.mode]), `${name}, step ${i}`);
      a.forEach((x, k) => assert.ok(dist(x.pos, b[k].pos) < 1e-6, `${name}, step ${i}: ${dist(x.pos, b[k].pos)} m apart`));
      most = Math.max(most, a.length);
    }
    assert.ok(most > 0, `${name}: nothing was in the air to compare`);
  }
});

test('a late shot hits somebody where the shooter saw them, although they are far away by now', () => {
  const m = fight(place()), [, q] = m.players, events: GameEvent[] = [];
  for (let i = 0; i <= 20; i++) {
    put(m, v3(), i < 20 ? v3(0, 0, -5) : v3(40, 0, 40));
    events.push(...step(m, { aim: v3(0, centre(q).y, -5), fire: i === 20, lag: 12 }));
  }
  assert.ok(events.some((e) => e.type === 'hit' && e.id === q.id), 'it flew past the place where they were');
});

test('a late bullet that a shield throws back stops catching up there, so that its shooter can see it come', () => {
  const m = fight(place()), [p, q] = m.players;
  for (let i = 0; i <= 20; i++) {
    put(m, v3(), v3(0, 0, -5));
    q.blockT = 1;
    step(m, { aim: centre(q), fire: i === 20, lag: 12 });
  }
  const [b] = m.bullets;
  assert.deepEqual([b?.owner, b?.thrown], [q.id, 1], 'nothing was thrown back');
  assert.ok(dist(b.pos, centre(q)) < 3.5 && dist(b.pos, centre(p)) > 1.5, `it is ${dist(b.pos, centre(q))} m from the shield already`);
});

test('whoever runs while somebody else fires late is not held back by it', () => {
  const far = [0, 12].map((lag) => {
    const m = fight(place()), [p] = m.players, aim = v3(-20, 1, 0);
    put(m, v3(), v3(20, 0, 0));
    for (let i = 0; i < 30; i++) m.step([{ ...idleCmd(), moveZ: 1, aim }, { ...idleCmd(), aim, fire: i === 20, lag }]);
    assert.equal(m.players[1].shots, 1, 'nobody fired');
    return p.pos.z;
  });
  assert.ok(far[0] > 1, 'nobody ran');
  assert.equal(far[1], far[0]);
});
