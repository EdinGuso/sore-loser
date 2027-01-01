// The sheets of Laundry Day stop eyes, but neither bullets nor bodies, and a gust lifts them at the same time for everybody.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, layouts } from '../../../src/sim/arenas/arenas.ts';
import type { Arena } from '../../../src/sim/arenas/arenas.ts';
import { Bot } from '../../../src/sim/bots/bot.ts';
import { DT, SHEETS } from '../../../src/sim/config.ts';
import { dist, segBoxes, sub, v3 } from '../../../src/sim/math.ts';
import type { V3 } from '../../../src/sim/math.ts';
import { centre, eye, Match } from '../../../src/sim/match/match.ts';
import { gust, sheetsAt } from '../../../src/sim/mechanics.ts';
import { cleanRules } from '../../../src/sim/rules.ts';
import { idleCmd } from '../../../src/sim/online/sync.ts';
import '../../helpers/no-intro.ts';

const ALL = ARENAS.flatMap(layouts).filter((a) => a.sheets), LAWN = { ...ALL[0], boxes: ALL[0].boxes.slice(0, 1) };
/** Two players on an empty lawn with the sheets of the arena, or without. */
function fight(from: V3, to: V3, clock: number, arena: Arena = LAWN): Match {
  const m = new Match(cleanRules({ timeLimit: 0 }), 3), s = m.save();
  Object.defineProperty(m, 'arena', { value: arena });
  m.load({ ...s, clock, phase: 'fight', players: s.players.map((p, i) => ({ ...p, pos: i ? to : from, grounded: true })) });
  return m;
}

test('sheets hang the same way for both sides, above the ground, with room for a head below the line, and not in a block', () => {
  assert.ok(ALL.length > 1);
  for (const a of ALL) {
    const all = sheetsAt(a, 0);
    assert.ok(all.length <= 24, 'more than sheets.ts can draw');
    for (const { min, max } of all) {
      assert.ok(all.some((o) => Math.abs(o.min.x + max.x) + Math.abs(o.min.z + max.z) + Math.abs(o.max.x + min.x) + Math.abs(o.max.z + min.z) < 1e-6), `${a.name}: no sheet opposite of ${JSON.stringify(min)}`);
      const [ground, ...blocks] = a.boxes;
      assert.ok(min.x > ground.min.x && max.x < ground.max.x && min.z > ground.min.z && max.z < ground.max.z);
      for (const b of blocks) assert.ok(b.min.x > max.x || b.max.x < min.x || b.min.z > max.z || b.max.z < min.z, `${a.name}: ${JSON.stringify(min)} hangs in a block`);
    }
  }
});

test('a gust lifts the sheets for a while in every round of the wind, and the wind announces it', () => {
  let up = 0, round = 0;
  for (let c = 0; c * DT < SHEETS.first + 3 * SHEETS.every; c++) {
    const now = gust(c), t = c * DT, since = (t - SHEETS.first + SHEETS.every) % SHEETS.every;
    assert.ok(now.up >= 0 && now.up <= 1 && now.sign >= 0 && now.sign <= 1);
    if (t < SHEETS.first - 0.02) assert.equal(now.up, 0);
    if (now.up === 1) { assert.ok(since > 0.2 && since < SHEETS.up); up += DT; }
    if (now.up > 0.5 && gust(c - 1).up <= 0.5) { round++; for (let k = 30; k < 60; k++) assert.ok(gust(c - k).sign > 0, 'no sign before it'); }
    assert.equal(sheetsAt(ALL[0], c).length, now.up > 0.5 ? 0 : ALL[0].sheets!.length);
  }
  assert.equal(round, 3);
  assert.ok(up > 3 * (SHEETS.up - 0.7) && up < 3 * SHEETS.up);
});

test('a bullet and a body go through a sheet as if it was not there', () => {
  const { x, z } = LAWN.sheets!.find((s) => s.along === 'z')!, from = v3(x - 3, 0, z), to = v3(x + 4, 0, z);
  const end = (arena: Arena): unknown[] => {
    const m = fight(from, to, 0, arena), seen: string[] = [];
    for (let i = 0; i < 60; i++) { m.step([{ ...idleCmd(), aim: centre(m.players[1]), fire: i === 0, moveX: 1 }, idleCmd()]); seen.push(...m.events.map((e) => e.type)); m.events = []; }
    assert.ok(m.players[0].pos.x > x + 1 && m.players[1].hp < 100, 'nobody went through the sheet');
    return [m.players[0].pos, m.players[1].hp, seen];
  };
  assert.deepEqual(end(LAWN), end({ ...LAWN, sheets: undefined }));
});

test('a bot does not shoot at somebody behind a sheet, but at feet that it sees from near, and at everybody during a gust', () => {
  const { x, z } = LAWN.sheets!.find((s) => s.along === 'z')!;
  const shots = (from: V3, to: V3, clock: number): number => {
    let all = 0;
    for (let seed = 1; seed <= 5; seed++) {
      const m = fight(from, to, clock), bot = new Bot(seed);
      for (let i = 0; i < 90; i++) {
        m.players.forEach((p, k) => { p.pos = { ...(k ? to : from) }; p.hp = 100; });
        m.clock = clock;
        all += Number(bot.think(m, 0).fire);
      }
    }
    return all;
  };
  const far = v3(x - 6, 0, z), behind = v3(x + 4, 0, z), close = v3(x + 0.8, 0, z), calm = 60, windy = Math.round((SHEETS.first + 1) / DT), m = fight(far, behind, calm);
  assert.ok(segBoxes(eye(m.players[0]), sub(centre(m.players[1]), eye(m.players[0])), sheetsAt(LAWN, calm)), 'the sheet hangs somewhere else');
  assert.ok(gust(windy).up === 1 && dist(far, behind) > 9);
  assert.equal(shots(far, behind, calm), 0);
  assert.ok(shots(far, behind, windy) > 50);
  assert.ok(shots(far, close, calm) > 50, 'it does not notice feet');
});
