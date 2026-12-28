// Cards together with arenas, host options and fun modifiers.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS } from '../src/sim/arenas.ts';
import { CARDS, MOST } from '../src/sim/cards.ts';
import type { CardId } from '../src/sim/cards.ts';
import { DT, FALL, POWER, ROUND } from '../src/sim/config.ts';
import { centre, Match } from '../src/sim/match.ts';
import type { Bullet, Cmd } from '../src/sim/match.ts';
import { makeRng, v3 } from '../src/sim/math.ts';
import type { V3 } from '../src/sim/math.ts';
import { makeOffer, useful } from '../src/sim/offer.ts';
import { pace } from '../src/sim/powers.ts';
import { cleanRules } from '../src/sim/rules.ts';
import type { Rules } from '../src/sim/rules.ts';
import { GuestSync, idleCmd } from '../src/sim/sync.ts';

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
    life: s.life, child: false, look: 0, pierce: s.pierce, skip: -1, back: s.back, mode: 0,
  };
  m.bullets.push(b);
  return b;
};

test('fun modifiers add to the cards that do the same, within the limits of the cards', () => {
  const values = (fun: Rules['fun'], cards: CardId[]): Match['players'][0]['stats'] => fightIn('Crossing', [cards], [], { fun }).players[0].stats;
  assert.equal(values(['vampires'], ['vampire']).lifesteal, 0.35 + 0.18);
  assert.equal(values(['vampires'], ['vampire.r', 'vampire.r', 'vampire.r']).lifesteal, MOST.lifesteal);
  assert.equal(values(['boom'], ['boom']).blast, 4.8);
  assert.equal(values(['boom'], ['boom', 'boom', 'boom']).blast, MOST.blast);
  assert.equal(values(['rubber'], ['bounce']).bounces, 4);
  assert.equal(values(['rubber'], ['bounce.r', 'bounce.r', 'bounce.r']).bounces, MOST.bounces);
  assert.equal(values(['glass'], ['tank', 'glass']).maxHp, Math.round(Math.round(120 * 0.75) / 4));
  assert.ok(values(['tiny'], ['small', 'small', 'small']).size >= 0.4);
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

test('card luck gives better cards, and only the chosen tiers are offered', () => {
  const offers = (luck: number, tiers: Rules['tiers'] = []): CardId[] => { const r = makeRng(5); return Array.from({ length: 1000 }, () => makeOffer(r, [], [], 1, 0, luck, tiers).offer).flat(); };
  const good = (luck: number): number => offers(luck).filter((id) => ['epic', 'legendary'].includes(CARDS[id].tier)).length;
  assert.ok(good(0) * 1.4 < good(1) && good(1) * 1.4 < good(2), `${good(0)} ${good(1)} ${good(2)}`);
  for (const tiers of [['common'], ['common', 'rare', 'epic'], ['epic', 'legendary']] as Rules['tiers'][]) {
    const got = new Set(offers(2, tiers).map((id) => CARDS[id].tier));
    assert.deepEqual([...got].sort(), [...tiers].sort());
  }
  // The best ones run out, because most make sense only once. Then others come.
  const r = makeRng(1), own: CardId[] = [];
  for (let i = 0; i < 40; i++) own.push(...makeOffer(r, own, [], 1, 0, 0, ['legendary']).offer.filter((id) => useful(own, id) && id !== 'box').slice(-1));
  assert.ok(own.length > 30, `${own.length} cards`);
});

test('speed option, shoes and belts add up, and a slowed player still rides the belt', () => {
  const m = fightIn('Night Shift', [['shoes.r'], ['chill']], [v3(-10, 0, -9.2), v3(0, 2.6, 2)], { speed: 150 }), [p] = m.players;
  wait(m, 40, { moveX: 1 });
  assert.ok(Math.abs(p.vel.x - (9 * 1.5 * 1.24 + 5)) < 0.05, `${p.vel.x} m/s`);
  assert.ok(Math.abs(pace(m, p) - 9 * 1.5 * 1.24) < 1e-9);
  Object.assign(p, { pos: v3(-10, 0, -9.2), vel: v3(5) });
  Object.assign(p.fx, { slow: 0.3, slowT: 9 });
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

test('Unpaid Intern sees through glass, and its shots follow the damage option', () => {
  const i = ARENAS.find((a) => a.name === 'Glass House')!.boxes.findIndex((b) => b.glass && b.kind === 'cover'), pane = ARENAS.find((a) => a.name === 'Glass House')!.boxes[i], z = (pane.min.z + pane.max.z) / 2;
  const m = fightIn('Glass House', [['moon']], [v3(pane.min.x - 2, 0, z), v3(pane.max.x + 2, 0, z)], { damage: 200 });
  for (let n = 0; n < 5 / DT && !m.bullets.length; n++) wait(m);
  assert.equal(m.bullets[0]?.damage, POWER.moonDamage * 2);
  for (let n = 0; n < 5 / DT && !m.panes.length; n++) wait(m);
  assert.ok(m.panes.length, 'the glass is as good as new');
});

test('Heavy Landing follows the damage option', () => {
  const dealt = (damage: number): number => {
    const m = fightIn('Crossing', [['stomp']], [v3(0, 6.5, 8), v3(1.5, 0, 8)], { damage });
    Object.assign(m.players[0], { vel: v3(0, -15, 0) });
    wait(m, 60);
    return m.players[1].stats.maxHp - m.players[1].hp;
  };
  assert.ok(dealt(100) > 0);
  assert.equal(dealt(200), dealt(100) * 2);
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
      m.swaps.push([p, q, bullet(m, 1, centre(p), v3(20))]);
      const h = 0.5 * q.stats.size;
      wait(m);
      assert.ok(!m.boxes.some((b) => Math.min(q.pos.x + h - b.min.x, b.max.x - q.pos.x + h, q.pos.z + h - b.min.z, b.max.z - q.pos.z + h, q.pos.y + 1.5 * q.stats.size - b.min.y, b.max.y - q.pos.y) > 0.01), `inside a box in ${arena}`);
      m.bullets = [];
    }
  }
});

test('Recoil Therapy cannot carry anybody out of sight, with any gravity', () => {
  for (const gravity of [40, 120]) {
    const m = fightIn('Moon Garden', [['recoil', 'recoil', 'cheque', 'rapid.e']], [v3(0, 11, 0)], { gravity }), [p] = m.players;
    let top = 0;
    for (let i = 0; i < 600; i++) { p.ammo = 6; p.hp = p.stats.maxHp; wait(m, 1, { fire: true, aim: v3(p.pos.x, -50, p.pos.z) }); top = Math.max(top, p.pos.y); }
    assert.ok(top > 14 && top < 40, `${top} m`);
  }
});
