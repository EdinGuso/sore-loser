// Ice and bouncy walls: what they do, also together with cards, options and the prediction of a guest.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, layouts } from '../../src/sim/arenas/arenas.ts';
import type { Arena } from '../../src/sim/arenas/arenas.ts';
import { Bot } from '../../src/sim/bots/bot.ts';
import type { CardId } from '../../src/sim/cards/cards.ts';
import { BODY, BOUNCY, MOVE, ROUND } from '../../src/sim/config.ts';
import { dist, hypot, len, v3 } from '../../src/sim/math.ts';
import type { Box, V3 } from '../../src/sim/math.ts';
import { Match } from '../../src/sim/match/match.ts';
import type { Bullet, Cmd, GameEvent } from '../../src/sim/match/match.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import type { Rules } from '../../src/sim/rules.ts';
import { idleCmd } from '../../src/sim/online/sync.ts';
import { online } from '../helpers/online.ts';

const wait = (m: Match, steps = 1, mine: Partial<Cmd> = {}): GameEvent[] => {
  const from = m.events.length;
  for (let i = 0; i < steps; i++) m.step(m.players.map((_, id) => ({ ...idleCmd(), ...(id ? {} : mine) })));
  return m.events.slice(from);
};
const put = (m: Match, id: number, pos: V3): void => { Object.assign(m.players[id], { pos: { ...pos }, prev: { ...pos }, vel: v3(), grounded: true }); };
/** The start of a fight in this arena or version of one, with player 0 at this place and the other one high above. */
function fightIn(where: string | Arena, at: V3, cards: CardId[] = [], rules: Partial<Rules> = {}): Match {
  const m = new Match(cleanRules(rules), 1), s = m.save(), name = typeof where === 'string' ? where : where.name, arenaIndex = ARENAS.findIndex((a) => a.name === name);
  if (typeof where !== 'string') Object.defineProperty(m, 'arena', { value: where });
  s.players[0].cards = cards;
  m.load({ ...s, arenaIndex, phase: 'countdown', phaseT: ROUND.countdown });
  wait(m);
  assert.equal(m.phase, 'fight');
  m.events = [];
  put(m, 0, at);
  m.players[1].pos = v3(0, 60, 0);
  return m;
}
const bullet = (pos: V3, vel: V3, more: Partial<Bullet> = {}): Bullet => ({ id: 9, owner: 0, pos, prev: pos, vel, damage: 25, size: 0.16, bounces: 0, homing: 0, blast: 0, life: 3, by: 0, child: false, look: 0, mode: 0, thrown: 0, turn: null, pierce: 0, skip: -1, back: 0, ...more });
const RINK = v3(-15, 0, 0), SNOW = v3(-22, 6, 4); // a long way of ice along x, and the summit of Ski Lift

test('ice and bouncy walls are in at least two arenas each', () => {
  for (const k of ['ice', 'bouncy'] as const) assert.ok(ARENAS.filter((a) => a.boxes.some((b) => b[k])).length > 1, k);
});

test('on ice, getting going and stopping take long, and one foot beside it gives grip', () => {
  const run = (name: string, at: V3): { quick: number; slid: number } => {
    const m = fightIn(name, at), me = m.players[0];
    wait(m, 10, { moveX: 1 });
    const quick = me.vel.x;
    me.vel.x = MOVE.speed;
    const x = me.pos.x;
    wait(m, 90);
    assert.ok(me.grounded && Math.abs(me.vel.x) < 0.01);
    return { quick, slid: me.pos.x - x };
  };
  const ice = run('Slap Shot', RINK), floor = run('Market Day', v3(-8, 0, 0));
  assert.ok(floor.quick > 8.9 && ice.quick < 3, `${floor.quick} and ${ice.quick} m/s`);
  assert.ok(floor.slid < 0.6 && ice.slid > 2 && ice.slid < 3.5, `${floor.slid} and ${ice.slid} m`);
  // At the lower edge of the snow of Thin Ice nobody can stand on both, so the test makes a floor of two halves.
  const m = fightIn('Slap Shot', RINK), whole = m.arena.boxes[0], half = (min: number, max: number, ice?: true): Box => ({ ...whole, ice, min: { ...whole.min, x: min }, max: { ...whole.max, x: max } });
  const boxes = [half(-25, -15), half(-15, 25, true)];
  Object.defineProperty(m, 'boxesAt', { value: () => boxes });
  for (const [x, quick] of [[-15 - BODY.half + 0.1, true], [-15 + BODY.half - 0.1, true], [-15 + BODY.half + 0.1, false]] as const) {
    put(m, 0, v3(x, 0, 0));
    wait(m, 4, { moveZ: 1 });
    assert.equal(m.players[0].vel.z > 5, quick, `at ${x}`);
  }
});

test('the fun modifier makes every floor like ice, and ice no more slippery', () => {
  const quick = (name: string, at: V3, rules: Partial<Rules>): number => { const m = fightIn(name, at, [], rules); wait(m, 10, { moveX: 1 }); return m.players[0].vel.x; };
  assert.equal(quick('Ski Lift', SNOW, { fun: ['ice'] }), quick('Slap Shot', RINK, {}));
  assert.equal(quick('Slap Shot', RINK, { fun: ['ice'] }), quick('Slap Shot', RINK, {}));
  assert.ok(quick('Ski Lift', SNOW, {}) > 8.9);
});

test('speed cards work on ice, and recoil pushes further there', () => {
  const m = fightIn('Slap Shot', RINK, ['shoes.r']);
  wait(m, 60, { moveX: 1 });
  assert.ok(Math.abs(m.players[0].vel.x - MOVE.speed * 1.24) < 0.05, `${m.players[0].vel.x} m/s`);
  const pushed = (name: string, at: V3): number => {
    const n = fightIn(name, at, ['recoil']), me = n.players[0];
    assert.ok(me.stats.recoil > 0);
    wait(n, 1, { aim: v3(at.x + 20, at.y + 1.02, at.z), fire: true });
    wait(n, 60);
    return at.x - me.pos.x;
  };
  const ice = pushed('Slap Shot', RINK), floor = pushed('Market Day', v3(-8, 0, 0));
  assert.ok(floor > 0 && ice > floor * 2, `${floor} and ${ice} m`);
});

/** Every bouncy wall that stands still, with each side that has room in front of it. */
function sides(run: (arena: Arena, wall: Box, side: V3, at: (gap: number) => V3) => void): void {
  for (const arena of ARENAS.flatMap(layouts)) for (const wall of arena.boxes) {
    const { boxes } = arena;
    if (!wall.bouncy || wall.move) continue;
    for (const side of [v3(1), v3(-1), v3(0, 0, 1), v3(0, 0, -1)]) {
      const mid = v3((wall.min.x + wall.max.x) / 2, wall.min.y, (wall.min.z + wall.max.z) / 2);
      const at = (gap: number): V3 => side.x ? { ...mid, x: (side.x > 0 ? wall.max.x : wall.min.x) + side.x * gap } : { ...mid, z: (side.z > 0 ? wall.max.z : wall.min.z) + side.z * gap };
      const stands = [0.6, 6].every((gap) => { const p = at(gap); return boxes.some((b) => b.kind === 'floor' && b.max.y === p.y && p.x > b.min.x && p.x < b.max.x && p.z > b.min.z && p.z < b.max.z); });
      const free = !boxes.some((b) => b !== wall && b.max.y + (b.move?.y ?? 0) > 0 && b.min.y < 4 && b.min.x < Math.max(at(0).x, at(7).x) + 1 && b.max.x > Math.min(at(0).x, at(7).x) - 1 && b.min.z < Math.max(at(0).z, at(7).z) + 1 && b.max.z > Math.min(at(0).z, at(7).z) - 1);
      if (stands && free) run(arena, wall, side, at);
    }
  }
}

test('a bouncy wall throws back whoever runs against it, small or large, with any speed and gravity', () => {
  let tested = 0;
  sides((arena, _wall, side, at) => {
    for (const [cards, rules] of [[[], {}], [['small', 'small', 'small'], {}], [['tank', 'tank', 'tank'], {}], [['shoes.r', 'shoes.r'], { speed: 150 }], [[], { speed: 70, gravity: 60 }], [[], { fun: ['moon'] }], [['stomp'], {}]] as [CardId[], Partial<Rules>][]) {
      const what = `${arena.name}, side ${JSON.stringify(side)}, ${cards.join()} ${JSON.stringify(rules)}`, m = fightIn(arena, at(3), cards, rules), me = m.players[0];
      const away = (): number => (me.pos.x - at(0).x) * side.x + (me.pos.z - at(0).z) * side.z, out = (): number => me.vel.x * side.x + me.vel.z * side.z;
      let i = 0;
      while (!m.events.some((e) => e.type === 'bump')) { assert.ok(++i < 200, `${what}: never reached the wall`); wait(m, 1, { moveX: -side.x, moveZ: -side.z }); }
      assert.ok(out() >= BOUNCY.least && out() <= BOUNCY.most, `${what}: ${out()} m/s`);
      assert.ok(!me.grounded && me.jumpsLeft === me.stats.airJumps, what);
      let top = 0;
      for (let k = 0; k < 40; k++) { wait(m); top = Math.max(top, me.pos.y); }
      assert.ok(away() > 3.5, `${what}: only ${away()} m`);
      const light = m.gravityAt(me.pos) / m.gravity; // the air of the arena lifts higher, the options do not
      assert.ok(top > 0.6 && top < 1 / light, `${what}: ${top} m high`);
      assert.equal(m.events.filter((e) => e.type === 'bump').length, 1, what);
      tested++;
    }
  });
  assert.ok(tested > 20, `only ${tested}`);
});

test('nobody is thrown by standing beside a bouncy wall, landing on top of it, or in the countdown', () => {
  const wall = ARENAS.find((a) => a.name === 'Slap Shot')!.boxes.find((b) => b.bouncy && b.min.z < -13)!, z = wall.max.z + BODY.half + 1e-4;
  const m = fightIn('Slap Shot', v3(5, 0, z));
  wait(m, 30);
  put(m, 0, v3(5, wall.max.y + 2, (wall.min.z + wall.max.z) / 2));
  wait(m, 60);
  assert.ok(m.players[0].grounded && m.players[0].pos.y === wall.max.y);
  assert.deepEqual(m.events.filter((e) => e.type === 'bump'), []);
  const n = fightIn('Slap Shot', v3(5, 0, z));
  n.phase = 'countdown'; n.phaseT = 0;
  wait(n, 30, { moveZ: -1 });
  assert.deepEqual(n.events.filter((e) => e.type === 'bump'), []);
});

test('who takes the place of somebody at a bouncy wall with Switcheroo stands there safely', () => {
  const m = fightIn('Slap Shot', RINK, ['swap']), z = -12.5 + BODY.half + 1e-3;
  put(m, 1, v3(5, 0, z));
  m.players[0].blockT = 0.3;
  m.bullets = [bullet(v3(-12, 1, 0), v3(-46), { owner: 1, by: 1 })];
  const seen = wait(m, 10);
  assert.ok(seen.some((e) => e.type === 'effect' && e.card === 'swap'), 'nobody changed places');
  assert.ok(dist(m.players[0].pos, v3(5, 0, z)) < 0.1 && len(m.players[0].vel) < 0.1);
  assert.deepEqual(seen.filter((e) => e.type === 'bump'), []);
});

test('every bullet flies off a bouncy wall and pays no bounce, whatever its maker has', () => {
  for (const more of [{}, { bounces: 3 }, { pierce: 2 }, { blast: 3 }, { back: 1 }, { homing: 1 }] as Partial<Bullet>[]) {
    const m = fightIn('Slap Shot', RINK), b = bullet(v3(5, 0.8, -10), v3(0, 0, -46), more);
    m.bullets = [b];
    const seen = wait(m, 10), [now] = m.bullets;
    assert.ok(now && now.vel.z > 45 && now.damage === 25, JSON.stringify(more));
    assert.deepEqual([now.bounces, now.pierce, now.back], [b.bounces, b.pierce, b.back]);
    assert.deepEqual(seen.map((e) => e.type), ['bounce'], JSON.stringify(more));
  }
  // From above it is a block like any other.
  const m = fightIn('Slap Shot', RINK);
  m.bullets = [bullet(v3(5, 3, -13), v3(0, -46, 0))];
  assert.deepEqual(wait(m, 10).map((e) => e.type), ['impact']);
  assert.equal(m.bullets.length, 0);
});

test('a bullet between two bouncy walls ends with its life, and tells every bounce apart', () => {
  const m = fightIn('Slap Shot', RINK);
  m.bullets = [bullet(v3(6, 1, 0), v3(0, 0, 80), { size: 0.1 })];
  Object.assign(m.players[0].stats, { gravity: 0 });
  const seen = wait(m, 200).flatMap((e) => (e.type === 'bounce' ? [e.key] : []));
  assert.equal(m.bullets.length, 0);
  assert.ok(seen.length > 5 && new Set(seen).size === seen.length, seen.join());
});

test('a guest predicts ice and bouncy walls exactly, and sees each throw and each bounce of its shots once', () => {
  for (const delay of [3, 8]) {
    const o = online(delay), arenaIndex = ARENAS.findIndex((a) => a.name === 'Slap Shot');
    o.host.load({ ...o.host.save(), arenaIndex, phase: 'countdown', phaseT: 0 });
    put(o.host, 1, v3(-15, 0, 1));
    put(o.host, 0, v3(18, 0, 10));
    const count: Record<string, number> = {}, add = (side: string, all: GameEvent[]): void => { for (const e of all) if ((e.type === 'bump' && e.id === 1) || (e.type === 'bounce' && e.owner === 1)) count[side + e.type] = (count[side + e.type] ?? 0) + 1; };
    let worst = 0;
    const way: V3[] = [];
    for (let i = 0; i < 900; i++) {
      const on = o.host.phase === 'fight' && i < 840, p = o.guest.players[1];
      o.host.players[1].hp = 100;
      const seen = o.step({ ...idleCmd(), moveX: on ? Math.sin(i / 50) * 0.2 : 0, moveZ: on ? -1 : 0, fire: on, aim: v3(p.pos.x + 3, 1, -13) });
      add('host ', seen.host);
      add('guest ', seen.shown);
      way.push({ ...p.pos });
      if (i > 200) worst = Math.max(worst, len(o.gs.offset[1]));
    }
    assert.ok(count['host bump'] >= 3 && count['host bounce'] >= 10, `the test did not reach the situation: ${JSON.stringify(count)}`);
    assert.ok(Math.abs(count['guest bump'] - count['host bump']) <= 1 && count['guest bounce'] <= count['host bounce'] + 1, `delay ${delay}: ${JSON.stringify(count)}`);
    assert.ok(worst < 0.02, `delay ${delay}: corrected by ${worst} m`);
    assert.ok(Math.max(...way.map((p) => hypot(p.x - way[0].x, p.z - way[0].z))) > 5);
  }
});

test('bots stay on the ice and are not caught at bouncy walls', () => {
  for (const arena of ARENAS.flatMap(layouts)) {
    const { name, boxes } = arena;
    if (!boxes.some((b) => b.ice || b.bouncy)) continue;
    let falls = 0, bumps = 0, seconds = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const m = fightIn(arena, v3()), bots = m.players.map((p) => new Bot(seed * 2 + p.id));
      m.players.forEach((p) => put(m, p.id, m.arena.spawns[p.team][seed % 2]));
      for (let i = 0; i < 60 * 15; i++) {
        for (const p of m.players) p.hp = 100;
        for (const e of m.events) { falls += Number(e.type === 'fallBounce'); bumps += Number(e.type === 'bump'); }
        m.events = [];
        m.step(bots.map((b, id) => b.think(m, id)));
      }
      seconds += 2 * 15;
    }
    assert.ok(falls / seconds < 1 / 25, `${name}: ${falls} falls in ${seconds} s`);
    assert.ok(bumps / seconds < 1 / 4, `${name}: thrown back ${bumps} times in ${seconds} s`);
  }
});
