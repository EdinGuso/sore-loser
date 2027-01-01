// Bug (2026-12-30): the card pick counted the cards of everybody to say which starting card it is. A Mystery Box is two cards, so when everybody had taken one, it was one too high.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CardId } from '../../../src/sim/cards/cards.ts';
import { ROUND } from '../../../src/sim/config.ts';
import { Match } from '../../../src/sim/match/match.ts';
import type { MatchState } from '../../../src/sim/match/match.ts';
import { cleanRules } from '../../../src/sim/rules.ts';
import { idleCmd } from '../../../src/sim/online/sync.ts';
import type { StateMsg } from '../../../src/sim/online/sync.ts';
import { decode, encode } from '../../../src/sim/online/wire.ts';

const sent = (s: MatchState): MatchState => (decode((encode({ t: 'st', g: 1, n: 1, ack: 0, s, e: [] }) as Uint8Array<ArrayBuffer>).buffer) as unknown as StateMsg).s;

test('host, guests and a saved match know which starting card it is, whatever was taken before', () => {
  // What the three players take: everybody a Mystery Box, then Plagiarism, a box and one card, then one card each.
  const takes: CardId[][] = [['box', 'box', 'box'], ['copy', 'box', 'big'], ['tank', 'mag', 'rapid']], held = [[0, 0, 0], [2, 2, 2], [3, 4, 3]];
  for (const cardsForAll of [false, true]) {
    const rules = cleanRules({ startCards: 3, teams: [0, 1, 1], pickTime: 0, cardsForAll, fights: 1 }), m = new Match(rules, 1), guest = new Match(rules, 2), late = new Match(rules, 3);
    const same = (n: number, what: string): void => {
      guest.load(sent(m.save()));
      const back = new Match(rules, 4), kept = new Match(rules, 5); // a guest who comes back now, and a saved match
      back.load(sent(m.save()));
      kept.load(JSON.parse(JSON.stringify(m.save())) as MatchState);
      assert.deepEqual([m, guest, back, kept].map((x) => [x.phase, x.opened]), [m, m, m, m].map(() => [m.phase, n]), what);
    };
    takes.forEach((take, n) => {
      assert.deepEqual([m.phase, m.opening, m.players.map((p) => p.cards.length)], ['pick', true, held[n]]);
      same(n, `pick ${n}`);
      take.forEach((card, id) => {
        Object.assign(m.picks[id], { offer: [card, card, card], box: card === 'box' ? ['big', 'mag'] : [] });
        assert.ok(m.pick(id, 0));
        if (id < 2) same(n, `pick ${n}, ${id + 1} have taken a card`);
      });
      if (ROUND.reveal > 0) { assert.equal(m.phase, 'reveal'); same(n, `the cards of pick ${n} are shown`); }
      for (let i = 0; m.phase === 'reveal'; i++) { assert.ok(i < 600); m.step(m.players.map(idleCmd)); }
    });
    assert.deepEqual([m.phase, m.players.map((p) => p.cards.length)], ['intro', [4, 5, 4]]);
    same(3, 'before the first fight');
    late.load(sent({ ...m.save(), opened: 200 }));
    assert.equal(late.opened, 3, 'more than there are');
    for (const x of [NaN, null, '1', undefined]) assert.throws(() => late.load({ ...m.save(), opened: x as number }));
  }
});
