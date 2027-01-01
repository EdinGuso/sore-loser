// Bug (2026-12-30): every picture worked out again what Plagiarism copies. With 45 cards at 4 against 4 that took 10 of the 16.7 ms for a picture.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CardId } from '../../../../src/sim/cards/cards.ts';
import { Match } from '../../../../src/sim/match/match.ts';
import { cleanRules } from '../../../../src/sim/rules.ts';
import { bareView, mute } from '../../../helpers/view.ts';

test('the cards on the characters are worked out only when somebody has other ones, and are always right', () => {
  let asked = 0, seen: CardId[][] = [];
  class Counted extends Match { override cardsOf(p: Match['players'][number]): CardId[] { asked++; return super.cardsOf(p); } }
  const match = (): Match => { const m = new Counted(cleanRules({}), 1); m.phase = 'countdown'; m.players[0].cards = ['copy']; m.players[1].cards = ['big']; return m; };
  const view = bareView({ me: 0, shots: mute(), crowd: mute(), dolls: mute(), world: mute(), cat: mute() });
  const start = (m: Match): void => { view.setup(m, 0); seen = []; Object.assign(view, { chars: m.players.map((_, i) => { const char = { wear: undefined as object | undefined, dispose: () => {}, dress: (_p: object, cards: CardId[]) => { char.wear = {}; seen[i] = [...cards]; return false; } }; return char; }) }); };
  const pictures = (m: Match): CardId[][] => { asked = 0; for (let i = 0; i < 100; i++) view.dress(m, i); return seen; };

  const m = match();
  start(m);
  assert.deepEqual([pictures(m), asked], [[['copy', 'big'], ['big']], 2]);
  m.players[1].cards.push('rush');
  assert.deepEqual([pictures(m), asked], [[['copy', 'rush'], ['big', 'rush']], 2], 'a new card of the opponent');
  m.players[1].cards = ['big', 'moon'];
  assert.deepEqual([pictures(m), asked], [[['copy', 'moon'], ['big', 'moon']], 2], 'a guest hears of other cards');
  m.phase = 'pick';
  m.players[1].cards.push('rush');
  assert.deepEqual(pictures(m)[1], ['big', 'moon'], 'while cards are picked, the characters wait with the new ones');
  m.phase = 'countdown';
  assert.deepEqual(pictures(m), [['copy', 'rush'], ['big', 'moon', 'rush']]);
  // The same cards in the next match, but in other teams.
  for (const [teams, copied] of [[[0, 1, 1], 'rush'], [[0, 1, 0], 'big']] as const) {
    const next = new Counted(cleanRules({ teams: [...teams] }), 1);
    next.phase = 'countdown';
    next.players.forEach((p, i) => { p.cards = [(['copy', 'big', 'rush'] as const)[i]]; });
    start(next);
    assert.deepEqual(pictures(next), [['copy', copied], ['big'], ['rush']], teams.join());
  }
});
