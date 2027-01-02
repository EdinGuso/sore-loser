// What several cards do with one bullet: at a wall, behind cover, with its blast, and on the way home.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { statsFor } from '../../src/sim/cards/cards.ts';
import type { CardId } from '../../src/sim/cards/cards.ts';
import { flightOf, ripe } from '../../src/sim/cards/powers.ts';
import { DT, GUN, POWER } from '../../src/sim/config.ts';
import { v3 } from '../../src/sim/math.ts';
import { centre, LOOK, MODE } from '../../src/sim/match/match.ts';
import type { Bullet, GameEvent, Match, Player } from '../../src/sim/match/match.ts';
import { Tally } from '../../src/sim/match/tally.ts';
import { idleCmd } from '../../src/sim/online/sync.ts';
import { bullet, fight, put, step } from '../helpers/fight.ts';
import { online } from '../helpers/online.ts';

const near = (a: number, b: number, by: number, what = ''): void => assert.ok(Math.abs(a - b) <= by, `${what} ${a} instead of ${b}`);
/** A bullet as player 0 fires it with these cards. age: seconds that it has flown. */
function shot(m: Match, pos = v3(0, 3, 7), vel = v3(0, -40), more: Partial<Bullet> = {}, age = 0): Bullet {
  const s = m.players[0].stats, b = bullet(pos, vel, { damage: s.damage, size: s.bulletSize, blast: s.blast, bounces: s.bounces, pierce: s.pierce, back: s.back, homing: s.homing, life: flightOf(s.bulletSpeed) - age, ...more });
  m.bullets.push(b);
  return b;
}
/** Steps in which everybody stays high above, where no bullet gets. Returns what has happened. */
function far(m: Match, steps: number, each: () => void = () => {}): GameEvent[] {
  const all: GameEvent[] = [];
  for (let i = 0; i < steps; i++) { put(m, v3(0, 35, -20), v3(0, 35, 20)); all.push(...step(m)); each(); }
  return all;
}
const of = <T extends GameEvent['type']>(all: GameEvent[], type: T): (GameEvent & { type: T })[] => all.filter((e): e is GameEvent & { type: T } => e.type === type);
const slimes = (m: Match): Bullet[] => m.bullets.filter((b) => b.mode === MODE.stuck), kids = (m: Match): Bullet[] => m.bullets.filter((b) => b.look === LOOK.kid);

/** A bullet between two walls: thrown back and forth until it has touched so many. */
function between(cards: CardId[], walls: number): { m: Match; b: Bullet; all: GameEvent[] } {
  const m = fight('Crossing', [cards]), b = shot(m), all: GameEvent[] = [];
  const touched = (): number => of(all, 'bounce').length + Number(!m.bullets.includes(b) || b.mode === MODE.stuck);
  for (let i = 0; touched() < walls; i++) {
    assert.ok(i < 200, `${cards}: only ${touched()} walls`);
    all.push(...far(m, 1));
    if (b.mode === MODE.fly && b.vel.y > 0) Object.assign(b, { pos: v3(0, 3, 7), vel: v3(0, -40) }); // down again
  }
  return { m, b, all: all.filter((e) => !('key' in e) || !('owner' in e) || e.owner === 0) };
}

test('at a wall every card does its part, and then the bullet bounces on or flies home', () => {
  const at = (...cards: CardId[]): number[] => { const { m, b, all } = between(cards, 1); return [of(all, 'explode').length, slimes(m).length, kids(m).length, m.bullets.includes(b) && b.mode === MODE.fly ? 1 + b.back : 0]; };
  // Blasts, slimes, small ones, and the bullet itself: 0 gone or stuck, 1 flies on, 3 flies home.
  assert.deepEqual(at('boom', 'bounce'), [1, 0, 0, 1]);
  assert.deepEqual(at('boom', 'cling'), [1, 1, 0, 0]);
  assert.deepEqual(at('boom', 'back'), [1, 0, 0, 3]);
  assert.deepEqual(at('cling', 'bounce'), [0, 1, 0, 1]);
  assert.deepEqual(at('cling', 'back'), [0, 1, 0, 3]);
  assert.deepEqual(at('pack', 'bounce'), [0, 0, 3, 1]);
  assert.deepEqual(at('boom', 'cling', 'back', 'pack'), [1, 1, 3, 3]);
  assert.deepEqual([at(), at('boom'), at('cling'), at('pack')], [[0, 0, 0, 0], [1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 3, 0]]);
});

test('with Rubber Rounds every wall gets the full blast, a slime and the small ones, each with a number of its own', () => {
  const { m, b, all } = between(['bounce.r', 'boom', 'cling', 'pack'], 4), blasts = of(all, 'explode');
  assert.deepEqual(blasts.map((e) => e.radius), Array(4).fill(m.players[0].stats.blast));
  assert.equal(new Set(blasts.map((e) => e.key)).size, 4);
  assert.deepEqual([slimes(m).length, kids(m).length, m.bullets.length], [4, 12, 16]);
  assert.equal(new Set(m.bullets.map((x) => x.id)).size, 16);
  assert.equal(new Set(of(all, 'impact').filter((e) => e.key[0] === 'c').map((e) => e.key)).size, 4, 'a guest would show only one');
  assert.ok(slimes(m).includes(b), 'the bullet itself is the last slime');
  assert.ok(slimes(m).every((x) => Math.abs(x.damage - b.damage) < 1e-6 && x.blast === b.blast) && kids(m).every((x) => Math.abs(x.damage - kids(m)[0].damage) < 1e-6));
});

/** One small one of Family Pack above the floor, as a bullet with these cards leaves it. */
function kid(cards: CardId[], pos = v3(0, 1, 7), vel = v3(0, -40)): { m: Match; b: Bullet } {
  const m = fight('Crossing', [['pack', ...cards]], { health: 300 });
  shot(m, v3(0, 0.3, 7));
  far(m, 1);
  const [b] = kids(m);
  m.bullets = [Object.assign(b, { pos, prev: { ...pos }, vel })];
  return { m, b };
}

test('a small one of Family Pack explodes only once, at a wall or at an enemy, and bounces on without a blast', () => {
  const { m, b } = kid(['boom', 'bounce.r']), { blast, damage } = m.players[0].stats, all = far(m, 2);
  near(b.damage, damage / 2, 1e-9);
  assert.deepEqual([of(all, 'explode').map((e) => e.radius), b.blast, b.bounces, m.bullets.includes(b)], [[blast], 0, 2, true]);
  Object.assign(b, { pos: v3(0, 1, 7), vel: v3(0, -40) });
  const next = far(m, 2);
  assert.deepEqual([of(next, 'explode').length, of(next, 'bounce').length], [0, 1]);
  const n = kid(['boom'], v3(-2, 0.8, 7), v3(40)).m, [, q] = n.players;
  put(n, v3(0, 35, -20), v3(0, 0, 7));
  const hits = [...step(n), ...step(n), ...step(n)];
  assert.deepEqual([of(hits, 'explode').length, of(hits, 'hit').length, n.bullets.length], [1, 1, 0]);
  assert.ok(q.hp < 300);
});

test('small ones at the foot of a wall throw nobody through the arena, and hurt as much as their blasts say', () => {
  /** How high player 0 flies who shoots at the foot of the crate beside them, and what it costs, until all slime has gone off. shots: fired before, which decides where the small ones fly. */
  const shoot = (cards: CardId[], shots: number): [number, number] => {
    const m = fight('Crossing', [cards], { health: 300 }), [p] = m.players, box = m.boxes.find((b) => b.kind === 'cover' && b.max.x > 5)!, z = (box.min.z + box.max.z) / 2; // nothing is above this one
    put(m, v3(box.max.x + 0.6, 0, z), v3(0, 60));
    p.shots = shots;
    let high = 0;
    for (let i = 0; i < 300; i++) { step(m, { fire: !i, aim: v3(box.max.x, 0, z) }); Object.assign(m.players[1], { pos: v3(0, 60), vel: v3() }); high = Math.max(high, p.pos.y); }
    return [high, 300 - p.hp];
  };
  const [jump] = shoot(['boom.e'], 0);
  assert.ok(jump > 1 && jump < 2, `${jump}`);
  for (const more of ['boom', 'boom.e', 'cling'] as CardId[]) {
    const all = [0, 1, 2, 3, 4, 5, 6].map((shots) => shoot(['pack', more], shots)), high = Math.max(...all.map(([x]) => x)), cost = Math.max(...all.map(([, x]) => x));
    assert.ok(high > 2 && high < 10, `${more}: ${high} m`);
    assert.ok(cost > 10, `${more}: only ${cost} damage, so the small ones did not go off beside them`);
  }
});

test('a small one sticks with Clingy, and only once: it stays and does not bounce on', () => {
  const { m, b } = kid(['cling', 'bounce.r']), all = far(m, 3);
  assert.deepEqual([m.bullets, b.mode, of(all, 'impact').length, of(all, 'bounce').length], [[b], MODE.stuck, 1, 0]);
  near(b.damage, (m.players[0].stats.damage / 2) * POWER.clingDamage, 1e-9);
  const late = far(m, POWER.clingTime / DT + 5);
  assert.deepEqual([of(late, 'explode').length, m.bullets.length], [1, 0]);
  const two = kid(['cling', 'boom.e']), first = far(two.m, 3);
  assert.deepEqual([of(first, 'explode').length, two.b.mode, two.b.blast], [1, MODE.stuck, two.m.players[0].stats.blast], 'a blast at once, and one of the slime');
});

test('small ones are as large as their bullet lets them, and stick and explode for whoever has blocked them', () => {
  const size = (large: number): number => { const m = fight('Crossing', [['pack']]); shot(m, v3(0, 0.6, 7), undefined, { size: large }); far(m, 1); return kids(m)[0].size; };
  near(size(1), 0.7, 1e-9);
  near(size(0.5), 0.35, 1e-9);
  const { m, b } = kid(['cling']);
  b.owner = 1;
  far(m, 3);
  assert.deepEqual([b.mode, b.owner], [MODE.stuck, 1]);
});

test('small ones steer only with Seeker, and as much as its bullets do', () => {
  const turned = (cards: CardId[]): number => {
    const { m, b } = kid(cards, v3(0, 20, 0), v3(20));
    for (let i = 0; i < 10; i++) { put(m, v3(0, 35, -20), v3(12, 20, 6)); step(m); }
    assert.equal(b.homing, m.players[0].stats.homing);
    return b.vel.z;
  };
  assert.equal(turned([]), 0);
  assert.ok(turned(['homing']) > 2 && turned(['homing', 'homing']) > 1.5 * turned(['homing']));
});

test('small ones explode, stick and steer only for whoever has the card for it', () => {
  // Highlighter and Late Bloomer are no reason to do any of it.
  for (const [cards, can] of [[[], ''], [['mark', 'bloom'], ''], [['boom'], 'explodes'], [['cling'], 'sticks'], [['homing'], 'steers'], [['boom', 'cling', 'homing'], 'explodes sticks steers']] as [CardId[], string][]) {
    const wall = kid(cards), all = far(wall.m, 2), air = kid(cards, v3(0, 20, 0), v3(20));
    for (let i = 0; i < 5; i++) { put(air.m, v3(0, 35, -20), v3(12, 20, 6)); step(air.m); }
    assert.ok(air.b.pos.x > 0.5 && wall.b.pos.y < 0.5, `${cards}: it did not fly`);
    const does = [of(all, 'explode').length && 'explodes', wall.b.mode === MODE.stuck && 'sticks', air.b.vel.z !== 0 && 'steers'];
    assert.equal(does.filter(Boolean).join(' '), can, cards.join());
  }
});

test('when there is no more room, the oldest small ones go first, then the oldest others, and never a fresh shot', () => {
  const m = fight('Crossing', [['pack', 'cling']]), most = POWER.bulletsEach, real = Array.from({ length: 20 }, (_, i) => bullet(v3(0, 25, i), v3(), { id: 5000 + i, life: 9 }));
  const old = Array.from({ length: most - 20 }, (_, i) => bullet(v3(0, 0.2, 7), v3(), { id: 6000 + i, mode: MODE.stuck, child: true, look: LOOK.kid, blast: 2, life: 2 }));
  m.bullets = [...real, ...old];
  shot(m, v3(0, 0.3, 7));
  far(m, 1);
  assert.equal(m.bullets.length, most);
  assert.ok(real.every((b) => m.bullets.includes(b)), 'a small one has pushed out a real one');
  assert.deepEqual(old.map((b) => m.bullets.includes(b)), old.map((_, i) => i >= 4), 'the slime and three small ones need four places');
  assert.equal(kids(m).filter((b) => b.mode === MODE.fly).length, 3, 'the new ones are gone at once');
});

test('a bullet takes the room of whoever fired it, also after somebody else has blocked it', () => {
  const m = fight('Crossing', [[], []]), fill = (by: number, owner: number, many: number, id: number): Bullet[] => Array.from({ length: many }, (_, i) => bullet(v3(0, 25, i / 10), v3(), { id: id + i, by, owner, life: 9 }));
  const own = fill(1, 1, POWER.bulletsEach, 5000), blocked = fill(0, 1, POWER.bulletsEach + 3, 7000);
  m.bullets = [...own, ...blocked];
  far(m, 1);
  assert.deepEqual([own, blocked].map((l) => l.filter((b) => !m.bullets.includes(b)).length), [0, 3]);
});

test('slime at a wall has the blast of an epic Boom, and small ones the bounces that are left and the owner of the bullet', () => {
  const m = fight('Crossing', [['boom.e', 'cling', 'pack', 'bounce.r']]), { blast } = m.players[0].stats;
  shot(m, v3(0, 0.5, 7), undefined, { owner: 1, bounces: 1 }); // player 1 has blocked it, and it has bounced twice
  far(m, 1);
  assert.ok(blast > POWER.clingBlast);
  assert.deepEqual(slimes(m).map((b) => b.blast), [blast]);
  assert.deepEqual(kids(m).map((b) => [b.owner, b.by, b.bounces]), Array(3).fill([1, 0, 1]));
});

test('the second blast hurts and throws as much as the first', () => {
  const hurt = (bounces: number): number => {
    const m = fight('Crossing', [['boom', 'bounce.r']], { health: 300 });
    shot(m, v3(1.5, 0.4, 7), v3(0, -46), { bounces });
    put(m, v3(0, 35, -20), v3(0, 0.1, 7));
    step(m);
    return 300 - m.players[1].hp;
  };
  assert.ok(hurt(3) > 3, 'the blast did not reach');
  assert.deepEqual([hurt(2), hurt(1), hurt(0)], Array(3).fill(hurt(3)));
});

test('the ring of Clearance Sale and kept bullets leave nothing at a wall, and only the ring bounces', () => {
  const m = fight('Crossing', [['sale', 'change', 'boom', 'cling', 'pack', 'back', 'bounce.r', 'loyal']]), [p] = m.players, all: GameEvent[] = [];
  Object.assign(p.fx, { kept: 3, keep: 20 });
  p.ammo = 2;
  put(m, v3(0, 3, 7), v3(0, 35, 20));
  step(m, { reload: true });
  Object.assign(p, { ammo: 2, reloadT: 0, fireCd: 0 });
  step(m, { fire: true, aim: v3(0, 0, 7) });
  m.bullets = m.bullets.filter((b) => b.child);
  assert.deepEqual([LOOK.sale, LOOK.kept].map((l) => m.bullets.filter((b) => b.look === l).length > 2), [true, true]);
  for (const b of m.bullets) Object.assign(b, { pos: v3(0, 1, 7), prev: v3(0, 1, 7), vel: v3(0, -40) });
  const ring = m.bullets.filter((b) => b.look === LOOK.sale).length;
  all.push(...far(m, 3));
  assert.deepEqual([of(all, 'explode').length, slimes(m).length, kids(m).length], [0, 0, 0]);
  assert.deepEqual([of(all, 'bounce').length, m.bullets.length], [ring, ring]);
});

test('a bullet on its way home leaves no slime and no small ones, as before', () => {
  const m = fight('Crossing', [['back', 'cling', 'pack', 'boom']]);
  shot(m, v3(0, 0.5, 7), undefined, { back: 2 });
  const all = far(m, 1);
  assert.deepEqual([of(all, 'explode').length, m.bullets.length], [1, 0]);
});

test('when there is no more room, the oldest slime goes and not the new one', () => {
  const m = fight('Crossing', [['cling', 'bounce']]), old = Array.from({ length: POWER.bulletsEach - 1 }, (_, i) => bullet(v3(0, 0.2, 7), v3(), { id: 5000 + i, mode: MODE.stuck, blast: 2 }));
  m.bullets = [...old];
  const b = shot(m, v3(0, 0.5, 7));
  far(m, 1);
  assert.equal(slimes(m).length, POWER.bulletsEach - 1);
  assert.ok(m.bullets.includes(b) && !m.bullets.includes(old[0]) && slimes(m).some((x) => x.id < 5000 || x.id > 6000), 'the new slime is gone');
});

test('the small ones of echoes have numbers of their own, shot after shot', () => {
  const m = fight('Crossing', [['echo', 'pack', 'bounce.r', 'cling']]), seen = new Map<number, Bullet>();
  for (let n = 0; n < 12; n++) { // as 12 shots and their echoes would come: the real numbers of both
    m.players[0].ammo = 2;
    m.players[0].fireCd = 0;
    put(m, v3(0, 2, 7), v3(0, 35, 20));
    step(m, { fire: true, aim: v3(0, -90, 7) });
    far(m, 60, () => { for (const b of m.bullets) { assert.ok((seen.get(b.id) ?? b) === b, `two bullets have the number ${b.id}`); seen.set(b.id, b); } });
  }
  assert.ok(seen.size >= 12 * 10, `only ${seen.size} bullets`);
});

test('Rubber Rounds and Through and Through: at cover one bullet goes through and another one bounces off', () => {
  const go = (cards: CardId[]): { m: Match; all: GameEvent[] } => {
    const m = fight('Crossing', [cards]), box = m.boxes.find((b) => b.kind === 'cover')!;
    shot(m, v3(box.max.x + 1, (box.min.y + box.max.y) / 2, (box.min.z + box.max.z) / 2), v3(-40));
    return { m, all: far(m, 3) };
  };
  const { m } = go(['bounce', 'pierce']), sides = m.bullets.map((b) => [Math.sign(b.vel.x), b.bounces, b.pierce]).sort();
  assert.deepEqual(sides, [[-1, 1, 1], [1, 0, 0]]);
  near(m.bullets.find((b) => b.vel.x > 0)!.damage, m.players[0].stats.damage, 1e-6, 'the one that bounces off is not weaker:');
  assert.equal(go(['pierce']).m.bullets.length, 1, 'without Rubber Rounds it only goes through');
  const more = go(['bounce', 'pierce', 'boom', 'cling']);
  assert.deepEqual([of(more.all, 'explode').length, slimes(more.m).length], [1, 1], 'the one that bounces off leaves everything there');
});

test('a bullet and all that came from it are one hit for the end screen', () => {
  const m = fight('Crossing', [['cling', 'bounce', 'pierce']], { health: 300 }), t = new Tally(2), b = shot(m);
  far(m, 5);
  assert.equal(m.bullets.length, 2, 'it did not leave slime and bounce on');
  let hits = 0;
  for (let i = 0; i < 9; i++) { // the slime goes off beside them, and the bullet hits them
    put(m, v3(0, 35, -20), v3(1, 0, 7));
    if (i === 3) Object.assign(b, { pos: v3(4, 0.8, 7), vel: v3(-40) });
    const all = step(m);
    hits += of(all, 'hit').length;
    t.add(m, all);
  }
  assert.ok(hits > 1, 'the test did not hit twice');
  assert.equal(t.rows[0].hits, 1);
});

test('a bullet that goes through cover and the one that bounces off it are one hit for the end screen', () => {
  const m = fight('Crossing', [['bounce', 'pierce']], { health: 300 }), t = new Tally(2), box = m.boxes.find((b) => b.kind === 'cover')!;
  shot(m, v3(box.max.x + 1, (box.min.y + box.max.y) / 2, (box.min.z + box.max.z) / 2), v3(-40));
  far(m, 3);
  const both = [...m.bullets];
  assert.equal(both.length, 2);
  let hits = 0;
  for (const b of both) for (let i = 0; i < 4; i++) {
    put(m, v3(0, 35, -20), v3(1, 0, 7));
    if (!i) Object.assign(b, { pos: v3(3, 0.8, 7), vel: v3(-40), skip: -1 });
    const all = step(m);
    hits += of(all, 'hit').length;
    t.add(m, all);
  }
  assert.equal(hits, 2, 'the test did not hit twice');
  assert.equal(t.rows[0].hits, 1);
});

// ---------- Hits ----------
const HIT: CardId[] = ['chill', 'mark', 'spicy'];
const marks = ({ fx }: Player): boolean[] => [fx.slowT > 0, fx.mark > 0, fx.burn > 0];

test('a blast is a hit for the cards of whoever sent it, once for each enemy, and never for themselves or their team', () => {
  const m = fight('Crossing', [['boom', 'loyal', ...HIT]], { teams: [0, 1, 0, 1], health: 300 }), [p] = m.players;
  p.ammo = 2;
  put(m, v3(0, 0.1, 8.5), v3(1.5, 0.1, 7), v3(-1.5, 0.1, 7), v3(0, 0.1, 5.5));
  shot(m, v3(0, 0.5, 7));
  step(m);
  assert.ok(m.players[1].hp < 300 && m.players[3].hp < 300, 'the blast did not reach them');
  assert.deepEqual(m.players.map(marks), [Array(3).fill(false), Array(3).fill(true), Array(3).fill(false), Array(3).fill(true)]);
  assert.deepEqual([p.ammo, m.players[1].fx.slow], [4, 1]);
});

test('a blast burns with the part that hits, and a guest leaves the hits to the host', () => {
  const near = (predict: boolean): Player => {
    const m = fight('Crossing', [['boom', ...HIT]], { health: 300 });
    m.predict = predict;
    put(m, v3(0, 35, -20), v3(2, 0.1, 7));
    shot(m, v3(0, 0.5, 7));
    step(m);
    assert.ok(!m.bullets.length);
    return m.players[1];
  };
  const q = near(false), lost = 300 - q.hp;
  assert.ok(lost > 0 && lost < 0.9 * statsFor(['boom']).damage * POWER.splash, `${lost} is not a part`);
  assert.ok(Math.abs(q.fx.burn - lost * statsFor(['spicy']).spicy) < 1e-6, `${q.fx.burn} of ${lost}`);
  assert.deepEqual(marks(near(true)), Array(3).fill(false));
});

test('a direct hit with a blast is one hit, not two', () => {
  const m = fight('Crossing', [['boom', 'loyal']], { health: 300 });
  put(m, v3(0, 20), v3(10, 20));
  m.players[0].ammo = 1;
  shot(m, v3(7.5, centre(m.players[1]).y), v3(40));
  for (let i = 0; i < 4; i++) step(m);
  assert.ok(m.players[1].hp < 300, 'the test did not hit');
  assert.equal(m.players[0].ammo, 2);
});

test('slime, the burst of Vacuum Cleaner and the small ones of Family Pack are hits, too, but no helper, ring or kept bullet', () => {
  const what: [string, CardId[], Partial<Bullet>, boolean][] = [
    ['slime', ['cling'], { mode: MODE.stuck, blast: 3, life: 2 * DT, vel: v3() }, true], ['vacuum', ['vacuum'], { mode: MODE.hole, blast: 3, life: 2 * DT, vel: v3() }, true],
    ['small one', ['pack'], { child: true, look: LOOK.kid, blast: 0 }, true], ['helper', ['moon'], { child: true, blast: 0 }, false],
    ['ring', ['sale'], { child: true, look: LOOK.sale, blast: 0 }, false], ['kept', ['change'], { child: true, look: LOOK.kept, blast: 0 }, false], ['piano', ['piano'], { child: true, look: LOOK.piano, blast: 0 }, false],
  ];
  for (const [name, cards, more, counts] of what) {
    const m = fight('Crossing', [[...cards, 'one', 'vampire', ...HIT]], { health: 300 }), [p, q] = m.players;
    put(m, v3(0, 35, -20), v3(0, 0, 7));
    p.fx.moon = 9;
    p.hp = 100;
    Object.assign(p, { ammo: 0, reloadT: 0.9 });
    shot(m, v3(1.5, 0.8, 7), v3(-30), more);
    for (let i = 0; i < 4; i++) step(m);
    assert.ok(q.hp < 300, `${name} did not hit`);
    assert.deepEqual([...marks(q), p.reloadT === 0, p.hp > 100], Array(5).fill(counts), name);
  }
});

test('Personal Space: small ones push harder, and of a blast only the part that comes from the damage', () => {
  const push = (cards: CardId[], more: Partial<Bullet>, pos = v3(1.5, 0.4, 7), vel = v3(0, -46)): number => {
    const m = fight('Crossing', [cards], { health: 300 }), s = statsFor([...cards].filter((c) => c !== 'knock'));
    put(m, v3(0, 35, -20), v3(0, 0.1, 7));
    shot(m, pos, vel, { damage: s.damage, ...more });
    for (let i = 0; i < 3 && !m.players[1].vel.x; i++) step(m);
    return -m.players[1].vel.x;
  };
  const kid: Partial<Bullet> = { child: true, look: LOOK.kid }, flat = v3(1.5, 0.9, 7), way = v3(-30), { knock } = statsFor(['knock']);
  assert.ok(push(['pack'], kid, flat, way) > 1, 'the test did not hit');
  near(push(['pack', 'knock'], kid, flat, way) / push(['pack'], kid, flat, way), knock, 0.05, 'small one:');
  near(push(['pack', 'knock'], { child: true }, flat, way) / push(['pack'], { child: true }, flat, way), 1, 0.01, 'helper:');
  for (const n of [1, 2]) {
    const part = 0.15 * statsFor(['boom']).damage, one = push(['boom'], {}), more = push(['boom', ...Array<CardId>(n).fill('knock')], {});
    assert.ok(one > 1, 'the blast did not reach');
    near(more / one, (5 + part * knock ** n) / (5 + part), 0.05, `blast with ${n}:`);
  }
});

test('the own blast throws the shooter as before, also with Personal Space', () => {
  const up = (cards: CardId[]): number => { const m = fight('Crossing', [cards]); put(m, v3(0, 0.1, 7), v3(0, 35)); shot(m, v3(0.3, 0.3, 7), v3(0, -46), { damage: GUN.damage }); step(m); return m.players[0].vel.y; };
  assert.ok(up(['boom']) > 3);
  near(up(['boom', 'knock', 'knock']), up(['boom']), 1e-9);
});

test('One and Done with Loyalty Card: a hit gives two bullets, and one that comes home takes none away', () => {
  const m = fight('Crossing', [['one', 'loyal', 'back']], { health: 300 }), [p] = m.players;
  for (let n = 0; n < 2; n++) {
    Object.assign(p, { ammo: 0, reloadT: 0.9 });
    put(m, v3(0, 20), v3(10, 20));
    shot(m, v3(7.5, 20.8), v3(40), { back: 0 });
    for (let i = 0; i < 4; i++) step(m);
    assert.deepEqual([p.ammo, p.reloadT], [2, 0]);
  }
  put(m, v3(0, 20), v3(10, 35));
  shot(m, v3(2, 20.8), v3(-40), { back: 2 });
  for (let i = 0; i < 3; i++) step(m);
  assert.deepEqual([m.bullets.length, p.ammo], [0, 2]);
});

test('One and Done: each Loyalty Card adds a bullet', () => {
  const m = fight('Crossing', [['one', 'loyal', 'loyal']], { health: 300 }), [p] = m.players;
  Object.assign(p, { ammo: 0, reloadT: 0.9 });
  put(m, v3(0, 20), v3(10, 20));
  shot(m, v3(8, 20.8), v3(40));
  for (let i = 0; i < 3; i++) step(m);
  assert.equal(p.ammo, 3);
});

test('One and Done: a bullet paid with Blank Cheque that comes home does not end the reload', () => {
  const left = (look: number): number => {
    const m = fight('Crossing', [['one', 'cheque', 'back']]), [p] = m.players;
    Object.assign(p, { ammo: 0, reloadT: 0.8 });
    put(m, v3(0, 20), v3(20, 35, 20));
    shot(m, v3(3, 20.8), v3(-46), { back: 2, look });
    for (let i = 0; i < 6; i++) step(m);
    assert.equal(m.bullets.length, 0, 'it did not come home');
    return p.reloadT;
  };
  assert.ok(left(LOOK.normal) === 0 && left(LOOK.paid) > 0.6);
});

// ---------- On the way ----------
test('Late Bloomer: blast, slime, small ones and the burst of Vacuum Cleaner are as strong as the bullet has grown', () => {
  const after = (cards: CardId[], age: number, more: Partial<Bullet> = {}): Match => { const m = fight('Crossing', [['bloom', ...cards]], { health: 300 }); shot(m, v3(1.5, 0.4, 7), v3(0, -46), more, age); put(m, v3(0, 35, -20), v3(0, 0.1, 7)); step(m); return m; };
  const parts: Record<string, (age: number) => number> = {
    blast: (age) => 300 - after(['boom'], age).players[1].hp, slime: (age) => slimes(after(['cling'], age))[0].damage, kid: (age) => kids(after(['pack'], age))[0].damage,
    burst: (age) => after(['vacuum'], age, { mode: MODE.hoover }).bullets[0].damage,
  };
  for (const [name, part] of Object.entries(parts)) {
    assert.ok(part(0) > 0, `no ${name}`);
    near(part(1) / part(0), 1 + POWER.bloomMore, 0.1, name);
  }
  const m = after(['cling'], 1), [s] = slimes(m), was = s.damage;
  far(m, 60);
  assert.equal(s.damage, was, 'slime does not grow while it waits');
});

test('Late Bloomer: small ones have what the bullet had grown, and do not grow on', () => {
  const m = fight('Crossing', [['bloom', 'pack']], { health: 300 });
  put(m, v3(0, 35, -20), v3(0, 0, 7));
  shot(m, v3(1.5, 0.8, 7), v3(-30), { child: true, look: LOOK.kid, damage: 10, life: 1.4 });
  for (let i = 0; i < 4; i++) step(m);
  near(300 - m.players[1].hp, 10, 1e-6);
});

test('Late Bloomer gives fast bullets nothing extra: only the seconds count', () => {
  const m = fight('Crossing', [['bloom', 'sniper']]), b = shot(m, undefined, undefined, {}, 0.2);
  near(ripe(m, b) / b.damage, 1 + 0.2 * POWER.bloomMore, 1e-9);
});

test('Late Bloomer with Straight Answer and Boomerang Tax: the bullet keeps what it has grown when it turns', () => {
  const m = fight('Crossing', [['bloom', 'sniper', 'back']]), s = m.players[0].stats, b = shot(m, v3(1.5, 6, 7), v3(0, -s.bulletSpeed), {}, 0.4), was = ripe(m, b);
  for (let i = 0; i < 10 && b.back === 1; i++) far(m, 1);
  assert.equal(b.back, 2, 'it did not turn');
  assert.ok(was > 1.5 * s.damage && ripe(m, b) >= was * POWER.backDamage, `${was} ${ripe(m, b)}`);
});

test('Boomerang Tax: a slow bullet gets as far as a normal one before it turns', () => {
  const way = (...cards: CardId[]): number => {
    const m = fight('Crossing', [['back', ...cards]]), b = shot(m, v3(0, 25), v3(0, 0, m.players[0].stats.bulletSpeed), { homing: 0 });
    for (let i = 0; i < 300 && b.back === 1; i++) far(m, 1, () => { b.pos.y = 25; });
    assert.equal(b.back, 2, 'it did not turn');
    return b.pos.z;
  };
  for (const cards of [[], ['orbs'], ['homing']] as CardId[][]) near(way(...cards), GUN.bulletSpeed * POWER.backAfter, 1.5, cards.join());
  assert.ok(way('sniper') > 60, 'a fast one turns after the same time');
});

// ---------- Online ----------
test('a guest sees every bounce, blast, slime and small one of its own bullets exactly once, at any delay', () => {
  for (const cards of [['bounce.r', 'boom'], ['bounce.r', 'cling'], ['bounce.r', 'pierce', 'pack'], ['back', 'boom', 'cling'], ['pack', 'boom', 'bounce.r'], ['pack', 'cling', 'homing'], ['bounce.r', 'pierce', 'boom', 'cling', 'pack', 'echo'], ['pierce', 'boom', 'cling', 'pack', 'back']] as CardId[][]) for (const delay of [0, 3, 6]) {
    const o = online(delay), st = o.host.save(), [, p] = o.host.players, keys = { host: new Map<string, number>(), seen: new Map<string, number>() };
    st.players[1].cards = cards;
    o.host.load({ ...st, arenaIndex: 0 });
    p.ammo = p.stats.ammo;
    const count = (to: Map<string, number>, events: GameEvent[]): void => { for (const e of events) if ((e.type === 'explode' || e.type === 'impact' || e.type === 'bounce') && e.owner === 1) to.set(`${e.type} ${e.key}`, (to.get(`${e.type} ${e.key}`) ?? 0) + 1); };
    let begun = false;
    for (let i = 0; i < 900; i++) {
      if (o.host.phase === 'fight') {
        if (!begun) { begun = true; Object.assign(p, { pos: v3(0, 0, 7), vel: v3() }); }
        Object.assign(o.host.players[0], { hp: 100, pos: v3(0, 40), vel: v3() }); p.hp = 100;
      }
      const at = o.guest.players[1].pos, r = o.step({ ...idleCmd(), fire: o.guest.phase === 'fight' && i > 200 && i < 700 && i % 25 === 0, aim: v3(at.x + 9 * Math.sin(i / 97), 0, at.z + 9 * Math.cos(i / 97)) });
      count(keys.host, r.host);
      count(keys.seen, r.shown);
    }
    const name = `${cards} delay ${delay}`;
    assert.ok(keys.host.size > 30, `${name}: only ${keys.host.size} events`);
    assert.ok([...keys.host.values(), ...keys.seen.values()].every((n) => n === 1), `${name}: a key comes twice`);
    assert.deepEqual([...keys.seen.keys()].sort(), [...keys.host.keys()].sort(), name);
  }
});
