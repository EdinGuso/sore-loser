import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS } from '../src/sim/arenas.ts';
import { CARDS } from '../src/sim/cards.ts';
import type { CardId } from '../src/sim/cards.ts';
import { DT } from '../src/sim/config.ts';
import { makeRng, v3 } from '../src/sim/math.ts';
import type { Cmd, GameEvent } from '../src/sim/match.ts';
import { RANGE, RANGE_CARDS, RangePlay } from '../src/sim/range.ts';

const still: Cmd = { moveX: 0, moveZ: 0, aim: v3(0.95, 0.85, 0), fire: false, jump: false, block: false, reload: false };
/** Runs so many seconds, and gives all that happened. */
const run = (play: RangePlay, seconds: number, cmd: Partial<Cmd> = {}): GameEvent[] => Array.from({ length: Math.round(seconds / DT) }, () => play.step(() => ({ ...still, ...cmd }))).flat();
const open = (cards: CardId[] = []): RangePlay => { const play = new RangePlay(1); play.quiet = true; for (const id of cards) assert.ok(play.take(id), id); return play; };

test('the range is no arena of a match, and has its own', () => {
  assert.ok(!ARENAS.some((a) => a === RANGE || a.name === RANGE.name));
  assert.equal(open().match.arena, RANGE);
});

test('cards can be taken and removed at any time, and count at once with full health', () => {
  const play = open(), [me] = play.match.players;
  me.hp = 1;
  assert.ok(play.take('big') && play.take('big') && play.take('tank'));
  assert.equal(me.hp, me.stats.maxHp);
  assert.ok(me.hp > 100);
  const two = me.stats.damage;
  play.drop('big');
  assert.deepEqual(me.cards, ['big', 'tank']);
  assert.ok(me.stats.damage < two);
  play.drop('rapid'); // not there
  assert.equal(me.cards.length, 2);
  play.drop();
  assert.deepEqual([me.cards.length, me.stats.damage, me.hp], [0, 25, 100]);
});

test('a card that is only switched on fits once, all others also when an offer would hide them', () => {
  const play = open(['moon']);
  assert.ok(!play.take('moon'));
  for (const id of ['one', 'rapid', 'mag', 'last', 'cheque'] as CardId[]) assert.ok(play.take(id), id);
});

test('damage per second is what the dummies lose in 3 seconds, also beyond their health', () => {
  const play = open(), hits = run(play, 0.6, { fire: true }).filter((e) => e.type === 'hit');
  assert.ok(hits.length >= 2, 'nothing was hit');
  assert.ok(Math.abs(play.perSecond - hits.length * 25 / 3) < 1e-9);
  run(play, 3.4); // the last bullet was still on its way
  assert.equal(play.perSecond, 0);
  const strong = open(['one', 'glass', 'glass']), full = run(strong, 0.5, { fire: true }).filter((e) => e.type === 'hit');
  assert.ok(full.length > 0 && full.every((e) => e.damage > 300));
  assert.equal(strong.perSecond, full.reduce((sum, e) => sum + e.damage, 0) / 3);
});

test('burning and what cards do by themselves count too', () => {
  const burning = open(['spicy']);
  run(burning, 0.05, { fire: true });
  const hits = run(burning, 2.5).filter((e) => e.type === 'hit');
  assert.ok(hits.length >= 3 && Math.abs(burning.perSecond - hits.reduce((s, e) => s + e.damage, 0) / 3) < 1e-9);
  for (const id of ['moon', 'piano'] as CardId[]) {
    const alone = open([id]);
    run(alone, 6);
    assert.ok(alone.perSecond > 0, id);
  }
});

// While a dummy was away for a moment after each knock-out, a gun that is 5 times as strong showed only 1.6 times the number.
test('held at a dummy, the number is what the gun can do', () => {
  for (const cards of [[], ['rapid.r', 'rapid.r'], ['rapid.e', 'rapid.e', 'mag.r', 'big.e'], ['one', 'glass'], ['buck']] as CardId[][]) {
    const play = open(cards), { match } = play, { damage, pellets, ammo, fireInterval, reload, one } = match.players[0].stats, seen: number[] = [];
    // A hit reloads One and Done at once.
    const can = one ? damage / fireInterval : (damage * pellets * ammo) / ((ammo - 1) * fireInterval + reload);
    for (let i = 0; i < 1200; i++) {
      play.step(() => ({ ...still, aim: v3(match.players[1].pos.x, match.players[1].pos.y + 0.85, 0), fire: true }));
      if (i >= 300) seen.push(play.perSecond);
    }
    const shown = seen.reduce((a, b) => a + b) / seen.length;
    assert.ok(shown > can * 0.8 && shown < can * 1.1, `${cards.join()}: ${shown.toFixed(0)} of ${can.toFixed(0)}`);
  }
});

test('a knock-out counts for the cards that need one, and the dummy is full again at once at its place', () => {
  const play = open(['lap', 'one', 'glass']), { match } = play, [me, d] = match.players;
  me.hp = 5;
  let events: GameEvent[] = [];
  while (!events.some((e) => e.type === 'death' && e.id === 1) && match.clock < 200) events = play.step(() => ({ ...still, fire: true }));
  assert.ok(events.some((e) => e.type === 'death' && e.by === 0), 'nothing was knocked out');
  assert.ok(events.some((e) => e.type === 'effect' && e.card === 'lap') && me.hp > 5);
  assert.ok(d.alive && d.hp === 100 && Math.hypot(d.pos.x - match.spot(1).x, d.pos.z - match.spot(1).z) < 0.1);
});

test('a knock-out costs the player nothing', () => {
  const play = open(['change', 'wrap', 'vacuum']), { match } = play, [me, , , shoots] = match.players;
  Object.assign(me.fx, { kept: 3, keep: 20, vacs: 4, wrap: 0, burn: 50, burnT: 3, burnBy: 4 });
  me.ammo = 1;
  me.pos = v3(5, 0, 5);
  match.hurt(me, 500, v3(), shoots);
  const { kept, keep, vacs, wrap, burn } = me.fx;
  assert.deepEqual([me.hp, me.ammo, me.cards.length, kept, keep, vacs, wrap, burn], [me.stats.maxHp, me.stats.ammo, 3, 3, 20, 4, me.stats.wrap, 0]);
  assert.deepEqual(me.pos, match.spot(0));
});

test('nothing ends when all are knocked out at once', () => {
  const play = open(), { match } = play;
  for (const p of match.players) match.hurt(p, 500, v3(), match.players[p.id ? 0 : 3]);
  const events = run(play, 0.1);
  assert.equal(events.filter((e) => e.type === 'death').length, 4);
  assert.ok(!events.some((e) => e.type === 'fightOver') && match.phase === 'fight' && match.players.every((p) => p.alive && p.hp === 100));
  assert.deepEqual([match.score, match.fights], [[0, 0], [0, 0]]);
});

test('a dummy that was pushed away walks back, and one that has fallen comes back', () => {
  const play = open(), { match } = play, [, stands, moves, shoots] = match.players, home = match.spot(1);
  stands.pos = v3(4, 0, 4);
  shoots.pos = v3(30, -6, 0);
  const x = moves.pos.x;
  run(play, 0.5);
  assert.ok(Math.abs(moves.pos.x - x) > 0.5, 'one of them moves');
  assert.ok(Math.abs(shoots.pos.x - match.spot(3).x) < 0.3);
  run(play, 4);
  assert.ok(Math.hypot(stands.pos.x - home.x, stands.pos.y - home.y, stands.pos.z - home.z) < 0.3, JSON.stringify(stands.pos));
});

// It ran against the step below the dummy that shoots.
test('dummies come back from anywhere', () => {
  for (const id of [1, 2, 3]) for (const [x, z] of [[11, -2.5], [12, -1.5], [10.2, -3.5], [16, 0], [-16, 13], [13, 13], [0, 13], [-15, -11]]) {
    const play = open(), { match } = play, p = match.players[id];
    p.pos = v3(x, 0, z);
    run(play, 9);
    const at = match.spot(id);
    assert.ok(Math.hypot(p.pos.x - at.x, p.pos.y - at.y, p.pos.z - at.z) < 1.2, `${id} from ${x} ${z}: ${JSON.stringify(p.pos)}`);
  }
});

test('one dummy shoots so that a block can be tried, but not while cards are chosen', () => {
  const play = open();
  assert.ok(!run(play, 5).some((e) => e.type === 'shoot'));
  play.quiet = false;
  const hits = run(play, 6).filter((e) => e.type === 'hit' && e.id === 0 && e.by === 3);
  assert.ok(hits.length >= 3 && hits.every((e) => e.type === 'hit' && e.damage === 10));
  const blocked = Array.from({ length: 1200 }, () => play.step(() => ({ ...still, block: play.match.bullets.some((b) => b.owner === 3 && b.pos.z > 5) }))).flat();
  assert.ok(blocked.some((e) => e.type === 'reflect' && e.id === 0));
});

test('any 30 cards, also those that never meet in a match, break nothing', () => {
  const r = makeRng(5), any = <T>(list: T[]): T => list[Math.floor(r() * list.length)], used = new Set<CardId>();
  for (let n = 0; n < 40; n++) {
    const play = new RangePlay(n), { match } = play, [me] = match.players;
    while (me.cards.length < 30) { const id = any(RANGE_CARDS); if (play.take(id)) used.add(id); }
    for (let i = 0; i < 400; i++) {
      if (i % 80 === 79) { play.drop(any(me.cards)); play.take(any(RANGE_CARDS)); }
      play.step(() => ({ moveX: r() * 2 - 1, moveZ: r() * 2 - 1, aim: v3(r() * 20 - 10, r() * 3, r() * 20 - 14), fire: r() < 0.7, jump: r() < 0.05, block: r() < 0.02, reload: r() < 0.01 }));
      for (const p of match.players) assert.ok([p.pos.x, p.pos.y, p.pos.z, p.hp, p.ammo].every(Number.isFinite) && p.hp <= p.stats.maxHp, me.cards.join());
      assert.ok(Number.isFinite(play.perSecond) && match.phase === 'fight');
    }
  }
  assert.equal(used.size, RANGE_CARDS.length);
  assert.ok(!RANGE_CARDS.some((id) => ['box', 'copy'].includes(CARDS[id].family)));
});
