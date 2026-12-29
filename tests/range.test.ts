import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS } from '../src/sim/arenas.ts';
import { CARDS } from '../src/sim/cards.ts';
import type { CardId } from '../src/sim/cards.ts';
import { DT } from '../src/sim/config.ts';
import { makeRng, v3 } from '../src/sim/math.ts';
import type { Cmd, GameEvent } from '../src/sim/match.ts';
import { RANGE, RANGE_CARDS, RangePlay } from '../src/sim/range.ts';

const still: Cmd = { moveX: 0, moveZ: 0, aim: v3(0, 1.5, 0), fire: false, jump: false, block: false, reload: false };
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
  const strong = open(['one', 'glass', 'glass']), [hit] = run(strong, 0.5, { fire: true }).filter((e) => e.type === 'hit');
  assert.ok(hit.damage > 300);
  assert.equal(strong.perSecond, hit.damage / 3);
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

test('a dummy is back 1.5 seconds after it was knocked out, at its place and with full health', () => {
  const play = open(['one', 'glass']), { match } = play, d = match.players[1];
  while (d.alive && match.clock < 200) run(play, DT, { fire: true });
  assert.ok(!d.alive, 'nothing was knocked out');
  run(play, 1.4);
  assert.ok(!d.alive);
  run(play, 0.2);
  assert.ok(d.alive && d.hp === 100 && Math.hypot(d.pos.x - match.homes[1].x, d.pos.z - match.homes[1].z) < 0.1);
});

test('nothing ends when all dummies are out at once, or the player', () => {
  const play = open(), { match } = play, [me, ...dummies] = match.players;
  for (const d of dummies) match.hurt(d, 500, v3(), me);
  const events = run(play, 0.1);
  assert.ok(dummies.every((d) => !d.alive) && match.phase === 'fight' && !events.some((e) => e.type === 'fightOver'));
  match.hurt(me, 500, v3(), dummies[0]);
  assert.ok(!me.alive);
  run(play, DT);
  assert.ok(me.alive && me.hp === 100);
  run(play, 1.6);
  assert.ok(dummies.every((d) => d.alive));
  assert.deepEqual([match.score, match.fights], [[0, 0], [0, 0]]);
});

test('a dummy that was pushed away walks back, and one that has fallen comes back', () => {
  const play = open(), { match } = play, [, stands, moves, shoots] = match.players, home = match.homes[1];
  stands.pos = v3(4, 0, 4);
  shoots.pos = v3(30, -6, 0);
  const x = moves.pos.x;
  run(play, 0.5);
  assert.ok(Math.abs(moves.pos.x - x) > 0.5, 'one of them moves');
  run(play, 4);
  assert.ok(Math.hypot(stands.pos.x - home.x, stands.pos.y - home.y, stands.pos.z - home.z) < 0.3, JSON.stringify(stands.pos));
  assert.ok(shoots.alive && Math.abs(shoots.pos.x - match.homes[3].x) < 0.3);
});

test('one dummy shoots so that a block can be tried, but not while cards are chosen', () => {
  const play = open();
  assert.ok(!run(play, 5).some((e) => e.type === 'shoot'));
  play.quiet = false;
  assert.ok(run(play, 4).some((e) => e.type === 'hit' && e.id === 0 && e.by === 3));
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
