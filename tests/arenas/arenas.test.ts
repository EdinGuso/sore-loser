// Every arena is fair, has no place to get stuck and its own colours, and arenas take turns.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, arenasFor, layoutOf, SMALL } from '../../src/sim/arenas/arenas.ts';
import type { Arena } from '../../src/sim/arenas/arenas.ts';
import { BODY, FALL, MOVE } from '../../src/sim/config.ts';
import { cos, hypot, makeRng, sin, v3 } from '../../src/sim/math.ts';
import type { Box, V3 } from '../../src/sim/math.ts';
import { Match } from '../../src/sim/match/match.ts';
import { cleanRules, teamsOf } from '../../src/sim/rules.ts';
import { fightIn, wait, each } from '../helpers/arena-fight.ts';

test('all arenas that fit are played in turn, never one twice in a row', () => {
  for (const [a, b] of [[1, 1], [2, 2], [3, 3], [4, 4], [1, 3]]) {
    const fit = arenasFor(Math.max(a, b)), orders = new Set<string>();
    assert.ok(fit.length > 1, `only ${fit.length} arenas for ${a} against ${b}`);
    for (let seed = 1; seed <= 20; seed++) {
      const m = new Match(cleanRules({ rounds: 999, fights: 5, teams: teamsOf(a, b) }), seed), played: number[] = [];
      while (played.length < 3 * fit.length) {
        while (m.phase !== 'fight') { m.phaseT = 99; wait(m); for (const p of m.picks) m.pick(p.id, 0); for (const p of m.players) p.cards = []; } // 99: no waiting between the fights. No cards, because every offer compares them all
        played.push(m.arenaIndex);
        for (const p of m.players) if (p.team) Object.assign(p, { alive: false, hp: 0 });
        wait(m);
      }
      for (let i = 0; i < 3; i++) assert.deepEqual(played.slice(i * fit.length, (i + 1) * fit.length).sort((x, y) => x - y), fit);
      assert.ok(played.every((x, i) => x !== played[i - 1]), `twice in a row: ${played}`);
      orders.add(played.join());
    }
    assert.ok(orders.size > 1, 'always the same order');
  }
});

test('an arena with two versions has the small one for up to two in a team, and the large one from three on', () => {
  const [plain] = ARENAS, { spawns, boxes } = plain, large = { boxes: boxes.slice(0, 1), spawns };
  assert.equal(layoutOf(plain, 4), plain);
  ARENAS.push({ ...plain, name: 'Both', fits: [1, 4], pads: [{ x: 0, y: 0, z: 0, w: 1, d: 1, up: 9 }], large });
  try {
    for (const [a, b] of [[1, 1], [2, 2], [1, 3], [3, 3], [4, 2]]) {
      const rules = cleanRules({ teams: teamsOf(a, b), arenas: ['Both'] }), m = new Match(rules, 1), guest = new Match(rules, 2), many = Math.max(a, b) > SMALL;
      guest.load(m.save());
      assert.equal(m.boxes, many ? large.boxes : boxes);
      assert.equal(guest.arena, m.arena);
      assert.deepEqual([m.arena.name, m.arena.text, m.arena.pads?.length, m.arena.fits], ['Both', plain.text, many ? undefined : 1, many ? [3, 4] : [1, 2]]);
    }
  } finally { ARENAS.pop(); }
});

test('both sides of every arena are equal, and it ends before the outer wall', () => each(({ name, boxes, pads = [], belts = [] }) => {
  const same = (a: number, b: number): boolean => Math.abs(a - b) < 1e-6;
  const turned = (a: Box, b: Box): boolean => a.kind === b.kind && a.glass === b.glass && a.ice === b.ice && a.bouncy === b.bouncy && JSON.stringify(a.move && { ...a.move, x: 0 - a.move.x, z: 0 - a.move.z }) === JSON.stringify(b.move) && same(a.max.y, b.max.y) && same(a.min.y, b.min.y) &&
    same(a.min.x, -b.max.x) && same(a.max.x, -b.min.x) && same(a.min.z, -b.max.z) && same(a.max.z, -b.min.z);
  if (name !== 'Ring') for (const b of boxes) assert.ok(boxes.some((o) => turned(b, o)), `${name} ${JSON.stringify(b)}`);
  for (const p of pads) assert.ok(pads.some((o) => same(o.x, -p.x) && same(o.z, -p.z) && o.y === p.y && o.up === p.up), `${name} ${JSON.stringify(p)}`);
  for (const b of belts) assert.ok(belts.some((o) => same(o.x, -b.x) && same(o.z, -b.z) && o.y === b.y && same(o.vx, -b.vx) && same(o.vz, -b.vz)), `${name} ${JSON.stringify(b)}`);
  for (const b of boxes) for (const x of [b.min.x, b.max.x]) for (const z of [b.min.z, b.max.z]) assert.ok(hypot(x, z) < FALL.maxRadius - 2, `${name} ends at ${hypot(x, z)}`);
}));

test('nobody can get stuck anywhere, small or large', () => each((arena) => {
  const { name, boxes } = arena;
  const r = makeRng(5), wide = Math.max(...boxes.map((b) => b.max.x)) + 2, deep = Math.max(...boxes.map((b) => b.max.z)) + 2;
  for (const size of [0.55, 1, 1.7]) {
    for (let i = 0; i < 50; i++) {
      const at = v3((r() * 2 - 1) * wide, r() * 14 - 3, (r() * 2 - 1) * deep), m = fightIn(arena, [], { timeLimit: 0 }), me = m.players[0];
      const reset = (pos: V3): void => { Object.assign(me, { pos: { ...pos }, vel: v3(), hp: 1e9, alive: true }); };
      m.players[1].pos = v3(0, 60, 0);
      me.stats = { ...me.stats, size };
      const free = (p: V3): boolean => m.boxes.every((b) => p.x + size / 2 <= b.min.x || p.x - size / 2 >= b.max.x || p.z + size / 2 <= b.min.z || p.z - size / 2 >= b.max.z || p.y + BODY.height * size <= b.min.y || p.y >= b.max.y);
      if (!free(at)) continue;
      reset(at);
      for (let s = 0; s < 90 && (!s || !me.grounded); s++) wait(m);
      const rest = { ...me.pos }, clock = m.clock;
      const away = [0, 1, 2, 3, 4, 5, 6, 7].some((k) => {
        reset(rest);
        m.clock = clock;
        for (let s = 0; s < 90; s++) {
          m.players[1].pos = v3(0, 60, 0);
          wait(m, 1, { moveX: cos(k * 0.7854), moveZ: sin(k * 0.7854), jump: s % 25 === 10 });
          if (hypot(me.pos.x - rest.x, me.pos.z - rest.z) > 2.5) return true;
        }
        return false;
      });
      assert.ok(away, `${name}: size ${size} is stuck at ${JSON.stringify(rest)}`);
    }
  }
}));

/** Closed rooms with a roof, and that roof. */
const roofed = (run: (a: Arena, roof: Box) => void): void => { let n = 0; each((a) => { const roof = a.boxes.find((b) => b.min.y > 5 && b.max.y > MOVE.ceiling); if (roof) { n++; run(a, roof); } }); assert.ok(n > 1, 'no closed room'); };
const outside = ({ pos }: { pos: V3 }, { min, max }: Box): boolean => pos.x < min.x || pos.x > max.x || pos.z < min.z || pos.z > max.z || pos.y > min.y || pos.y < -1;

test('below the roof of a closed room even the largest can stand on everything, and who changes places stays inside', () => roofed((arena, roof) => {
  for (const b of arena.boxes) if (b.max.y < MOVE.ceiling && b.max.y < roof.min.y) assert.ok(b.max.y + 3 * BODY.height < roof.min.y, `${arena.name}: no room on ${JSON.stringify(b)}`);
  const m = fightIn(arena), me = m.players[0], r = makeRng(4);
  let moved = 0;
  for (let i = 0; i < 400; i++) {
    const size = [0.35, 1, 1.7, 3][i % 4], tall = BODY.height * size, at = v3((r() * 2 - 1) * (roof.max.x - 1.5), r() * (roof.min.y - 1.5), (r() * 2 - 1) * (roof.max.z - 1.5));
    if (m.boxes.some((b) => at.x + 0.18 > b.min.x && at.x - 0.18 < b.max.x && at.z + 0.18 > b.min.z && at.z - 0.18 < b.max.z && at.y + 0.53 > b.min.y && at.y < b.max.y)) continue; // nobody can be there, not even the smallest
    me.stats = { ...me.stats, size };
    m.moveTo(me, at);
    if (me.pos.y < at.y) moved++;
    assert.ok(!outside(me, roof) && me.pos.y + tall <= roof.min.y, `size ${size} from ${JSON.stringify(at)} to ${JSON.stringify(me.pos)}`);
  }
  assert.ok(moved > 20, 'the test never touched the roof');
}));

test('the rising field ends every fight in a closed room, also up at the roof, and throws nobody out', () => roofed((arena, roof) => {
  for (const size of [0.35, 1, 3]) {
    const m = fightIn(arena, [], { timeLimit: 60 }), [me, foe] = m.players;
    me.stats = { ...me.stats, size, maxHp: 2000, blockTime: 9 };
    Object.assign(me, { hp: 2000 });
    m.clock = 60 * 60;
    let top = 0;
    for (let i = 0; i < 60 * 45 && m.phase === 'fight'; i++) {
      Object.assign(foe, { hp: 1e9, pos: v3(0, 60, 0), vel: v3() });
      wait(m, 1, { moveX: cos(i / 40), moveZ: sin(i / 40), block: i < 60 * 25 });
      assert.ok(!me.alive || !outside(me, roof), `${arena.name}, size ${size}, step ${i}: out at ${JSON.stringify(me.pos)}`);
      top = Math.max(top, m.fieldY);
    }
    assert.ok(top > roof.min.y, 'the field never reached the roof');
    assert.ok(!me.alive, `${arena.name}, size ${size}: no end`);
  }
}));

/** Distance between two colours as people see it (CIE Lab). */
function apart(a: number[], b: number[]): number {
  const [p, q] = [a, b].map((rgb) => {
    const [x, y, z] = [[0.4339, 0.3762, 0.1899], [0.2126, 0.7152, 0.0722], [0.0177, 0.1095, 0.8729]].map((k) => Math.cbrt(k.reduce((sum, w, i) => sum + w * rgb[i], 0)));
    return [116 * y, 500 * (x - y), 200 * (y - z)];
  });
  return Math.hypot(...p.map((v, i) => v - q[i]));
}
const linear = (hex: string): number[] => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);

test('no arena has the colours of the players, not even where its lights mix', () => {
  const players = ['#ff8a3c', '#3cc4ff'].map(linear), near = (c: number[]): number => Math.min(...players.map((p) => apart(c, p)));
  each(({ name, palette: { low, top, cover, covers = [], glow, accent, field, sun } }) => {
    for (const c of [top, cover, ...covers]) assert.ok(near(linear(c)) > 52, `${name}: ${c} is only ${near(linear(c))} away`);
    if (sun) for (const c of [low, sun]) assert.ok(near(linear(c)) > 44, `${name}: the bright sky ${c} is only ${near(linear(c))} away`);
    for (const [a, b] of [[glow, accent], [glow, field], [accent, field]]) assert.ok(apart(linear(a), linear(b)) > 35, `${name}: ${a} and ${b} look alike`);
    assert.ok(near(linear(field)) > 32, `${name}: ${field}`);
    const rim = linear(accent).map((x, i) => (x + linear(field)[i]) / 2); // the light from behind
    assert.ok(apart(rim, players[0]) > 28, `${name}: orange light from ${accent} and ${field}`);
    for (const f of [0, 0.25, 0.5, 0.75, 1]) { // along the edges of platforms
      const mix = linear(glow).map((x, i) => x + (linear(accent)[i] - x) * f);
      assert.ok(near(mix) > 28, `${name}: ${glow} with ${f} of ${accent} is only ${near(mix)} away`);
    }
  });
});
