// What the receipts of the card pick show comes from the same rules as the fight.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CARD_IDS, CARDS, statsFor } from '../../src/sim/cards/cards.ts';
import type { CardId, Stats } from '../../src/sim/cards/cards.ts';
import { Match } from '../../src/sim/match/match.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import type { Rules } from '../../src/sim/rules.ts';
import { chipsOf } from '../../src/view/cards/chips.ts';
import { inWords, valuesOf } from '../../src/view/cards/values.ts';
import { idleCmd } from '../../src/sim/online/sync.ts';
import '../helpers/no-intro.ts';

const match = (rules: Partial<Rules> = {}, cards: CardId[] = []): Match => {
  const m = new Match(cleanRules({ pickTime: 0, ...rules }), 1), s = m.save();
  s.players[0].cards = cards;
  m.load(s);
  return m;
};
const look = (m: Match, card?: CardId): Record<string, string> => Object.fromEntries(valuesOf(m, 0, card).map((v) => [v.key, v.then ? `${v.now} > ${v.then} ${v.better === undefined ? 'same' : v.better ? 'better' : 'worse'}` : v.now]));
const pass = (m: Match): void => { const { phase } = m; while (m.phase === phase) m.step(m.players.map(idleCmd)); };

test('the receipts show all that you have, and what a card changes', () => {
  assert.deepEqual(look(match()), {
    damage: '25', fireInterval: '3.6', ammo: '6', reload: '1.3 s', pellets: '1', spread: '0.1 m', maxHp: '100', speed: '100%', size: '100%', airJumps: '2x', jump: '100%', field: '100%',
    bulletSize: '100%', bulletSpeed: '100%', knock: '100%', bounces: '0', pierce: '0', blast: '0 m', lifesteal: '0%', chill: '0%', spicy: '0%', loyal: '0', blockCooldown: '3.5 s', blockTime: '0.35 s', reach: '1 m', snack: '0',
  });
  const big = look(match(), 'big');
  assert.deepEqual([big.damage, big.reload, big.bulletSize, big.maxHp], ['25 > 34 better', '1.3 s > 1.4 s worse', '100% > 120% better', '100']);
  assert.equal(look(match(), 'brolly').reach, '1 m > 1.2 m better', 'in metres, like the ticket');
  assert.deepEqual(look(match(), 'box'), look(match()), 'nobody knows what is in the box');
});

// A new player read the arrow of a shorter reload, which pointed up because that is better, as "more".
test('the arrow says whether the number gets higher or lower, whether that is good or not', () => {
  const number = (text: string): number => parseFloat(text.replace('%', '')) * (/K/.test(text) ? 1000 : 1) * (/x$/.test(text) ? 100 : 1), seen = new Set<string>();
  for (const rules of [{}, { fallDamage: 100 }]) for (const have of [[], ['guard.r', 'guard.r', 'guard.r']] as CardId[][]) for (const id of CARD_IDS) for (const v of valuesOf(match(rules, have), 0, id)) {
    if (v.then === undefined) { assert.ok(v.up === undefined && v.better === undefined); continue; }
    const [from, to] = [v.now, v.then].map(v.key === 'airJumps' ? parseFloat : number);
    assert.ok(from !== to && v.up === to > from, `${id}: ${inWords(v)}`);
    seen.add(`${v.up ? 'up' : 'down'} ${v.better === undefined ? 'same' : v.better ? 'better' : 'worse'}`);
  }
  assert.deepEqual([...seen].sort(), ['down better', 'down same', 'down worse', 'up better', 'up same', 'up worse']);
});

test('every value has the same place in every pick, and only what is not normal stands out', () => {
  const keys = (m: Match, card?: CardId): string => valuesOf(m, 0, card).map((v) => v.key).join(), strong = (m: Match): string => valuesOf(m, 0).filter((v) => !v.plain).map((v) => v.key).join();
  for (const id of CARD_IDS) assert.equal(keys(match({}, [id, id]), id), keys(match()), id);
  assert.deepEqual([strong(match()), strong(match({}, ['big'])), strong(match({ speed: 150 }))], ['', 'damage,reload,bulletSize', 'speed']);
});

test('numbers stay short, however wild a build gets', () => {
  assert.equal(look(match({}, ['buck.e'])).spread, '1.1 m');
  assert.equal(look(match({}, Array(5).fill('sniper'))).bulletSpeed, '87x', 'a factor from 1000% on');
  for (const id of CARD_IDS) for (const v of valuesOf(match({}, Array(40).fill(id)), 0, id)) for (const text of [v.now, v.then ?? '']) assert.ok(text.length < 7, `${v.key} with 40 times ${id}: ${text}`);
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
  const { ammo, damage } = look(match({}, ['one']), 'mag');
  assert.deepEqual([ammo, damage, look(match({}, ['one']), 'rapid').reload, look(match({}, ['one']), 'reload').reload], ['1', '80 > 102 better', '1 s', '1 s > 0.78 s better'], 'with One and Done there is only one bullet. Others make it stronger, and only cards for the reload make that faster');
});

test('what every hit and every block does is there too, and grows with each copy', () => {
  assert.equal(look(match({}, ['chill']), 'chill').chill, '30% > 51% better', 'each copy multiplies');
  assert.equal(look(match(), 'spicy').spicy, '0% > 50% better');
  assert.equal(look(match({}, ['loyal']), 'loyal').loyal, '1 > 2 better');
  assert.equal(look(match({}, ['snack']), 'snack.r').snack, '10 > 28 better');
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

test('every plain number on a ticket is on the receipts, better and worse as on the ticket', () => {
  for (const id of CARD_IDS) {
    const { plus, more, less } = CARDS[id], list = look(match(), id), chips = chipsOf(CARDS[id]);
    for (const key of Object.keys({ ...plus, ...more, ...less })) {
      const now = list[key === 'rate' ? 'fireInterval' : key];
      if (now === undefined) { assert.ok(key === 'gravity' || !statsFor([])[key as keyof Stats], `there is no ${key}`); continue; }
      assert.match(now, />/, `${id} does not show ${key}`);
    }
    const all = Object.values(list);
    for (const [kind, word] of [['good', 'better'], ['bad', 'worse']]) if (all.some((v) => v.endsWith(word))) assert.ok(chips.some((c) => c.kind === kind) || id === 'one', `${id} has something ${word}`);
  }
});

test('MAX stands beside a value at its limit, and nowhere else', () => {
  const max = (cards: CardId[], card?: CardId, rules: Partial<Rules> = {}): string => valuesOf(match(rules, cards), 0, card).filter((v) => v.max).map((v) => v.key).join();
  assert.equal(max([]), '');
  assert.equal(max(['big.e', 'glass', 'tank.e', 'guard.r', 'guard.r', 'vampire.r', 'shoes.r', 'jump.e', 'mag.r', 'mag.r', 'bounce.r', 'boom.e']), '');
  assert.equal(max(['guard.r', 'guard.r', 'guard.r']), 'blockCooldown');
  assert.deepEqual([max(['one']), max(['one', 'reload.r'], 'reload.r'), max(['one', 'reload.r', 'reload.r'], 'reload.r')], ['ammo', 'ammo', 'ammo,reload']);
  assert.equal(max(['rapid.e', 'rapid.e', 'rapid.e'], 'rapid.e'), 'fireInterval');
  assert.equal(max(Array(5).fill('sniper')), 'bulletSpeed');
  assert.equal(max(Array(12).fill('shoes.r')), 'speed');
  assert.deepEqual([max(Array(6).fill('tank.e')), max(Array(7).fill('tank.e'))], ['', 'size']);
  assert.deepEqual([max(['buck.e', 'buck.e']), max(['buck.e', 'buck.e', 'buck']), max(['buck.e', 'buck.e'], 'buck')], ['', 'pellets', 'pellets'], 'when no other Scatterbrain fits');
  const [text] = valuesOf(match({}, ['rapid.e', 'rapid.e', 'rapid.e']), 0, 'rapid.e').filter((v) => v.max).map(inWords);
  assert.equal(text, 'Shots per second: 33.1, then 60, better, its limit');
});

test('a longer block never looks like a disadvantage, although the next one then comes later at the limit', () => {
  assert.equal(look(match({}, ['guard.r', 'guard.r', 'guard.r']), 'brolly').blockCooldown, '1 s > 1.2 s same');
  assert.equal(look(match({}, ['guard.r', 'guard.r']), 'brolly').blockCooldown, '1.3 s');
});
