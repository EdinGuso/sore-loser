// Lift pads, belts and light air do what they say, and bring everybody where they should.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, layouts, padHeight } from '../../src/sim/arenas/arenas.ts';
import type { Arena } from '../../src/sim/arenas/arenas.ts';
import { BODY, DT, FALL, MOVE } from '../../src/sim/config.ts';
import { hypot, v3 } from '../../src/sim/math.ts';
import type { V3 } from '../../src/sim/math.ts';
import type { Cmd } from '../../src/sim/match/match.ts';
import type { Rules } from '../../src/sim/rules.ts';
import { fightIn, wait, each, bullet } from '../helpers/arena-fight.ts';

// The last digit would decide whether the next throw comes one step earlier or later, so a guest and the host would not agree.
test('no lift pad throws so that people come down on it exactly at the end of a step', () => each(({ pads = [] }) => {
  for (const { up } of pads) { const steps = (2 * up) / MOVE.gravity / DT; assert.ok(Math.abs(steps - Math.round(steps)) > 0.01, `${up} takes ${steps} steps`); }
}));

test('a pad throws everyone who steps on it to its height with any gravity, but not in the countdown', () => {
  let tested = 0;
  each((arena) => {
    const { name, pads = [] } = arena;
    for (const pad of pads) for (const gravity of [60, 100, 120]) {
      const at = v3(pad.x, pad.y, pad.z), m = fightIn(arena, [at], { gravity }), me = m.players[0];
      let top = 0, thrown = 0;
      for (let i = 0; i < 200; i++) { thrown += wait(m).filter((e) => e.type === 'pad').length; top = Math.max(top, me.pos.y - pad.y); if (i === 5) assert.equal(me.jumpsLeft, 1); }
      assert.ok(Math.abs(top - padHeight(pad)) < 0.4, `${name}, gravity ${gravity}: ${top} m instead of ${padHeight(pad)}`);
      assert.ok(thrown >= 1);
      tested++;
    }
  });
  assert.ok(tested > 18);
  const m = fightIn('Springs', [v3(-12, 0, 5)]);
  m.phase = 'countdown'; m.phaseT = 0;
  Object.assign(m.players[0], { pos: v3(-12, 0, 5), vel: v3(), grounded: true });
  assert.deepEqual(wait(m, 60).filter((e) => e.type === 'pad'), []);
});

test('a belt carries who stands on it, adds to the own speed and lets go in the air', () => {
  let tested = 0;
  each((arena) => {
    const { belts = [] } = arena;
    for (const { x, y, z, w, d, vx, vz } of belts) {
      const speed = hypot(vx, vz), dir = { moveX: vx / speed, moveZ: vz / speed }, start = (k: number): V3 => v3(x - (k * dir.moveX * w) / 3, y, z - (k * dir.moveZ * d) / 3);
      const along = (mine: Partial<Cmd>, k = 1, rules: Partial<Rules> = {}, steps = 30): number => { // k: -1 to start at the other end
        const m = fightIn(arena, [start(k)], rules), me = m.players[0];
        wait(m, steps, mine);
        return me.vel.x * dir.moveX + me.vel.z * dir.moveZ;
      };
      assert.ok(Math.abs(along({}) - speed) < 0.1);
      assert.ok(Math.abs(along(dir) - 9 - speed) < 0.1);
      assert.ok(Math.abs(along({ moveX: -dir.moveX, moveZ: -dir.moveZ }, -1) + 9 - speed) < 0.1);
      assert.ok(along({ jump: true }) < speed * 0.7, 'the belt moves someone in the air');
      for (const fun of [[], ['ice']] as Rules['fun'][]) {
        assert.ok(Math.abs(along({}, 1, { speed: 70, fun }, 60) - speed) < 0.1, 'who stands goes with the belt');
        assert.ok(Math.abs(along({ moveX: -dir.moveX, moveZ: -dir.moveZ }, -1, { speed: 70, fun }, 60) - speed + MOVE.speed * 0.7) < 0.1, 'who runs against it still gets along');
      }
      tested++;
    }
    for (const { vx, vz } of belts) assert.equal(hypot(vx, vz), hypot(belts[0].vx, belts[0].vz), 'all belts of an arena are drawn with the same speed');
  });
  assert.ok(tested > 1);
});

test('the belts of Checkout carry everybody over the edge, small or large', () => {
  let tested = 0;
  for (const arena of ARENAS.filter((a) => a.name === 'Checkout').flatMap(layouts)) for (const { x, z, w, vx } of arena.belts!) {
    const edge = arena.boxes[0].max.x;
    if (Math.abs(x) + w / 2 < edge) continue; // ends at a plate
    for (const size of [0.35, 1, 2, 3]) {
      const m = fightIn(arena, [v3(Math.sign(vx) * (edge - 1.6), 0, z)], { timeLimit: 0 }), me = m.players[0];
      me.stats = { ...me.stats, size };
      assert.ok(wait(m, 120).some((e) => e.type === 'fallBounce' && e.id === 0), `size ${size} still stands at ${JSON.stringify(me.pos)}`);
      tested++;
    }
  }
  assert.ok(tested >= 8);
});

test('the fireplaces of Stuck Again bring everybody up onto the roof, small or large, also with slower players', () => {
  let tested = 0;
  for (const arena of ARENAS.filter((a) => a.name === 'Stuck Again').flatMap(layouts)) for (const pad of arena.pads!.filter((p) => p.x < 0)) for (const size of [0.35, 1, 2, 3]) for (const speed of [70, 100]) {
    const m = fightIn(arena, [v3(pad.x - 5, 0, pad.z)], { timeLimit: 0, speed }), me = m.players[0], back = pad.x + 3.8, up = (): boolean => me.pos.y > 7.7;
    me.stats = { ...me.stats, size };
    let thrown = false;
    for (let i = 0; i < 200 && !(thrown && me.grounded); i++) {
      thrown ||= up();
      m.players[1].pos = v3(0, 60, 0);
      wait(m, 1, { moveX: me.pos.x > back ? -0.1 : !thrown ? Number(me.pos.x < pad.x) : 1 });
    }
    assert.ok(thrown && me.grounded && me.pos.y > 6, `size ${size}, speed ${speed}: at ${JSON.stringify(me.pos)}`);
    tested++;
  }
  assert.equal(tested, 24);
});

// Beside the houses in the canal people were thrown up below the house again and again, and behind the last row of the stadium nobody got over the banner.
test('whoever falls beside a house in the canal of Stuck Again, or behind the fans of The Wave, gets back up', () => {
  let tested = 0;
  const burns = (arena: Arena, at: V3, to: Partial<Cmd>, jump = -1): number => {
    const m = fightIn(arena, [at], { timeLimit: 0 }), me = m.players[0];
    let burnt = 0;
    for (let i = 0, since = 0; i < 400 && burnt < 4; i++, since++) {
      m.players[1].pos = v3(0, 60, 0);
      if (wait(m, 1, burnt && me.pos.y > 0 ? { ...to, jump: since === jump } : {}).some((e) => e.type === 'fallBounce' && e.id === 0)) { burnt++; since = 0; me.hp = me.stats.maxHp; }
      if (me.grounded) return burnt;
    }
    return 9;
  };
  for (const arena of ARENAS.filter((a) => a.name === 'Stuck Again').flatMap(layouts)) {
    const [street] = arena.boxes.filter((b) => b.skin === 'street' && b.min.x > 0), tower = arena.boxes.find((b) => b.skin === 'home' && b.max.z < -5 && b.min.x < 0 && b.max.x > 0)!;
    for (const z of [tower.min.z + 1, (tower.min.z + tower.max.z) / 2, tower.max.z - 1]) {
      assert.ok(burns(arena, v3((street.min.x + tower.max.x) / 2, 0, z), { moveX: 1 }) <= 2, `${arena.fits} at ${z}`);
      tested++;
    }
  }
  for (const arena of ARENAS.filter((a) => a.name === 'The Wave').flatMap(layouts)) {
    const banner = arena.boxes.find((b) => b.skin === 'banner' && b.min.z > 0)!;
    assert.ok(Array.from({ length: 12 }, (_, i) => burns(arena, v3(0, 0, banner.max.z + 0.8), { moveZ: -1 }, 36 + 2 * i)).some((n) => n === 1), `${arena.fits}`);
    tested++;
  }
  assert.equal(tested, 8);
});

test('in Domino Effect, the hole below the finger is too narrow for large players, who were thrown against it again and again', () => {
  for (const { boxes, fits } of ARENAS.filter((a) => a.name === 'Domino Effect').flatMap(layouts)) {
    const z = boxes.find((b) => b.skin === 'finger' && b.max.x < 0)!.max.z - 0.5, inRow = boxes.filter((b) => b.kind === 'floor' && b.min.z < z && b.max.z > z);
    const table = Math.max(...inRow.filter((b) => b.max.y === 0 && b.max.x < 0).map((b) => b.max.x)), first = Math.min(...inRow.filter((b) => b.skin === 'falling').map((b) => b.min.x));
    assert.ok(first - table > 0.5 && first - table < 1.5, `${fits}: ${first - table} m`);
  }
});

test('in Belly Flop, whoever just runs off a board is thrown to the next one, small or large, and lands behind its end', () => {
  for (const arena of ARENAS.filter((a) => a.name === 'Belly Flop').flatMap(layouts)) for (const start of arena.boxes.filter((b) => b.skin === 'springboard' && b.max.y === 3 && b.min.x < 0)) for (const size of [0.35, 1, 2, 3]) {
    const m = fightIn(arena, [v3(start.min.x + 1, 3, (start.min.z + start.max.z) / 2)], { timeLimit: 0 }), me = m.players[0];
    me.stats = { ...me.stats, size };
    for (const [y, way] of [[6, 1], [9, -1], [6, 1]]) {
      const seen = m.events.length;
      let steps = 0;
      while (!m.events.slice(seen).some((e) => e.type === 'pad') || !me.grounded) { assert.ok(++steps < 240, `size ${size} never came to ${y} m, is at ${JSON.stringify(me.pos)}`); m.players[1].pos = v3(0, 60, 0); wait(m, 1, { moveX: way }); }
      assert.equal(me.pos.y, y, `size ${size}`);
      assert.ok(!arena.pads!.some((p) => p.y === y && Math.abs(p.x - me.pos.x) < p.w / 2 && Math.abs(p.z - me.pos.z) < p.d / 2), `size ${size} is thrown again at once at ${y} m`);
    }
  }
});

// The step was so close to the platform above the way there that everybody hit their head and hopped below it for good.
test('in Belly Flop, whoever runs from a start straight to the first step gets on it', () => {
  for (const arena of ARENAS.filter((a) => a.name === 'Belly Flop').flatMap(layouts)) for (const at of arena.spawns[0]) for (const near of [0.3, 1, 1.8]) {
    const { min, max } = arena.boxes.find((b) => b.skin === 'stair' && b.max.y === 1.5 && b.min.x < 0)!, m = fightIn(arena, [at], { timeLimit: 0 }), me = m.players[0];
    for (let i = 0; i < 300 && !(me.grounded && me.pos.y === max.y); i++) {
      const x = (min.x + max.x) / 2 - me.pos.x, z = (min.z + max.z) / 2 - me.pos.z, far = hypot(x, z);
      m.players[1].pos = v3(0, 60, 0);
      wait(m, 1, { moveX: x / far, moveZ: z / far, jump: me.grounded ? min.z - me.pos.z - BODY.half < near && i % 8 === 0 : me.vel.y < 0 });
    }
    assert.ok(me.grounded && me.pos.y === max.y, `for ${arena.fits}, jump at ${near} m: still at ${JSON.stringify(me.pos)}`);
  }
});

test('light air slows the fall of players inside it with any gravity, not of bullets', () => {
  let tested = 0;
  each((arena) => {
    const { zones = [], boxes } = arena;
    for (const { min, max, gravity } of zones) {
      for (const option of [60, 100, 120]) for (const [y, light] of [[max.y - 3, gravity], [max.y + 5, 1]]) {
        const m = fightIn(arena, [v3(min.x + 0.5, y, min.z + 0.5)], { gravity: option }), me = m.players[0], vy = me.vel.y;
        wait(m, 10);
        assert.ok(Math.abs((vy - me.vel.y) * 6 - (MOVE.gravity * light * option) / 100) < 0.01);
      }
      const drop = (y: number): number => { const m = fightIn(arena); m.bullets = [bullet(v3(min.x + 0.5, y, min.z + 0.5), v3())]; wait(m, 10); return m.bullets[0].vel.y; };
      assert.equal(drop(max.y - 3), drop(max.y + 5));
      assert.ok(min.y > FALL.y + 5, 'the energy field would throw players very high');
      assert.ok(boxes.some((b) => b.max.y > 5), 'nothing to jump up to');
      tested++;
    }
  });
  assert.ok(tested);
});
