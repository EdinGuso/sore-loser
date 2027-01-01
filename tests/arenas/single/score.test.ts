// Big Numbers: the arena is the score at the start of the fight, on every screen the same, and only its last digits.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, layoutOf, scoreOf } from '../../../src/sim/arenas/arenas.ts';
import type { Box } from '../../../src/sim/math.ts';
import { Match } from '../../../src/sim/match/match.ts';
import { Paths } from '../../../src/sim/bots/paths.ts';
import { cleanRules } from '../../../src/sim/rules.ts';
import { idleCmd } from '../../../src/sim/online/sync.ts';
import type { StateMsg } from '../../../src/sim/online/sync.ts';
import { linesOf } from '../../../src/view/arenas/lines.ts';
import { partsOf } from '../../../src/view/arenas/props/props.ts';
import { sent } from '../../helpers/online.ts';

const NUMBERS = ARENAS.find((a) => a.name === 'Big Numbers')!;
const of = (score: number[]) => layoutOf(NUMBERS, 2, score);

test('all hundred scores have a way between the places of both teams, and only the last digit counts', () => {
  for (let a = 0; a < 10; a++) for (let b = 0; b < 10; b++) {
    const arena = scoreOf(NUMBERS, a, b), paths = new Paths(arena, 1);
    for (const at of arena.spawns[0]) for (const to of arena.spawns[1]) assert.ok(paths.next(at, to), `${a}:${b} from ${Object.values(at)} to ${Object.values(to)}`);
    assert.ok(arena.boxes.length <= 50);
  }
  assert.equal(of([10, 12]), of([0, 2]));
  assert.equal(of([4, 7]), of([4, 7]), 'not the same object');
  assert.notDeepEqual(of([4, 7]).boxes, of([7, 4]).boxes);
});

test('a won round changes the arena only with the next fight, and a guest always stands in the same one', () => {
  const rules = cleanRules({ arenas: ['Big Numbers'], teams: [0, 1, 0, 1], rounds: 12, fights: 2, startCards: 1 }), m = new Match(rules, 3), guest = new Match(rules, 4), seen = new Set<string>();
  const step = (): void => {
    if (m.phase === 'pick') m.picks.forEach((p) => m.pick(p.id, 0)); else m.step(m.players.map(idleCmd));
    guest.load(sent<StateMsg>({ t: 'st', g: 1, n: 1, ack: 0, s: m.save(), e: [] }).s);
    assert.equal(guest.arena, m.arena, `${m.phase} at ${m.score}`);
    seen.add(m.phase);
  };
  for (const [winner, before, after] of [[0, [0, 0], [0, 0]], [0, [0, 0], [1, 0]], [1, [1, 0], [1, 0]], [1, [1, 0], [1, 1]]] as const) {
    while (m.phase !== 'fight') { step(); if (m.phase !== 'pick' && m.phase !== 'reveal') assert.equal(m.arena, of([...before])); }
    for (const p of m.players) if (p.team !== winner) Object.assign(p, { alive: false, hp: 0 });
    const { fight } = m;
    step();
    assert.equal(m.phase, 'fightOver');
    while (m.fight === fight) { assert.equal(m.arena, of([...before]), `it changed in ${m.phase}`); step(); }
    assert.equal(m.arena, of([...after]));
  }
  assert.deepEqual([...seen].sort(), ['countdown', 'fight', 'fightOver', 'intro', 'pick', 'reveal']);
});

test('the own number is green on every screen, as the introduction says', () => {
  const paint = (b: Box, team: number): string => partsOf(b, team)[0].color, { boxes } = of([2, 1]), first = boxes.find((b) => b.skin === 'first')!, second = boxes.find((b) => b.skin === 'second')!;
  assert.equal(paint(first, 0), paint(second, 1));
  assert.equal(paint(second, 0), paint(first, 1));
  assert.notEqual(paint(first, 0), paint(second, 0));
  assert.ok(linesOf(of([2, 1])).some(([, text]) => text === 'Your score is green, theirs is pink'));
});
