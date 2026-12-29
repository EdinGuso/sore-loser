// What the bar of the card pick shows comes from the same rules as the fight.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CARD_IDS, CARDS, statsFor } from '../src/sim/cards.ts';
import type { CardId, Stats } from '../src/sim/cards.ts';
import { Match } from '../src/sim/match.ts';
import { cleanRules } from '../src/sim/rules.ts';
import type { Rules } from '../src/sim/rules.ts';
import { chipsOf } from '../src/view/chips.ts';
import { inWords, valuesOf } from '../src/view/values.ts';
import { idleCmd } from '../src/sim/sync.ts';
import './no-intro.ts';

const match = (rules: Partial<Rules> = {}, cards: CardId[] = []): Match => {
  const m = new Match(cleanRules({ pickTime: 0, ...rules }), 1), s = m.save();
  s.players[0].cards = cards;
  m.load(s);
  return m;
};
const look = (m: Match, card?: CardId): Record<string, string> => Object.fromEntries(valuesOf(m, 0, card).map((v) => [v.key, v.then ? `${v.now} > ${v.then} ${v.better === undefined ? 'same' : v.better ? 'better' : 'worse'}` : v.now]));
const pass = (m: Match): void => { const { phase } = m; while (m.phase === phase) m.step(m.players.map(idleCmd)); };

test('the bar shows what you have, and what a card changes', () => {
  assert.deepEqual(look(match()), { maxHp: '100', damage: '25', fireInterval: '3.6', ammo: '6', reload: '1.3 s', speed: '100%', airJumps: '2x', blockCooldown: '3.5 s' });
  const big = look(match(), 'big');
  assert.deepEqual([big.damage, big.reload, big.bulletSize, big.maxHp], ['25 > 34 better', '1.3 s > 1.4 s worse', '100% > 120% better', '100']);
  assert.deepEqual(look(match(), 'box'), look(match()), 'nobody knows what is in the box');
});

test('options, the coming fun modifier and limits count', () => {
  assert.equal(look(match({ health: 200, speed: 150 })).maxHp, '200');
  assert.equal(look(match({ speed: 150 })).speed, '150%');
  const m = match({ fun: ['glass', 'moon'], fights: 1 });
  assert.equal(look(m).maxHp, '25');
  // The pick is after the first round, and the second one has another modifier.
  m.load({ ...m.save(), phase: 'pick', score: [0, 1], winner: 1 });
  assert.equal(m.fun, 'glass');
  assert.equal(look(m).maxHp, '100');
  assert.equal(look(match({}, ['one']), 'mag').ammo, '1', 'with One and Done there is only one bullet');
});

test('it says what the next fight really has', () => {
  for (const id of CARD_IDS) {
    if (id === 'box' || id === 'copy') continue; // depends on chance, and on what the others take
    const m = match({ startCards: 1, teams: [0, 1, 1] }, ['buck']);
    m.picks[0].offer = [id];
    const next = m.statsNext(m.players[0], id);
    for (const p of m.picks) m.pick(p.id, 0);
    pass(m);
    assert.deepEqual(m.players[0].stats, next, id);
  }
});

test('every plain number on a ticket is in the bar, better and worse as on the ticket', () => {
  for (const id of CARD_IDS) {
    const { plus, more, less } = CARDS[id], bar = look(match(), id), chips = chipsOf(CARDS[id]);
    for (const key of Object.keys({ ...plus, ...more, ...less })) {
      const now = bar[key === 'rate' ? 'fireInterval' : key];
      if (now === undefined) { assert.ok(key === 'gravity' || !statsFor([])[key as keyof Stats], `the bar has no ${key}`); continue; }
      assert.match(now, />/, `${id} does not show ${key}`);
    }
    const all = Object.values(bar);
    for (const [kind, word] of [['good', 'better'], ['bad', 'worse']]) if (all.some((v) => v.endsWith(word))) assert.ok(chips.some((c) => c.kind === kind) || id === 'one', `${id} has something ${word}`);
  }
});

test('MAX stands beside a value at its limit, and nowhere else', () => {
  const max = (cards: CardId[], card?: CardId, rules: Partial<Rules> = {}): string => valuesOf(match(rules, cards), 0, card).filter((v) => v.max).map((v) => v.key).join();
  assert.equal(max([]), '');
  assert.equal(max(['big.e', 'glass', 'tank.e', 'guard.r', 'guard.r', 'vampire.r', 'shoes.r', 'jump.e', 'mag.r', 'mag.r', 'bounce.r', 'boom.e']), '');
  assert.equal(max(['guard.r', 'guard.r', 'guard.r']), 'blockCooldown');
  assert.deepEqual([max(['one']), max(['one'], 'reload.r')], ['ammo', 'ammo,reload']);
  assert.equal(max(['rapid.e', 'rapid.e', 'rapid.e'], 'rapid.e'), 'fireInterval');
  assert.equal(max(Array(5).fill('sniper')), 'bulletSpeed');
  assert.equal(max(Array(12).fill('shoes.r')), 'speed');
  assert.deepEqual([max(Array(6).fill('tank.e')), max(Array(7).fill('tank.e'))], ['', 'size']);
  assert.deepEqual([max(['buck.e', 'buck']), max(['buck.e', 'buck.e']), max(['buck.e', 'buck'], 'buck')], ['', 'pellets', 'pellets'], 'when no other Scatterbrain fits');
  const [text] = valuesOf(match({}, ['rapid.e', 'rapid.e', 'rapid.e']), 0, 'rapid.e').filter((v) => v.max).map(inWords);
  assert.equal(text, 'Shots per second: 33.1, then 60, better, its limit');
});

test('a longer block never looks like a disadvantage, although the next one then comes later at the limit', () => {
  assert.equal(look(match({}, ['guard.r', 'guard.r', 'guard.r']), 'brolly').blockCooldown, '1 s > 1.2 s same');
  assert.equal(look(match({}, ['guard.r', 'guard.r']), 'brolly').blockCooldown, '1.3 s');
});
