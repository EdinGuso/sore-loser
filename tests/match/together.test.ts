// Cards together with arenas, host options and fun modifiers.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS } from '../../src/sim/arenas/arenas.ts';
import { CARDS } from '../../src/sim/cards/cards.ts';
import type { CardId } from '../../src/sim/cards/cards.ts';
import { DT, FALL, GUN, POWER, ROUND } from '../../src/sim/config.ts';
import { centre, LOOK, Match, MODE } from '../../src/sim/match/match.ts';
import type { Bullet, Cmd } from '../../src/sim/match/match.ts';
import { dist, makeRng, v3 } from '../../src/sim/math.ts';
import type { V3 } from '../../src/sim/math.ts';
import { makeOffer, useful } from '../../src/sim/cards/offer.ts';
import { flightOf, pace } from '../../src/sim/cards/powers.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import type { Rules } from '../../src/sim/rules.ts';
import { GuestSync, idleCmd } from '../../src/sim/online/sync.ts';
import { online } from '../helpers/online.ts';
import '../helpers/no-intro.ts';

const wait = (m: Match, steps = 1, mine: Partial<Cmd> = {}): void => { for (let i = 0; i < steps; i++) m.step(m.players.map((_, id) => ({ ...idleCmd(), ...(id ? {} : mine) }))); };
/** The first step of a fight in one arena, with these cards and with the players at these places. */
function fightIn(arena: string, cards: CardId[][], at: V3[], rules: Partial<Rules> = {}): Match {
  const m = new Match(cleanRules({ rounds: 9, fights: 1, arenas: [arena], ...rules }), 1), start = m.save();
  start.players.forEach((p, i) => { p.cards = cards[i] ?? []; });
  m.load(start);
  for (const p of m.players) Object.assign(p, { hp: p.stats.maxHp, ammo: p.stats.ammo });
  wait(m, Math.ceil(ROUND.countdown / DT) + 1);
  assert.equal(m.phase, 'fight');
  at.forEach((pos, i) => Object.assign(m.players[i], { pos, prev: { ...pos }, vel: v3(), grounded: false }));
  m.events = [];
  return m;
}
const bullet = (m: Match, by: number, pos: V3, vel: V3): Bullet => {
  const s = m.players[by].stats;
  const b: Bullet = {
    id: 900 + m.bullets.length, owner: by, by, pos, prev: pos, vel, damage: s.damage, size: s.bulletSize, bounces: s.bounces, homing: s.homing, blast: s.blast,
    life: flightOf(s.bulletSpeed), child: false, look: 0, pierce: s.pierce, skip: -1, back: s.back, mode: 0, thrown: 0, turn: null,
  };
  m.bullets.push(b);
  return b;
};

test('fun modifiers add to the cards that do the same', () => {
  const values = (fun: Rules['fun'], cards: CardId[]): Match['players'][0]['stats'] => fightIn('Crossing', [cards], [], { fun }).players[0].stats;
  assert.equal(values(['vampires'], ['vampire']).lifesteal, 0.35 + 0.18);
  assert.equal(values(['vampires'], ['vampire.r', 'vampire.r', 'vampire.r']).lifesteal, 4 * 0.35);
  assert.equal(values(['boom'], ['boom']).blast, 4.8);
  assert.ok(Math.abs(values(['boom'], ['boom', 'boom', 'boom']).blast - 4 * 2.4) < 1e-9);
  assert.equal(values(['rubber'], ['bounce']).bounces, 3);
  assert.equal(values(['rubber'], ['bounce.r', 'bounce.r', 'bounce.r']).bounces, 11);
  assert.equal(values(['glass'], ['tank', 'glass']).maxHp, Math.round(Math.round(120 * 0.75) / 4));
  assert.ok(Math.abs(values(['tiny'], ['small', 'small', 'small']).size - 0.6 * 0.8 ** 3) < 1e-9);
  assert.equal(values(['tiny'], Array(30).fill('small')).size, 0.1);
});

test('a guest has the right values after the fun modifier changes, although nobody got a card', () => {
  const rules = cleanRules({ rounds: 9, fights: 1, fun: ['tiny', 'boom'] }), host = new Match(rules, 1), guest = new Match(rules, 2);
  guest.predict = true;
  guest.load(host.save());
  assert.equal(guest.players[0].stats.size, 0.6);
  host.score = [1, 0];
  guest.load(host.save());
  assert.equal(guest.fun, 'boom');
  assert.deepEqual([guest.players[0].stats.size, guest.players[0].stats.blast], [1, 2.4]);
});

test('each step of how good the cards are offers its tiers, and better ones come more often', () => {
  const draw = (quality?: number): string[] => { const r = makeRng(5); return Array.from({ length: 1000 }, () => makeOffer(r, [], [], 1, 0, quality).offer).flat().map((id) => CARDS[id].tier); };
  const steps = [0, 1, 2, 3, 4].map(draw), all = ['common', 'epic', 'legendary', 'rare'];
  [['common'], ['common', 'epic', 'rare'], all, all, ['epic', 'legendary']].forEach((tiers, i) => assert.deepEqual([...new Set(steps[i])].sort(), tiers, `step ${i}`));
  const good = (step: number): number => steps[step].filter((t) => t === 'epic' || t === 'legendary').length;
  assert.ok(good(2) * 2 < good(3), `${good(2)} ${good(3)}`);
  assert.deepEqual(draw(), steps[2]);
  const yellow = (step: number): number => steps[step].filter((t) => t === 'legendary').length;
  assert.ok(yellow(4) > yellow(3) * 0.8, `the best has fewer legendary cards than better: ${yellow(4)} ${yellow(3)}`);
  // The best ones run out, because most make sense only once. Then others come.
  const r = makeRng(1), own: CardId[] = [];
  for (let i = 0; i < 40; i++) own.push(...makeOffer(r, own, [], 1, 0, 4).offer.filter((id) => useful(own, id) && id !== 'box').slice(-1));
  assert.ok(own.length > 30, `${own.length} cards`);
});

test('speed option, shoes and belts add up, and a slowed player still rides the belt', () => {
  const m = fightIn('Night Shift', [['shoes.r'], ['chill']], [v3(-10, 0, -9.2), v3(0, 2.6, 2)], { speed: 150 }), [p] = m.players;
  wait(m, 40, { moveX: 1 });
  assert.ok(Math.abs(p.vel.x - (9 * 1.5 * 1.24 + 5)) < 0.05, `${p.vel.x} m/s`);
  assert.ok(Math.abs(pace(m, p) - 9 * 1.5 * 1.24) < 1e-9);
  Object.assign(p, { pos: v3(-10, 0, -9.2), vel: v3(5) });
  Object.assign(p.fx, { slow: 1, slowT: 9 });
  wait(m, 30);
  assert.ok(Math.abs(p.vel.x - 5) < 0.05, `${p.vel.x} m/s`);
});

test('what a guest guesses about somebody on a belt does not contain the belt, also with quick shoes', () => {
  const m = fightIn('Night Shift', [['shoes.r']], [v3(-10, 0, -9.2)]), sync = new GuestSync(1, 1, 2);
  wait(m, 40, { moveX: 1 });
  const guest = new Match(m.rules, 2);
  guest.predict = true;
  sync.receive({ t: 'st', g: 1, n: 1, ack: 0, s: m.save(), e: [] });
  sync.apply(guest, DT);
  const before = guest.players[0].vel.x;
  sync.step(guest, idleCmd());
  assert.ok(Math.abs(guest.players[0].vel.x - before) < 0.05, `${before} becomes ${guest.players[0].vel.x}`);
});

test('a lift pad gives all air jumps back, and Heavy Landing works on it', () => {
  const { pads } = ARENAS.find((a) => a.name === 'Springs')!, [pad] = pads!;
  const m = fightIn('Springs', [['jump', 'jump', 'stomp']], [v3(pad.x, pad.y + 6, pad.z), v3(-15, 0, 0)]);
  for (let i = 0; !m.events.some((e) => e.type === 'pad'); i++) { assert.ok(i < 200, 'never landed on the pad'); wait(m); }
  assert.ok(m.events.some((e) => e.type === 'effect' && e.card === 'stomp'));
  assert.equal(m.players[0].jumpsLeft, m.players[0].stats.airJumps);
  assert.ok(m.players[0].vel.y > 15);
});

test('Through and Through also goes through glass, and hurts it', () => {
  const m = fightIn('Glass House', [['pierce']], [v3(-14, 0, 0), v3(14, 0, 8)]), i = m.arena.boxes.findIndex((b) => b.glass && b.kind === 'cover'), pane = m.arena.boxes[i];
  const y = (pane.min.y + pane.max.y) / 2, z = (pane.min.z + pane.max.z) / 2, b = bullet(m, 0, v3(pane.min.x - 1, y, z), v3(40));
  wait(m, 4);
  assert.ok(b.pos.x > pane.max.x, 'the bullet was stopped');
  assert.equal(b.pierce, 1);
  assert.ok(m.panes.some(([k, hp]) => k === i && hp < pane.glass!));
});

test('Boomerang Tax comes back from a pane it has broken', () => {
  const m = fightIn('Glass House', [['back', 'big.e', 'big.e']], [v3(-14, 0, 0), v3(14, 0, 8)]), pane = m.arena.boxes.find((b) => b.glass && b.kind === 'cover')!;
  const b = bullet(m, 0, v3(pane.min.x - 1, (pane.min.y + pane.max.y) / 2, (pane.min.z + pane.max.z) / 2), v3(40));
  wait(m, 3);
  assert.equal(b.back, 2);
  assert.ok(m.events.some((e) => e.type === 'glass' && e.broken));
});

test('Unpaid Intern sees through glass, and its shots take a part of your damage', () => {
  const i = ARENAS.find((a) => a.name === 'Glass House')!.boxes.findIndex((b) => b.glass && b.kind === 'cover'), pane = ARENAS.find((a) => a.name === 'Glass House')!.boxes[i], z = (pane.min.z + pane.max.z) / 2;
  const m = fightIn('Glass House', [['moon']], [v3(pane.min.x - 2, 0, z), v3(pane.max.x + 2, 0, z)]);
  for (let n = 0; n < 5 / DT && !m.bullets.length; n++) wait(m);
  assert.equal(m.bullets[0]?.damage, POWER.moonDamage * GUN.damage);
  for (let n = 0; n < 5 / DT && !m.panes.length; n++) wait(m);
  assert.ok(m.panes.length, 'the glass is as good as new');
});

/** How much player 1 loses to a card of player 0 that is not a shot. */
const SIDE: Record<string, (m: Match) => number> = {
  moon: (m) => { m.players[0].fx.moon = 0; wait(m); return m.bullets.find((b) => b.child)!.damage; },
  piano: (m) => { m.players[1].hp = 1; wait(m); return m.bullets.find((b) => b.look === LOOK.piano)!.damage; },
  shove: (m) => { const was = m.players[1].hp; wait(m, 1, { block: true }); return was - m.players[1].hp; },
  ram: (m) => { const was = m.players[1].hp; m.players[0].vel = v3(9); for (let i = 0; i < 12; i++) wait(m, 1, { moveX: 1 }); return was - m.players[1].hp; },
  stomp: (m) => { const was = m.players[1].hp; Object.assign(m.players[0], { pos: v3(0, 3, 7), vel: v3(0, -15, 0) }); wait(m, 30); return was - m.players[1].hp; },
  sale: (m) => { m.players[0].ammo = 1; wait(m, 1, { reload: true }); return m.bullets.find((b) => b.look === LOOK.sale)!.damage; },
};
test('what the special cards do grows with a whole shot: damage, bullets, bonuses and copies', () => {
  const dealt = (card: CardId, more: CardId[] = [], pep = false): number => {
    const m = fightIn('Crossing', [[card, ...more]], [v3(0, 0, 7), v3(1.6, 0, 7)]), [p, q] = m.players;
    q.hp = 1e6;
    if (pep) Object.assign(p.fx, { pep: 1, pepT: 9 });
    const got = SIDE[card](m);
    assert.ok(got > 0, `${card} did nothing`);
    return got;
  };
  const same = (a: number, b: number, what: string): void => assert.ok(Math.abs(a / b - 1) < 1e-6, `${what}: ${a} instead of ${b}`);
  for (const card of Object.keys(SIDE) as CardId[]) {
    const one = dealt(card);
    same(dealt(card, ['glass']), one * 2, `${card} with Glass Jaw`);
    same(dealt(card, ['buck.e']), one * 0.42 * 5, `${card} with Scatterbrain`);
    same(dealt(card, [], true), one * (1 + POWER.pepMore), `${card} with Pep Talk`);
  }
  for (const card of ['shove', 'ram', 'stomp'] as CardId[]) same(dealt(card, [card]), dealt(card) * 2, `two of ${card}`);
});

test('Heavy Landing hurts more the faster the fall, from 8 to 35 without other cards', () => {
  const dealt = (speed: number): number => {
    const m = fightIn('Crossing', [['stomp']], [v3(0, 0.1, 7), v3(1.6, 0, 7)]);
    m.players[0].vel = v3(0, -speed, 0);
    wait(m);
    return m.players[1].stats.maxHp - m.players[1].hp;
  };
  assert.deepEqual([POWER.stompFrom - 1, POWER.stompFrom, 37].map((v) => Math.round(dealt(v))), [0, 9, 35]);
});

test('a guest shoots as the host says at any delay and across reloads: which shots are a Vacuum Cleaner, paid with health, or come sooner', () => {
  for (const cards of [['vacuum', 'reload.r'], ['vacuum', 'cheque'], ['vacuum', 'one', 'cheque'], ['vacuum', 'one', 'rapid.e', 'reload.r']] as CardId[][]) for (const delay of [0, 5]) {
    const o = online(delay), seen = [new Map<number, number>(), new Map<number, number>()], start = o.host.save();
    start.players[1].cards = cards;
    o.host.load(start);
    let reloads = 0;
    for (let i = 0; i < 700; i++) {
      const e = o.step({ ...idleCmd(), aim: v3(0, 90, 0), fire: true });
      reloads += e.host.filter((x) => x.type === 'reload' && x.id === 1).length;
      [o.host, o.guest].forEach((m, k) => m.bullets.forEach((b) => { if (b.by === 1 && !seen[k].has(b.id)) seen[k].set(b.id, 100 * b.look + b.mode); })); // as it was fired: the guest sees its own shots before the host does
    }
    const [host, guest] = seen, vacuums = [...host.values()].filter((x) => x % 100 === MODE.hoover).length;
    assert.equal([...host.values()].some((x) => x >= 100 * LOOK.paid && x < 100 * (LOOK.paid + 1)), cards.includes('cheque'));
    assert.ok(vacuums > 2 && reloads > 2, `${vacuums} vacuums, ${reloads} reloads`);
    for (const [id, shot] of host) assert.equal(guest.get(id), shot, `${cards}, delay ${delay}, bullet ${id}`);
  }
});

test('host and guest agree on which shot is the last one, how large it is and how hard it hits', () => {
  for (const cards of [['last', 'mag'], ['one', 'last', 'loyal'], ['one', 'last', 'cheque']] as CardId[][]) for (const delay of [0, 3, 6]) {
    const o = online(delay), start = o.host.save(), seen = [new Map<number, string>(), new Map<number, string>()];
    start.players[1].cards = cards;
    o.host.load(start);
    for (let i = 0; i < 700; i++) {
      o.step({ ...idleCmd(), aim: v3(0, 90, 0), fire: true });
      [o.host, o.guest].forEach((m, k) => m.bullets.forEach((b) => { if (b.by === 1 && !seen[k].has(b.id)) seen[k].set(b.id, `${b.look} ${b.size.toFixed(4)} ${b.damage.toFixed(3)}`); }));
    }
    const [host, guest] = seen, large = [...host.values()].filter((x) => x.startsWith(`${LOOK.last} `)).length;
    assert.ok(large > 1 && (large === host.size) === cards.includes('loyal'), `${large} of ${host.size}`);
    for (const [id, shot] of host) assert.equal(guest.get(id), shot, `${cards}, delay ${delay}, bullet ${id}`);
  }
});

test('the count of Vacuum Cleaner starts new in every fight', () => {
  const m = fightIn('Crossing', [['vacuum'], []], [v3(0, 0, 7), v3(0, 0, -4)]);
  m.players[0].fx.vacs = 4;
  m.players[1].hp = 1;
  m.hurt(m.players[1], 9, v3(0, 1, 0), m.players[0]);
  m.score = [0, 0];
  for (let i = 0; m.fight === 1; i++) { assert.ok(i < 9999, 'no next fight'); wait(m); for (const p of m.picks) m.pick(p.id, 0); }
  assert.equal(m.players[0].fx.vacs, 0);
});

test('Frequent Flyer lowers the price of a fall, also when falling is deadly, but not when the field rises', () => {
  const fall = (rules: Partial<Rules>, late = false): number => {
    const m = fightIn('Crossing', [['flyer']], [v3(30, -8, 0)], rules), [p] = m.players;
    if (late) m.clock = m.rules.timeLimit / DT + 5;
    for (let i = 0; !m.events.some((e) => e.type === 'fallBounce'); i++) { assert.ok(i < 200); wait(m); }
    return Math.round(p.stats.maxHp - p.hp);
  };
  assert.equal(fall({}), 9);
  assert.equal(fall({ fallDamage: 100 }), 30);
  assert.equal(fall({ timeLimit: 5 }, true), FALL.damage);
  assert.equal(fall({ timeLimit: 5, health: 200 }, true), FALL.damage * 2, 'much health makes the end longer');
});

test('Switcheroo puts nobody into a platform or a gate that has moved', () => {
  for (const arena of ['Pistons', 'Gatehouse', 'Ferry']) {
    const m = fightIn(arena, [['swap', 'small', 'small'], ['tank.e', 'tank.e', 'tank.e']], []);
    m.clock = 200;
    const spots = m.boxes.filter((b) => b.src !== undefined);
    assert.ok(spots.length);
    for (const box of spots) {
      const top = v3((box.min.x + box.max.x) / 2, box.max.y, (box.min.z + box.max.z) / 2), [p, q] = m.players;
      Object.assign(p, { pos: top, vel: v3(), alive: true });
      Object.assign(q, { pos: v3(0, 30, 0), vel: v3(), alive: true });
      m.swaps.push([p, q, [bullet(m, 1, centre(p), v3(20))]]);
      const h = 0.5 * q.stats.size;
      wait(m);
      assert.ok(!m.boxes.some((b) => Math.min(q.pos.x + h - b.min.x, b.max.x - q.pos.x + h, q.pos.z + h - b.min.z, b.max.z - q.pos.z + h, q.pos.y + 1.5 * q.stats.size - b.min.y, b.max.y - q.pos.y) > 0.01), `inside a box in ${arena}`);
      m.bullets = [];
    }
  }
});

test('Recoil Therapy cannot carry anybody out of sight, with any gravity', () => {
  for (const rules of [{ fun: ['moon'] }, { gravity: 60 }, { gravity: 120 }] as Partial<Rules>[]) {
    const m = fightIn('Moon Garden', [['recoil', 'recoil', 'cheque', 'rapid.e']], [v3(0, 11, 0)], rules), [p] = m.players;
    let top = 0;
    for (let i = 0; i < 600; i++) { p.ammo = 6; p.hp = p.stats.maxHp; wait(m, 1, { fire: true, aim: v3(p.pos.x, -50, p.pos.z) }); top = Math.max(top, p.pos.y); }
    assert.ok(top > 14 && top < 40, `${top} m`);
  }
});

/** Lets a bullet of player 0 hit the top of this box from above. */
const drop = (m: Match, box: { min: V3; max: V3 }): Bullet => bullet(m, 0, v3((box.min.x + box.max.x) / 2, box.max.y + 1.2, (box.min.z + box.max.z) / 2), v3(0, -30, 0));
const away = (m: Match): void => m.players.forEach((p, i) => Object.assign(p, { pos: v3(i ? 25 : -25, 30, 0), vel: v3() }));

test('Clingy rides on what moves, and goes off when the glass under it breaks', () => {
  const m = fightIn('Pistons', [['cling']], []), i = m.boxes.findIndex((b) => b.src !== undefined), b = drop(m, m.boxes[i]);
  let least = Infinity, most = -Infinity;
  for (let n = 0; n < 3.5 / DT; n++) {
    away(m);
    wait(m);
    if (n < 10) continue;
    assert.equal(b.mode, MODE.stuck);
    const high = b.pos.y - m.boxes[i].max.y;
    least = Math.min(least, high);
    most = Math.max(most, m.boxes[i].max.y);
    assert.ok(high > 0 && high < 0.4, `${high} m above the lift`);
  }
  assert.ok(most > m.boxes[i].min.y, 'nothing moved');
  const g = fightIn('Glass House', [['cling']], []), k = g.arena.boxes.findIndex((x) => x.glass && x.kind === 'cover'), pane = g.arena.boxes[k];
  const c = bullet(g, 0, v3(pane.min.x - 1, (pane.min.y + pane.max.y) / 2, (pane.min.z + pane.max.z) / 2), v3(40));
  c.damage = 1;
  for (let n = 0; n < 6; n++) { away(g); wait(g); }
  assert.equal(c.mode, MODE.stuck);
  g.panes = [[k, 0]];
  away(g);
  wait(g);
  assert.ok(!g.bullets.length && g.events.some((e) => e.type === 'explode'));
});

test('Boomerang Tax with Family Pack and Clingy: the small ones fly off, a slime stays, and the bullet comes back', () => {
  const m = fightIn('Crossing', [['back', 'pack']], []), b = drop(m, m.boxes[0]);
  for (let n = 0; n < 5; n++) { away(m); wait(m); }
  assert.deepEqual([b.back, m.bullets.filter((x) => x.look === LOOK.kid).length], [2, 3]);
  const n = fightIn('Crossing', [['back', 'pack', 'cling']], []), c = drop(n, n.boxes[0]);
  for (let k = 0; k < 5; k++) { away(n); wait(n); }
  assert.deepEqual([c.mode, c.back, n.bullets.length, n.bullets.filter((x) => x.mode === MODE.stuck).length], [MODE.fly, 2, 5, 1]);
});

test('a ghost neither burns, naps nor sets anything off, and Vacuum Cleaner lets it go', () => {
  const m = fightIn('Crossing', [['vacuum', 'cling', 'spicy'], ['sore', 'nap']], [v3(-15, 1.5, 0), v3(3, 0, 0)]), [, q] = m.players;
  Object.assign(q.fx, { ghost: 2, ghosted: 1, burn: 50, burnT: 1, burnBy: 1 });
  q.hp = 0;
  m.bullets.push({ ...bullet(m, 0, v3(3, 0.2, 1), v3()), id: 1, mode: MODE.stuck, life: 1, blast: 2 }, { ...bullet(m, 0, v3(6, 1, 0), v3()), id: 2, mode: MODE.hole, life: 1, blast: 4 });
  m.bullets = m.bullets.filter((b) => b.mode);
  wait(m, 30);
  assert.deepEqual([q.hp, m.bullets.length, q.alive], [0, 2, true]);
  assert.ok(Math.abs(q.pos.x - 3) < 0.01);
});

test('what the cards leave in the world is gone in the next fight', () => {
  const m = fightIn('Crossing', [['cling', 'echo', 'spicy', 'change', 'nap'], []], [v3(0, 0, 7), v3(0, 0, -4)], { fights: 2 }), [p, q] = m.players;
  drop(m, m.boxes[0]);
  wait(m, 5);
  Object.assign(p.fx, { kept: 3, keep: 20, nap: 1 });
  Object.assign(q.fx, { burn: 9, burnT: 2, burnBy: 1 });
  q.hp = 1;
  for (let i = 0; m.fight === 1; i++) { assert.ok(i < 600); wait(m, 1, { fire: i < 60, aim: centre(q) }); }
  assert.equal(m.bullets.length, 0);
  assert.deepEqual([p.fx.kept, p.fx.keep, p.fx.nap, q.fx.burn], [0, 0, p.stats.nap, 0]);
});

test('Rush Hour slows only what flies: slime, an open Vacuum Cleaner and a waiting echo stay no longer', () => {
  for (const [name, mode] of Object.entries(MODE)) {
    if (mode === MODE.hang) continue; // has a time of its own
    const m = fightIn('Crossing', [[], ['rush']], [v3(0, 0, -20), v3(0, 0, 7)]), b = bullet(m, 0, v3(4, mode === MODE.stuck ? 0.1 : 1.5, 7), v3()), was = b.life += POWER.echoAfter;
    b.mode = mode;
    wait(m, 20);
    assert.equal(b.mode, mode, 'the test did not keep it');
    const flies = mode === MODE.fly || mode === MODE.hoover;
    assert.ok(Math.abs(was - b.life - 20 * DT * (flies ? POWER.rushSpeed : 1)) < 1e-6, `${name}: ${was - b.life} s`);
  }
});

test('Switcheroo saves from a blocked fall: one swap, and the shield waits until both feet are on the ground', () => {
  const m = fightIn('Crossing', [['swap']], [v3(30, 20, 0), v3(0, 0, 7)]), [p, q] = m.players;
  Object.assign(p, { pos: v3(30, m.fieldY + 0.2, 0), vel: v3(0, -20, 0) });
  wait(m, 1, { block: true });
  for (let i = 0; !p.fx.fried; i++) { assert.ok(i < 20, 'the field did not catch them'); wait(m); }
  bullet(m, 1, v3(p.pos.x - 2.6, p.pos.y + 0.75 + p.vel.y * DT, 0), v3(40));
  for (let i = 0; !p.fx.swapped; i++) { assert.ok(i < 5, 'the test did not block the bullet'); wait(m); }
  assert.ok(p.pos.x < 1 && q.pos.x > 29, 'they did not change places');
  Object.assign(p, { pos: v3(0, 2, 7), vel: v3() });
  p.blockT = 0;
  const left = p.blockCd;
  wait(m, 5);
  assert.deepEqual([p.blockCd, p.fx.fried], [left, 1], 'the shield loads in the air');
  for (let i = 0; !p.grounded; i++) { assert.ok(i < 60, 'did not land'); wait(m); }
  wait(m, 5);
  assert.ok(p.blockCd < left && !p.fx.fried);
});

test('a guest and the host agree about a swap with a throw and about kept bullets, at any delay', () => {
  for (const delay of [0, 3, 6]) for (const guestBlocks of [true, false]) {
    const o = online(delay), start = o.host.save(), me = guestBlocks ? 1 : 0, foe = 1 - me;
    start.players[me].cards = ['swap', 'shove', 'change', 'homing', 'pep'];
    o.host.load(start);
    while (o.host.phase !== 'fight') o.step();
    for (let i = 0; i < 20; i++) { o.host.players.forEach((p, k) => Object.assign(p, { pos: v3(k === me ? 0 : 3.5, 20, 0), vel: v3(), blockCd: 0 })); o.step(); }
    const act = (c: Partial<Cmd>): ReturnType<typeof o.step> => { const cmd = { ...idleCmd(), ...c }; return guestBlocks ? o.step(cmd) : o.step(idleCmd(), cmd); };
    let swaps = 0;
    const count = (e: ReturnType<typeof o.step>): void => { swaps += e.host.filter((x) => x.type === 'effect' && x.card === 'swap').length; };
    act({ block: true });
    for (let i = 0; !o.host.players[me].blockT; i++) { assert.ok(i < 20, 'the host saw no block'); o.step(); }
    const c = centre(o.host.players[me]), d = centre(o.host.players[foe]), way = Math.sign(d.x - c.x);
    for (let i = 0; i < 3; i++) bullet(o.host, foe, v3(c.x + way * 2.4, c.y, 0), v3(-way * 40));
    for (let i = 0; i < 10; i++) count(o.step());
    assert.deepEqual([swaps, o.host.players[me].fx.kept], [1, 3], `delay ${delay}`);
    assert.ok(Math.sign(o.host.players[foe].pos.x - o.host.players[me].pos.x) === -way && o.host.players[foe].vel.x * way < -5, `delay ${delay}: not thrown`);
    for (let i = 0; i < 3 * delay + 4; i++) o.step();
    assert.deepEqual([o.guest.players[me].fx.swapped, o.guest.players[me].fx.kept], [1, 3], `delay ${delay}`);
    // The guest is ahead of the host, which has to come through the same place a moment later.
    const own = { ...o.guest.players[1].pos };
    let off = dist(own, o.host.players[1].pos);
    for (let i = 0; i < 3 * delay + 6; i++) { o.step(); off = Math.min(off, dist(own, o.host.players[1].pos)); }
    assert.ok(off < 0.02, `delay ${delay}, ${guestBlocks}: the guest is ${off} m beside the way of the host`);
    const seen = [new Map<number, Bullet>(), new Map<number, Bullet>()];
    for (let i = 0; i < 40; i++) {
      act({ fire: i === 0, aim: v3(0, 90, 0) });
      [o.host, o.guest].forEach((m, k) => m.bullets.forEach((x) => { if (x.look === LOOK.kept && !seen[k].has(x.id)) seen[k].set(x.id, { ...x }); }));
    }
    assert.deepEqual([...seen[0].keys()].sort(), [...seen[1].keys()].sort(), `delay ${delay}`);
    assert.equal(seen[0].size, 3);
    for (const [id, x] of seen[0]) { const y = seen[1].get(id)!; assert.ok(y.homing === 1 && Math.abs(x.damage - y.damage) < 1e-3 && x.damage > GUN.damage, `${x.damage} ${y.damage}`); }
  }
});
