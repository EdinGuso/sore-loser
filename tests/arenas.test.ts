// Every arena is fair and has no place to get stuck, its mechanics do what they say, and arenas take turns.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, arenasFor, padHeight } from '../src/sim/arenas.ts';
import type { Arena } from '../src/sim/arenas.ts';
import { BODY, FALL, ROUND } from '../src/sim/config.ts';
import { cos, hypot, makeRng, sin, v3 } from '../src/sim/math.ts';
import type { Box, V3 } from '../src/sim/math.ts';
import { Match } from '../src/sim/match.ts';
import type { Bullet, Cmd, GameEvent } from '../src/sim/match.ts';
import { cleanRules, teamsOf } from '../src/sim/rules.ts';
import type { Rules } from '../src/sim/rules.ts';
import { idleCmd } from '../src/sim/sync.ts';

/** A match in the first fight, in the arena with this name, with the players at these places. */
function fightIn(name: string, at: V3[] = [], rules: Partial<Rules> = {}): Match {
  const m = new Match(cleanRules(rules), 1);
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
const each = (run: (a: Arena) => void): void => ARENAS.forEach(run);

test('all arenas that fit are played in turn, never one twice in a row', () => {
  for (const [a, b] of [[1, 1], [2, 2], [3, 3], [4, 4], [1, 3]]) {
    const fit = arenasFor(Math.max(a, b)), orders = new Set<string>();
    assert.ok(fit.length > 1, `only ${fit.length} arenas for ${a} against ${b}`);
    for (let seed = 1; seed <= 20; seed++) {
      const m = new Match(cleanRules({ rounds: 999, fights: 5, teams: teamsOf(a, b) }), seed), played: number[] = [];
      while (played.length < 3 * fit.length) {
        while (m.phase !== 'fight') { wait(m); for (const p of m.picks) m.pick(p.id, 0); }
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

test('both sides of every arena are equal, and it ends before the outer wall', () => each(({ name, boxes, pads = [], belts = [] }) => {
  const same = (a: number, b: number): boolean => Math.abs(a - b) < 1e-6;
  const turned = (a: Box, b: Box): boolean => a.kind === b.kind && a.glass === b.glass && same(a.max.y, b.max.y) && same(a.min.y, b.min.y) &&
    same(a.min.x, -b.max.x) && same(a.max.x, -b.min.x) && same(a.min.z, -b.max.z) && same(a.max.z, -b.min.z);
  if (name !== 'Ring') for (const b of boxes) assert.ok(boxes.some((o) => turned(b, o)), `${name} ${JSON.stringify(b)}`);
  for (const p of pads) assert.ok(pads.some((o) => same(o.x, -p.x) && same(o.z, -p.z) && o.y === p.y && o.up === p.up), `${name} ${JSON.stringify(p)}`);
  for (const b of belts) assert.ok(belts.some((o) => same(o.x, -b.x) && same(o.z, -b.z) && o.y === b.y && same(o.vx, -b.vx) && same(o.vz, -b.vz)), `${name} ${JSON.stringify(b)}`);
  for (const b of boxes) for (const x of [b.min.x, b.max.x]) for (const z of [b.min.z, b.max.z]) assert.ok(hypot(x, z) < FALL.maxRadius - 2, `${name} ends at ${hypot(x, z)}`);
}));

test('nobody can get stuck anywhere, small or large', () => each(({ name, boxes }) => {
  const r = makeRng(5), wide = Math.max(...boxes.map((b) => b.max.x)) + 2, deep = Math.max(...boxes.map((b) => b.max.z)) + 2;
  for (const size of [0.55, 1, 1.7]) {
    for (let i = 0; i < 50; i++) {
      const at = v3((r() * 2 - 1) * wide, r() * 14 - 3, (r() * 2 - 1) * deep), m = fightIn(name, [], { timeLimit: 0 }), me = m.players[0];
      const reset = (pos: V3): void => { Object.assign(me, { pos: { ...pos }, vel: v3(), hp: 1e9, alive: true }); };
      m.players[1].pos = v3(0, 60, 0);
      me.stats = { ...me.stats, size };
      const free = (p: V3): boolean => m.boxes.every((b) => p.x + size / 2 <= b.min.x || p.x - size / 2 >= b.max.x || p.z + size / 2 <= b.min.z || p.z - size / 2 >= b.max.z || p.y + BODY.height * size <= b.min.y || p.y >= b.max.y);
      if (!free(at)) continue;
      reset(at);
      wait(m, 90);
      const rest = { ...me.pos }, clock = m.clock;
      const away = [0, 1, 2, 3, 4, 5, 6, 7].some((k) => {
        reset(rest);
        m.clock = clock;
        for (let s = 0; s < 90; s++) {
          m.players[1].pos = v3(0, 60, 0);
          wait(m, 1, { moveX: cos(k * 0.7854), moveZ: sin(k * 0.7854), jump: s % 25 === 10 });
        }
        return hypot(me.pos.x - rest.x, me.pos.z - rest.z) > 2.5;
      });
      assert.ok(away, `${name}: size ${size} is stuck at ${JSON.stringify(rest)}`);
    }
  }
}));

test('a pad throws everyone who steps on it to its height, but not in the countdown', () => {
  let tested = 0;
  each(({ name, pads = [] }) => {
    for (const pad of pads) {
      const at = v3(pad.x, pad.y, pad.z), m = fightIn(name, [at]), me = m.players[0];
      let top = 0, thrown = 0;
      for (let i = 0; i < 120; i++) { thrown += wait(m).filter((e) => e.type === 'pad').length; top = Math.max(top, me.pos.y - pad.y); if (i === 5) assert.equal(me.jumpsLeft, 1); }
      assert.ok(Math.abs(top - padHeight(pad)) < 0.4, `${name}: ${top} m instead of ${padHeight(pad)}`);
      assert.ok(thrown >= 1);
      tested++;
    }
  });
  assert.ok(tested > 6);
  const m = fightIn('Springs', [v3(-12, 0, 5)]);
  m.phase = 'countdown'; m.phaseT = 0;
  Object.assign(m.players[0], { pos: v3(-12, 0, 5), vel: v3(), grounded: true });
  assert.deepEqual(wait(m, 60).filter((e) => e.type === 'pad'), []);
});

test('a belt carries who stands on it, adds to the own speed and lets go in the air', () => {
  let tested = 0;
  each(({ name, belts = [] }) => {
    for (const { x, y, z, w, d, vx, vz } of belts) {
      const speed = hypot(vx, vz), dir = { moveX: vx / speed, moveZ: vz / speed }, start = v3(x - (dir.moveX * w) / 3, y, z - (dir.moveZ * d) / 3);
      const along = (mine: Partial<Cmd>): number => {
        const m = fightIn(name, [start]), me = m.players[0];
        wait(m, 30, mine);
        return me.vel.x * dir.moveX + me.vel.z * dir.moveZ;
      };
      assert.ok(Math.abs(along({}) - speed) < 0.1);
      assert.ok(Math.abs(along(dir) - 9 - speed) < 0.1);
      assert.ok(Math.abs(along({ moveX: -dir.moveX, moveZ: -dir.moveZ }) + 9 - speed) < 0.1);
      assert.ok(along({ jump: true }) < speed * 0.7, 'the belt moves someone in the air');
      tested++;
    }
    for (const { vx, vz } of belts) assert.equal(hypot(vx, vz), hypot(belts[0].vx, belts[0].vz), 'all belts of an arena are drawn with the same speed');
  });
  assert.ok(tested > 1);
});

test('light air slows the fall of players inside it, not of bullets', () => {
  let tested = 0;
  each(({ name, zones = [], boxes }) => {
    for (const { min, max, gravity } of zones) {
      const fall = (y: number): number => { const m = fightIn(name, [v3(min.x + 0.5, y, min.z + 0.5)]); wait(m, 10); return -m.players[0].vel.y; };
      assert.ok(Math.abs(fall(max.y - 3) / fall(max.y + 5) - gravity) < 0.01);
      const drop = (y: number): number => { const m = fightIn(name); m.bullets = [{ id: 9, owner: 0, pos: v3(min.x + 0.5, y, min.z + 0.5), prev: v3(), vel: v3(), damage: 1, size: 0.1, bounces: 0, homing: 0, blast: 0, life: 3 }]; wait(m, 10); return m.bullets[0].vel.y; };
      assert.equal(drop(max.y - 3), drop(max.y + 5));
      assert.ok(min.y > FALL.y + 5, 'the energy field would throw players very high');
      assert.ok(boxes.some((b) => b.max.y > 5), 'nothing to jump up to');
      tested++;
    }
  });
  assert.ok(tested);
});

const bullet = (pos: V3, vel: V3, more: Partial<Bullet> = {}): Bullet => ({ id: 9, owner: 0, pos, prev: pos, vel, damage: 25, size: 0.16, bounces: 0, homing: 0, blast: 0, life: 3, ...more });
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

test('someone thrown up by the energy field breaks through the glass above', () => {
  for (const size of [0.55, 1, 1.7]) {
    const m = fightIn('Glass House', [v3(-14, 0, 5), v3(0, -5, 2.5)]), before = floors(m).length, p = m.players[1];
    p.stats = { ...p.stats, size };
    let top = -9;
    for (let i = 0; i < 90; i++) { wait(m); top = Math.max(top, p.pos.y); }
    assert.ok(top > 1, `size ${size} got only to ${top}`);
    assert.ok(floors(m).length < before);
  }
});
