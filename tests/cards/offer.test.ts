// The cards: their numbers and words, and what is offered.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CARD_IDS, CARDS, isCardId, statsFor } from '../../src/sim/cards/cards.ts';
import type { CardId } from '../../src/sim/cards/cards.ts';
import { DT } from '../../src/sim/config.ts';
import { makeRng } from '../../src/sim/math.ts';
import { copied, makeOffer, ODDS, useful } from '../../src/sim/cards/offer.ts';
import '../helpers/no-intro.ts';
import { fight } from '../helpers/card-fight.ts';

// ---------- Numbers and words ----------
test('every card has a name, and excludes only cards that exist', () => {
  const families = new Set<string>(CARD_IDS.map((id) => CARDS[id].family));
  assert.equal(families.size, 59);
  for (const id of CARD_IDS) {
    const c = CARDS[id];
    assert.ok(c.name && c.text, `${id} has no words`);
    assert.ok(isCardId(c.family), 'the first tier has the name of the family');
    for (const n of c.not) assert.ok(families.has(n), `${id} excludes ${n}, which does not exist`);
  }
});

test('the order of the cards never matters, and any pile of cards gives values that make sense', () => {
  const r = makeRng(5), any = (n: number): number => Math.floor(r() * n);
  for (let i = 0; i < 3000; i++) {
    const cards = Array.from({ length: 1 + any(25) }, () => CARD_IDS[any(CARD_IDS.length)]), s = statsFor(cards);
    assert.deepEqual(statsFor([...cards].reverse()), s, cards.join());
    assert.ok(Object.values(s).every((x) => Number.isFinite(x) && x >= 0), cards.join());
    assert.ok(s.fireInterval >= DT && s.ammo >= 1 && Number.isInteger(s.ammo) && s.pellets >= 1 && s.maxHp >= 1 && s.size >= 0.1 && s.bulletSpeed >= 1 && s.reload > 0 && s.blockCooldown >= s.blockTime + 0.7, cards.join());
  }
});

// ---------- What is offered ----------
test('an offer has three different cards that all do something, best one last', () => {
  const r = makeRng(7), any = (n: number): number => Math.floor(r() * n);
  const count = [0, 0, 0, 0];
  for (let i = 0; i < 3000; i++) {
    const own: CardId[] = [];
    for (let n = any(8); n > 0; n--) { const id = CARD_IDS[any(CARD_IDS.length)]; if (id !== 'box' && useful(own, id)) own.push(id); }
    const { offer, box } = makeOffer(r, own, [['big.r']], 1, 0), rank = offer.map((id) => ['common', 'rare', 'epic', 'legendary'].indexOf(CARDS[id].tier));
    assert.equal(new Set(offer.map((id) => CARDS[id].family)).size, 3, offer.join());
    assert.ok(offer.every((id) => useful(own, id)), `${own.join()} is offered ${offer.join()}`);
    assert.deepEqual([...rank].sort(), rank);
    assert.equal(box.length, offer.includes('box') ? 2 : 0);
    assert.ok(box.every((id) => CARDS[id].tier === 'common'));
    for (const t of rank) count[t]++;
  }
  ODDS[0].forEach((p, t) => assert.ok(Math.abs(count[t] / 90 - p) < 3, `tier ${t}: ${count[t] / 90}% instead of ${p}%`));
});

test('far behind gives better cards, and two offers without an epic card are followed by one', () => {
  const share = (behind: number): number => {
    const r = makeRng(3);
    return Array.from({ length: 1000 }, () => makeOffer(r, [], [], behind, 0).offer).flat().filter((id) => ['epic', 'legendary'].includes(CARDS[id].tier)).length / 3000;
  };
  assert.ok(share(1) < share(3) && share(3) < share(6));
  assert.equal(share(4), share(40), 'no limit');
  for (let seed = 1; seed < 300; seed++) assert.equal(makeOffer(makeRng(seed), [], [], 1, 2).dry, 0);
  // And in a row, as in a match: each offer says how many without one came before it.
  const r = makeRng(4);
  let without = 0, most = 0;
  for (let i = 0, dry = 0; i < 200; i++) {
    const o = makeOffer(r, [], [], 1, dry);
    dry = o.dry;
    without = o.offer.some((id) => ['epic', 'legendary'].includes(CARDS[id].tier)) ? 0 : without + 1;
    most = Math.max(most, without);
  }
  assert.equal(most, 2);
});

test('cards still come after hundreds of rounds', () => {
  const r = makeRng(1), own: CardId[] = [];
  for (let i = 0; i < 300; i++) own.push(...makeOffer(r, own, [], 1, 0).offer.filter((id) => id !== 'box').slice(0, 1));
  assert.ok(own.length > 250);
});

test('a card whose downside would cost nothing any more is not offered', () => {
  const giant = Array<CardId>(7).fill('tank.e');
  assert.equal(statsFor(giant).size, 3);
  for (const id of ['tank', 'tank.r', 'tank.e'] as const) assert.deepEqual([useful(giant.slice(2), id), useful(giant.slice(1), id), useful(giant, id)], [true, false, false], id); // six have 299% already
  assert.equal(useful([...giant, 'small', 'small'], 'tank.e'), true, 'it makes somebody larger again');
  // One bullet cannot get fewer, and the slowest bullets not slower.
  assert.deepEqual([useful(['sniper', 'sniper'], 'sniper'), useful(['sniper', 'sniper', 'sniper'], 'sniper')], [true, false]);
  assert.equal(useful(Array(5).fill('orbs'), 'homing'), false);
  // Only something good is at its limit: Do Not Disturb still comes when the shield cannot come sooner.
  const guard = Array<CardId>(5).fill('guard.r');
  assert.equal(statsFor([...guard, 'shove']).blockCooldown, statsFor(guard).blockCooldown);
  assert.ok(useful(guard, 'shove'));
  // The limits of One and Done are written on it.
  assert.ok(useful(['one'], 'sniper') && useful(['one'], 'big'));
  assert.ok(!useful(['pierce'], 'pierce'), 'a second one hardly ever finds a third thing to go through');
  const r = makeRng(2);
  for (let i = 0; i < 200; i++) assert.ok(makeOffer(r, giant, [], 1, 0).offer.every((id) => useful(giant, id)));
});

test('Mystery Box gives two common cards, known before the click', () => {
  const m = fight([[]]);
  m.phase = 'pick';
  m.winner = 1;
  m.picks = [{ id: 0, offer: ['big', 'box', 'mark'], box: ['jump', 'knock'], fallback: 0, chosen: null }];
  assert.ok(m.pick(0, 1));
  assert.deepEqual(m.players[0].cards, ['jump', 'knock']);
  assert.deepEqual(m.events.map((e) => e.type === 'picked' && e.card), ['jump', 'knock']);
});

test('Plagiarism copies the best and newest card of the opponents that is any use', () => {
  assert.equal(copied([], [['one']]), null);
  assert.equal(copied(['copy'], [['big', 'glass', 'mood', 'jump']]), 'mood');
  assert.equal(copied(['copy', 'last'], [['copy', 'one', 'glass']]), 'glass', 'One and Done does not go with Last Word');
  const m = fight([['copy'], ['big.e']]);
  assert.equal(m.players[0].stats.damage, statsFor(['copy', 'big.e']).damage);
  assert.deepEqual(m.players[0].cards, ['copy']);
  let tries = 0;
  const own: CardId[] = ['copy'], { map } = own;
  own.map = ((...x: Parameters<typeof map>) => { tries++; return map.apply(own, x); }) as typeof map;
  assert.deepEqual([copied(own, [Array<CardId>(500).fill('big')]), tries], ['big', 1], 'the same card is tried again and again');
});

// ---------- The cards from 60 to 75 ----------
test('there are 75 cards: 20 common, 30 rare, 15 epic and 10 legendary', () => {
  assert.deepEqual(['common', 'rare', 'epic', 'legendary'].map((t) => CARD_IDS.filter((id) => CARDS[id].tier === t).length), [20, 30, 15, 10]);
});
