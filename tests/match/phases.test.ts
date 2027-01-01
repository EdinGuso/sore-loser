// What comes between the fights: the arena is introduced, and everybody sees the cards that were taken.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DT, ROUND } from '../../src/sim/config.ts';
import { v3 } from '../../src/sim/math.ts';
import { Match } from '../../src/sim/match/match.ts';
import type { Cmd, Phase } from '../../src/sim/match/match.ts';
import { menuPlay } from '../../src/sim/match/play.ts';
import { cleanRules, teamsOf } from '../../src/sim/rules.ts';
import type { Rules } from '../../src/sim/rules.ts';
import { idleCmd } from '../../src/sim/online/sync.ts';
import { online } from '../helpers/online.ts';

const match = (rules: Partial<Rules> = {}): Match => new Match(cleanRules({ pickTime: 0, ...rules }), 3);
const busy: Cmd = { moveX: 1, moveZ: 0, aim: v3(0, 1, 0), fire: true, jump: true, block: true, reload: true };
/** Runs until the phase is over and says how long it took. */
function pass(m: Match, cmd = idleCmd()): number {
  const { phase } = m;
  let t = 0;
  for (; m.phase === phase && t < 60; t += DT) m.step(m.players.map(() => cmd));
  return t;
}
const near = (a: number, b: number, what: string): void => assert.ok(Math.abs(a - b) < 0.05, `${what}: ${a}, not ${b}`);
/** Ends the fight at once. */
function lose(m: Match, team: number): void {
  while (m.phase !== 'fight') pass(m);
  for (const p of m.players) if (p.team === team) p.hp = p.pos.y = -99;
  for (const p of m.players) if (p.team === team) p.alive = false;
  pass(m);
}

test('every fight begins with its arena, and nobody can do anything meanwhile', () => {
  const m = match(), seen: Phase[] = [];
  for (let i = 0; i < 3; i++) {
    const before = JSON.stringify(m.players);
    assert.equal(m.phase, 'intro', `fight ${m.fight}`);
    near(pass(m, busy), ROUND.intro, 'intro');
    assert.equal(JSON.stringify(m.players), before);
    assert.deepEqual([m.clock, m.bullets.length, m.phase], [0, 0, 'countdown']);
    near(pass(m), ROUND.countdown, 'countdown');
    seen.push(m.phase);
    lose(m, i % 2);
    pass(m);
  }
  assert.deepEqual(seen, ['fight', 'fight', 'fight']);
});

test('nothing is left to wait for from the fight before', () => {
  const m = match(), all = m.players, reach = (phase: Phase): void => { while (m.phase !== phase) pass(m); };
  reach('fight');
  for (const p of all) Object.assign(p, { blockCd: 99, blockT: 99, reloadT: 99, fireCd: 99, ammo: 0 });
  lose(m, 0);
  reach('countdown');
  for (const p of all) assert.deepEqual([p.blockCd, p.blockT, p.reloadT, p.fireCd, p.ammo], [0, 0, 0, 0, p.stats.ammo]);
});

test('host and guest show the arena at the same time', () => {
  const o = online(6);
  let most = 0;
  while (o.host.phase !== 'fight') {
    o.step(busy);
    if (o.host.phase === 'intro' && o.host.phaseT > 1 && o.guest.phase === 'intro') most = Math.max(most, Math.abs(o.host.phaseT - o.guest.phaseT));
  }
  assert.ok(most > 0 && most < 0.3, `${most} s apart`);
  for (let i = 0; i < 20; i++) o.step();
  assert.equal(o.guest.phase, 'fight');
});

test('the taken cards stay for a while, between two starting cards for a shorter one', () => {
  const m = match({ startCards: 2, fights: 1 }), take = (): void => m.picks.forEach((p) => assert.ok(m.pick(p.id, 0)));
  assert.equal(m.phase, 'pick', 'starting cards come before the arena');
  take();
  near(pass(m), ROUND.revealNext, 'more cards follow');
  take();
  near(pass(m), ROUND.reveal, 'the last starting card');
  assert.equal(m.phase, 'intro');
  lose(m, 1);
  pass(m);
  take();
  near(pass(m), ROUND.reveal, 'after a round');
  assert.equal(m.phase, 'intro');
});

test('the more cards there are to read, the longer they stay', () => {
  for (const [size, cards, more] of [[1, 2, 0], [2, 4, 1], [3, 6, 2], [4, 8, 2]]) {
    const m = match({ startCards: 1, teams: teamsOf(size, size) });
    assert.equal(m.picks.length, cards);
    m.picks.forEach((p) => m.pick(p.id, 0));
    near(pass(m), ROUND.reveal + more * ROUND.revealMore, `${cards} cards`);
  }
  const m = match({ fights: 1, teams: teamsOf(3, 3) });
  lose(m, 1);
  pass(m);
  m.picks.forEach((p) => m.pick(p.id, 0));
  near(pass(m), ROUND.reveal + ROUND.revealMore, 'three have lost');
});

test('behind the menu the fights go straight on', () => {
  const play = menuPlay(() => 5), seen = new Set<Phase>();
  let fights = 0;
  for (let i = 0; i < 120 / DT && fights < 3; i++) {
    if (play.match.phase === 'fight') for (const p of play.match.players) if (p.id === fights % 2) p.hp = 0.01;
    if (play.match.phase === 'pick') play.pick(0);
    for (const e of play.step(idleCmd)) if (e.type === 'fightStart') fights++;
    seen.add(play.match.phase);
  }
  assert.ok(fights >= 3 && seen.has('countdown') && seen.has('pick'), 'the test did not get that far');
  assert.ok(!seen.has('intro') && !seen.has('reveal'));
});
