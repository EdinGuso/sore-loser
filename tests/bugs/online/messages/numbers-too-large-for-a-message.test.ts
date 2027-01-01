// Bug (2026-12-29): without limits, the bonuses for one shot multiplied to more than a message can hold. The guest then refused every
// state with that bullet and stood still. Even larger ones pushed a player away with an infinite speed, and the place was no number any more.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CardId } from '../../../../src/sim/cards/cards.ts';
import { v3 } from '../../../../src/sim/math.ts';
import { idleCmd } from '../../../../src/sim/online/sync.ts';
import { online, sent } from '../../../helpers/online.ts';
import '../../../helpers/no-intro.ts';

const many = (...cards: [CardId, number][]): CardId[] => cards.flatMap(([id, n]) => Array<CardId>(n).fill(id));

/** Player 0 fires the last bullet of a magazine at player 1 from near. Returns the host after the hit. */
function lastBullet(cards: CardId[]): { damage: number; hit: boolean } {
  const { host, guest } = online(0), start = host.save();
  start.players[0].cards = cards;
  host.load({ ...start, phase: 'reveal', phaseT: 99 });
  while (host.phase !== 'fight') host.step(host.players.map(idleCmd));
  const [p, q] = host.players;
  Object.assign(p, { pos: v3(-3, 20, 0), vel: v3(), ammo: 1, hp: 1 });
  Object.assign(q, { pos: v3(3, 20, 0), vel: v3(), hp: 1e6 });
  host.events = [];
  let damage = 0, hit = false;
  for (let i = 0; i < 30 && !hit; i++) {
    host.step([{ ...idleCmd(), aim: v3(3, 21, 0), fire: !i }, idleCmd()]);
    damage ||= host.bullets[0]?.damage ?? 0;
    hit = host.events.some((e) => e.type === 'hit' && e.id === 1);
    guest.load(sent({ t: 'st', g: 1, n: 1, ack: 0, s: host.save(), e: [] }).s); // throws for a number that is none
    for (const { pos, vel } of host.players) assert.ok([pos.x, pos.y, pos.z, vel.x, vel.y, vel.z].every(Number.isFinite), `${JSON.stringify({ pos, vel })}`);
  }
  return { damage, hit };
}

test('a guest still gets the state when somebody has collected cards for the last bullet only', () => {
  const { damage, hit } = lastBullet(many(['glass', 30], ['mag.r', 12], ['last', 25]));
  assert.ok(hit && damage > 1e15, `${damage}`);
});

test('the largest pile of cards does not push anybody out of the world', () => {
  const { damage, hit } = lastBullet(many(['glass', 100], ['mag.r', 100], ['last', 200], ['knock', 50], ['mood', 25], ['early', 25]));
  assert.ok(hit && damage > 1e15, `${damage}`);
});
