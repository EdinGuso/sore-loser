// Every setting of a match does what the options screen says.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, layouts } from '../src/sim/arenas.ts';
import { Bot } from '../src/sim/bot.ts';
import { DT, FALL, GUN, MOVE } from '../src/sim/config.ts';
import { Match } from '../src/sim/match.ts';
import { v3 } from '../src/sim/math.ts';
import { Recorder, replay } from '../src/sim/recording.ts';
import { cleanOptions, cleanRules, FUN, FUN_IDS, teamsOf } from '../src/sim/rules.ts';
import type { Options, Rules } from '../src/sim/rules.ts';
import { idleCmd } from '../src/sim/sync.ts';

const phase = (m: Match): string => m.phase;
const make = (o: Partial<Rules>): Match => new Match(cleanRules(o), 1);
const until = (m: Match, p: string): void => { for (let i = 0; phase(m) !== p; i++) { assert.ok(i < 60 * 60, `never ${p}`); m.step(m.players.map(idleCmd)); } };
/** Lets a team win the current round and stops at whatever comes next. */
function winRound(m: Match, team: number): void {
  const before = m.score[team];
  while (m.score[team] === before) {
    until(m, 'fight');
    for (const p of m.players) if (p.team !== team) Object.assign(p, { alive: false, hp: 0 });
    m.step(m.players.map(idleCmd));
  }
  while (phase(m) === 'fightOver') m.step(m.players.map(idleCmd));
}
/** Player 0 jumps, runs and falls in free air for a moment. */
function run(o: Partial<Rules>): { speed: number; height: number; fall: number; hp: number } {
  const m = make({ arenas: ['Crossing'], ...o }), p = m.players[0], out = { speed: 0, height: 0, fall: 0, hp: 0 };
  until(m, 'fight');
  p.pos = v3(0, 20, 0);
  m.step([{ ...idleCmd(), jump: true }, idleCmd()]);
  for (let i = 0; i < 58; i++) { m.step([{ ...idleCmd(), moveX: 1, moveZ: 0.01 }, idleCmd()]); out.height = Math.max(out.height, p.pos.y - 20); out.speed = Math.max(out.speed, Math.hypot(p.vel.x, p.vel.z)); }
  Object.assign(p, { pos: v3(30, FALL.y + 0.1, 0), vel: v3(0, -5, 0) });
  out.hp = p.hp;
  while (!m.events.some((e) => e.type === 'fallBounce')) m.step(m.players.map(idleCmd));
  out.fall = out.hp - p.hp;
  return out;
}

test('health and bullet speed change the values of every player, also with cards', () => {
  const m = make({ health: 200, bulletSpeed: 150 }), [p] = m.players;
  assert.deepEqual([p.hp, p.stats.bulletSpeed], [200, GUN.bulletSpeed * 1.5]);
  const s = m.save();
  s.players[0].cards = ['tank'];
  m.load(s);
  assert.equal(p.stats.maxHp, make({}).players[0].stats.maxHp * 2 * 1.2);
});

test('speed, gravity and fall damage', () => {
  const normal = run({}), other = run({ speed: 150, gravity: 60, fallDamage: 50 });
  assert.ok(Math.abs(normal.speed - MOVE.speed) < 0.1 && Math.abs(other.speed - MOVE.speed * 1.5) < 0.1, `${normal.speed} ${other.speed}`);
  assert.ok(other.height > normal.height * 1.5, `${normal.height} ${other.height}`);
  assert.deepEqual([normal.fall, other.fall, run({ fallDamage: 0 }).fall], [FALL.damage, 50, 0]);
  assert.equal(run({ fallDamage: 100, health: 300 }).fall, 300, 'deadly');
});

test('without fall damage the rising field still ends a fight', () => {
  const m = make({ fallDamage: 0, timeLimit: 5, health: 300 });
  until(m, 'fight');
  for (let i = 0; phase(m) === 'fight'; i++) { assert.ok(i < 120 / DT, 'the fight does not end'); m.step(m.players.map(idleCmd)); }
});

test('only the chosen arenas are played', () => {
  const [a, , c] = ARENAS.map((x) => x.name), m = make({ arenas: [c, a], fights: 1, rounds: 9 }), seen = [];
  for (let i = 0; i < 6; i++) { seen.push(m.arena.name); winRound(m, 0); m.pick(1, 0); }
  assert.deepEqual([...new Set(seen)].sort(), [a, c].sort());
});

test('of the chosen arenas those that fit the teams are played, or all of them if none fits', () => {
  const played = (arenas: string[], teams: number[]): string[] => {
    const m = make({ arenas, teams, fights: 1, rounds: 99 }), seen: string[] = [];
    for (let i = 0; i < 12; i++) { until(m, 'countdown'); seen.push(m.arena.name); winRound(m, 0); for (const p of m.picks) m.pick(p.id, 0); }
    if (new Set(seen).size > 1) assert.ok(seen.every((x, i) => x !== seen[i - 1]), `twice in a row: ${seen}`);
    return [...new Set(seen)].sort();
  };
  const all = ['Ring', 'Ferry', 'Market Day', 'Two Castles'];
  assert.deepEqual(played(all, teamsOf(1, 1)), ['Ferry', 'Ring']);
  assert.deepEqual(played(all, teamsOf(1, 4)), ['Market Day', 'Two Castles']);
  assert.deepEqual(played(['Market Day', 'Two Castles'], teamsOf(1, 1)), ['Market Day', 'Two Castles']);
  assert.deepEqual(played(['Ring', 'Ferry'], teamsOf(4, 4)), ['Ferry', 'Ring']);
  assert.deepEqual(played(['Shoebox'], teamsOf(4, 4)), ['Shoebox']);
  assert.deepEqual(played(['Shoebox', 'Pistons'], teamsOf(4, 4)), ['Pistons']);
});

test('everybody picks the starting cards before the first fight', () => {
  const m = make({ startCards: 2 });
  for (let n = 0; n < 2; n++) {
    until(m, 'pick');
    assert.deepEqual([m.fight, m.picks.map((p) => p.id)], [1, [0, 1]]);
    for (const p of m.picks) p.offer = ['tank', 'tank', 'tank']; // the number of arenas decides what is offered, and some cards bring another one
    m.pick(0, 0);
    m.pick(1, 2);
  }
  until(m, 'countdown');
  assert.deepEqual([m.fight, ...m.players.map((p) => p.cards.length)], [1, 2, 2]);
  assert.equal(m.players[0].hp, m.players[0].stats.maxHp, 'a health card does not count yet');
});

test('the winners get cards too, if wanted', () => {
  for (const cardsForAll of [false, true]) {
    const m = make({ cardsForAll });
    winRound(m, 0);
    assert.deepEqual(m.picks.map((p) => p.id), cardsForAll ? [0, 1] : [1]);
  }
});

test('the fun modifier changes with the round, not before the cards are taken', () => {
  const m = make({ fun: ['tiny', 'boom'] }), of = (): unknown[] => [m.fun, m.players[0].stats.size, m.players[0].stats.blast > 0];
  assert.deepEqual(of(), ['tiny', 0.6, false]);
  winRound(m, 0);
  assert.equal(m.fun, 'tiny');
  const guest = make(m.rules);
  guest.load(m.save());
  assert.equal(guest.players[0].stats.size, 0.6, 'the guest sees something else');
  m.pick(1, 0);
  until(m, 'countdown');
  assert.deepEqual(of(), ['boom', 1, true]);
  const values = Object.fromEntries(FUN_IDS.map((id) => { const x = make({ fun: [id] }), s = x.players[0].stats; return [id, [x.gravity, s.bounces, s.maxHp, s.lifesteal]]; }));
  assert.deepEqual([values.moon[0], values.rubber[1], values.glass[2], values.vampires[3]], [0.4, 2, 25, 0.35]);
});

test('on ice nobody can stop', () => {
  const slide = (fun: Rules['fun']): number => {
    const m = make({ fun, arenas: ['Crossing'] }), p = m.players[0];
    until(m, 'fight');
    Object.assign(p, { pos: v3(0, 0, 0), vel: v3(0, 0, 8) });
    for (let i = 0; i < 20; i++) m.step(m.players.map(idleCmd));
    return p.pos.z;
  };
  assert.ok(slide(['ice']) > slide([]) * 3);
});

test('hard bots beat easy ones', () => {
  let hard = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const m = new Match(cleanRules({ rounds: 3, fights: 1 }), seed), bots = [new Bot(seed), new Bot(seed + 50)];
    // Each bot reads its strength from the rules, so each one gets its own.
    const seenBy = [2, 0].map((level) => Object.create(m, { rules: { value: { ...m.rules, bots: level } } }) as Match);
    while (phase(m) !== 'matchOver') {
      for (const p of m.picks) m.pick(p.id, 0);
      m.step(bots.map((b, id) => b.think(seenBy[id], id)));
    }
    hard += Number(m.score[0] > m.score[1]);
  }
  assert.ok(hard >= 5, `the hard bot won ${hard} of 6`);
});

// Bug (2026-12-28): slow and heavy bots thought that no gap is small enough, stayed at home behind their walls, and
// a fight without a time limit never ended.
test('slow and heavy bots still find each other', () => {
  for (const { name, fits: [size] } of ARENAS.flatMap(layouts)) {
    const m = make({ arenas: [name], teams: teamsOf(size, size), speed: 70, gravity: 120, timeLimit: 0 }), bots = m.players.map((p) => new Bot(p.id));
    while (phase(m) !== 'fightOver') { assert.ok(m.clock < 120 / DT, `no end in ${name}`); m.step(bots.map((b, id) => b.think(m, id))); }
  }
});

test('nobody is thrown out of sight, with any gravity', () => {
  for (const rules of [{ fun: ['moon'] }, { gravity: 60 }, {}] as Partial<Rules>[]) {
    const m = make({ ...rules, arenas: ['Crossing'], timeLimit: 0 }), [p] = m.players;
    until(m, 'fight');
    Object.assign(p, { pos: v3(0, 8, 0), vel: v3(0, 200, 0) });
    let top = 0;
    for (let i = 0; i < 300; i++) { m.step(m.players.map(idleCmd)); top = Math.max(top, p.pos.y); }
    assert.ok(top > 30 && top < 36, `${top} m`);
  }
});

test('a match with every setting changed replays exactly', () => {
  const rules = cleanRules({
    rounds: 2, fights: 1, teams: teamsOf(2, 1), friendlyFire: true, help: false, pickTime: 3, timeLimit: 60, arenas: ['Ring'], fun: FUN_IDS, bots: 2,
    health: 150, speed: 120, gravity: 60, bulletSpeed: 150, fallDamage: 15, startCards: 2, cardsForAll: true, quality: 3,
  });
  const normal = cleanRules({});
  for (const k of Object.keys(rules) as (keyof Rules)[]) assert.notDeepEqual(rules[k], normal[k], `${k} is not changed here`);
  const rec = new Recorder(rules, 3), m = rec.match, bots = m.players.map((p) => new Bot(p.id));
  while (phase(m) !== 'matchOver') {
    for (const p of m.picks) if (p.id !== 1) rec.pick(p.id, 1);
    rec.step(bots.map((b, id) => b.think(m, id)));
    m.events = [];
  }
  assert.ok(replay(JSON.parse(JSON.stringify(rec.save()))).exact);
});

test('every arena replays exactly with every fun modifier and changed gravity and speed', () => {
  ARENAS.flatMap(layouts).forEach(({ name, fits: [size] }, i) => FUN_IDS.forEach((fun, k) => {
    const rules = cleanRules({
      rounds: 1, fights: 1, teams: teamsOf(size, size), arenas: [name], fun: [fun], startCards: k % 3, timeLimit: 20, fallDamage: [0, 30, 100][k % 3],
      gravity: [60, 80, 100, 120][(i + k) % 4], speed: [70, 100, 150][(i + k) % 3],
    });
    const rec = new Recorder(rules, i * 10 + k), m = rec.match, bots = m.players.map((p) => new Bot(p.id));
    while (phase(m) !== 'matchOver') {
      for (const p of m.picks) rec.pick(p.id, 1);
      rec.step(bots.map((b, id) => ({ ...b.think(m, id), lag: id })));
      m.events = [];
    }
    assert.equal(m.arena.name, name);
    assert.ok(replay(JSON.parse(JSON.stringify(rec.save()))).exact, `${name}, ${fun}`);
  }));
});

test('only what differs from normal is kept as a choice', () => {
  assert.deepEqual(cleanOptions({ rounds: 5, fights: 1, health: 9999, teams: [0, 1, 0], fun: ['moon', 'x', 'moon'], arenas: ['nowhere'], pickTime: 20, quality: 2, x: 1 }),
    { fights: 1, health: 300, fun: ['moon'], pickTime: 20 } satisfies Options);
  for (const x of [null, 'x', 7, [], { arenas: 'Ring', fun: { length: 1e9 } }]) assert.deepEqual(cleanOptions(x), {});
});

test('what an older version has saved still works: options that are gone are ignored, and the rest is corrected', () => {
  const old = { damage: 200, luck: 2, tiers: ['epic'], dash: true, gravity: 40, health: 50 };
  assert.deepEqual(cleanOptions(old), { gravity: 60, health: 50 } satisfies Options);
  // An arena that was taken out: the others stay chosen, and whoever had left out only that one or had chosen only that one plays all.
  const gone = 'Cinnamon Roll', names = ARENAS.map((a) => a.name);
  assert.ok(!names.includes(gone));
  assert.deepEqual([['Ring', gone, 'Ferry'], [gone], names].map((arenas) => cleanOptions({ arenas })), [{ arenas: ['Ring', 'Ferry'] }, {}, {}]);
  const rec = new Recorder(cleanRules({ gravity: 60, health: 50, timeLimit: 1 }), 1), m = rec.match;
  while (m.fight < 2) { rec.step(m.players.map(idleCmd)); m.events = []; }
  const file = JSON.parse(JSON.stringify(rec.save()));
  Object.assign(file.rules, old);
  assert.ok(replay(file).exact);
});

// Bug (2026-12-29): the words of Glass bones did not say that a fall costs more than the health that is left.
test('Glass bones has the health that its words say, and warns of a fall', () => {
  const normal = make({}).players[0].stats.maxHp, health = make({ fun: ['glass'] }).players[0].stats.maxHp;
  assert.ok(health < FALL.damage, 'a fall is harmless');
  assert.ok(FUN.glass.text.startsWith(`${(100 * health) / normal}%`), FUN.glass.text);
  assert.match(FUN.glass.text, /do not fall/i);
});

// The same options as in src/view/options.ts, which only a browser can read. A test in tests/browser/lobby.spec.ts compares them.
test('in the mode Sniper one normal hit knocks out, also somebody alone against two, and a fall does not', () => {
  for (const teams of [teamsOf(1, 1), teamsOf(1, 2)]) {
    const m = make({ teams, fun: ['glass'], bulletSpeed: 200, fallDamage: 15, help: false }), [p, q] = m.players;
    until(m, 'fight');
    m.players.forEach((x, i) => Object.assign(x, { pos: v3(i * 8, 20, 0), vel: v3() }));
    let hit = 0;
    for (let i = 0; i < 40 && !hit; i++) {
      m.step(m.players.map((x) => ({ ...idleCmd(), aim: v3(p.pos.x, p.pos.y + 1, p.pos.z), fire: x === q })));
      hit = m.events.filter((e) => e.type === 'hit' && e.id === 0).length;
    }
    assert.deepEqual([hit, p.alive, GUN.damage], [1, false, 25], `${teams}`);
    assert.ok(m.rules.fallDamage < q.stats.maxHp);
  }
});
