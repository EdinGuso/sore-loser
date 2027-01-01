// What moves in an arena takes people along and never crushes them.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, layouts } from '../../src/sim/arenas/arenas.ts';
import type { Arena } from '../../src/sim/arenas/arenas.ts';
import { BODY, DT, MOVE, ROUND } from '../../src/sim/config.ts';
import { cos, hypot, makeRng, sin, v3 } from '../../src/sim/math.ts';
import type { Box, V3 } from '../../src/sim/math.ts';
import { Match } from '../../src/sim/match/match.ts';
import { idleCmd } from '../../src/sim/online/sync.ts';
import { online } from '../helpers/online.ts';
import { fightIn, wait, each } from '../helpers/arena-fight.ts';

/** Every arena box that moves, with its place in the list. */
const movers = (run: (a: Arena, b: Box, i: number) => void): void => each((a) => a.boxes.forEach((b, i) => { if (b.move) run(a, b, i); }));

test('what moves is slow and never crushes anybody', () => {
  let tested = 0;
  movers(({ name, boxes }, b, i) => {
    const { x, y, z, period, rest } = b.move!, at = `${name}, box ${i}`, far = hypot(x, y, z);
    assert.ok((1.5 * far) / ((0.5 - rest) * period) < 5, `${at} is too fast`);
    assert.ok(Number(!!x) + Number(!!y) + Number(!!z) === 1 && rest < 0.5, `${at} moves in more than one direction`);
    // All the space it goes through
    const lo = v3(b.min.x + Math.min(0, x), b.min.y + Math.min(0, y), b.min.z + Math.min(0, z)), hi = v3(b.max.x + Math.max(0, x), b.max.y + Math.max(0, y), b.max.z + Math.max(0, z));
    for (const o of boxes) {
      if (o === b || o.move) continue;
      // Room only matters at the ends of the way, the widest player has 1.7 m.
      const beside = (room: number): boolean => o.max.x > lo.x - (x && room) && o.min.x < hi.x + (x && room) && o.max.z > lo.z - (z && room) && o.min.z < hi.z + (z && room);
      if (x || z) assert.ok(!beside(1.8) || o.max.y <= lo.y || o.min.y >= hi.y + 2.6, `${at} leaves no room beside ${JSON.stringify(o)}`);
      // Under its lower end nobody can stand, unless it comes out of the floor.
      else if (beside(0) && o.max.y <= lo.y) assert.fail(`${at} comes down on ${JSON.stringify(o)}`);
      else if (beside(0) && o.min.y >= lo.y) assert.ok(o.min.y >= hi.y + 2.6, `${at} lifts somebody against ${JSON.stringify(o)}`);
    }
    tested++;
  });
  assert.ok(tested > 10);
});

// The test above looks only at what stands still beside something that moves. Whoever is caught between two blocks that come together is put to the
// other side of one of them, or on top of it, so nobody may ever be moved further than the blocks move, and never be inside one.
test('nobody is squeezed between two things that move, from the smallest to the largest', () => {
  const r = makeRng(11), caught = (arena: Arena): string[] => {
    const all: string[] = [], movers = arena.boxes.filter((b) => b.move), period = Math.max(...movers.map((b) => b.move!.period));
    for (const size of [0.35, 1, 1.7, 3]) for (let n = 0; n < 4; n++) {
      const m = fightIn(arena, [], { timeLimit: 0 }), me = m.players[0], h = BODY.half * size, tall = BODY.height * size, room = 2 * h + 1;
      me.stats = { ...me.stats, size };
      const inside = (by = 0.01): Box | undefined => m.boxes.find((b) => Math.min(me.pos.x + h - b.min.x, b.max.x - me.pos.x + h, me.pos.z + h - b.min.z, b.max.z - me.pos.z + h, me.pos.y + tall - b.min.y, b.max.y - me.pos.y) > by);
      // Again and again to a place near something that moves. Half of them stand still, the others run and jump around.
      for (let s = 0, dx = 0, dz = 0; s < 900; s++) {
        m.players[1].pos = v3(0, 60, 0);
        me.hp = 1e9;
        if (s % 90 === 0) {
          m.clock = Math.floor(r() * period * 60);
          for (let k = 0; k < 40; k++) {
            const b = m.boxes[Math.floor(r() * m.boxes.length)];
            if (b.src === undefined) continue;
            Object.assign(me, { pos: v3(b.min.x - room + r() * (b.max.x - b.min.x + 2 * room), b.min.y + r() * (b.max.y - b.min.y + 0.5), b.min.z - room + r() * (b.max.z - b.min.z + 2 * room)), vel: v3(), grounded: false });
            if (!inside(0)) break;
          }
          if (inside(0)) { s += 89; continue; } // found no free place
        }
        if (n % 2 && s % 30 === 0) { dx = cos(r() * 6.28); dz = sin(r() * 6.28); }
        const was = { ...me.pos }, { x, y, z } = me.vel;
        wait(m, 1, { moveX: dx, moveZ: dz, jump: n % 2 > 0 && s % 50 === 0 });
        m.events = [];
        // By itself, with what carries or pushes it (5 m/s at most, see above), and up a step of less than 0.3 m, maybe with a jump. Down is fine: whose head is touched goes below.
        const far = Math.max(Math.abs(me.pos.x - was.x) - Math.abs(x) * DT, Math.abs(me.pos.z - was.z) - Math.abs(z) * DT), up = me.pos.y - was.y - Math.abs(y) * DT, b = inside();
        // Lifted against a floor that does not move, they step out from under it, see lifted-into-the-floor-beside.test.ts.
        const under = m.boxes.some((o) => !o.move && Math.abs(o.min.y - was.y - tall) < 0.1 && was.x + h > o.min.x && was.x - h < o.max.x && was.z + h > o.min.z && was.z - h < o.max.z);
        if (b || far > (under ? size + 0.1 : 0.2) || up > 0.5) all.push(`size ${size} at ${JSON.stringify(was)}, then ${JSON.stringify(me.pos)}${b ? ', inside a box' : ''}`);
      }
    }
    return all;
  };
  let tested = 0;
  each((a) => {
    if (new Set(a.boxes.flatMap((b) => (b.move ? [JSON.stringify(b.move)] : []))).size < 2) return;
    assert.deepEqual(caught(a).slice(0, 3), [], a.name);
    tested++;
  });
  assert.ok(tested > 5);
  // Two blocks that do come together
  const [plain] = ARENAS, block = (x: number, far: number): Box => ({ kind: 'floor', min: v3(x - 2, -1, -4), max: v3(x + 2, 2, 4), move: { x: far, y: 0, z: 0, period: 6, phase: 0, rest: 0.1 } });
  assert.ok(caught({ ...plain, boxes: [{ kind: 'floor', min: v3(-12, -3, -8), max: v3(12, -1, 8) }, block(-5, 2.9), block(5, -2.9)] }).length, 'the test does not notice two blocks that squeeze somebody');
});

// The drawers of a chest push from its holes, where nobody can give way. So there has to be room for the largest player, 3 m wide, beside their whole way.
test('no drawer pushes anybody against something, however large they are', () => {
  let tested = 0;
  movers(({ name, boxes }, b) => {
    if (b.skin !== 'drawer') return;
    const x = [b.min.x + Math.min(0, b.move!.x), b.max.x + Math.max(0, b.move!.x)];
    for (const o of boxes) {
      if (o.kind === 'floor' || o.move || ['post', 'shut'].includes(o.skin!) || o.min.y > b.max.y) continue;
      tested++;
      assert.ok(o.min.x > x[1] + 3 || o.max.x < x[0] - 3 || o.min.z > b.max.z + 3 || o.max.z < b.min.z - 3, `${name}: ${JSON.stringify(o)}`);
    }
  });
  assert.ok(tested > 20);
});

test('the wave of The Wave is as fast as people run, on each side towards the other team, and nobody gets below a fan who stands', () => {
  let tested = 0;
  for (const { boxes } of ARENAS.filter((a) => a.name === 'The Wave').flatMap(layouts)) for (const side of [-1, 1]) {
    const fans = boxes.filter((b) => b.skin === 'face' && b.min.z * side > 0).sort((a, b) => side * (b.min.x - a.min.x)); // in the order in which they get up
    for (let i = 1; i < fans.length; i++) {
      const [a, b] = [fans[i - 1], fans[i]], later = (a.move!.phase - b.move!.phase + 1) % 1;
      assert.ok(Math.abs(Math.abs(b.min.x - a.min.x) / (later * a.move!.period) - MOVE.speed) < 0.01, `${JSON.stringify(a)} then ${JSON.stringify(b)}`);
      tested++;
    }
    for (const b of boxes) if (b.move) assert.ok(boxes.some((o) => !o.move && o.min.y <= b.min.y && o.max.y >= b.min.y + b.move!.y && o.min.x <= b.min.x && o.max.x >= b.max.x && o.min.z <= b.min.z && o.max.z >= b.max.z), `a gap below ${JSON.stringify(b)}`);
  }
  assert.ok(tested > 18);
});

test('who stands on something that moves goes along, small or large', () => {
  movers((arena, b, i) => {
    const { name, boxes } = arena;
    if (boxes.some((o) => o !== b && o.move && o.min.x < b.max.x && o.max.x > b.min.x && o.min.z < b.max.z && o.max.z > b.min.z && o.max.y > b.max.y)) return; // something stands on it
    for (const size of [0.55, 1.7]) {
      const m = fightIn(arena, [], { timeLimit: 0 }), me = m.players[0], top = (): Box => m.boxes.find((o) => o.src === i)!, down = (): boolean => b.kind === 'cover' && top().max.y < 0;
      me.stats = { ...me.stats, size };
      // A gate starts inside the floor, so wait until it is up.
      while (down()) wait(m);
      const mid = (o: Box): V3 => v3((o.min.x + o.max.x) / 2, o.max.y, (o.min.z + o.max.z) / 2);
      Object.assign(me, { pos: mid(top()), vel: v3(), grounded: true });
      for (let s = 0; s < 60 * b.move!.period; s++) {
        wait(m);
        if (down()) break; // the gate is back in the floor
        const c = mid(top());
        assert.ok(me.grounded && Math.abs(me.pos.x - c.x) < 0.01 && Math.abs(me.pos.z - c.z) < 0.01 && Math.abs(me.pos.y - c.y) < 1e-6, `${name}, box ${i}, size ${size}, step ${s}: ${JSON.stringify([me.pos, c])}`);
      }
    }
  });
});

test('a gate lifts whoever stands where it comes up', () => {
  const m = fightIn('Gatehouse', [v3(0.6, 0, -8)]);
  let top = 0;
  for (let i = 0; i < 60 * 10; i++) { wait(m); top = Math.max(top, m.players[0].pos.y); }
  assert.ok(top > 3, `only ${top} m`);
});

test('a delayed shot meets a gate where it was on the screen of the shooter', () => {
  // The gate is up now, but was still low enough 12 steps ago.
  const arrives = (lag: number): boolean => {
    const m = fightIn('Gatehouse', [v3(4, 0, -8), v3(-4, 0, -8)]), gate = m.arena.boxes.findIndex((b) => b.move && b.min.z < -8);
    const foe = m.players[0];
    const top = (): number => m.boxes.find((b) => b.src === gate)!.max.y;
    while (top() < 1.3) wait(m);
    m.step(m.players.map((_, id) => ({ ...idleCmd(), aim: v3(4, 1.1, -8), fire: id === 1, lag: id === 1 ? lag : 0 })));
    wait(m, 20);
    return foe.hp < foe.stats.maxHp;
  };
  assert.deepEqual([arrives(0), arrives(12)], [false, true]);
});

test('on the screen of a guest, others stand on the lift that carries them', () => {
  const o = online(5), pistons = ARENAS.findIndex((a) => a.name === 'Pistons');
  const put = (m: Match): void => { m.load({ ...m.save(), arenaIndex: pistons, phase: 'countdown', phaseT: ROUND.countdown }); };
  put(o.host);
  o.host.players[0].pos = v3(-4.4, 2.6, 8);
  o.host.players[1].pos = v3(-26.5, 1, 1.8);
  let moved = 0, worst = 0, plain = 0;
  for (let i = 0; i < 900; i++) {
    o.step();
    const p = o.guest.players[0], lift = o.guest.boxes.find((b) => b.src !== undefined && b.kind === 'floor' && b.min.x < -4.4 && b.max.x > -4.4 && b.min.z < 8 && b.max.z > 8);
    if (i < 120 || !lift) continue;
    const off = p.pos.y - lift.max.y;
    plain = Math.max(plain, Math.abs(off));
    worst = Math.max(worst, Math.abs(off + o.guest.liftOf(p)));
    moved = Math.max(moved, p.pos.y);
  }
  assert.ok(moved > 2 && plain > 0.05, `the test did not reach the situation: ${moved} ${plain}`);
  assert.ok(worst < 0.02, `${worst} m beside the lift`);
});
