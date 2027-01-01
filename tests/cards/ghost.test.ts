// The card Sore Loser: what a ghost can do, and how it comes back.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CardId } from '../../src/sim/cards/cards.ts';
import { DT, POWER } from '../../src/sim/config.ts';
import { centre, Match } from '../../src/sim/match/match.ts';
import { dist, v3 } from '../../src/sim/math.ts';
import { teamsOf } from '../../src/sim/rules.ts';
import type { Rules } from '../../src/sim/rules.ts';
import '../helpers/no-intro.ts';
import { wait, phase, fight, hit, still } from '../helpers/card-fight.ts';

/** Player 0 of this match is a ghost. */
function haunted(cards: CardId[][], rules: Partial<Rules> = {}): Match {
  const m = fight(cards, rules), [p] = m.players;
  Object.assign(p, { hp: 1, ammo: 0 });
  hit(m, 1);
  wait(m, 3);
  assert.ok(p.alive && p.fx.ghost > POWER.ghostTime - 0.1 && !p.hp && p.ammo === p.stats.ammo, 'no ghost');
  m.events = [];
  return m;
}

test('Sore Loser: a ghost cannot be hurt, and is gone for good after its time', () => {
  const m = haunted([['sore']]), [p] = m.players;
  hit(m, 1);
  wait(m, 5);
  assert.ok(p.alive && m.bullets.length === 1, 'a bullet did not go through the ghost');
  wait(m, Math.floor((POWER.ghostTime - 0.3) / DT));
  assert.deepEqual([m.phase, p.alive], ['fight', true]);
  wait(m, Math.ceil(0.4 / DT));
  assert.deepEqual([m.phase, m.winner, p.alive], ['fightOver', 1, false]);
});

test('Sore Loser: a ghost that knocks out the last enemy is back with a quarter of the health, and wins', () => {
  const m = haunted([['sore']]), [p, q] = m.players;
  q.hp = 1;
  hit(m);
  wait(m, 3);
  assert.deepEqual([p.alive, p.hp, p.fx.ghost, q.alive, phase(m), m.winner], [true, p.stats.maxHp * POWER.ghostBack, 0, false, 'fightOver', 0]);
  const back = m.events.filter((e) => e.type === 'effect' && e.card === 'sore');
  assert.ok(back.length === 1 && back[0].type === 'effect' && back[0].id === 0 && dist(back[0].pos, back[0].to) > 1, 'nobody sees it');
});

test('Sore Loser: back only once in a fight, only for an enemy, and in teams the fight goes on', () => {
  const m = haunted([['sore']], { teams: teamsOf(2, 2), friendlyFire: true }), [p, q] = m.players, mate = m.players.find((x) => x.id && x.team === p.team)!;
  mate.hp = q.hp = 1;
  m.hurt(mate, 5, v3(), p);
  wait(m);
  assert.ok(!mate.alive && p.fx.ghost > 0, 'back for a teammate');
  m.hurt(q, 5, v3(), p);
  assert.ok(p.fx.ghost > 0, 'before the end of the step');
  wait(m);
  assert.deepEqual([phase(m), p.fx.ghost, p.hp], ['fight', 0, 25]);
  m.hurt(p, 99, v3(), m.players.find((x) => x.alive && x.team !== p.team)!);
  wait(m);
  assert.deepEqual([p.alive, phase(m), m.winner], [false, 'fightOver', 1]);
});

test('Sore Loser: two ghosts, and whoever is knocked out by the first one can come back for it', () => {
  const m = haunted([['sore'], ['sore']]), [p, q] = m.players;
  q.hp = 1;
  hit(m);
  wait(m, 3);
  assert.deepEqual([p.hp, p.fx.ghost, q.hp, phase(m)], [25, 0, 0, 'fight']);
  assert.ok(q.fx.ghost > 0);
  hit(m, 1);
  wait(m, 3);
  assert.deepEqual([p.alive, q.hp, q.fx.ghost, phase(m), m.winner], [false, 25, 0, 'fightOver', 1]);
});

test('Sore Loser: what a ghost has left behind counts as long as it is a ghost, and its own blast does not end the way back', () => {
  for (const id of [0, 1]) { // the order of the players must not matter
    const m = fight([['sore', 'boom'], ['sore', 'boom']]), p = m.players[id], q = m.players[1 - id];
    q.fx.ghosted = 1;
    still(m, v3(0, 20, 0), v3(1.5, 20, 0));
    m.hurt(p, 999, v3(), q);
    const b = hit(m, id, { pos: centre(p), damage: 999 });
    m.bullets = [];
    m.explode(b, b.damage, null);
    assert.deepEqual([q.alive, p.fx.ghost > 0], [false, true]);
    wait(m);
    assert.deepEqual([p.hp, p.fx.ghost, phase(m), m.winner], [p.stats.maxHp * POWER.ghostBack, 0, 'fightOver', id]);
  }
  const m = haunted([['sore']]), [p, q] = m.players, b = hit(m);
  q.hp = 1;
  p.fx.ghost = DT / 2;
  b.pos.x = q.pos.x;
  wait(m);
  assert.deepEqual([p.alive, q.alive, m.winner], [false, false, null], 'the last bullet of a ghost that is gone only makes it a draw');
});

test('Sore Loser: an old burn does not follow the ghost, Power Nap keeps its health for later, and Victory Lap adds to it', () => {
  const m = fight([['sore', 'nap', 'lap'], ['spicy']]), [p, q] = m.players;
  still(m, v3(0, 0, 7), v3(10, 20, 0)); // on the ground, or nobody naps
  p.hp = 1;
  Object.assign(p.fx, { burn: 50, burnT: 1.5, burnBy: 2 });
  m.hurt(p, 5, v3(), q);
  assert.ok(p.fx.ghost > 0 && !p.fx.burn, 'it still burns');
  const { nap } = p.fx;
  assert.ok(nap > 0);
  wait(m, (POWER.napAfter + 1) / DT);
  assert.ok(p.fx.ghost > 0 && p.fx.still > POWER.napAfter + 0.5, 'it did not stand still as a ghost');
  assert.equal(p.fx.nap, nap);
  q.hp = 1;
  m.hurt(q, 5, v3(), p);
  assert.equal(p.hp, 25 + POWER.lapHeal);
});
