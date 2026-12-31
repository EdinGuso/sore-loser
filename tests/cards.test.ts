// The cards: their numbers and words, what is offered, and one small test for each special effect.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS } from '../src/sim/arenas.ts';
import { CARD_IDS, CARDS, isCardId, LAST_WORD, statsFor } from '../src/sim/cards.ts';
import type { CardId } from '../src/sim/cards.ts';
import { DT, GUN, MOVE, POWER, ROUND } from '../src/sim/config.ts';
import { centre, LOOK, Match, MODE } from '../src/sim/match.ts';
import type { Bullet, Cmd, MatchState } from '../src/sim/match.ts';
import { add, dist, len, makeRng, segBoxes, v3 } from '../src/sim/math.ts';
import type { V3 } from '../src/sim/math.ts';
import { copied, makeOffer, ODDS, useful } from '../src/sim/offer.ts';
import { bonus, flightOf, pace, shotDamage, topSpeed } from '../src/sim/powers.ts';
import { cleanRules, teamsOf } from '../src/sim/rules.ts';
import type { Rules } from '../src/sim/rules.ts';
import { idleCmd } from '../src/sim/sync.ts';
import { chipsOf } from '../src/view/chips.ts';
import './no-intro.ts';
import { online, sent } from './online.ts';

const wait = (m: Match, steps = 1, mine: Partial<Cmd> = {}): void => { for (let i = 0; i < steps; i++) m.step(m.players.map((_, id) => ({ ...idleCmd(), ...(id ? {} : mine) }))); };
const phase = (m: Match): string => m.phase;
const place = (m: Match, ...at: V3[]): void => at.slice(0, m.players.length).forEach((pos, i) => Object.assign(m.players[i], { pos, prev: { ...pos }, vel: v3(), grounded: false }));
/** The first fight in the arena Crossing, high above everything. Player 0 is at x = 0, player 1 at x = 10. */
function fight(cards: CardId[][], rules: Partial<Rules> = {}): Match {
  const m = new Match(cleanRules({ fights: 1, ...rules }), 1), start = m.save();
  start.arenaIndex = 0;
  start.players.forEach((p, i) => { p.cards = cards[i] ?? []; });
  m.load(start);
  for (const p of m.players) Object.assign(p, { hp: p.stats.maxHp, ammo: p.stats.ammo });
  wait(m, Math.ceil(ROUND.countdown / DT) + 1);
  for (const p of m.players) Object.assign(p.fx, { wrap: p.stats.wrap, nap: p.stats.nap, fly: 0 }); // the places to start belong to another arena
  assert.equal(m.phase, 'fight');
  place(m, v3(0, 20, 0), v3(10, 20, 0), v3(0, 20, 5), v3(10, 20, 5));
  m.events = [];
  return m;
}
/** A bullet that player 0 has fired, right before the body of player 1, or the other way round. */
function hit(m: Match, from = 0, more: Partial<Bullet> = {}): Bullet {
  const s = m.players[from].stats, to = centre(m.players[1 - from]), way = from ? 1 : -1;
  const b: Bullet = {
    id: 900 + m.bullets.length, owner: from, by: from, pos: v3(to.x + way * 2.6, to.y, to.z), prev: v3(), vel: v3(-way * 40, 0, 0), damage: s.damage, size: s.bulletSize,
    bounces: s.bounces, homing: s.homing, blast: s.blast, life: flightOf(s.bulletSpeed), child: false, look: 0, pierce: s.pierce, skip: -1, back: s.back, mode: 0, thrown: 0, ...more,
  };
  m.bullets.push(b);
  return b;
}
const lost = (m: Match, id: number): number => Math.round((m.players[id].stats.maxHp - m.players[id].hp) * 10) / 10;
const seen = (m: Match, card: string): boolean => m.events.some((e) => e.type === 'effect' && e.card === card);
/** Player 1 shoots at player 0, who blocks right before the bullet arrives. */
function caught(cards: CardId[], late = false): Match {
  const m = fight([cards]);
  m.players[0].hp = 50;
  if (late) { m.players[0].blockT = 0.1; m.players[0].blockCd = 3; } else wait(m, 1, { block: true });
  hit(m, 1);
  wait(m, 2);
  assert.equal(m.bullets[0]?.owner ?? 0, 0, 'the test did not block');
  return m;
}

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
  assert.equal(copied(['copy', 'one'], [['copy', 'one', 'glass']]), 'glass', 'nobody needs a second One and Done');
  const m = fight([['copy'], ['big.e']]);
  assert.equal(m.players[0].stats.damage, statsFor(['copy', 'big.e']).damage);
  assert.deepEqual(m.players[0].cards, ['copy']);
});

// ---------- Gun ----------
test('Last Word: only the last bullet is stronger, and not with one bullet', () => {
  const m = fight([['last']]), shot = (): number => { m.bullets = []; m.players[0].fireCd = 0; wait(m, 1, { fire: true, aim: v3(0, 90, 0) }); return m.bullets[0].damage; };
  assert.equal(shot(), GUN.damage);
  m.players[0].ammo = 1;
  assert.equal(shot(), GUN.damage * LAST_WORD, 'the ticket says so');
  assert.equal(m.bullets[0].look, LOOK.last);
});

test('Heads or Tails: the next result is known, and half of the shots are lucky', () => {
  const m = fight([['coin']]), p = m.players[0];
  place(m, v3(0, 0, 0), v3(7, 0, 0));
  let lucky = 0;
  for (let i = 0; i < 400; i++) {
    const next = p.fx.coin;
    Object.assign(p, { ammo: 6, fireCd: 0, reloadT: 0 });
    m.bullets = [];
    wait(m, 1, { fire: true, aim: v3(0, 90, 0) });
    assert.equal(m.bullets[0].damage, GUN.damage * POWER.coin[next]);
    lucky += next;
  }
  assert.ok(lucky > 160 && lucky < 240, `${lucky} of 400`);
});

test('Recoil Therapy: shooting down carries you up, as fast with a quick gun', () => {
  const rise = (cards: CardId[]): number => {
    const m = fight([cards]), p = m.players[0];
    for (let i = 0; i < 30; i++) { p.ammo = 6; wait(m, 1, { fire: true, aim: v3(p.pos.x, -50, p.pos.z) }); }
    return p.pos.y;
  };
  const none = rise([]), slow = rise(['recoil']), quick = rise(['recoil', 'rapid.e', 'rapid.e']);
  assert.ok(slow > none + 1, `${slow} after ${none}`);
  assert.ok(Math.abs(quick - slow) < 1.5, `${quick} instead of ${slow}`);
});

test('Blank Cheque: an empty gun reloads and shoots on for health meanwhile, clicked or held, but never below 10', () => {
  const m = fight([['cheque']]), p = m.players[0], fire = { fire: true, aim: v3(0, 90, 0) };
  place(m, v3(0, 0, 0), v3(7, 0, 0));
  p.ammo = 0;
  p.hp = 15;
  wait(m, 120, fire);
  assert.equal(p.hp, 10);
  assert.ok(m.events.some((e) => e.type === 'shoot' && e.look === LOOK.paid));
  for (const more of [[], ['last'], ['retreat'], ['reload.r'], ['sniper']] as CardId[][]) for (const held of [1, 0]) {
    const n = fight([['cheque', ...more]], { health: 300 }), q = n.players[0], { stats: s } = q, looks: number[] = [];
    for (let i = 0; i < 600; i++) { n.events = []; wait(n, 1, { ...fire, fire: !!held || i % 15 < 5 }); for (const e of n.events) if (e.type === 'shoot' && e.id === 0) looks.push(e.look); }
    const paid = looks.filter((x) => x === LOOK.paid).length, times = looks.indexOf(LOOK.paid);
    assert.equal(times, s.ammo, `${more} ${held}: the bullets come first`);
    assert.ok(paid > 0 && looks.slice(times).some((x) => x !== LOOK.paid), `${more} ${held}: ${paid} paid of ${looks.length}, and then a full gun again`);
    assert.ok(q.hp < 300 && q.hp > 230, `${q.hp}`);
    if (more[0] === 'last') assert.ok(looks.filter((x) => x === LOOK.last).length > 1);
  }
});

test('One and Done: a hit reloads at once, a miss takes a second', () => {
  const m = fight([['one']]), p = m.players[0];
  assert.deepEqual([p.stats.ammo, p.stats.damage, p.stats.reload], [1, 80, GUN.reload * 0.8]);
  p.ammo = 0;
  p.reloadT = 0.9;
  hit(m);
  wait(m, 3);
  assert.deepEqual([p.ammo, p.reloadT], [1, 0]);
  assert.equal(statsFor(['one', 'reload.r', 'reload.r', 'reload.r']).reload, POWER.oneReload);
});

test('One and Done: every card for the gun still does something, in both orders', () => {
  const one = statsFor(['one']), near = (a: number, b: number): void => assert.ok(Math.abs(a - b) < 1e-9, `${a} instead of ${b}`);
  for (const id of ['reload', 'reload.r', 'mag', 'mag.r', 'rapid', 'rapid.r', 'rapid.e', 'last', 'loyal', 'vacuum', 'cheque'] as CardId[]) {
    assert.ok(useful(['one'], id) && useful([id], 'one'), id);
    assert.equal(statsFor(['one', id]).ammo, 1);
  }
  near(statsFor(['one', 'mag', 'mag']).damage, one.damage * (1 + 8 * POWER.oneMore));
  near(statsFor(['one', 'sniper']).damage, one.damage * 1.6); // fewer bullets cost nothing, as before
  near(statsFor(['one', 'rapid']).reload, one.reload / 1.3);
  near(statsFor(['one', 'boom']).reload, one.reload); // a slower gun costs nothing here, as before
  assert.ok(!useful(['one', 'reload.r', 'reload.r'], 'reload.r'), 'the reload is at its limit, two more bullets are little');
  const shot = (cards: CardId[]): number => { const m = fight([cards]); wait(m, 1, { fire: true, aim: v3(0, 90, 0) }); return m.bullets[0].damage / m.players[0].stats.damage; };
  near(shot(['one', 'last']), 1 + POWER.lastMore);
  const paid = fight([['one', 'cheque']]), all: number[] = [];
  for (let i = 0; i < 60; i++) { const was = new Set(paid.bullets); wait(paid, 1, { fire: true, aim: v3(0, 90, 0) }); all.push(...paid.bullets.filter((b) => !was.has(b)).map((b) => Math.round(b.damage))); }
  assert.deepEqual(all, [108, 34, 34, 34], 'the big one, and small ones while it reloads');
  const m = fight([['one', 'loyal']], { health: 300 }), p = m.players[0];
  for (let i = 0; i < 2; i++) { p.ammo = 0; p.reloadT = 0.9; place(m, v3(0, 20, 0), v3(10, 20, 0)); hit(m); wait(m, 3); assert.deepEqual([p.ammo, p.reloadT], [2, 0]); }
});

test('Unpaid Intern: the moon shoots at opponents it sees, without any other card, and not on the guest', () => {
  for (const predict of [false, true]) {
    const m = fight([['moon', 'boom', 'homing', 'vampire']]);
    m.predict = predict;
    wait(m, 10);
    const [b] = m.bullets;
    assert.equal(!!b, !predict);
    if (b) assert.deepEqual([b.child, b.damage, b.homing, b.blast, b.by], [true, 0.4 * m.players[0].stats.damage, 0, 0, 0]);
  }
});

test('Scatterbrain: every copy makes a shot stronger, and no shot pushes its own bullets out of the air', () => {
  const total = (n: number, more: CardId[] = []): number => {
    const m = fight([[...Array<CardId>(n).fill('buck.e'), ...more]]), p = m.players[0], { pellets } = p.stats, first = p.shots;
    for (let i = 0; i < POWER.bulletsEach; i++) hit(m, 0, { pos: v3(0, 40, 0), vel: v3(1) }); // as many as there may be are already in the air
    p.fx.kept = POWER.bulletsEach;
    p.fx.keep = 1;
    wait(m, 1, { fire: true, aim: v3(0, 90, 0) });
    const all = m.bullets.filter((b) => b.look === LOOK.normal && b.pos.y < 30), ids = new Set(m.bullets.map((b) => b.id));
    for (let k = 1; k <= pellets; k++) assert.ok(ids.has((first + k) * m.players.length), `bullet ${k} of ${pellets} is missing`);
    assert.equal(all.length, more.includes('echo') ? 2 * pellets : pellets);
    assert.equal(m.bullets.length, POWER.bulletsEach);
    return all.reduce((sum, b) => sum + b.damage, 0);
  };
  assert.deepEqual([1, 2].map((n) => statsFor(Array(n).fill('buck.e')).pellets), [5, 25]);
  for (const n of [1, 2]) {
    assert.ok(Math.abs(total(n) - GUN.damage * 2.1 ** n) < 1e-6 * total(n), `${n} copies: ${total(n)}`);
    assert.ok(Math.abs(total(n, ['echo']) - 1.5 * total(n)) < 1e-6 * total(n), `${n} copies with an echo: ${total(n, ['echo'])}`);
  }
});

test('the small bullets of Family Pack never push out the ones that still fly', () => {
  const m = fight([['pack']]), fly = Array.from({ length: 70 }, () => hit(m, 0, { pos: v3(0, 40, 0), vel: v3(1) }));
  const floor = m.arena.boxes[0].max.y;
  for (let i = 0; i < 70; i++) hit(m, 0, { pos: v3(0, floor + 0.3, 0), vel: v3(0, -40) });
  wait(m, 2);
  assert.ok(m.bullets.filter((b) => b.look === LOOK.kid).length > 50, 'nothing broke');
  assert.equal(m.bullets.length, POWER.bulletsEach);
  assert.ok(fly.every((b) => m.bullets.includes(b)));
});

// ---------- Bullets ----------
test('every bullet flies as far as a normal one, but the slowest not for minutes and the fastest across every arena', () => {
  const far = (cards: CardId[], rules: Partial<Rules> = {}): [number, number] => {
    const m = fight([cards], rules);
    place(m, v3(0, 20, 0), v3(0, 20, 30));
    wait(m, 1, { fire: true, aim: v3(0, 900, 0) });
    let [b] = m.bullets, steps = 1;
    const from = 21.02; // the eyes
    for (; m.bullets.length; steps++) { [b] = m.bullets; m.players[0].pos.y = m.players[1].pos.y = 20; m.players[0].vel.y = m.players[1].vel.y = 0; m.phase = 'fight'; m.clock = 0; wait(m); }
    return [b.pos.y - from, steps * DT];
  };
  for (const [cards, rules] of [[['sniper'], {}], [['orbs'], {}], [['orbs', 'orbs'], {}], [['orbs', 'sniper'], {}], [['orbs'], { bulletSpeed: 50 }], [['sniper'], { bulletSpeed: 200 }]] as [CardId[], Partial<Rules>][]) {
    const [m] = far(cards, rules);
    assert.ok(m > 130 && m < 138.1, `${cards}: ${m} m`);
  }
  for (let n = 3; n < 9; n++) {
    assert.ok(far(Array(n).fill('orbs'))[1] <= GUN.longestLife);
    const [m] = far(Array(n).fill('sniper'));
    assert.ok(m > 80, `${n} Straight Answers: ${m} m`); // from corner to corner it is less in every arena
  }
});

test('a blocked bullet gets back to whoever fired it, however fast it was', () => {
  const m = fight([[], Array(3).fill('sniper')]);
  place(m, v3(-30, 20, 0), v3(30, 20, 0));
  hit(m, 1, { pos: v3(-26, 20.8, 0), vel: v3(-m.players[1].stats.bulletSpeed) });
  m.players[0].blockT = 0.3;
  for (let i = 0; i < 90 && !lost(m, 1); i++) { m.players[1].pos.y = 20; m.players[1].vel.y = 0; wait(m); }
  assert.ok(lost(m, 1) > 0);
});

test('Straight Answer and Slow News fly straight, everything else falls', () => {
  for (const [cards, falls] of [[[], true], [['sniper'], false], [['orbs'], false]] as [CardId[], boolean][]) {
    const m = fight([cards]);
    place(m, v3(0, 20, 0), v3(0, 20, 30));
    wait(m, 1, { fire: true, aim: v3(30, 21.02, 0) });
    const y = m.bullets[0].vel.y;
    wait(m, 10);
    assert.equal(m.bullets[0].vel.y < y - 0.1, falls, cards.join());
  }
});

test('Late Bloomer: the longer the flight, the more damage', () => {
  const done = (age: number): number => { const m = fight([['bloom']], { health: 300 }); hit(m, 0, { life: flightOf(m.players[0].stats.bulletSpeed) - age }); wait(m, 3); return lost(m, 1); };
  assert.ok(done(0) < 25 && done(0.3) > 32 && done(2) > 100);
  assert.ok(Math.abs(done(2) - done(1) - GUN.damage * 0.85 * POWER.bloomMore) < 0.2, 'every second gives the same');
  // For a fast gun the way counts: after 20 m as much as for a normal one. A slow one has more time.
  for (const [other, time] of [['sniper', 1], ['orbs', 2.5]] as [CardId, number][]) {
    const m = fight([['bloom', other]], { health: 300 }), s = m.players[0].stats;
    hit(m, 0, { life: flightOf(s.bulletSpeed) - 20 / s.bulletSpeed }); wait(m, 3);
    assert.ok(Math.abs(lost(m, 1) / s.damage - (1 + (POWER.bloomMore * time * 20) / GUN.bulletSpeed)) < 0.3, `${other}: ${lost(m, 1) / s.damage}`);
  }
});

test('Through and Through: goes through cover and players, and gets weaker', () => {
  const m = fight([['pierce'], [], [], []], { teams: teamsOf(1, 3) });
  place(m, v3(0, 20, 0), v3(10, 20, 0), v3(13, 20, 0), v3(16, 20, 0));
  const b = hit(m);
  wait(m, 20);
  const [first, second, third] = [1, 2, 3].map((id) => lost(m, id));
  assert.ok(first > second && second > third && third > 0, `${first}, ${second}, ${third}`);
  assert.equal(b.pierce, 0);
  // Through the block beside the middle of Crossing, but not through the platform below.
  for (const [cards, x, y, through] of [[['pierce'], 1, 0, true], [[], 1, 0, false], [['pierce'], 0, -1, false]] as [CardId[], number, number, boolean][]) {
    const n = fight([cards]);
    place(n, v3(-20, 20, -20), v3(-20, 20, 20));
    hit(n, 0, { pos: x ? v3(1, 1.2, 3) : v3(0, 1, 0), vel: v3(x * 40, y * 40, 0) });
    wait(n, 12);
    assert.equal(n.bullets.length > 0 && (n.bullets[0].pos.x > 6 || n.bullets[0].pos.y < -2), through, `${cards.join()} ${x} ${y}`);
  }
});

test('Boomerang Tax: a miss comes back and fills the magazine, a blocked one does not', () => {
  const m = fight([['back']]), p = m.players[0];
  p.ammo = 3;
  wait(m, 1, { fire: true, aim: v3(0, 30, -40) });
  assert.equal(p.ammo, 2);
  for (let i = 0; i < 180 && m.bullets.length; i++) { Object.assign(p, { pos: v3(0, 20, 0), vel: v3() }); wait(m); }
  assert.deepEqual([p.ammo, m.bullets.length], [3, 0]);
  assert.ok(seen(m, 'back'));
  const n = fight([['back']]);
  n.players[1].blockT = 0.3;
  hit(n);
  wait(n, 2);
  assert.deepEqual([n.bullets[0].owner, n.bullets[0].back], [1, 0]);
});

test('Boomerang Tax with One and Done: the only bullet is back, so the reload ends', () => {
  const m = fight([['one', 'back']]), p = m.players[0];
  p.ammo = 0;
  p.reloadT = 0.5;
  hit(m, 0, { back: 2, pos: v3(p.pos.x + 1.8, p.pos.y + 1, 0), vel: v3(-40, 0, 0) });
  wait(m, 2);
  assert.deepEqual([p.ammo, p.reloadT, m.bullets.length], [1, 0, 0]);
});

test('Rush Hour: only bullets of opponents near you are slower, with the same speed afterwards', () => {
  const m = fight([[], ['rush']]);
  hit(m, 0, { pos: v3(7, 24, 0), vel: v3(20, 0, 0), size: 0.1 });
  hit(m, 0, { pos: v3(-7, 24, 0), vel: v3(20, 0, 0) });
  hit(m, 0, { pos: v3(7, 24, 0), vel: v3(20, 0, 0), owner: 1, by: 1 });
  wait(m);
  const way = m.bullets.map((b) => (b.pos.x - b.prev.x) / DT / 20);
  assert.ok(Math.abs(way[0] - POWER.rushSpeed) < 0.01 && Math.abs(way[1] - 1) < 0.01 && Math.abs(way[2] - 1) < 0.01, way.join());
  assert.ok(Math.abs(m.bullets[0].vel.x - 20) < 0.01);
});

// ---------- On hit ----------
test('Cold Feet: a hit slows for a while, and whoever has the most of them counts', () => {
  const m = fight([['chill', 'chill']]), q = m.players[1];
  q.fx.slow = 1;
  q.fx.slowT = 1;
  hit(m);
  wait(m, 3);
  assert.ok(Math.abs(pace(m, q) - MOVE.speed * 0.7 * 0.7) < 1e-9);
  wait(m, Math.ceil(POWER.chillTime / DT));
  assert.equal(pace(m, q), MOVE.speed);
});

test('Highlighter: more damage for you, a little more for your team', () => {
  const m = fight([['mark'], [], [], []], { teams: teamsOf(2, 2) });
  hit(m);
  wait(m, 5);
  assert.equal(lost(m, 1), 25);
  hit(m, 0, { owner: 2, by: 2 });
  wait(m, 5);
  assert.equal(lost(m, 1), 25 + 30);
  hit(m);
  wait(m, 5);
  assert.equal(lost(m, 1), 25 + 30 + 37.5);
});

test('Vampire heals from shots, but not from the moon', () => {
  for (const child of [false, true]) {
    const m = fight([['vampire']]);
    m.players[0].hp = 50;
    hit(m, 0, { child });
    wait(m, 3);
    assert.equal(m.players[0].hp, child ? 50 : 54.5);
  }
});

test('Personal Space pushes further, but nobody gets so fast that a wall does not stop them', () => {
  const push = (cards: CardId[]): number => { const m = fight([cards]); hit(m); wait(m, 4); return m.players[1].vel.x; };
  assert.ok(push(['knock']) > 1.8 * push([]));
  const most = push(Array(9).fill('knock') as CardId[]);
  assert.ok(most > 26 && most <= topSpeed(1), `${most} m/s`);
});

test('a blocked bullet does not slow or mark its own maker', () => {
  const m = fight([['chill', 'mark']]);
  m.players[1].blockT = 0.3;
  hit(m);
  wait(m, 40);
  assert.ok(lost(m, 0) > 0, 'the test did not hit');
  assert.deepEqual([m.players[0].fx.slowT, m.players[0].fx.mark], [0, 0]);
});

// ---------- Block ----------
test('Free Lunch heals once per block', () => {
  const m = fight([['snack']]);
  m.players[0].hp = 50;
  wait(m, 1, { block: true });
  hit(m, 1);
  hit(m, 1);
  wait(m, 2);
  assert.equal(m.players[0].hp, 60);
});

test('Perfect Timing: early blocks double the damage and halve the wait, late ones do not', () => {
  const early = caught(['parry']), late = caught(['parry'], true);
  assert.equal(early.bullets[0].damage, 2 * GUN.damage);
  assert.ok(early.players[0].blockCd < 1.8);
  assert.equal(late.bullets[0].damage, GUN.damage);
});

test('Umbrella Policy blocks longer and further', () => {
  const m = fight([['brolly']]);
  wait(m, 1, { block: true });
  assert.equal(m.players[0].blockT, 0.5);
  assert.equal(m.players[0].stats.reach, 1.2);
});

test('Switcheroo: both change places, and the bullet flies at the one who fired it', () => {
  const m = caught(['swap']), [a, b] = m.players;
  assert.ok(Math.abs(a.pos.x - 10) < 0.5 && Math.abs(b.pos.x) < 0.5, `${a.pos.x}, ${b.pos.x}`);
  assert.ok(m.bullets[0].vel.x < 0 && dist(m.bullets[0].pos, centre(a)) < 4);
  wait(m, 40);
  assert.ok(lost(m, 1) > 0);
});

test('Switcheroo sends all bullets of a shot back from the new place', () => {
  const m = fight([['swap']]);
  wait(m, 1, { block: true });
  for (let i = 0; i < 3; i++) hit(m, 1);
  wait(m, 2);
  assert.deepEqual([m.bullets.length, m.bullets.filter((b) => b.owner === 0 && b.vel.x < 0).length], [3, 3]);
  wait(m, 40);
  assert.equal(lost(m, 1), 3 * GUN.damage);
});

test('Switcheroo: nobody ends up inside a wall, however large they are', () => {
  const m = fight([['swap', 'tank.e', 'tank.e', 'tank.e']]), { boxes } = m.arena, wall = boxes[1];
  place(m, v3(10, 20, 0), v3(wall.min.x - 0.51, 0, wall.min.z + 1));
  m.swaps.push([m.players[0], m.players[1], [hit(m)]]);
  wait(m);
  const p = m.players[0], h = 0.5 * p.stats.size;
  assert.ok(!boxes.some((b) => p.pos.x + h > b.min.x && p.pos.x - h < b.max.x && p.pos.z + h > b.min.z && p.pos.z - h < b.max.z && p.pos.y + 1.5 * p.stats.size > b.min.y && p.pos.y < b.max.y - 0.01));
});

test('Pep Talk helps the whole team nearby, and all bonuses multiply', () => {
  const m = fight([['pep', 'mood', 'mood', 'lap', 'lap', 'flyer'], [], [], []], { teams: teamsOf(2, 2) }), [a, b, c] = m.players;
  a.blockT = 0.3;
  hit(m, 1);
  wait(m, 2);
  assert.deepEqual([bonus(a), bonus(b), bonus(c)], [1.35, 1, 1.35]);
  Object.assign(a, { hp: 20 });
  a.fx.lap = 1;
  a.fx.fly = 1;
  const near = (x: number, y: number): void => assert.ok(Math.abs(x - y) < 1e-9, `${x} instead of ${y}`);
  near(bonus(a), 1.4 * 1.4 * 1.3 * 1.3 * 1.3 * 1.35);
  near(pace(m, a), MOVE.speed * 1.2 * 1.2 * 1.15 * 1.15);
});

test('Guardian Angle blocks one bullet by itself, without the other cards for blocking', () => {
  const m = fight([['angle', 'snack', 'parry']]), p = m.players[0];
  place(m, v3(0, 0, 0), v3(7, 0, 0));
  p.hp = 50;
  hit(m, 1);
  wait(m, 3);
  assert.deepEqual([p.hp, m.bullets[0].owner, m.bullets[0].damage], [50, 0, GUN.damage]);
  m.bullets = [];
  hit(m, 1);
  wait(m, 3);
  assert.equal(p.hp, 25, 'a second bullet right after');
  wait(m, POWER.angleEvery / DT);
  assert.equal(p.fx.angle, 0);
});

// ---------- Movement ----------
test('New Shoes and Bad Mood make faster, Fun Size too', () => {
  const m = fight([['shoes.r']]);
  assert.ok(Math.abs(pace(m, m.players[0]) - MOVE.speed * 1.24) < 1e-9);
  const n = fight([['mood']]);
  n.players[0].hp = 49;
  assert.ok(Math.abs(pace(n, n.players[0]) - MOVE.speed * 1.2) < 1e-9);
  assert.equal(bonus(n.players[0]), 1.4);
});

test('Spring Chicken gives one more jump in the air', () => {
  for (const [cards, jumps] of [[[], 1], [['jump'], 2], [Array(7).fill('jump'), 8]] as [CardId[], number][]) {
    const m = fight([cards]);
    place(m, v3(0, 0, 0));
    wait(m, 5);
    for (let i = 0; i < 200; i++) wait(m, 1, { jump: i % 8 === 0 });
    m.events.length = 0;
    place(m, v3(0, 0, 0));
    wait(m, 3);
    for (let i = 0; i < 6; i++) wait(m, 6, { jump: true });
    assert.equal(m.events.filter((e) => e.type === 'doubleJump' && e.id === 0).length, jumps, cards.join());
  }
});

test('Heavy Landing hurts opponents nearby, more from higher up, but not through a block', () => {
  const land = (y: number, block = 0): number => {
    const m = fight([['stomp']]);
    place(m, v3(3.2, y, -2), v3(5.2, 0, -2)); // beside the roof in the middle, not inside it
    m.players[1].blockT = block;
    wait(m, 60);
    return lost(m, 1);
  };
  assert.equal(land(0.5), 0);
  const low = land(2), high = land(5);
  assert.ok(low >= 8 && high > low && high <= 35, `${low}, ${high}`);
  assert.equal(land(5, 5), 0);
});

test('Frequent Flyer: a fall costs little and makes the next shots stronger', () => {
  const m = fight([['flyer']]), p = m.players[0];
  place(m, v3(24, -8, 24));
  wait(m, 40);
  assert.equal(lost(m, 0), 9);
  assert.equal(bonus(p), 1.3);
});

test('Tactical Retreat: faster while reloading, and one more jump', () => {
  const m = fight([['retreat']]), p = m.players[0];
  p.jumpsLeft = 0;
  p.ammo = 2;
  wait(m, 1, { reload: true });
  assert.equal(p.jumpsLeft, 1);
  assert.ok(pace(m, p) > MOVE.speed * 1.3);
});

test('Tactical Retreat: one more jump for each copy', () => {
  const m = fight([['retreat', 'retreat']]), p = m.players[0];
  Object.assign(p, { jumpsLeft: 0, ammo: 2 });
  wait(m, 1, { reload: true });
  assert.equal(p.jumpsLeft, 2);
});

// ---------- Body, risk ----------
test('Bubble Wrap softens the first two real hits', () => {
  const m = fight([[], ['wrap']]), after: number[] = [];
  for (const damage of [5, 20, 20, 20]) { hit(m, 0, { damage }); wait(m, 5); after.push(lost(m, 1)); }
  assert.deepEqual(after, [5, 17, 29, 49]);
});

test('Victory Lap: a knock-out heals and reloads, and a won fight helps in the next one', () => {
  const m = fight([['lap']], { rounds: 9, fights: 2 }), p = m.players[0];
  p.hp = 20;
  p.ammo = 1;
  m.players[1].hp = 1;
  hit(m);
  wait(m, 3);
  assert.deepEqual([p.hp, p.ammo], [50, 6]);
  while (phase(m) !== 'countdown') wait(m);
  assert.equal(bonus(p), 1.3);
});

/** Player 0 of this match is a ghost. */
function haunted(cards: CardId[][], rules: Partial<Rules> = {}): Match {
  const m = fight(cards, rules), [p] = m.players;
  Object.assign(p, { hp: 1, ammo: 0 });
  hit(m, 1);
  wait(m, 3);
  assert.ok(p.alive && p.fx.ghost > POWER.ghostTime - 0.1 && !p.hp && p.ammo === p.stats.ammo, 'no ghost');
  m.events = [];
  return m;
}

test('Sore Loser: a ghost cannot be hurt, and is gone for good after its time', () => {
  const m = haunted([['sore']]), [p] = m.players;
  hit(m, 1);
  wait(m, 5);
  assert.ok(p.alive && m.bullets.length === 1, 'a bullet did not go through the ghost');
  wait(m, Math.floor((POWER.ghostTime - 0.3) / DT));
  assert.deepEqual([m.phase, p.alive], ['fight', true]);
  wait(m, Math.ceil(0.4 / DT));
  assert.deepEqual([m.phase, m.winner, p.alive], ['fightOver', 1, false]);
});

test('Sore Loser: a ghost that knocks out the last enemy is back with a quarter of the health, and wins', () => {
  const m = haunted([['sore']]), [p, q] = m.players;
  q.hp = 1;
  hit(m);
  wait(m, 3);
  assert.deepEqual([p.alive, p.hp, p.fx.ghost, q.alive, phase(m), m.winner], [true, p.stats.maxHp * POWER.ghostBack, 0, false, 'fightOver', 0]);
  const back = m.events.filter((e) => e.type === 'effect' && e.card === 'sore');
  assert.ok(back.length === 1 && back[0].type === 'effect' && back[0].id === 0 && dist(back[0].pos, back[0].to) > 1, 'nobody sees it');
});

test('Sore Loser: back only once in a fight, only for an enemy, and in teams the fight goes on', () => {
  const m = haunted([['sore']], { teams: teamsOf(2, 2), friendlyFire: true }), [p, q] = m.players, mate = m.players.find((x) => x.id && x.team === p.team)!;
  mate.hp = q.hp = 1;
  m.hurt(mate, 5, v3(), p);
  wait(m);
  assert.ok(!mate.alive && p.fx.ghost > 0, 'back for a teammate');
  m.hurt(q, 5, v3(), p);
  assert.ok(p.fx.ghost > 0, 'before the end of the step');
  wait(m);
  assert.deepEqual([phase(m), p.fx.ghost, p.hp], ['fight', 0, 25]);
  m.hurt(p, 99, v3(), m.players.find((x) => x.alive && x.team !== p.team)!);
  wait(m);
  assert.deepEqual([p.alive, phase(m), m.winner], [false, 'fightOver', 1]);
});

test('Sore Loser: two ghosts, and whoever is knocked out by the first one can come back for it', () => {
  const m = haunted([['sore'], ['sore']]), [p, q] = m.players;
  q.hp = 1;
  hit(m);
  wait(m, 3);
  assert.deepEqual([p.hp, p.fx.ghost, q.hp, phase(m)], [25, 0, 0, 'fight']);
  assert.ok(q.fx.ghost > 0);
  hit(m, 1);
  wait(m, 3);
  assert.deepEqual([p.alive, q.hp, q.fx.ghost, phase(m), m.winner], [false, 25, 0, 'fightOver', 1]);
});

test('Sore Loser: what a ghost has left behind counts as long as it is a ghost, and its own blast does not end the way back', () => {
  for (const id of [0, 1]) { // the order of the players must not matter
    const m = fight([['sore', 'boom'], ['sore', 'boom']]), p = m.players[id], q = m.players[1 - id];
    q.fx.ghosted = 1;
    still(m, v3(0, 20, 0), v3(1.5, 20, 0));
    m.hurt(p, 999, v3(), q);
    const b = hit(m, id, { pos: centre(p), damage: 999 });
    m.bullets = [];
    m.explode(b, b.damage, null);
    assert.deepEqual([q.alive, p.fx.ghost > 0], [false, true]);
    wait(m);
    assert.deepEqual([p.hp, p.fx.ghost, phase(m), m.winner], [p.stats.maxHp * POWER.ghostBack, 0, 'fightOver', id]);
  }
  const m = haunted([['sore']]), [p, q] = m.players, b = hit(m);
  q.hp = 1;
  p.fx.ghost = DT / 2;
  b.pos.x = q.pos.x;
  wait(m);
  assert.deepEqual([p.alive, q.alive, m.winner], [false, false, null], 'the last bullet of a ghost that is gone only makes it a draw');
});

test('Sore Loser: an old burn does not follow the ghost, Power Nap keeps its health for later, and Victory Lap adds to it', () => {
  const m = fight([['sore', 'nap', 'lap'], ['spicy']]), [p, q] = m.players;
  still(m, v3(0, 0, 7), v3(10, 20, 0)); // on the ground, or nobody naps
  p.hp = 1;
  Object.assign(p.fx, { burn: 50, burnT: 1.5, burnBy: 2 });
  m.hurt(p, 5, v3(), q);
  assert.ok(p.fx.ghost > 0 && !p.fx.burn, 'it still burns');
  const { nap } = p.fx;
  assert.ok(nap > 0);
  wait(m, (POWER.napAfter + 1) / DT);
  assert.ok(p.fx.ghost > 0 && p.fx.still > POWER.napAfter + 0.5, 'it did not stand still as a ghost');
  assert.equal(p.fx.nap, nap);
  q.hp = 1;
  m.hurt(q, 5, v3(), p);
  assert.equal(p.hp, 25 + POWER.lapHeal);
});

test('only so many bullets of one player are in the air, the oldest make room', () => {
  const m = fight([['buck.e', 'buck.e', 'rapid.e', 'rapid.e', 'rapid.e', 'orbs']]), p = m.players[0];
  let last = 0;
  for (let i = 0; i < 300; i++) { p.ammo = 20; wait(m, 1, { fire: true, aim: v3(0, 90, 0) }); last = Math.max(last, m.bullets.length); }
  assert.equal(last, POWER.bulletsEach);
  assert.ok(len(m.bullets.at(-1)!.vel) > 0);
});

// ---------- The cards from 60 to 75 ----------
test('there are 75 cards: 20 common, 30 rare, 15 epic and 10 legendary', () => {
  assert.deepEqual(['common', 'rare', 'epic', 'legendary'].map((t) => CARD_IDS.filter((id) => CARDS[id].tier === t).length), [20, 30, 15, 10]);
});

const still = (m: Match, ...at: V3[]): void => m.players.forEach((p, i) => { if (at[i]) Object.assign(p, { pos: { ...at[i] }, vel: v3() }); });
const modes = (m: Match): number[] => m.bullets.map((b) => b.mode);

test('Hang Time: whoever shoots in the air falls slowly', () => {
  const fall = (cards: CardId[]): number => { const m = fight([cards]), p = m.players[0]; for (let i = 0; i < 60; i++) { p.ammo = 6; wait(m, 1, { fire: true, aim: v3(0, 20, -40) }); } return 20 - p.pos.y; };
  assert.ok(fall([]) > 10, `${fall([])} m`);
  assert.ok(fall(['hang']) < 4.2 && fall(['hang', 'hang']) < 2.4, `${fall(['hang'])} m`);
});

test('Early Bird: stronger and faster, but only in the first seconds', () => {
  const m = fight([['early']]), p = m.players[0];
  assert.deepEqual([bonus(p), pace(m, p)], [1.4, MOVE.speed * 1.2]);
  wait(m, POWER.earlyTime / DT + 1);
  assert.deepEqual([bonus(p), pace(m, p)], [1, MOVE.speed]);
});

test('Loyalty Card: a hit gives a bullet back, but never more than fit', () => {
  const m = fight([['loyal']]), p = m.players[0];
  p.ammo = 5;
  hit(m);
  wait(m, 3);
  assert.equal(p.ammo, 6);
  hit(m);
  wait(m, 3);
  assert.equal(p.ammo, 6);
});

test('Spicy Rounds: the rest of the damage comes in three parts, and a block puts it out', () => {
  for (const block of [false, true]) {
    const m = fight([['spicy'], []]);
    hit(m);
    wait(m, 3);
    assert.equal(lost(m, 1), 25);
    if (block) m.step(m.players.map((_, id) => ({ ...idleCmd(), block: id === 1 })));
    let parts = 0;
    for (let i = 0; i < 4 / DT; i++) { still(m, v3(0, 20, 0), v3(10, 20, 0)); m.events = []; wait(m); parts += m.events.filter((e) => e.type === 'hit').length; }
    assert.deepEqual([lost(m, 1), parts], block ? [25, 0] : [37.5, 3]);
  }
});

test('Spicy Rounds can knock out, and the one who lit the fire gets the point', () => {
  const m = fight([['spicy'], []]);
  m.players[1].hp = 27;
  hit(m);
  for (let i = 0; i < 4 / DT && phase(m) === 'fight'; i++) { still(m, v3(0, 20, 0), v3(10, 20, 0)); wait(m); }
  assert.equal(m.winner, 0);
  assert.ok(m.events.some((e) => e.type === 'death' && e.by === 0));
});

test('Do Not Disturb: a block throws opponents nearby away, others not', () => {
  const m = fight([['shove'], []]), [p, q] = m.players;
  place(m, v3(0, 20, 0), v3(3, 20, 0));
  wait(m, 1, { block: true });
  assert.ok(q.vel.x > 10 && q.vel.y > 3 && p.vel.x === 0, `${q.vel.x}`);
  assert.equal(lost(m, 1), 0.5 * GUN.damage);
  const n = fight([['shove'], []]);
  wait(n, 1, { block: true });
  assert.equal(n.players[1].vel.x, 0);
  const b = fight([['shove'], []]);
  place(b, v3(0, 20, 0), v3(3, 20, 0));
  b.players[1].blockT = 0.3;
  wait(b, 1, { block: true });
  assert.deepEqual([b.players[1].vel.x, lost(b, 1)], [0, 0], 'a block helps, as against blasts');
});

test('Do Not Disturb with Switcheroo: whoever has changed places flies on, away from the new place', () => {
  const m = fight([['shove', 'swap']]), [p, q] = m.players;
  place(m, v3(0, 20, 0), v3(3, 20, 0));
  wait(m, 1, { block: true });
  hit(m, 1);
  for (let i = 0; i < 5 && !m.events.some((e) => e.type === 'effect' && e.card === 'swap'); i++) wait(m);
  assert.ok(q.pos.x < p.pos.x && q.vel.x < -10 && q.vel.y > 0 && !p.vel.x, `${q.pos.x} ${q.vel.x}`);
});

test('Keep the Change: blocked bullets fly out with the next shot, with their damage and without other cards', () => {
  const m = fight([['change', 'boom', 'parry']]), p = m.players[0];
  wait(m, 1, { block: true });
  hit(m, 1);
  hit(m, 1);
  wait(m, 2);
  assert.deepEqual([p.fx.kept, p.fx.keep, m.bullets.map((b) => b.owner)], [2, 2 * GUN.damage, [0, 0]]);
  m.bullets = [];
  wait(m, 1, { fire: true, aim: v3(0, 90, 0) });
  const kept = m.bullets.filter((b) => b.look === LOOK.kept);
  assert.deepEqual([kept.length, kept[0].damage, kept[0].blast, kept[0].child, p.fx.kept], [2, 2 * GUN.damage, 0, true, 0]);
  assert.equal(new Set(m.bullets.map((b) => b.id)).size, 3);
  p.fx.kept = POWER.bulletsEach;
  p.blockT = 0.3;
  hit(m, 1);
  wait(m, 2);
  assert.ok(m.bullets.some((b) => b.by === 1 && b.owner === 0));
  assert.equal(p.fx.kept, POWER.bulletsEach);
});

test('Keep the Change: what was kept flies like the own shot, with Slow News, Seeker and Pep Talk', () => {
  const m = fight([['change', 'orbs', 'pep']]), p = m.players[0], fall = (b: Bullet): number => { const { y } = b.vel; wait(m); return y - b.vel.y; };
  Object.assign(p.fx, { kept: 1, keep: 25, pep: 1, pepT: 1 });
  wait(m, 1, { fire: true, aim: v3(0, 90, 0) });
  const [b] = m.bullets.filter((x) => x.look === LOOK.kept);
  assert.deepEqual([b.damage, fall(b)], [25 * (1 + POWER.pepMore), 0]);
  const n = fight([['change', 'homing']]);
  Object.assign(n.players[0].fx, { kept: 1, keep: 25 });
  wait(n, 1, { fire: true, aim: v3(0, 90, 0) });
  assert.deepEqual(n.bullets.map((x) => x.homing), [1, 1]);
});

test('Power Nap: heals who stands still, only so much per fight', () => {
  const m = fight([['nap']]), p = m.players[0];
  place(m, v3(), v3(7, 0, 0));
  p.hp = 10;
  wait(m, Math.floor(POWER.napAfter / DT) - 10);
  assert.equal(p.hp, 10);
  wait(m, 60, { moveX: 1 });
  assert.equal(p.hp, 10);
  place(m, v3(), v3(7, 0, 0));
  wait(m, 10 / DT);
  assert.ok(Math.abs(p.hp - 60) < 1e-6, `${p.hp}`);
});

test('a second Power Nap heals twice as fast, and twice as much', () => {
  const [one, two] = [1, 2].map((n) => {
    const m = fight([Array(n).fill('nap') as CardId[]]), p = m.players[0];
    place(m, v3(), v3(7, 0, 0));
    p.hp = 1;
    wait(m, 3 / DT);
    return p.hp - 1;
  });
  assert.ok(one > 20 && Math.abs(two / one - 2) < 1e-6, `${one} ${two}`);
});

test('Excuse Me: running into somebody hurts and throws them, a block stops it', () => {
  for (const block of [0, 9]) {
    const m = fight([['ram'], []]), [p, q] = m.players;
    place(m, v3(), v3(1.6, 0, 0));
    p.vel = v3(9);
    q.blockT = block;
    let back = 0;
    for (let i = 0; i < 12; i++) { wait(m, 1, { moveX: 1 }); back = Math.min(back, p.vel.x); }
    assert.equal(lost(m, 1), block ? 0 : 35);
    assert.ok(block ? back < -3 : q.pos.x > 2.5, `${back} ${q.pos.x}`);
  }
  assert.match(chipsOf(CARDS.ram).map((c) => c.words).join(), /block/, 'the ticket does not say it');
});

/** Player 0 shoots at the floor of Crossing from high above, player 1 is far away. */
function atFloor(cards: CardId[], steps = 6): Match {
  const m = fight([cards]);
  hit(m, 0, { pos: v3(0, 3, 0), vel: v3(0, -40, 0) });
  for (let i = 0; i < steps; i++) { still(m, v3(0, 25, 0), v3(20, 25, 0)); wait(m); }
  return m;
}

test('Family Pack: breaks into three at the first wall, which go on without other cards but keep bouncing', () => {
  const m = atFloor(['pack', 'bounce', 'boom']), kids = m.bullets.filter((b) => b.child);
  assert.deepEqual([kids.length, m.bullets.length], [3, 4], 'the large one bounces on');
  assert.ok(kids.every((b) => b.look === LOOK.kid && b.child && !b.blast && b.bounces === 1 && b.vel.y > 0 && b.damage < GUN.damage));
  assert.ok(m.events.some((e) => e.type === 'explode'));
  assert.equal(new Set(m.bullets.map((b) => b.id)).size, 4);
  assert.equal(atFloor(['pack', 'pack']).bullets.length, 6);
});

test('at a wall every card does its part: small ones, blast, slime, and then the bullet flies home', () => {
  const at = (...cards: CardId[]): [number, number[], number[]] => { const m = atFloor(cards), of = (e: string): number => m.events.filter((x) => x.type === e).length; return [of('explode'), modes(m), m.bullets.map((b) => b.back)]; };
  assert.deepEqual(at('boom', 'back'), [1, [MODE.fly], [2]]);
  assert.deepEqual(at('cling', 'back'), [0, [MODE.stuck, MODE.fly], [0, 2]]);
  assert.deepEqual(at('boom', 'cling'), [1, [MODE.stuck], [0]]);
  assert.deepEqual(at('boom', 'cling', 'back', 'pack'), [1, [MODE.fly, MODE.fly, MODE.fly, MODE.stuck, MODE.fly], [0, 0, 0, 0, 2]]);
});

test('Late Bloomer grows also what a bullet leaves at a wall', () => {
  const slime = (age: number): number => { const m = fight([['bloom', 'cling']]), s = m.players[0].stats; still(m, v3(0, 25, 0), v3(20, 25, 0)); hit(m, 0, { pos: v3(0, 0.3, 0), vel: v3(0, -40, 0), life: flightOf(s.bulletSpeed) - age }); wait(m, 2); return m.bullets[0].damage / s.damage / POWER.clingDamage; };
  assert.ok(Math.abs(slime(1) - slime(0) - POWER.bloomMore) < 1e-6 && slime(0) < 1.1, `${slime(0)} ${slime(1)}`);
});

test('Boomerang Tax: a slow bullet gets as far as a normal one before it turns', () => {
  const far = (...cards: CardId[]): number => { const m = fight([cards]), s = m.players[0].stats, b = hit(m, 0, { pos: v3(0, 20, 0), vel: v3(0, 0, s.bulletSpeed) }); for (let i = 0; i < 300 && b.back === 1; i++) { still(m, v3(0, 25, 0), v3(20, 25, 0)); wait(m); } return b.pos.z; };
  assert.ok(Math.abs(far('back') - 32) < 1.5 && Math.abs(far('back', 'orbs') - 32) < 1.5 && Math.abs(far('back', 'homing') - 32) < 1.5 && far('back', 'sniper') > 60);
});

test('Personal Space with Boomerang Tax: also a hit from behind pushes away from the shooter', () => {
  const push = (...cards: CardId[]): number => { const m = fight([cards]), q = m.players[1], c = centre(q); hit(m, 0, { back: 2, pos: v3(c.x + 2, c.y, c.z), vel: v3(-40, 0, 0) }); wait(m, 5); return q.vel.x; };
  assert.ok(push('back', 'knock') > 1 && push('back') < -1, `${push('back', 'knock')} ${push('back')}`);
  assert.ok(push('back', 'knock', 'boom') > push('back', 'knock'), 'the blast of Boom pulls them back');
});

test('Rubber Rounds: a bullet leaves a blast, small ones and one slime at the first wall, and bounces on', () => {
  const m = atFloor(['boom', 'bounce.r', 'cling', 'pack']), large = m.bullets.filter((b) => !b.child && b.mode === MODE.fly);
  assert.deepEqual([large.length, large[0].bounces, large[0].blast], [1, 2, 2.4 * POWER.popLess]);
  assert.equal(m.bullets.filter((b) => b.mode === MODE.stuck).length, 1);
  assert.equal(m.events.filter((e) => e.type === 'explode').length, 1);
});

test('Rubber Rounds and Through and Through: at cover one bullet goes through and another one bounces off', () => {
  const m = fight([['bounce', 'pierce']]), box = m.boxes.find((b) => b.kind === 'cover')!, at = (box.min.y + box.max.y) / 2, z = (box.min.z + box.max.z) / 2;
  hit(m, 0, { pos: v3(box.max.x + 1, at, z), vel: v3(-40, 0, 0) });
  for (let i = 0; i < 3; i++) { still(m, v3(0, 25, 0), v3(20, 25, 0)); wait(m); }
  assert.deepEqual(m.bullets.map((b) => [Math.sign(b.vel.x), b.bounces, b.pierce]).sort(), [[-1, 1, 1], [1, 0, 0]]);
});

test('Clingy: sticks, waits for an opponent, and goes off at the end, however many there are', () => {
  const m = atFloor(['cling']), [, q] = m.players;
  assert.deepEqual(modes(m), [MODE.stuck]);
  q.pos = v3(1.5, 0, 0);
  wait(m);
  assert.equal(m.bullets.length, 0);
  assert.ok(lost(m, 1) > 5 && m.events.some((e) => e.type === 'explode' && e.direct));
  const late = atFloor(['cling'], POWER.clingTime / DT + 10);
  assert.ok(!late.bullets.length && late.events.some((e) => e.type === 'explode' && !e.direct));
  const many = atFloor(['cling']);
  for (let i = 0; i < 20; i++) { hit(many, 0, { id: 2000 + i, pos: v3(i % 3, 3, 0), vel: v3(0, -40, 0) }); still(many, v3(0, 25, 0), v3(20, 25, 0)); wait(many); }
  for (let i = 0; i < 8; i++) { still(many, v3(0, 25, 0), v3(20, 25, 0)); wait(many); }
  assert.equal(many.bullets.length, 21);
});

test('Echo Chamber: the same shot again from the same place, half as strong, with all cards', () => {
  const m = fight([['echo', 'boom']]), p = m.players[0];
  wait(m, 1, { fire: true, aim: v3(0, 60, -10) });
  const [b, echo] = m.bullets, from = { ...echo.pos };
  assert.deepEqual([b.mode, echo.mode, echo.damage, echo.blast, echo.child], [MODE.fly, MODE.wait, GUN.damage / 2, 2.4, false]);
  p.pos = v3(5, 20, 5);
  wait(m, POWER.echoAfter / DT - 2);
  assert.deepEqual(echo.pos, from);
  wait(m, 5);
  assert.ok(dist(echo.pos, from) > 1 && echo.mode === MODE.fly);
});

/** Which of the next shots of player 0 are a Vacuum Cleaner. */
function vacuums(m: Match, shots: number): number[] {
  const [p] = m.players, found: number[] = [];
  for (let n = 1, i = 0; n <= shots; i++) {
    assert.ok(i < 3000, 'the gun is stuck');
    m.bullets = [];
    still(m, v3(0, 20, 0), v3(10, 20, 0));
    p.hp = p.stats.maxHp;
    const was = p.shots;
    wait(m, 1, { fire: true, aim: v3(p.pos.x, 90, p.pos.z - 10) });
    if (p.shots === was) continue;
    const open = m.bullets.filter((b) => b.mode === MODE.hoover).length;
    assert.ok(open < 2, 'only the first bullet of a shot is one');
    if (open) found.push(n);
    n++;
  }
  return found;
}

test('Vacuum Cleaner: every 6th shot, whatever the size of the magazine, also across a reload and without ammo', () => {
  for (const more of [[], ['mag.r'], ['sniper'], ['buck'], ['cheque']] as CardId[][]) assert.deepEqual(vacuums(fight([['vacuum', ...more]]), 13), [6, 12], more.join());
  const m = fight([['vacuum']]), [p] = m.players;
  assert.deepEqual(vacuums(m, 4), []);
  wait(m, 1, { reload: true });
  assert.ok(p.reloadT > 0, 'no reload');
  assert.deepEqual(vacuums(m, 2), [2], 'the count goes on after a reload');
});

test('Vacuum Cleaner: pulls opponents and bursts', () => {
  const n = fight([['vacuum']]), [, r] = n.players;
  place(n, v3(-20, 25, 0), v3(5, 0, 0));
  hit(n, 0, { mode: MODE.hoover, pos: v3(0, 3, 0), vel: v3(0, -40, 0) });
  wait(n, 40);
  assert.equal(n.bullets[0]?.mode, MODE.hole);
  assert.ok(r.pos.x < 2.5 && r.hp === 100, `${r.pos.x}`);
  wait(n, POWER.vacuumTime / DT);
  assert.ok(n.bullets.length === 0 && r.hp < 80, `${r.hp}`);
});

// It counted one bullet, so with Scatterbrain the burst did less than the shot it came from.
test('Vacuum Cleaner: the burst counts the whole shot with its bonuses, and those of the bullet only once', () => {
  for (const more of [[], ['buck'], ['buck.e', 'buck.e'], ['buck', 'early'], ['buck', 'coin'], ['buck', 'last']] as CardId[][]) {
    const m = fight([['vacuum', ...more]]), [p, q] = m.players, late = more.includes('last');
    Object.assign(p.fx, { vacs: POWER.vacuumEvery - 1, coin: 1, early: more.includes('early') ? 9 : 0 });
    if (late) p.ammo = 1;
    const once = (more.includes('coin') ? POWER.coin[1] : 1) * (late ? 1 + POWER.lastMore * (p.stats.ammo - 1) : 1), shot = shotDamage(p) * once;
    m.step([{ ...idleCmd(), fire: true, aim: v3(0, 60, -10) }, idleCmd()]);
    const b = m.bullets.find((x) => x.mode === MODE.hoover)!;
    assert.ok(Math.abs(b.damage * p.stats.pellets - shot) < 1e-6, `${more}: a bullet does ${b.damage}`);
    m.bullets = [b];
    q.stats.maxHp = q.hp = 1e6;
    still(m, v3(0, 20, 0), v3(10, 20, 0));
    b.pos = { ...centre(q) };
    m.events = [];
    for (let i = 0; i < POWER.vacuumTime / DT + 2; i++) { still(m, v3(0, 20, 0), v3(10, 20, 0)); if (m.bullets[0]?.mode === MODE.hole) m.bullets[0].pos = { ...centre(q) }; wait(m); }
    const [burst, ...others] = m.events.flatMap((e) => (e.type === 'hit' && e.id === 1 ? [e.damage] : []));
    assert.ok(!others.length && Math.abs(burst / shot - POWER.vacuumDamage * POWER.splash) < 1e-6, `${more}: ${burst} of ${shot}`);
  }
});

/** The state of a match as it reaches a guest. */
const over = (m: Match): MatchState => sent({ t: 'st', g: 0, n: 0, ack: 0, e: [], s: m.save() }).s;
/** Player 0 has the piano, and the others stay where they are until it has landed. */
function falls(m: Match, ...at: V3[]): void {
  for (let i = 0; i < 1 / DT; i++) { still(m, ...at); wait(m); if (!m.bullets.length) return; }
  assert.fail('it never lands');
}
const pianos = (m: Match): Bullet[] => m.bullets.filter((b) => b.look === LOOK.piano);

test('Special Delivery: one piano when an enemy drops below half health, however that happens, and not again in this fight', () => {
  const m = fight([['piano']]), [, q] = m.players, at = [v3(-15, 25, 0), v3(7, 0, 0)];
  still(m, ...at);
  q.hp = 50;
  wait(m, 9);
  assert.equal(m.bullets.length, 0, 'half is not below half');
  const n = fight([['piano', 'glass']]);
  still(n, ...at);
  n.players[1].hp = 50;
  wait(n);
  assert.equal(pianos(n).length, 1, 'half counts when the next shot is enough');

  q.stats.maxHp = 1000;
  q.hp = 499;
  still(m, ...at);
  wait(m);
  const [b] = pianos(m);
  assert.deepEqual([m.bullets.length, b.damage, b.size, b.owner], [1, GUN.damage * POWER.pianoDamage, POWER.pianoSize, 0]);
  assert.ok(b.mode === MODE.hang && b.pos.y > POWER.pianoHeight, `${b.pos.y} m high`);
  falls(m, ...at);
  assert.equal(q.hp, 444);
  q.hp = 1000;
  wait(m);
  q.hp = 100;
  for (let i = 0; i < 1 / DT; i++) { still(m, ...at); wait(m); assert.equal(m.bullets.length, 0, 'a second one'); }
});

test('Special Delivery: it hits whoever runs at a wall, and does not land on top of the wall', () => {
  const m = fight([['piano']]), [, q] = m.players;
  m.load({ ...m.save(), arenaIndex: ARENAS.findIndex((a) => a.name === 'Two Castles') });
  const wall = m.boxes.find((b) => b.min.x === 15.5 && b.min.z > 0)!; // its side at x = 16.9 looks to where the player comes from
  for (const away of [0.6, 1, 1.4]) {
    still(m, v3(0, 60, 0), v3(wall.max.x + away, wall.min.y, 5));
    Object.assign(q, { hp: 400, vel: v3(-MOVE.speed) });
    q.stats.maxHp = 1000;
    q.fx.piano = 0;
    const { pos } = q;
    for (let i = 0; i < 70 && q.hp === 400; i++) {
      if (m.bullets[0]?.mode !== MODE.fly) Object.assign(q, { pos: { ...pos }, vel: v3(-MOVE.speed) }); // runs on when it lets go
      m.step([idleCmd(), { ...idleCmd(), moveX: -1 }]);
    }
    assert.ok(q.pos.x < wall.max.x + 0.52, `${away}: the player is ${q.pos.x - wall.max.x} m from the wall`);
    assert.ok(q.hp < 400, `${away} m before the wall it did not hit`);
    m.bullets = [];
  }
});

/** Player 1 runs along x, far above everything, and has just dropped below half health. */
function chased(cards: CardId[][] = [['piano']], rules: Partial<Rules> = {}): { m: Match; b: Bullet; go: (steps?: number) => void } {
  const m = fight(cards, rules), q = m.players[1];
  let x = 10;
  const go = (steps = 1): void => { for (let i = 0; i < steps; i++) { still(m, v3(0, 20, 0), v3(x += 0.1, 20, 0), v3(0, 20, 9), v3(10, 20, 9)); q.vel = v3(6); wait(m); } };
  q.hp = 40;
  go();
  const [b] = pianos(m);
  assert.equal(b?.mode, MODE.hang, 'no piano');
  return { m, b, go };
}
const HANGS = Math.round(POWER.pianoHang / DT);

test('Special Delivery: it hangs above the enemy for 0.65 seconds, follows, touches nobody, and then falls ahead of them', () => {
  assert.equal(HANGS, 39);
  const { m, b, go } = chased(), q = m.players[1];
  q.blockT = 9; // a block does not reach it yet
  for (let i = 1; i < HANGS; i++) {
    assert.equal(b.mode, MODE.hang, `it falls after ${i} steps`);
    assert.ok(dist(b.pos, add(centre(q), v3(0, POWER.pianoHeight, 0))) < 1e-9, `after ${i} steps it is not above them`);
    b.pos.y = centre(q).y; // even right in front of somebody it does nothing
    go();
  }
  assert.deepEqual([q.hp, b.owner, b.mode, b.skip, b.damage, b.size], [40, 0, MODE.fly, -1, GUN.damage * POWER.pianoDamage, POWER.pianoSize]);
  const ahead = b.pos.x - q.pos.x, falls = m.events.filter((e) => e.type === 'effect' && e.card === 'piano' && e.to.y < e.pos.y);
  assert.ok(Math.abs(ahead - (q.vel.x * 0.8 * POWER.pianoHeight) / POWER.pianoSpeed + 0.4) < 1e-9 && ahead > 0, `${ahead} m ahead`);
  assert.deepEqual([falls.length, b.vel], [1, v3(0, -POWER.pianoSpeed, 0)]);
  for (let i = 0; i < 30 && b.owner === 0; i++) go();
  assert.deepEqual([q.hp, b.owner], [40, 1], 'when it falls, a block sends it back');
});

test('Special Delivery: it falls also without its sender and on whoever is healed, and not on somebody who is out or a ghost', () => {
  const later = (change: (m: Match) => void, cards: CardId[][] = [['piano']]): { m: Match; hurt: boolean } => {
    const { m, go } = chased(cards, { teams: teamsOf(2, 2) });
    go(9);
    change(m);
    m.events = [];
    go();
    const gone = !pianos(m).length;
    go(50);
    const hurt = m.events.some((e) => e.type === 'hit' && e.id === 1 && e.damage === GUN.damage * POWER.pianoDamage);
    assert.equal(gone, !hurt);
    assert.equal(m.phase, 'fight');
    return { m, hurt };
  };
  assert.ok(later((m) => m.hurt(m.players[0], 999, v3(), null)).hurt, 'the sender is out');
  assert.ok(later((m) => { m.players[1].hp = 100; }).hurt, 'healed');
  assert.ok(!later((m) => m.hurt(m.players[1], 999, v3(), null)).hurt, 'out');
  const ghost = later((m) => m.hurt(m.players[1], 999, v3(), null), [['piano'], ['sore']]);
  assert.ok(ghost.m.players[1].fx.ghosted && !ghost.hurt, 'a ghost');
  const { m, go } = chased();
  m.hurt(m.players[0], 999, v3(), null);
  go(2);
  assert.deepEqual([m.phase, m.bullets.length], ['fightOver', 0]);
});

test('Special Delivery: it hangs right below a roof, also of glass, and finds its height again when they run on', () => {
  const { m, b, go } = chased(), q = m.players[1], open = ({ x, y, z }: V3): boolean => !segBoxes(v3(x, y, z), v3(0, POWER.pianoHeight, 0), m.boxes);
  const at = (pos: V3): number => { still(m, v3(0, 60, 0), pos); wait(m); return b.pos.y - centre(q).y; };
  go();
  m.load({ ...m.save(), arenaIndex: ARENAS.findIndex((a) => a.name === 'Dirty Dishes') });
  [m.bullets[0]] = [b];
  const roof = m.arena.boxes.findIndex((x) => x.glass && x.max.y - x.min.y < 1 && x.min.y > 3), { min, max } = m.arena.boxes[roof], below = v3((min.x + max.x) / 2, min.y - 2.5, (min.z + max.z) / 2);
  assert.ok(open(v3(0, 60, 0)) && !open(below), 'no glass above');
  assert.ok(at(below) > 0 && b.pos.y < min.y, `${b.pos.y} is not below the glass at ${min.y}`);
  assert.equal(at(v3(0, 60, 9)), POWER.pianoHeight);
  assert.ok(at(below) < 3);
  m.panes = [[roof, 0]];
  at(below);
  assert.ok(b.pos.y > max.y, 'the glass is broken');
  assert.equal(b.mode, MODE.hang);
});

test('Special Delivery: a match that is saved and sent while it hangs goes on in the same way', () => {
  const { m, b, go } = chased(), copy = new Match(m.rules, 1);
  go(12);
  copy.load(over(m));
  assert.deepEqual([pianos(copy)[0]?.mode, pianos(copy)[0]?.skip], [MODE.hang, 1]);
  let fell = 0;
  for (let i = 0; i < 60 && m.players[1].hp === 40; i++) {
    const [c] = pianos(copy);
    assert.ok(c.mode === b.mode && dist(c.pos, b.pos) < 0.01, `after ${i} steps it is somewhere else`);
    fell += Number(b.mode === MODE.fly);
    for (const x of [m, copy]) { still(x, v3(0, 20, 0), v3(20, 20, 0)); wait(x); }
  }
  assert.ok(fell > 2);
  assert.deepEqual([m.players[1].hp, copy.players[1].hp], [0, 0]);
});

test('Special Delivery: other bullets of the sender do not push it out of the air', () => {
  const { m, b, go } = chased(), many = POWER.bulletsEach + 20;
  for (const mode of [MODE.hang, MODE.fly]) {
    while (b.mode !== mode) go();
    for (let i = 0; i < many; i++) hit(m, 0, { id: 5000 + i, pos: v3(0, 40, i), vel: v3(0, 1, 0) });
    wait(m);
    assert.ok(m.bullets.length <= POWER.bulletsEach + 1 && m.bullets.includes(b) && b.mode === mode, `${m.bullets.length} bullets`);
  }
});

test('Special Delivery: a guest sees it for half a second and more, right above whoever it is for', () => {
  for (const victim of [0, 1]) for (const delay of [0, 5]) { // steps for one way: 5 are 167 ms there and back
    const o = online(delay), { host, guest } = o, start = host.save(), at = [v3(8, 0, -0.5), v3(-2, 0, -7)], where = `${victim ? 'the guest' : 'the host'}, ${delay} steps`;
    start.arenaIndex = 0;
    start.players[1 - victim].cards = ['piano'];
    host.load(start);
    while (host.phase !== 'fight') o.step();
    host.players.forEach((p, i) => Object.assign(p, { pos: { ...at[i] }, prev: { ...at[i] }, vel: v3() }));
    for (let i = 0; i < 30; i++) o.step();
    host.players[victim].hp = 40;
    let steps = 0, high = 99;
    for (let k = 1; k < 150; k++) {
      o.step();
      const [b] = pianos(guest);
      if (!b) continue;
      steps++;
      assert.ok(b.pos.y < high + 0.3, `${where}: it goes up`);
      high = b.pos.y;
      if (b.mode === MODE.hang) assert.ok(Math.hypot(b.pos.x - guest.players[victim].pos.x, b.pos.z - guest.players[victim].pos.z) < 0.01, `${where}: not above them`);
    }
    assert.ok(host.players[victim].hp <= 0, `${where}: it did not hit`);
    assert.ok(steps * DT >= 0.5, `${where}: seen for ${(steps * DT).toFixed(2)} s`);
  }
});

test('Special Delivery: a block sends it back, and everybody gets an own one from everybody', () => {
  const m = fight([['piano']]), [, q] = m.players;
  Object.assign(q, { hp: 40, blockT: 9 });
  for (let i = 0; i < 1 / DT && m.bullets[0]?.owner !== 1; i++) { still(m, v3(-15, 25, 0), v3(7, 0, 0)); wait(m); }
  assert.deepEqual([q.hp, m.bullets[0]?.owner], [40, 1]);
  const n = fight([['piano'], ['piano'], ['piano']], { teams: teamsOf(2, 2) }), up = n.players.map((_, i) => v3(i * 9 - 14, 20, 0));
  for (const p of n.players) p.hp = 40;
  still(n, ...up);
  wait(n);
  const from = (id: number): number => pianos(n).filter((b) => b.by === id).length;
  assert.deepEqual(n.players.map((p) => from(p.id)), n.players.map((p) => (p.stats.piano ? 2 : 0)));
  assert.equal(new Set(n.bullets.map((b) => b.id)).size, 6);
  wait(n);
  assert.equal(pianos(n).length, 6);
});

test('Special Delivery: who already had one is saved, sent and forgotten in the next fight', () => {
  const m = fight([['piano']], { fights: 2 }), [p, q] = m.players;
  q.hp = 40;
  wait(m);
  assert.equal(pianos(m).length, 1);
  const copy = new Match(m.rules, 1);
  copy.load(over(m));
  assert.equal(copy.players[1].fx.piano, 1);
  copy.bullets = [];
  copy.players[1].hp = 40;
  wait(copy, 9);
  assert.equal(copy.bullets.length, 0, 'forgotten after a message');
  m.hurt(q, 99, v3(), p);
  while (m.fight === 1) wait(m);
  assert.equal(q.fx.piano, 0);
});

test('Special Delivery: below a roof, for giants and for dwarfs it starts in the open and arrives', () => {
  const m = fight([['piano']]), [p, q] = m.players, start = m.save();
  let roofs = 0;
  for (const [i, a] of ARENAS.entries()) {
    for (const size of [0.4, 1, 1.8]) for (const spot of a.spawns.flat()) {
      m.load({ ...start, arenaIndex: i, clock: 0 });
      q.stats.size = size;
      Object.assign(p, { pos: v3(0, 60, 0), prev: v3(0, 60, 0) });
      m.moveTo(q, spot);
      q.hp = 40;
      m.events = [];
      wait(m);
      const [b] = pianos(m), c = centre(q), where = `${a.name}, size ${size}`;
      assert.ok(b?.mode === MODE.hang && b.pos.y > c.y, `${where}: no piano`);
      if (b.pos.y - c.y < POWER.pianoHeight - 0.01) roofs++;
      const { pos } = q;
      for (let k = 0; k < 70 && q.hp === 40; k++) {
        assert.ok(b.mode !== MODE.hang || !m.boxes.some(({ min, max }) => b.pos.x > min.x && b.pos.x < max.x && b.pos.y > min.y && b.pos.y < max.y && b.pos.z > min.z && b.pos.z < max.z), `${where}: it hangs inside a block`);
        q.pos = { ...pos }; q.vel = v3(); wait(m);
      }
      assert.ok(q.hp < 40, `${where}: it did not arrive`);
    }
  }
  assert.ok(roofs > 20, `only ${roofs} times below a roof`);
});

test('Clearance Sale: a reload throws bullets for each used one, in all directions', () => {
  const m = fight([['sale', 'boom']]), p = m.players[0];
  p.ammo = 1;
  wait(m, 1, { reload: true });
  assert.equal(m.bullets.length, 5 * POWER.saleEach);
  assert.ok(m.bullets.every((b) => b.child && !b.blast && b.look === LOOK.sale && b.damage === p.stats.damage));
  assert.ok(Math.abs(m.bullets.reduce((sum, b) => sum + b.vel.x, 0)) < 5);
  assert.equal(new Set(m.bullets.map((b) => b.id)).size, 15);
});
