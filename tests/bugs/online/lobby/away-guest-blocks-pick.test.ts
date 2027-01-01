// Bug (2026-12-28): without a time limit for picking, a guest who looked at another window held up everybody else for good.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DT, ROUND } from '../../../../src/sim/config.ts';
import { HostPlay } from '../../../../src/sim/match/play.ts';
import type { Guest } from '../../../../src/sim/match/play.ts';
import { cleanRules } from '../../../../src/sim/rules.ts';
import { idleCmd } from '../../../../src/sim/online/sync.ts';
import '../../../helpers/no-intro.ts';

test('a bot picks for a guest who stays away, but not for one who is thinking', () => {
  const guest = (away: boolean): Guest => ({ away, link: { send: () => {}, busy: false, silence: 0 } }), away = guest(true), here = guest(false);
  const play = new HostPlay(cleanRules({ teams: [0, 1, 0, 1], startCards: 1, pickTime: 0 }), 1, () => 1, [away, here, null]), { match } = play;
  const wait = (seconds: number): void => { for (let t = 0; t < seconds; t += DT) play.step(idleCmd); };
  const chosen = (): boolean[] => match.picks.map((p) => p.chosen !== null);
  play.pick(0);
  wait(10);
  assert.deepEqual(chosen(), [true, false, false, true], 'the guest gets some time to come back');
  wait(20);
  assert.deepEqual(chosen(), [true, true, false, true]);
  play.receive({ t: 'pick', g: 1, fight: 1, have: 0, i: 2 }, here.link);
  wait(ROUND.reveal + ROUND.revealMore + ROUND.countdown + 0.5);
  assert.equal(match.phase, 'fight');
});
