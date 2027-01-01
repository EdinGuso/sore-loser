// Bots find their way: around long walls, up on a lift pad, and never through a hole in the floor.
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { ARENAS, layouts, padHeight } from '../../src/sim/arenas/arenas.ts';
import type { Layout } from '../../src/sim/arenas/arenas.ts';
import { Bot } from '../../src/sim/bots/bot.ts';
import { DT, ROUND } from '../../src/sim/config.ts';
import { hypot, makeRng, v3 } from '../../src/sim/math.ts';
import type { Box, V3 } from '../../src/sim/math.ts';
import { Match } from '../../src/sim/match/match.ts';
import { Paths, pathsOf } from '../../src/sim/bots/paths.ts';
import { cleanRules, teamsOf } from '../../src/sim/rules.ts';
import { idleCmd } from '../../src/sim/online/sync.ts';
import { fight, put } from '../helpers/fight.ts';

const box = (kind: Box['kind'], x: number, z: number, w: number, d: number, low: number, high: number): Box => ({ kind, min: v3(x - w / 2, low, z - d / 2), max: v3(x + w / 2, high, z + d / 2) });
const real = ARENAS.length;
after(() => { ARENAS.length = real; });

/** A bot at one place looks for somebody who stands still at another. Returns the match after every step until it sees them, or fails. */
function search(layout: Omit<Layout, 'spawns'>, from: V3, to: V3, seconds: number, seed: number, done: (me: V3) => boolean, watch: (m: Match) => void = () => {}, panes: Match['panes'] = []): number {
  const places = Array<V3>(4).fill(from), index = ARENAS.push({ ...ARENAS[0], ...layout, name: `Test ${ARENAS.length}`, spawns: [places, Array<V3>(4).fill(to)] }) - 1;
  const m = new Match(cleanRules({ timeLimit: 0 }), seed), bot = new Bot(seed), start = m.save();
  m.load({ ...start, arenaIndex: index, panes, phase: 'fight', players: start.players.map((p, i) => ({ ...p, pos: i ? to : from })) });
  for (let i = 0; i < seconds / DT; i++) {
    for (const p of m.players) p.hp = p.stats.maxHp;
    m.events = [];
    m.step([{ ...bot.think(m, 0), fire: false }, idleCmd()]);
    watch(m);
    if (done(m.players[0].pos)) return i * DT;
  }
  assert.fail(`seed ${seed}: not there after ${seconds} s, at ${JSON.stringify(m.players[0].pos)}`);
}

test('a bot walks around a long wall to somebody behind it', () => {
  // Open only at one end, far from both.
  const boxes = [box('floor', 0, 0, 40, 24, -1, 0), box('cover', 0, -2, 1, 20, 0, 6)];
  for (let seed = 1; seed <= 8; seed++) search({ boxes }, v3(-4, 0, -8), v3(4, 0, -8), 12, seed, (p) => p.x > 1);
});

test('a bot takes a lift pad to a floor that nothing else reaches', () => {
  const boxes = [box('floor', 0, 0, 40, 16, -1, 0), box('floor', 12, 0, 12, 16, 5.4, 6), box('cover', -6, 0, 1, 10, 0, 4)], pads = [{ x: 3.5, y: 0, z: 5, w: 2, d: 2, up: 20 }];
  for (let seed = 1; seed <= 8; seed++) {
    let thrown = 0;
    search({ boxes, pads }, v3(-14, 0, 0), v3(15, 6, -4), 25, seed, (p) => p.y >= 6 && p.x > 6.5, (m) => { thrown += m.events.filter((e) => e.type === 'pad' && e.id === 0).length; });
    assert.ok(thrown > 0 && thrown < 8, `seed ${seed}: thrown up ${thrown} times`);
  }
});

test('a bot thrown up by a pad takes the second jump when the pad alone does not reach its goal', () => {
  const pads = [{ x: 2.5, y: 0, z: 5, w: 2, d: 2, up: 20 }], top = padHeight(pads[0]) + 0.8;
  const boxes = [box('floor', 0, 0, 40, 16, -1, 0), box('floor', 12, 0, 12, 16, top - 0.6, top), box('cover', -6, 0, 1, 10, 0, 4)];
  for (let seed = 1; seed <= 8; seed++) {
    let thrown = 0;
    search({ boxes, pads }, v3(-14, 0, 0), v3(15, top, -4), 20, seed, (p) => p.y >= top && p.x > 6.5, (m) => { thrown += m.events.filter((e) => e.type === 'pad' && e.id === 0).length; });
    assert.ok(thrown > 0 && thrown < 5, `seed ${seed}: thrown up ${thrown} times`);
  }
});

test('in the air a bot brakes before it lands beside an edge, but not where nobody can fall off, because whoever is slow gets hit', () => {
  const index = ARENAS.push({ ...ARENAS[0], boxes: [box('floor', 0, 0, 40, 20, -1, 0)], name: `Test ${ARENAS.length}` }) - 1;
  const m = new Match(cleanRules({}), 1), bot = new Bot(1) as unknown as { fly(m: Match, me: Match['players'][0], x: number, z: number): { x: number; z: number } };
  m.load({ ...m.save(), arenaIndex: index });
  const quick = (from: number, to: number): number => { const { x, z } = bot.fly(m, { ...m.players[0], pos: v3(from, 2, 0) }, to, 0); return hypot(x, z); };
  assert.ok(quick(5, 5.3) >= 0.85, 'slow over the middle');
  assert.ok(quick(18.2, 18.5) < 0.6, 'too quick beside the edge');
});

test('a bot walks past a hole in the floor and not into it', () => {
  // A room with a hole of 12 x 10 m. The way beside it is 3 m wide, and a wall around the hole's end hides the other one.
  const boxes = [box('floor', -11, 0, 10, 20, -1, 0), box('floor', 11, 0, 10, 20, -1, 0), box('floor', 0, 8, 12, 4, -1, 0), box('cover', 7, -3, 1, 14, 0, 5)];
  for (let seed = 1; seed <= 8; seed++) search({ boxes }, v3(-13, 0, -6), v3(13, 0, -6), 15, seed, (p) => p.x > 8, (m) => assert.ok(m.players[0].pos.y > -0.5, `seed ${seed} fell at ${JSON.stringify(m.players[0].pos)}`));
});

test('a bot waits for a floor that moves, and rides on it', () => {
  // One goes across, one goes up. Nothing else leads to the other side, and it must not jump before it is near.
  const far = [box('floor', -14, 0, 12, 12, -1, 0), box('floor', 14, 0, 12, 12, -1, 0)], ferry = { ...box('floor', -5, 0, 5, 5, -1, 0), move: { x: 10, y: 0, z: 0, period: 10, phase: 0, rest: 0.15 } };
  const high = [box('floor', -8, 0, 16, 12, -1, 0), box('floor', 9, 0, 10, 12, 5, 6)], lift = { ...box('floor', 2, 0, 4, 5, -1, 0), move: { x: 0, y: 6, z: 0, period: 10, phase: 0, rest: 0.15 } };
  for (const [boxes, from, to] of [[[...far, ferry], v3(-17, 0, 3), v3(18, 0, -3)], [[...high, lift], v3(-13, 0, 3), v3(12, 6, -3)]] as const) {
    assert.ok(new Paths({ ...ARENAS[0], boxes: [...boxes], pads: undefined }, 1).next(from, to), 'no way');
    for (let seed = 1; seed <= 6; seed++) {
      // A wall hides one from the other, or the bot would stay where it sees them.
      const wall = box('cover', from.x + 2, -1, 1, 6, 0, 3);
      search({ boxes: [...boxes, wall] }, from, to, 30, seed, (p) => p.x > (to.y ? 4.5 : 8.2) && p.y > to.y - 0.1, (m) => assert.ok(m.players[0].pos.y > -2, `seed ${seed} fell at ${JSON.stringify(m.players[0].pos)}`));
    }
  }
});

test('when a floor of glass has broken, a bot jumps across the hole, and in the next fight it walks there again', () => {
  const panes = [-4, 0, 4].map((x) => ({ ...box('floor', x, 0, 4, 8, -0.4, 0), glass: 50 })), boxes = [box('floor', -12, 0, 12, 8, -1, 0), box('floor', 12, 0, 12, 8, -1, 0), ...panes];
  const from = v3(-14, 0, 0), to = v3(14, 0, 0), paths = new Paths({ ...ARENAS[0], boxes, pads: undefined }, 1);
  const how = (): string[] => {
    const all: string[] = [];
    let at = from;
    for (let step = paths.next(at, to); step && all.length < 20; step = paths.next(at, to)) { all.push(step.how); at = v3(step.x, step.floor.max.y, step.z); }
    assert.ok(at.x > 12, `the way ends at ${at.x}`);
    return all;
  };
  assert.deepEqual(how(), ['walk']);
  paths.leaveOut([[3, 0]]);
  assert.deepEqual(how().filter((h) => h !== 'walk'), ['jump']);
  paths.leaveOut([[3, 0], [2, 0]]);
  assert.deepEqual(how().filter((h) => h !== 'walk'), ['jump']);
  paths.leaveOut([]);
  assert.deepEqual(how(), ['walk']);
  // Also through the hole down to a floor below.
  const down = new Paths({ ...ARENAS[0], boxes: [box('floor', 0, 0, 12, 12, -4, -3), ...panes, box('cover', 0, 5, 12, 1, -3, 3), box('cover', 0, -5, 12, 1, -3, 3)], pads: undefined }, 1);
  assert.equal(down.next(v3(-4), v3(0, -3, 0)), null);
  down.leaveOut([[2, 0]]);
  assert.ok(down.next(v3(-4), v3(0, -3, 0)));
});

test('a broken wall of glass is open for bots, until the next fight', () => {
  const boxes = [box('floor', 0, 0, 30, 24, -1, 0), box('cover', 0, -2, 1, 11, 0, 6), box('cover', 0, 9.75, 1, 4.5, 0, 6), { ...box('cover', 0, 5.5, 0.5, 4, 0, 4), glass: 50 }], from = v3(-4, 0, 6), to = v3(4, 0, 6);
  for (const size of [1, 1.5]) {
    const paths = new Paths({ ...ARENAS[0], boxes, pads: undefined }, size);
    /** How far to the side the way leads. */
    const aside = (): number => {
      let at = from, most = 0;
      for (let step = paths.next(at, to), n = 0; step && n < 30; step = paths.next(at, to), n++) { at = v3(step.x, 0, step.z); most = Math.max(most, Math.abs(at.z - 6)); }
      assert.equal(at.x, 4, 'the way does not get there');
      return most;
    };
    assert.ok(aside() > 2, 'through the glass');
    paths.leaveOut([[3, 0]]);
    assert.ok(aside() < 1, 'around the hole');
    paths.leaveOut([]);
    assert.ok(aside() > 2, 'through the new glass');
  }
  // And they walk through it, without a hop. A wall hides one from the other, or the bot would go straight without looking for a way.
  for (let seed = 1; seed <= 4; seed++) {
    let jumps = 0;
    search({ boxes: [...boxes, box('cover', 4, 6, 1, 5, 0, 4)] }, from, v3(6, 0, 6), 5, seed, (p) => p.x > 0.8, (m) => { assert.equal(m.boxes.length, 4); jumps += m.events.filter((e) => e.type === 'jump' && e.id === 0).length; }, [[3, 0]]);
    assert.equal(jumps, 0, `seed ${seed}`);
  }
});

test('there is a way into the middle stall of the large Occupied, whose door is of glass', () => {
  const large = layouts(ARENAS.find((a) => a.name === 'Occupied')!)[1], paths = new Paths(large, 1), stall = v3(0, 0, 3);
  let at = large.spawns[0][0];
  for (let step = paths.next(at, stall), n = 0; step && n < 80; step = paths.next(at, stall), n++) at = v3(step.x, step.floor.max.y, step.z);
  assert.ok(hypot(at.x - stall.x, at.z - stall.z) < 1.5 && Math.abs(at.y) < 0.1, `ends at ${JSON.stringify(at)}`);
});

test('a bot gets up onto a platform close beside it that hangs higher than its head', () => {
  const boxes = [box('floor', -8, 0, 16, 10, -1, 0), box('floor', 5.4, 0, 10, 10, 2.4, 3)];
  for (let seed = 1; seed <= 8; seed++) search({ boxes: [...boxes, box('cover', -9, 0, 1, 5, 0, 6)] }, v3(-12, 0, 0), v3(9, 3, 0), 15, seed, (p) => p.x > 2 && p.y >= 3, (m) => assert.ok(m.players[0].pos.y > -2, `seed ${seed} fell at ${JSON.stringify(m.players[0].pos)}`));
});

test('there is a way between the teams in every arena whose floors stand still, for normal and large players', () => {
  for (const a of ARENAS.slice(0, real).flatMap(layouts)) {
    if (a.boxes.some((b) => b.move && b.kind === 'floor')) continue;
    for (const size of [1, 1.5]) {
      const paths = new Paths(a, size), [[one], [two]] = a.spawns;
      for (let [at, to] of [[one, two], [two, one]]) {
        let far = 0, steps = 0;
        for (let step = paths.next(at, to); step; step = paths.next(at, to)) {
          assert.ok(++steps < 80, `${a.name}: the way does not end`);
          far += hypot(step.x - at.x, step.z - at.z);
          at = v3(step.x, step.floor.max.y, step.z);
        }
        assert.ok(hypot(at.x - to.x, at.z - to.z) < 1.5 && Math.abs(at.y - to.y) < 0.1, `${a.name}, size ${size}: ends at ${JSON.stringify(at)}`);
        assert.ok(far < 110, `${a.name}: ${far} m`);
      }
    }
  }
});

// Bug (2026-12-29): with two epic Spring Chickens, bots that walked down an edge jumped again right above the ground, and with so many jumps they were back up, for ever.
test('bots with many jumps still get down, and meet in every arena', () => {
  for (const a of ARENAS.slice(0, real)) for (const seed of [1, 2]) {
    const m = new Match(cleanRules({ arenas: [a.name], timeLimit: 0 }), seed), start = m.save(), bots = m.players.map((p) => new Bot(seed * 2 + p.id));
    for (const p of start.players) p.cards = ['jump.e', 'jump.e'];
    m.load({ ...start, phase: 'fight' });
    assert.ok(m.players[0].stats.airJumps > 5, 'they do not jump more often');
    while (m.phase === 'fight') { assert.ok(m.clock * DT < 100, `${a.name}, seed ${seed}: no end`); m.step(bots.map((b, id) => b.think(m, id))); m.events = []; }
  }
});

test('both sides of an arena have the same ways', () => {
  const r = makeRng(3), turn = ({ x, y, z }: V3): V3 => v3(0 - x, y, 0 - z);
  for (const size of [1, 2.4]) for (const a of ARENAS.slice(0, real).flatMap(layouts)) {
    if (a.name === 'Ring') continue; // the only one whose sides differ
    const paths = new Paths(a, size), wide = Math.max(...a.boxes.map((b) => b.max.x)), deep = Math.max(...a.boxes.map((b) => b.max.z));
    const some = (): V3 => v3(Math.round((r() * 2 - 1) * wide * 2) / 2, r() * 8, Math.round((r() * 2 - 1) * deep * 2) / 2); // often between two places
    let ways = 0;
    for (let i = 0, to = some(); i < 300; i++) {
      if (i % 10 === 0) to = some(); // to work out all ways to a new place takes much longer than to follow one
      const from = some();
      if ([from, to].some((p) => !p.x && !p.z)) continue; // the middle is the same for both sides
      const one = paths.next(from, to), two = paths.next(turn(from), turn(to)), what = `${a.name}, size ${size}, from ${JSON.stringify(from)} to ${JSON.stringify(to)}`;
      assert.deepEqual(two && [0 - two.x, two.floor.max.y, 0 - two.z, two.how], one && [0 + one.x, one.floor.max.y, 0 + one.z, one.how], what);
      if (one) ways++;
    }
    assert.ok(ways > 10, `${a.name}: only ${ways} ways`);
  }
});

test('a bot that is pressed towards the edge sometimes steps over it, but never when a fall would knock it out', () => {
  const boxes = [box('floor', 0, 0, 44, 30, -1, 0)], falls = (fallDamage: number): number => {
    const index = ARENAS.push({ ...ARENAS[0], boxes, name: `Test ${ARENAS.length}` }) - 1;
    let n = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const m = new Match(cleanRules({ timeLimit: 0, fallDamage }), seed), bot = new Bot(seed), start = m.save(), [me, foe] = m.players;
      m.load({ ...start, arenaIndex: index, phase: 'fight', players: start.players.map((p, i) => ({ ...p, pos: v3(i ? 0 : 6, 0, 0) })) });
      for (let i = 0; i < 40 / DT; i++) {
        for (const p of m.players) p.hp = p.stats.maxHp;
        m.events = [];
        const d = hypot(me.pos.x - foe.pos.x, me.pos.z - foe.pos.z) || 1; // it walks after the bot all the time, and stops 4 m before it
        m.step([{ ...bot.think(m, 0), fire: false }, { ...idleCmd(), moveX: d > 4 && hypot(foe.pos.x, foe.pos.z) < 14 ? (me.pos.x - foe.pos.x) / d : 0, moveZ: d > 4 && Math.abs(foe.pos.z) < 13 ? (me.pos.z - foe.pos.z) / d : 0 }]);
        n += m.events.filter((e) => e.type === 'fallBounce' && e.id === 0).length;
      }
    }
    return n;
  };
  const some = falls(30);
  assert.ok(some >= 2 && some <= 40, `${some} falls in 4 minutes`);
  assert.equal(falls(100), 0);
});

test('what a bot does at a gap and above it', () => {
  // Two platforms, the second one 5 or 12 m to the right. The bot wants to get there. Returns its command.
  const act = (at: V3, vel: V3, gap: number, grounded = false, inwards = 1.5): { moveX: number; jump: boolean } => {
    const arena = { ...ARENAS[0], boxes: [box('floor', 0, 0, 8, 8, -1, 0), box('floor', 4 + gap + 4, 0, 8, 8, -1, 0)], pads: undefined, belts: undefined, zones: undefined };
    const m = fight(arena), bot = new Bot(3), [me] = m.players;
    put(m, at, v3(-3, 0, 3));
    bot.think(m, 0);
    Object.assign(me, { vel, grounded, jumpsLeft: 1 });
    Object.assign(bot, { goal: { x: 4 + gap + inwards, z: 0, floor: m.boxes[1] }, way: null, goalT: 5, wayT: 5, held: 0, last: { ...at } });
    return bot.think(m, 0);
  };
  assert.equal(act(v3(3.9, 0, 0), v3(9), 5, true).jump, true, 'a gap of 5 m');
  assert.equal(act(v3(3.9, 0, 0), v3(9), 12, true).jump, false, 'a gap of 12 m, a jump does not arrive');
  assert.equal(act(v3(8.3, 1.2, 0), v3(9, -2), 5).jump, false, 'it arrives without the second jump');
  assert.equal(act(v3(6, 0.4, 0), v3(9, -5), 5).jump, true, 'it does not arrive without');
  assert.ok(act(v3(6, -4, 0), v3(2, -12), 12).moveX < 0, 'it has fallen, and the platform that it wanted to is far away');
  assert.ok(act(v3(6, -0.5, 0), v3(2, -5), 5).moveX > 0, 'it can still get there');
  assert.ok(act(v3(6, 0.4, 0), v3(5, -1), 5, false, 0).moveX > 0, 'to a goal right on the edge');
});

test('bots work out their ways bit by bit during the introduction, and have them all when it ends', () => {
  const { intro } = ROUND;
  ROUND.intro = 5;
  try {
    for (const name of ['Sock Drawer', 'Under the Bed', 'Going Up']) {
      const m = new Match(cleanRules({ teams: teamsOf(4, 4), arenas: [name] }), 1), bots = m.players.map((p) => new Bot(p.id));
      m.players.forEach((p, i) => { p.stats = { ...p.stats, size: i === 7 ? 1.7 : i > 4 ? 1.2 : 1 }; }); // the last one alone needs ways of its own
      assert.equal(m.phase, 'intro');
      const left = (size: number): boolean => !(pathsOf(m, size, true) as unknown as { work: Generator }).work.next().done;
      m.step(bots.map((b, id) => b.think(m, id)));
      assert.ok(left(1), `${name}: all at once`);
      while (m.phase === 'intro') m.step(bots.map((b, id) => b.think(m, id)));
      for (const { stats: { size } } of m.players) assert.ok(!left(size), `${name}: not ready for size ${size}`);
    }
  } finally { ROUND.intro = intro; }
});
