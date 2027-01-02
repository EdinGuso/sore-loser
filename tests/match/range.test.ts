import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS } from '../../src/sim/arenas/arenas.ts';
import { CARDS } from '../../src/sim/cards/cards.ts';
import type { CardId } from '../../src/sim/cards/cards.ts';
import { makeOffer, misfit, whyNot } from '../../src/sim/cards/offer.ts';
import { DT, POWER } from '../../src/sim/config.ts';
import { makeRng, v3 } from '../../src/sim/math.ts';
import type { Cmd, GameEvent } from '../../src/sim/match/match.ts';
import { FAR_ONE, FAR_SHOT, MAT, RANGE, RANGE_CARDS, RangePlay } from '../../src/sim/match/range.ts';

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

test('a card fits as long as it does something, and otherwise says why not', () => {
  const play = open(['moon']);
  assert.ok(!play.take('moon'));
  for (const id of ['one', 'rapid', 'mag', 'last', 'cheque'] as CardId[]) assert.ok(play.take(id), id);
  // Takes this card until it is refused.
  const until = (id: CardId): [taken: number, why: string | null] => { const p = open(); while (p.take(id)) assert.ok(p.cards.length < 50, id); return [p.cards.length, p.whyNot(id)]; };
  assert.deepEqual(until('swap'), [1, 'have']);
  assert.deepEqual(until('sniper'), [3, 'free']); // the magazine cannot get smaller
  assert.deepEqual(until('rapid.e'), [4, 'little']);
  const [pellets, why] = until('buck.e');
  assert.ok(pellets > 1 && why === 'room', `${pellets} ${why}`);
});

test('the grey cards are those that a match never offers with these cards, and taking one off makes room again', () => {
  for (const own of [['swap', 'sniper', 'sniper', 'sniper'], ['one', 'echo', 'rapid.e', 'rapid.e', 'rapid.e', 'rapid.e']] as CardId[][]) {
    const play = open(own), rng = makeRng(3), offered = new Set(Array.from({ length: 500 }, () => makeOffer(rng, own, [], 3, 0, 3).offer).flat());
    assert.deepEqual(RANGE_CARDS.filter((id) => !play.whyNot(id)), RANGE_CARDS.filter((id) => offered.has(id)), own.join());
  }
  const play = open(['sniper', 'sniper', 'sniper', 'big']);
  play.drop('sniper');
  assert.deepEqual(play.cards, ['sniper', 'sniper', 'big']);
  assert.ok(play.take('sniper'));
});

test('cards that no match could give together are found, in whatever order they were taken', () => {
  const play = open([...Array<CardId>(3).fill('sniper'), ...Array<CardId>(8).fill('orbs')]);
  assert.equal(play.misfit, null);
  play.drop('sniper');
  assert.deepEqual(play.misfit, { id: 'orbs', why: 'free' }); // the eighth would not have been offered without the third Straight Answer
  play.drop('orbs');
  assert.equal(play.misfit, null);
  // The third Quick Guard would be grey now, but it may have come before Do Not Disturb.
  const quick: CardId[] = ['shove', 'guard.r', 'guard.r', 'guard.r'];
  assert.equal(whyNot(quick.slice(0, 3), 'guard.r'), 'little');
  assert.equal(misfit(quick), null);
  // Cards of a Mystery Box and a copied one come one after the other too.
  assert.equal(misfit(['copy', 'box', 'mag', 'vampire', ...quick]), null);
  assert.deepEqual(misfit(['swap', 'box', 'big', 'swap']), { id: 'swap', why: 'have' });
});

test('random cards taken one after the other are never called impossible', () => {
  const r = makeRng(9);
  for (let n = 0; n < 300; n++) {
    const own: CardId[] = [], few = Array.from({ length: n % 2 ? 4 : 30 }, () => RANGE_CARDS[Math.floor(r() * RANGE_CARDS.length)]);
    for (let i = 0; i < 15; i++) { const id = few[Math.floor(r() * few.length)]; if (!whyNot(own, id)) own.push(id); }
    assert.equal(misfit([...own].sort(() => r() - 0.5)), null, own.join());
  }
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
  const alone = open(['moon']);
  run(alone, 6);
  assert.ok(alone.perSecond > 0);
  // The dummy gets a new piano after each knock-out.
  const events = run(open(['piano']), 8, { fire: true }), sent = events.filter((e) => e.type === 'effect' && e.card === 'piano' && e.to.y < e.pos.y);
  assert.ok(sent.length > 1, `${sent.length} pianos`);
  assert.ok(events.some((e) => e.type === 'hit' && Math.abs(e.damage - 25 * POWER.pianoDamage) < 1e-6), 'none has hit');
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

test('whoever is knocked out lies there for a second, and it costs nothing', () => {
  const play = open(['change', 'wrap', 'vacuum']), { match } = play, [me, , , shoots] = match.players;
  Object.assign(me.fx, { kept: 3, keep: 20, vacs: 4, wrap: 0, burn: 50, burnT: 3, burnBy: 4 });
  me.ammo = 1;
  me.pos = v3(5, 0, 5);
  match.hurt(me, 500, v3(), shoots);
  for (let i = 0; i < 59; i++) { play.step(() => ({ ...still, moveX: 1, jump: true })); assert.ok(!me.alive, `back after ${i + 1} steps`); }
  assert.deepEqual([me.pos.x, me.pos.z], [5, 5], 'it does not lie still');
  play.step(() => still);
  const { kept, keep, vacs, wrap, burn } = me.fx;
  assert.deepEqual([me.alive, me.hp, me.ammo, me.cards.length, kept, keep, vacs, wrap, burn], [true, me.stats.maxHp, me.stats.ammo, 3, 3, 20, 4, me.stats.wrap, 0]);
  assert.ok(Math.hypot(me.pos.x - match.spot(0).x, me.pos.z - match.spot(0).z) < 0.01, JSON.stringify(me.pos));
});

test('a fall is one knock-out, and ends at the start', () => {
  const play = open(), { match } = play, [me] = match.players;
  Object.assign(me, { pos: v3(30, -6, 0), hp: 1 });
  const downs = run(play, 4).filter((e) => e.type === 'death' && e.id === 0);
  assert.equal(downs.length, 1);
  assert.ok(me.alive && Math.hypot(me.pos.x - match.spot(0).x, me.pos.z - match.spot(0).z) < 0.01, JSON.stringify(me.pos));
});

test('a card taken while lying there brings the player back at once, at the start', () => {
  for (const change of [(play: RangePlay) => play.take('big'), (play: RangePlay) => play.drop('tank')]) {
    const play = open(['tank']), { match } = play, [me, , , shoots] = match.players;
    me.pos = v3(5, 0, 5);
    match.hurt(me, 500, v3(), shoots);
    run(play, 0.2);
    assert.ok(!me.alive, 'nobody lies there');
    change(play);
    assert.ok(me.alive && me.hp === me.stats.maxHp);
    assert.deepEqual(me.pos, match.spot(0));
    me.pos = v3(5, 0, 5);
    run(play, 2);
    assert.ok(Math.hypot(me.pos.x - 5, me.pos.z - 5) < 0.1, 'the second went on and ended at the start');
  }
});

// Boom at the own feet with the button held: with these cards it knocked out 30 times a second.
test('after a knock-out the gun rests until the button was let go', () => {
  const play = open(), { match } = play, [me] = match.players;
  match.deal(['boom', 'glass', 'glass', 'glass', 'glass']);
  const own = (type: 'shoot' | 'death', seconds: number, fire: boolean): number => run(play, seconds, { aim: v3(0, 0, 9.9), fire }).filter((e) => e.type === type && e.id === 0).length;
  assert.equal(own('death', 5, true), 1);
  assert.ok(me.alive, 'nobody came back');
  own('shoot', DT, false);
  assert.equal(own('death', 0.1, true), 1, 'let go and pressed again, it shoots');
  // Let go and pressed again while lying there is still held at the moment of coming back.
  own('shoot', 0.1, false);
  assert.ok(!me.alive);
  assert.equal(own('shoot', 3, true), 0);
  // Whoever does not hold it then shoots with the next click.
  own('shoot', DT, false);
  assert.equal(own('death', 0.1, true), 1);
  own('shoot', 1, false);
  assert.ok(me.alive);
  assert.equal(own('shoot', DT, true), 1);
});

test('nothing ends when all are knocked out at once', () => {
  const play = open(), { match } = play;
  for (const p of match.players) match.hurt(p, 500, v3(), match.players[p.id ? 0 : 3]);
  const events = run(play, 0.1);
  assert.equal(events.filter((e) => e.type === 'death').length, 5);
  assert.ok(match.players.every((p) => p.alive === !!p.id), 'dummies are never away');
  events.push(...run(play, 1));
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
  for (const id of [1, 2, 3, FAR_ONE]) for (const [x, z] of [[11, -2.5], [12, -1.5], [10.2, -3.5], [16, 0], [-16, 13], [13, 13], [0, 13], [-15, -11]]) {
    const play = open(), { match } = play, p = match.players[id];
    p.pos = v3(x, 0, z);
    run(play, 9);
    const at = match.spot(id);
    assert.ok(Math.hypot(p.pos.x - at.x, p.pos.y - at.y, p.pos.z - at.z) < 1.2, `${id} from ${x} ${z}: ${JSON.stringify(p.pos)}`);
  }
});

/** Puts the player there, standing. */
const go = (play: RangePlay, x: number, z: number): void => { Object.assign(play.match.players[0], { pos: v3(x, 0, z), prev: v3(x, 0, z), vel: v3(), grounded: true }); };
const shots = (events: GameEvent[]): number => events.filter((e) => e.type === 'shoot' && e.id === 3).length;

test('one dummy shoots, but only at somebody on the mat, and not while cards are chosen', () => {
  const play = new RangePlay(1), { match } = play;
  assert.equal(shots(run(play, 6)), 0, 'it shoots at the start');
  go(play, MAT.x + MAT.w / 2 + 0.1, MAT.z);
  assert.equal(shots(run(play, 6)), 0, 'it shoots beside the mat');
  go(play, MAT.x, MAT.z);
  assert.equal(shots(run(play, 0.9)), 0, 'nobody is ready so soon');
  assert.equal(shots(run(play, 0.2)), 1);
  const hits = run(play, 20).filter((e) => e.type === 'hit' && e.id === 0 && e.by === 3);
  assert.ok(hits.length === 10 && hits.every((e) => e.type === 'hit' && e.damage === 10), `${hits.length} hits`);
  assert.ok(!match.onMat, 'a knock-out brings the player back to the start, away from the shots');
  go(play, MAT.x, MAT.z);
  play.quiet = true;
  assert.equal(shots(run(play, 5)), 0, 'it shoots while cards are chosen');
  play.quiet = false;
  assert.equal(shots(run(play, 0.9)), 0);
  assert.equal(shots(run(play, 0.2)), 1);
  go(play, 0, 10);
  assert.equal(shots(run(play, 5)), 0, 'it goes on without anybody on the mat');
  assert.ok(!match.onMat);
});

test('the dummy does not shoot at somebody who lies on the mat', () => {
  const play = new RangePlay(1), { match } = play, [me, , , shoots] = match.players;
  go(play, MAT.x, MAT.z);
  assert.equal(shots(run(play, 1.1)), 1, 'it does not shoot at all');
  run(play, 1);
  go(play, MAT.x, MAT.z);
  match.hurt(me, 500, v3(), shoots);
  assert.equal(shots(run(play, 0.95)), 0);
  assert.ok(!match.onMat && !me.alive);
});

test('the first shot on the mat always comes after a second, whenever one left it before', () => {
  for (let before = 0.2; before < 12; before += 0.7) {
    const play = new RangePlay(1);
    go(play, MAT.x, MAT.z);
    run(play, before);
    go(play, 0, 10);
    run(play, 0.02);
    go(play, MAT.x, MAT.z);
    assert.deepEqual([shots(run(play, 0.9)), shots(run(play, 0.2))], [0, 1], `after ${before} s`);
  }
});

test('on the mat a block catches the shots, and they come from the front', () => {
  const play = new RangePlay(1), { match } = play;
  go(play, MAT.x, MAT.z);
  const events = Array.from({ length: 1200 }, () => play.step(() => ({ ...still, block: match.bullets.some((b) => b.owner === 3 && b.pos.z > 0) }))).flat();
  assert.ok(events.some((e) => e.type === 'reflect' && e.id === 0));
});

test('the mat lies free, away from the start and from the way to the dummy that shoots', () => {
  const { match } = open(), from = match.spot(3), start = match.spot(0), far = Math.hypot(from.x - MAT.x, from.z - MAT.z), r = MAT.w / 2;
  assert.ok(far > 7 && far < 9, `${far} m`);
  assert.ok(Math.hypot(start.x - MAT.x, start.z - MAT.z) > r + 3);
  assert.ok(Math.abs((from.x - start.x) * (MAT.z - start.z) - (from.z - start.z) * (MAT.x - start.x)) / Math.hypot(from.x - start.x, from.z - start.z) > r);
  assert.ok(!RANGE.boxes.some((b) => b.max.y > 0 && b.min.x < MAT.x + r && b.max.x > MAT.x - r && b.min.z < MAT.z + r && b.max.z > MAT.z - r));
});

// The places of a team are turned by one. In another order, another dummy would walk, shoot or stand where the crosshair is at the start.
test('the first dummy stands, the second moves, the third shoots, and the last one is far away', () => {
  const play = new RangePlay(1), { match } = play, far = (id: number): number => Math.hypot(match.players[id].pos.x, match.players[id].pos.z - 10);
  const at = match.players.map((p) => [p.pos.x, p.pos.y, p.pos.z]);
  assert.deepEqual([at[1], at[3]], [[0.95, 0, 0], [8, 0.5, -2.5]]);
  assert.equal(match.players.length, FAR_ONE + 1);
  assert.ok(far(FAR_ONE) > 22 && far(FAR_ONE) < 23 && [1, 2, 3].every((id) => far(id) < 16));
  run(play, 1);
  assert.deepEqual(match.players.map((p, id) => Math.hypot(p.pos.x - at[id][0], p.pos.z - at[id][2]) > 0.5), [false, false, true, false, false]);
});

/** Shoots at this height of the far dummy from this distance, and gives how far the bullets flew that hit it, and all others that were hit. */
const atFar = (metres: number, height: number, cmd: Partial<Cmd> = {}): { flown: number[]; others: number } => {
  const play = open(), { match } = play, { x, z } = match.players[FAR_ONE].pos, l = Math.hypot(x, 10 - z), flown: number[] = [];
  let others = 0;
  Object.assign(match.players[0], { pos: v3(x - (x / l) * metres, 0, z + ((10 - z) / l) * metres), grounded: true });
  for (let i = 0; i < 180; i++) for (const e of play.step(() => ({ ...still, aim: v3(x, height, z), fire: i < 90, ...cmd }))) if (e.type === 'hit') { if (e.id === FAR_ONE) flown.push(match.flown); else others++; }
  return { flown, others };
};

test('the far dummy is only hit by whoever aims higher, and a hit tells from how far away it came', () => {
  const start = Math.hypot(5, 21.8);
  assert.deepEqual([atFar(start, 0.75), atFar(20, 0.75)], [{ flown: [], others: 0 }, { flown: [], others: 0 }], 'aiming at its middle is enough');
  for (const metres of [19.7, 20, start]) { // from 19.7 m on, the training says to aim higher
    const { flown, others } = atFar(metres, 1.7);
    assert.ok(flown.length >= 5 && !others && flown.every((f) => f >= FAR_SHOT), `${metres} m: ${flown} and ${others} others`);
  }
  const near = atFar(18, 1.5).flown;
  assert.ok(near.length >= 5 && near.every((f) => f < FAR_SHOT), `${near}`);
  // Whoever shoots and runs on has still aimed from afar: the first bullet counts, those from nearer do not.
  const runs = atFar(start, 1.7, { moveZ: -1 }).flown;
  assert.ok(runs[0] >= FAR_SHOT && runs.at(-1)! < FAR_SHOT, `${runs}`);
});

// Added up, 3 x Boom, Scatterbrain and 3 x Rubber Rounds showed a third more against the near dummy than without the far one.
test('the far dummy changes no number of a gun at the others, and has its own', () => {
  const play = open(['boom', 'boom', 'boom', 'buck', 'bounce', 'bounce', 'bounce']), last: [number, number, boolean][] = [];
  let both = 0;
  for (let i = 0; i < 900; i++) {
    for (const e of play.step(() => ({ ...still, fire: true }))) if (e.type === 'hit' && e.by === 0 && e.id) last.push([play.match.clock, e.damage, e.id === FAR_ONE]);
    const sum = (far: boolean): number => last.reduce((s, [at, damage, f]) => (f === far && (play.match.clock - at) * DT < 3 ? s + damage : s), 0) / 3;
    if (sum(true) && sum(false)) both++;
    assert.ok(Math.abs(play.perSecond - Math.max(sum(true), sum(false))) < 1e-6);
  }
  assert.ok(both > 100, 'the far one was never hit by the way');
  const only = open(), { pos } = only.match.players[FAR_ONE], hits = run(only, 1.5, { aim: v3(pos.x, 1.7, pos.z), fire: true }).filter((e) => e.type === 'hit');
  assert.ok(hits.length >= 3 && Math.abs(only.perSecond - hits.length * 25 / 3) < 1e-9);
});

test('the lift pad lies free, throws whoever steps on it, and leads to the highest block', () => {
  const [pad] = RANGE.pads!, { match } = open(), clear = pad.w / 2 + 1;
  assert.ok(!RANGE.boxes.some((b) => b.max.y > 0 && b.min.x < pad.x + clear && b.max.x > pad.x - clear && b.min.z < pad.z + clear && b.max.z > pad.z - clear));
  assert.ok(Math.hypot(pad.x - MAT.x, pad.z - MAT.z) > 5);
  for (let i = 0; i < 300; i++, match.clock++) for (const id of [1, 2, 3, FAR_ONE]) assert.ok(Math.hypot(match.spot(id).x - pad.x, match.spot(id).z - pad.z) > clear + 1, `${id} is thrown`);
  // Walks there from the start, and then to the block without a second jump.
  const play = open(), [me] = play.match.players, top = RANGE.boxes.find((b) => b.max.y === 3.4)!;
  const to = (x: number, z: number): GameEvent[] => { const far = Math.hypot(x - me.pos.x, z - me.pos.z) || 1; return play.step(() => ({ ...still, moveX: (x - me.pos.x) / Math.max(1, far), moveZ: (z - me.pos.z) / Math.max(1, far) })); };
  let thrown = false;
  for (let i = 0; i < 240 && !thrown; i++) thrown = to(pad.x, pad.z).some((e) => e.type === 'pad' && e.id === 0);
  assert.ok(thrown, 'the pad did nothing');
  for (let i = 0; i < 90; i++) to((top.min.x + top.max.x) / 2, (top.min.z + top.max.z) / 2);
  assert.ok(me.grounded && me.pos.y === top.max.y, JSON.stringify(me.pos));
});

// A flight takes more than a second, and newcomers hold W all the way. With the pad 8.5 m from the left edge, most of them ended below it.
test('whoever runs to the lift pad and keeps running comes down on the place', () => {
  const [pad] = RANGE.pads!;
  /** Runs there from x and z without letting go, jumps so many steps after the throw, and gives the height of the landing. */
  const lands = (x: number, z: number, jump = 0): number => {
    const play = open(), [me] = play.match.players, far = Math.hypot(pad.x - x, pad.z - z), ahead = { ...still, moveX: (pad.x - x) / far, moveZ: (pad.z - z) / far };
    let flown = -1;
    go(play, x, z);
    for (let i = 0; i < 600; i++) {
      if (flown >= 0) flown++;
      if (play.step(() => ({ ...ahead, jump: !!jump && flown === jump })).some((e) => e.type === 'pad' && e.id === 0)) flown = 0;
      if (flown > 0 && (me.grounded || me.pos.y < -1)) return me.pos.y;
    }
    return assert.fail(`nobody was thrown from ${x} ${z}`);
  };
  const { x, z } = open().match.spot(0), below: string[] = [];
  for (let dx = -4; dx <= 10; dx += 2) for (let at = 6; at <= 12; at += 2) if (lands(x + dx, at) < 0) below.push(`${x + dx} ${at}`);
  assert.deepEqual(below, [], 'from the front');
  for (const jump of [20, 36]) assert.ok(lands(x, z, jump) >= 0, `with a second jump after ${jump} steps`);
});

test('any 30 cards, also those that never meet in a match, break nothing', () => {
  const r = makeRng(5), any = <T>(list: T[]): T => list[Math.floor(r() * list.length)], used = new Set<CardId>();
  for (let n = 0; n < 40; n++) {
    const play = new RangePlay(n), { match } = play, [me] = match.players;
    const add = (): void => { const id = any(RANGE_CARDS); if (play.whyNot(id) !== 'have') { match.deal([...me.cards, id]); used.add(id); } };
    while (me.cards.length < 30) add();
    for (let i = 0; i < 400; i++) {
      if (i % 80 === 79) { play.drop(any(me.cards)); add(); }
      play.step(() => ({ moveX: r() * 2 - 1, moveZ: r() * 2 - 1, aim: v3(r() * 20 - 10, r() * 3, r() * 20 - 14), fire: r() < 0.7, jump: r() < 0.05, block: r() < 0.02, reload: r() < 0.01 }));
      for (const p of match.players) assert.ok([p.pos.x, p.pos.y, p.pos.z, p.hp, p.ammo].every(Number.isFinite) && p.hp <= p.stats.maxHp, me.cards.join());
      assert.ok(Number.isFinite(play.perSecond) && match.phase === 'fight');
    }
  }
  assert.equal(used.size, RANGE_CARDS.length);
  assert.ok(!RANGE_CARDS.some((id) => ['box', 'copy'].includes(CARDS[id].family)));
});
