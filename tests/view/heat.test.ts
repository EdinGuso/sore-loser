import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Phase } from '../../src/sim/match/match.ts';
import { heatOf } from '../../src/view/match/heat.ts';

const heat = (rounds: number, score: number[], { fights = [0, 0], length = 2, phase = 'countdown' as Phase, phaseT = 0 } = {}): number =>
  heatOf({ rules: { rounds, fights: length }, score, fights, phase, phaseT, winner: null, roundWon: false });
/** The moment after a team has won the round. score: with this round. */
const won = (rounds: number, score: number[], winner: number): number =>
  heatOf({ rules: { rounds, fights: 2 }, score, fights: [0, 0], phase: 'fightOver', phaseT: 1, winner, roundWon: true });

/** Who wins the rounds of a match. */
const COURSES: Record<string, (i: number) => number> = { 'one side wins all': () => 0, 'by turns': (i) => i % 2, 'comes back from behind': (i) => Number(i > 2) };

for (const [name, winnerOf] of Object.entries(COURSES)) {
  test(`${name}: full only in the last quarter, and every round starts calmer than the one before ended`, () => {
    for (const rounds of [2, 3, 5, 10, 20, 30, 100]) {
      const score = [0, 0], starts: number[] = [], ends: number[] = [];
      assert.equal(heat(rounds, score), 0);
      while (Math.max(...score) < rounds) {
        const front = Math.max(...score), start = heat(rounds, score), at = `to ${rounds}, ${score.join(' : ')}`;
        let last = start;
        // The longest way through a round: 1 : 0, 1 : 1, and the last fight.
        for (const [fights, phaseT] of [[[0, 0], 0], [[0, 0], 5], [[0, 0], 60], [[1, 0], 5], [[1, 0], 60]] as const) {
          const now = heat(rounds, score, { fights: [...fights], phase: 'fight', phaseT });
          assert.ok(now >= last && now <= 1, `${at}: ${now} after ${last}`);
          if (now === 1) assert.ok((front + 1) / rounds >= 0.75, `${at}: full too early`);
          last = now;
        }
        if (ends.length) assert.ok(start < ends.at(-1)!, `${at} starts at ${start}, after ${ends.at(-1)}`);
        const w = winnerOf(score[0] + score[1]);
        score[w]++;
        ends.push(won(rounds, score, w));
        starts.push(start);
        assert.ok(ends.at(-1)! >= last - 1e-9, `${at} is calmer when it is won`);
      }
      assert.equal(ends.at(-1), 1, `the last fight of a match to ${rounds}`);
    }
  });
}

test('draws and cards do not count, the time of a fight does', () => {
  assert.equal(heat(20, [0, 0], { fights: [0, 0] }), 0);
  assert.ok(heat(5, [1, 0], { phase: 'fight', phaseT: 12 }) > heat(5, [1, 0], { phase: 'fight', phaseT: 3 }));
  assert.equal(heat(1, [0, 0], { length: 1 }), 0);
  assert.ok(heat(1, [0, 0], { length: 1, phase: 'fight', phaseT: 60 }) > 0.9); // the only fight is also the last one
  assert.ok(heat(5, [1, 0]) < heatOf({ rules: { rounds: 5, fights: 2 }, score: [1, 0], fights: [0, 0], phase: 'countdown', phaseT: 0, winner: 0, roundWon: true }, false));
});
