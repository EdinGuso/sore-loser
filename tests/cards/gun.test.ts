// Cards for the gun and its shots: one small test for each special effect.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LAST_WORD, statsFor } from '../../src/sim/cards/cards.ts';
import type { CardId } from '../../src/sim/cards/cards.ts';
import { BODY, DT, GUN, MOVE, POWER } from '../../src/sim/config.ts';
import { centre, eye, LOOK, Match, MODE } from '../../src/sim/match/match.ts';
import { add, dist, sub, v3 } from '../../src/sim/math.ts';
import type { V3 } from '../../src/sim/math.ts';
import { useful } from '../../src/sim/cards/offer.ts';
import { bonus, pace, shotDamage } from '../../src/sim/cards/powers.ts';
import { idleCmd } from '../../src/sim/online/sync.ts';
import '../helpers/no-intro.ts';
import { wait, place, fight, hit, still } from '../helpers/card-fight.ts';

// ---------- Gun ----------
/** Damage, size and look of the next shot, without what the other cards give to every shot. */
const next = (m: Match): [number, number, number] => {
  const [{ stats: s }] = m.players;
  m.bullets = [];
  m.players[0].fireCd = 0;
  wait(m, 1, { fire: true, aim: v3(0, 90, 0) });
  const [b] = m.bullets;
  return [b.damage / s.damage, b.size / s.bulletSize, b.look];
};

test('Last Word: only the last bullet is stronger, by half a shot for each bullet of the gun, and three times as large', () => {
  for (const [more, ammo, by] of [[[], 6, LAST_WORD], [['mag'], 10, 6], [['sniper'], 4, 3], [['last'], 6, LAST_WORD ** 2]] as [CardId[], number, number][]) {
    const m = fight([['last', ...more]]), [p] = m.players;
    assert.equal(p.stats.ammo, ammo);
    assert.deepEqual(next(m), [1, 1, LOOK.normal], more.join());
    p.ammo = 2;
    assert.deepEqual(next(m), [1, 1, LOOK.normal], more.join());
    assert.deepEqual(next(m), [by, POWER.lastSize, LOOK.last], `${more}: two copies are not larger than one`);
  }
  assert.equal(LAST_WORD, 4);
  const m = fight([['last', 'sniper', 'sniper', 'sniper']]), [{ stats }] = m.players;
  assert.equal(stats.ammo, 1);
  assert.ok(Math.abs(stats.damage / statsFor(['sniper', 'sniper', 'sniper']).damage - 1.5) < 1e-9, 'whoever had Last Word first keeps it when only one bullet is left');
});

test('Last Word makes nothing else larger: not the blast, and no shot that is paid with health', () => {
  const m = fight([['last', 'boom', 'cheque']]), [p] = m.players;
  p.ammo = 1;
  const fired = [LOOK.last, LOOK.paid, LOOK.paid].map((look) => { const shot = next(m); wait(m); assert.equal(shot[2], look); return [...shot.slice(0, 2), m.bullets[0].blast / p.stats.blast]; }); // the step between them begins the reload
  assert.deepEqual(fired, [[LAST_WORD, POWER.lastSize, 1], [1, 1, 1], [1, 1, 1]]);
  const v = fight([['last', 'vacuum', 'big.e']]), [q] = v.players;
  Object.assign(q, { ammo: 1 });
  q.fx.vacs = POWER.vacuumEvery - 1;
  next(v);
  assert.deepEqual([v.bullets[0].mode, v.bullets[0].size], [MODE.hoover, q.stats.bulletSize * POWER.lastSize]);
});

test('Last Word with One and Done: every shot is the last one, and the values of the gun say so', () => {
  const one = statsFor(['one']);
  for (const [cards, by] of [[['last'], 1.5], [['last', 'last'], 2.25], [['last', 'loyal'], 1.5 * 1.1]] as [CardId[], number][]) {
    assert.ok(cards.every((id, i) => useful(['one', ...cards.slice(0, i)], id)) && useful(cards, 'one'), cards.join());
    const m = fight([['one', ...cards]]), [p] = m.players;
    assert.ok(Math.abs(p.stats.damage / one.damage - by) < 1e-9, `${p.stats.damage}`);
    assert.equal(p.stats.bulletSize, one.bulletSize * POWER.lastSize);
    p.ammo = 1 + p.stats.loyal;
    for (let n = p.ammo; n > 0; n--) assert.deepEqual(next(m), [1, 1, LOOK.last], `${cards} with ${n}: twice as strong as the receipt says`);
  }
});

/** Player 0 with these cards touches this side of a block and shoots the last bullet of the gun there. to: where, as steps from the eye. Returns how far the bullet gets along x and z. */
function beside(cards: CardId[], to: V3): { far: V3; hit: boolean } {
  const m = fight([['last', ...cards]]), [p] = m.players, box = m.boxes.find((b) => b.kind === 'cover')!, half = BODY.half * p.stats.size;
  const at = v3(box.max.x + half + 1e-3, box.min.y, (box.min.z + box.max.z) / 2);
  place(m, at, v3(0, 35, 20));
  p.ammo = 1;
  m.events = [];
  for (let i = 0; i < 9; i++) { Object.assign(p, { pos: { ...at }, vel: v3() }); wait(m, 1, { fire: !i, aim: add(eye(p), to) }); }
  const [b] = m.bullets, hit = m.events.some((e) => e.type === 'impact');
  assert.ok(b || hit, 'no shot');
  return { far: b ? sub(b.pos, at) : v3(), hit };
}

test('the large last bullet does not get stuck in the barrel and does not skip a wall, also beside a wall and for somebody small', () => {
  for (const cards of [[], ['big.e'], ['small'], ['small', 'small', 'small'], ['small', 'small', 'big.e', 'big.e']] as CardId[][]) {
    const name = cards.join(), along = beside(cards, v3(0, 0, 5)), into = beside(cards, v3(-5, 0, 0));
    assert.ok(!along.hit && along.far.z > 5, `${name}: along the wall it gets ${along.far.z} m`);
    assert.ok(into.hit && into.far.x === 0, `${name}: it flies through the wall`);
  }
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
  assert.equal(m.events.filter((e) => e.type === 'shoot' && e.look === LOOK.paid).length, 3, 'from 15 to 10, and then nothing more');
  for (const more of [[], ['last'], ['retreat'], ['reload.r'], ['sniper']] as CardId[][]) for (const held of [true, false]) {
    const n = fight([['cheque', ...more]], { health: 300 }), q = n.players[0], looks: number[] = [], name = `${more} ${held ? 'held' : 'clicked'}`;
    for (let i = 0; i < 600; i++) { n.events = []; wait(n, 1, { ...fire, fire: held || i % 15 < 5 }); for (const e of n.events) if (e.type === 'shoot' && e.id === 0) looks.push(e.look); }
    const first = looks.indexOf(LOOK.paid), paid = looks.filter((x) => x === LOOK.paid).length;
    assert.equal(first, q.stats.ammo, `${name}: the bullets come first`);
    assert.ok(looks.slice(first).some((x) => x !== LOOK.paid), `${name}: the gun is never full again`);
    assert.equal(q.hp, 300 - POWER.chequeCost * paid, name);
    if (more[0] === 'last') assert.ok(looks.filter((x) => x === LOOK.last).length > 1, 'only one last word');
  }
});

test('Blank Cheque pays only for an empty gun, not while one with bullets reloads', () => {
  const m = fight([['cheque']]), p = m.players[0];
  p.ammo = 3;
  wait(m, 1, { reload: true });
  m.events = [];
  wait(m, 30, { fire: true, aim: v3(0, 90, 0) });
  assert.ok(p.reloadT > 0, 'no reload');
  assert.deepEqual([p.hp, p.ammo, m.events.some((e) => e.type === 'shoot')], [100, 3, false]);
});

test('Blank Cheque with one bullet: shots during the reload cost 2 health each, down to 10, and are as strong as the loaded one, but never a Last Word', () => {
  assert.ok(useful(['one'], 'cheque') && useful(['cheque'], 'one'));
  const slow: CardId[] = ['sniper', 'sniper', 'sniper', 'big.r', 'big.r', 'cheque']; // without the two Big Shots the gun is so slow that it never pays
  for (const [cards, words] of [[['one', 'cheque'], 0], [['one', 'cheque', 'last', 'loyal'], 1], [['one', 'cheque', 'last', 'last'], 2], [slow, 0], [[...slow, 'last'], 1]] as [CardId[], number][]) {
    const m = fight([cards]), [p] = m.players, { damage, bulletSize } = statsFor(cards.filter((id) => id !== 'last')), shots: { look: number; cost: number; by: number; large: number }[] = [], name = cards.join();
    assert.equal(p.stats.ammo, 1, name);
    place(m, v3(0, 20, 0), v3(10, 35, 0));
    p.ammo = 1;
    p.hp = 21;
    for (let i = 0; i < 900; i++) {
      const was = new Set(m.bullets), hp = p.hp;
      wait(m, 1, { fire: true, aim: v3(0, 90, 0) });
      for (const b of m.bullets) if (!was.has(b)) shots.push({ look: b.look, cost: hp - p.hp, by: b.damage / damage, large: b.size / bulletSize });
    }
    const paid = shots.filter(({ look }) => look === LOOK.paid), free = shots.filter(({ look }) => look !== LOOK.paid), near = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9;
    assert.ok(free.length > 1, `${name}: only ${free.length} without paying`);
    assert.ok(paid.length === 6 || (cards[0] === 'sniper' && paid.length > 1), `${name}: ${paid.length} paid ones`);
    assert.deepEqual(paid.map(({ cost }) => cost), [2, 2, 2, 2, 2, 1].slice(0, paid.length), name);
    assert.ok(free.every(({ look, by, large }) => near(by, 1.5 ** words) && near(large, words ? POWER.lastSize : 1) && look === (words ? LOOK.last : LOOK.normal)), `${name}: a small loaded one`);
    assert.ok(paid.every(({ by, large }) => near(by, 1) && near(large, 1)), `${name}: a paid one is a Last Word`);
  }
});

test('One and Done: a hit with a bullet paid with health reloads at once, too', () => {
  const m = fight([['one', 'cheque']]), [p] = m.players;
  Object.assign(p, { ammo: 0, reloadT: 0.9 });
  hit(m, 0, { look: LOOK.paid });
  wait(m, 3);
  assert.deepEqual([p.ammo, p.reloadT], [1, 0]);
});

test('One and Done: a hit reloads at once, a miss takes a second', () => {
  const m = fight([['one']]), p = m.players[0];
  assert.deepEqual([p.stats.ammo, p.stats.damage, p.stats.reload], [1, 80, GUN.reload * 0.8]);
  p.ammo = 0;
  p.reloadT = 0.9;
  hit(m);
  wait(m, 3);
  assert.deepEqual([p.ammo, p.reloadT], [1, 0]);
});

test('One and Done: every card for the gun does something, in both orders', () => {
  const one = statsFor(['one']), near = (a: number, b: number): void => assert.ok(Math.abs(a - b) < 1e-9, `${a} instead of ${b}`);
  for (const id of ['reload', 'reload.r', 'mag', 'mag.r', 'rapid', 'rapid.r', 'rapid.e', 'loyal', 'vacuum'] as CardId[]) {
    assert.ok(useful(['one'], id) && useful([id], 'one'), id);
    assert.equal(statsFor(['one', id]).ammo, 1);
  }
  for (const id of ['last', 'retreat'] as CardId[]) assert.ok(useful(['cheque'], id) && useful([id], 'cheque'), id);
  near(statsFor(['one', 'mag']).damage, one.damage * 1.28);
  near(statsFor(['one', 'mag', 'mag']).damage, one.damage * 1.56); // added up, not multiplied
  near(statsFor(['one', 'mag.r', 'reload.r']).damage, one.damage * 1.1 * 1.7);
  near(statsFor(['one', 'sniper']).damage, one.damage * 1.6); // fewer bullets cost nothing, as before
  for (const id of ['rapid', 'rapid.r', 'rapid.e'] as CardId[]) near(statsFor(['one', id]).reload, one.reload); // only cards for the reload shorten it. They are offered all the same, for their bullets
  near(statsFor(['one', 'boom']).reload, one.reload); // a slower gun costs nothing here, as before
  for (const own of [['one', 'sniper'], ['one', 'mag.r', 'mag.r'], ['one', 'rapid.e', 'rapid.e']] as CardId[][]) for (const id of ['rapid', 'rapid.r', 'rapid.e'] as CardId[]) assert.ok(useful(own, id), `${id} with ${own}`);
});

test('One and Done: only the time between two shots limits the reload, and the values say so', () => {
  const shots = (cards: CardId[]): number[] => {
    const m = fight([cards]), at: number[] = [];
    for (let i = 0; i < 600; i++) { m.events = []; wait(m, 1, { fire: true, aim: v3(0, 90, 0) }); if (m.events.some((e) => e.type === 'shoot' && e.id === 0)) at.push(i); }
    return at;
  };
  for (const [cards, least] of [[['one'], false], [['one', 'rapid.e'], false], [['one', 'reload.r', 'reload.r'], false], [['one', 'rapid.e', 'reload.r', 'reload.r', 'reload.r'], false], [['one', 'reload.r', 'reload.r', 'reload.r'], true], [['one', 'sniper', 'sniper', 'sniper'], true]] as [CardId[], boolean][]) {
    const s = statsFor(cards), at = shots(cards), took = ((at.at(-1)! - at[0]) * DT) / (at.length - 1);
    assert.ok(at.length > 3, `${cards}: ${at.length} shots`);
    assert.equal(s.reload === s.fireInterval, least, cards.join());
    assert.ok(Math.abs(took - s.reload) < DT / 5, `${cards}: ${took} s instead of ${s.reload}`);
    assert.equal(useful(cards, 'reload.r'), !least, 'another one would not make it faster');
    assert.ok(useful(cards, 'rapid'), 'a faster gun still does');
  }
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
  const m = fight([['pack']]), half = POWER.bulletsEach / 2, fly = Array.from({ length: half }, () => hit(m, 0, { pos: v3(0, 40, 0), vel: v3(1) }));
  const floor = m.arena.boxes[0].max.y;
  for (let i = 0; i < half; i++) hit(m, 0, { pos: v3(0, floor + 0.3, 0), vel: v3(0, -40) });
  wait(m, 2);
  assert.ok(m.bullets.filter((b) => b.look === LOOK.kid).length > 50, 'nothing broke');
  assert.equal(m.bullets.length, POWER.bulletsEach);
  assert.ok(fly.every((b) => m.bullets.includes(b)));
});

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
    const once = (more.includes('coin') ? POWER.coin[1] : 1) * (late ? 1 + POWER.lastMore * p.stats.ammo : 1), shot = shotDamage(p) * once;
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

test('Clearance Sale: a reload throws bullets for each used one, in all directions', () => {
  const m = fight([['sale', 'boom']]), p = m.players[0];
  p.ammo = 1;
  wait(m, 1, { reload: true });
  assert.equal(m.bullets.length, 5 * POWER.saleEach);
  assert.ok(m.bullets.every((b) => b.child && !b.blast && b.look === LOOK.sale && b.damage === p.stats.damage));
  assert.ok(Math.abs(m.bullets.reduce((sum, b) => sum + b.vel.x, 0)) < 5);
  assert.equal(new Set(m.bullets.map((b) => b.id)).size, 15);
});
