// Every arena is fair and has no place to get stuck, its mechanics do what they say, and arenas take turns.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, arenasFor, layoutOf, layouts, padHeight, SMALL } from '../../src/sim/arenas/arenas.ts';
import type { Arena } from '../../src/sim/arenas/arenas.ts';
import { BODY, DT, FALL, MOVE, ROUND } from '../../src/sim/config.ts';
import { cos, dist, hypot, makeRng, sin, v3 } from '../../src/sim/math.ts';
import type { Box, V3 } from '../../src/sim/math.ts';
import { Match } from '../../src/sim/match/match.ts';
import type { Bullet, Cmd, GameEvent } from '../../src/sim/match/match.ts';
import { cleanRules, teamsOf } from '../../src/sim/rules.ts';
import type { Rules } from '../../src/sim/rules.ts';
import { idleCmd } from '../../src/sim/online/sync.ts';
import { online } from '../helpers/online.ts';

/** A match in the first fight, in the arena with this name or in one of its versions, with the players at these places. */
function fightIn(where: string | Arena, at: V3[] = [], rules: Partial<Rules> = {}): Match {
  const m = new Match(cleanRules(rules), 1), name = typeof where === 'string' ? where : where.name;
  if (typeof where !== 'string') Object.defineProperty(m, 'arena', { value: where }); // two players are enough to try the large version
  m.load({ ...m.save(), arenaIndex: ARENAS.findIndex((a) => a.name === name), phase: 'countdown', phaseT: ROUND.countdown });
  m.players.forEach((p, i) => { p.pos = { ...(at[i] ?? m.arena.spawns[p.team][i >> 1]) }; });
  wait(m);
  assert.equal(m.phase, 'fight');
  m.events = [];
  return m;
}
/** Lets time pass. Player 0 does what mine says. */
const wait = (m: Match, steps = 1, mine: Partial<Cmd> = {}): GameEvent[] => {
  const from = m.events.length;
  for (let i = 0; i < steps; i++) m.step(m.players.map((_, id) => ({ ...idleCmd(), ...(id ? {} : mine) })));
  return m.events.slice(from);
};
/** Every version of every arena. */
const each = (run: (a: Arena) => void): void => ARENAS.flatMap(layouts).forEach(run);

test('all arenas that fit are played in turn, never one twice in a row', () => {
  for (const [a, b] of [[1, 1], [2, 2], [3, 3], [4, 4], [1, 3]]) {
    const fit = arenasFor(Math.max(a, b)), orders = new Set<string>();
    assert.ok(fit.length > 1, `only ${fit.length} arenas for ${a} against ${b}`);
    for (let seed = 1; seed <= 20; seed++) {
      const m = new Match(cleanRules({ rounds: 999, fights: 5, teams: teamsOf(a, b) }), seed), played: number[] = [];
      while (played.length < 3 * fit.length) {
        while (m.phase !== 'fight') { m.phaseT = 99; wait(m); for (const p of m.picks) m.pick(p.id, 0); } // 99: no waiting between the fights
        played.push(m.arenaIndex);
        for (const p of m.players) if (p.team) Object.assign(p, { alive: false, hp: 0 });
        wait(m);
      }
      for (let i = 0; i < 3; i++) assert.deepEqual(played.slice(i * fit.length, (i + 1) * fit.length).sort((x, y) => x - y), fit);
      assert.ok(played.every((x, i) => x !== played[i - 1]), `twice in a row: ${played}`);
      orders.add(played.join());
    }
    assert.ok(orders.size > 1, 'always the same order');
  }
});

test('an arena with two versions has the small one for up to two in a team, and the large one from three on', () => {
  const [plain] = ARENAS, { spawns, boxes } = plain, large = { boxes: boxes.slice(0, 1), spawns };
  assert.equal(layoutOf(plain, 4), plain);
  ARENAS.push({ ...plain, name: 'Both', fits: [1, 4], pads: [{ x: 0, y: 0, z: 0, w: 1, d: 1, up: 9 }], large });
  try {
    for (const [a, b] of [[1, 1], [2, 2], [1, 3], [3, 3], [4, 2]]) {
      const rules = cleanRules({ teams: teamsOf(a, b), arenas: ['Both'] }), m = new Match(rules, 1), guest = new Match(rules, 2), many = Math.max(a, b) > SMALL;
      guest.load(m.save());
      assert.equal(m.boxes, many ? large.boxes : boxes);
      assert.equal(guest.arena, m.arena);
      assert.deepEqual([m.arena.name, m.arena.text, m.arena.pads?.length, m.arena.fits], ['Both', plain.text, many ? undefined : 1, many ? [3, 4] : [1, 2]]);
    }
  } finally { ARENAS.pop(); }
});

test('both sides of every arena are equal, and it ends before the outer wall', () => each(({ name, boxes, pads = [], belts = [] }) => {
  const same = (a: number, b: number): boolean => Math.abs(a - b) < 1e-6;
  const turned = (a: Box, b: Box): boolean => a.kind === b.kind && a.glass === b.glass && a.ice === b.ice && a.bouncy === b.bouncy && JSON.stringify(a.move && { ...a.move, x: 0 - a.move.x, z: 0 - a.move.z }) === JSON.stringify(b.move) && same(a.max.y, b.max.y) && same(a.min.y, b.min.y) &&
    same(a.min.x, -b.max.x) && same(a.max.x, -b.min.x) && same(a.min.z, -b.max.z) && same(a.max.z, -b.min.z);
  if (name !== 'Ring') for (const b of boxes) assert.ok(boxes.some((o) => turned(b, o)), `${name} ${JSON.stringify(b)}`);
  for (const p of pads) assert.ok(pads.some((o) => same(o.x, -p.x) && same(o.z, -p.z) && o.y === p.y && o.up === p.up), `${name} ${JSON.stringify(p)}`);
  for (const b of belts) assert.ok(belts.some((o) => same(o.x, -b.x) && same(o.z, -b.z) && o.y === b.y && same(o.vx, -b.vx) && same(o.vz, -b.vz)), `${name} ${JSON.stringify(b)}`);
  for (const b of boxes) for (const x of [b.min.x, b.max.x]) for (const z of [b.min.z, b.max.z]) assert.ok(hypot(x, z) < FALL.maxRadius - 2, `${name} ends at ${hypot(x, z)}`);
}));

test('nobody can get stuck anywhere, small or large', () => each((arena) => {
  const { name, boxes } = arena;
  const r = makeRng(5), wide = Math.max(...boxes.map((b) => b.max.x)) + 2, deep = Math.max(...boxes.map((b) => b.max.z)) + 2;
  for (const size of [0.55, 1, 1.7]) {
    for (let i = 0; i < 50; i++) {
      const at = v3((r() * 2 - 1) * wide, r() * 14 - 3, (r() * 2 - 1) * deep), m = fightIn(arena, [], { timeLimit: 0 }), me = m.players[0];
      const reset = (pos: V3): void => { Object.assign(me, { pos: { ...pos }, vel: v3(), hp: 1e9, alive: true }); };
      m.players[1].pos = v3(0, 60, 0);
      me.stats = { ...me.stats, size };
      const free = (p: V3): boolean => m.boxes.every((b) => p.x + size / 2 <= b.min.x || p.x - size / 2 >= b.max.x || p.z + size / 2 <= b.min.z || p.z - size / 2 >= b.max.z || p.y + BODY.height * size <= b.min.y || p.y >= b.max.y);
      if (!free(at)) continue;
      reset(at);
      for (let s = 0; s < 90 && (!s || !me.grounded); s++) wait(m);
      const rest = { ...me.pos }, clock = m.clock;
      const away = [0, 1, 2, 3, 4, 5, 6, 7].some((k) => {
        reset(rest);
        m.clock = clock;
        for (let s = 0; s < 90; s++) {
          m.players[1].pos = v3(0, 60, 0);
          wait(m, 1, { moveX: cos(k * 0.7854), moveZ: sin(k * 0.7854), jump: s % 25 === 10 });
          if (hypot(me.pos.x - rest.x, me.pos.z - rest.z) > 2.5) return true;
        }
        return false;
      });
      assert.ok(away, `${name}: size ${size} is stuck at ${JSON.stringify(rest)}`);
    }
  }
}));

/** Closed rooms with a roof, and that roof. */
const roofed = (run: (a: Arena, roof: Box) => void): void => { let n = 0; each((a) => { const roof = a.boxes.find((b) => b.min.y > 5 && b.max.y > MOVE.ceiling); if (roof) { n++; run(a, roof); } }); assert.ok(n > 1, 'no closed room'); };
const outside = ({ pos }: { pos: V3 }, { min, max }: Box): boolean => pos.x < min.x || pos.x > max.x || pos.z < min.z || pos.z > max.z || pos.y > min.y || pos.y < -1;

test('below the roof of a closed room even the largest can stand on everything, and who changes places stays inside', () => roofed((arena, roof) => {
  for (const b of arena.boxes) if (b.max.y < MOVE.ceiling && b.max.y < roof.min.y) assert.ok(b.max.y + 3 * BODY.height < roof.min.y, `${arena.name}: no room on ${JSON.stringify(b)}`);
  const m = fightIn(arena), me = m.players[0], r = makeRng(4);
  let moved = 0;
  for (let i = 0; i < 400; i++) {
    const size = [0.35, 1, 1.7, 3][i % 4], tall = BODY.height * size, at = v3((r() * 2 - 1) * (roof.max.x - 1.5), r() * (roof.min.y - 1.5), (r() * 2 - 1) * (roof.max.z - 1.5));
    if (m.boxes.some((b) => at.x + 0.18 > b.min.x && at.x - 0.18 < b.max.x && at.z + 0.18 > b.min.z && at.z - 0.18 < b.max.z && at.y + 0.53 > b.min.y && at.y < b.max.y)) continue; // nobody can be there, not even the smallest
    me.stats = { ...me.stats, size };
    m.moveTo(me, at);
    if (me.pos.y < at.y) moved++;
    assert.ok(!outside(me, roof) && me.pos.y + tall <= roof.min.y, `size ${size} from ${JSON.stringify(at)} to ${JSON.stringify(me.pos)}`);
  }
  assert.ok(moved > 20, 'the test never touched the roof');
}));

test('the rising field ends every fight in a closed room, also up at the roof, and throws nobody out', () => roofed((arena, roof) => {
  for (const size of [0.35, 1, 3]) {
    const m = fightIn(arena, [], { timeLimit: 60 }), [me, foe] = m.players;
    me.stats = { ...me.stats, size, maxHp: 2000, blockTime: 9 };
    Object.assign(me, { hp: 2000 });
    m.clock = 60 * 60;
    let top = 0;
    for (let i = 0; i < 60 * 45 && m.phase === 'fight'; i++) {
      Object.assign(foe, { hp: 1e9, pos: v3(0, 60, 0), vel: v3() });
      wait(m, 1, { moveX: cos(i / 40), moveZ: sin(i / 40), block: i < 60 * 25 });
      assert.ok(!me.alive || !outside(me, roof), `${arena.name}, size ${size}, step ${i}: out at ${JSON.stringify(me.pos)}`);
      top = Math.max(top, m.fieldY);
    }
    assert.ok(top > roof.min.y, 'the field never reached the roof');
    assert.ok(!me.alive, `${arena.name}, size ${size}: no end`);
  }
}));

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

const bullet = (pos: V3, vel: V3, more: Partial<Bullet> = {}): Bullet => ({ id: 9, owner: 0, pos, prev: pos, vel, damage: 25, size: 0.16, bounces: 0, homing: 0, blast: 0, life: 3, by: 0, child: false, look: 0, pierce: 0, skip: -1, back: 0, mode: 0, thrown: 0, ...more });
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

/** Distance between two colours as people see it (CIE Lab). */
function apart(a: number[], b: number[]): number {
  const [p, q] = [a, b].map((rgb) => {
    const [x, y, z] = [[0.4339, 0.3762, 0.1899], [0.2126, 0.7152, 0.0722], [0.0177, 0.1095, 0.8729]].map((k) => Math.cbrt(k.reduce((sum, w, i) => sum + w * rgb[i], 0)));
    return [116 * y, 500 * (x - y), 200 * (y - z)];
  });
  return Math.hypot(...p.map((v, i) => v - q[i]));
}
const linear = (hex: string): number[] => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);

test('no arena has the colours of the players, not even where its lights mix', () => {
  const players = ['#ff8a3c', '#3cc4ff'].map(linear), near = (c: number[]): number => Math.min(...players.map((p) => apart(c, p)));
  each(({ name, palette: { low, top, cover, covers = [], glow, accent, field, sun } }) => {
    for (const c of [top, cover, ...covers]) assert.ok(near(linear(c)) > 52, `${name}: ${c} is only ${near(linear(c))} away`);
    if (sun) for (const c of [low, sun]) assert.ok(near(linear(c)) > 44, `${name}: the bright sky ${c} is only ${near(linear(c))} away`);
    for (const [a, b] of [[glow, accent], [glow, field], [accent, field]]) assert.ok(apart(linear(a), linear(b)) > 35, `${name}: ${a} and ${b} look alike`);
    assert.ok(near(linear(field)) > 32, `${name}: ${field}`);
    const rim = linear(accent).map((x, i) => (x + linear(field)[i]) / 2); // the light from behind
    assert.ok(apart(rim, players[0]) > 28, `${name}: orange light from ${accent} and ${field}`);
    for (const f of [0, 0.25, 0.5, 0.75, 1]) { // along the edges of platforms
      const mix = linear(glow).map((x, i) => x + (linear(accent)[i] - x) * f);
      assert.ok(near(mix) > 28, `${name}: ${glow} with ${f} of ${accent} is only ${near(mix)} away`);
    }
  });
});
