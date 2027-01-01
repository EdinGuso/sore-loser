// Bug (2026-12-31): a bot that backs away over the edge of a large floor went on into the void, with both jumps up to 6 m out, and often needed two or three falls to come back.
// In overtime a fall costs at least 30% of the full health, and there such a step knocked it out.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS } from '../../../src/sim/arenas/arenas.ts';
import { Bot } from '../../../src/sim/bots/bot.ts';
import { DT } from '../../../src/sim/config.ts';
import { v3 } from '../../../src/sim/math.ts';
import type { Rules } from '../../../src/sim/rules.ts';
import { idleCmd } from '../../../src/sim/online/sync.ts';
import { fight, put } from '../../helpers/fight.ts';

/** 60 bots of each level that are ready to back away, 3.5 m before the edge, from somebody who only stands there. How far out each one got, and its falls until it stands again. */
function back(rules: Partial<Rules>, hp: number, seconds: number): { steps: number; out: number[]; falls: number[] } {
  const arena = { ...ARENAS[0], boxes: [{ kind: 'floor' as const, min: v3(-12, -1, -12), max: v3(12, 0, 12) }], pads: undefined, belts: undefined, zones: undefined };
  let steps = 0;
  const out: number[] = [], falls: number[] = [];
  for (const bots of [0, 1, 2]) for (let seed = 1; seed <= 60; seed++) {
    const m = fight(arena, [], { bots, ...rules }), bot = new Bot(seed), [me] = m.players, mind = bot as unknown as { backT: number };
    put(m, v3(8.5, 0, 0), v3(3, 0, 0));
    m.clock = Math.round(seconds / DT);
    me.hp = hp;
    bot.think(m, 0);
    Object.assign(bot, { backT: -6, goalT: 0 });
    let far = 0, n = 0, on = false;
    for (let i = 0; i < 4 / DT; i++) {
      m.events = [];
      m.step([{ ...bot.think(m, 0), fire: false }, idleCmd()]);
      on ||= mind.backT > 0;
      far = Math.max(far, Math.abs(me.pos.x) - 12, Math.abs(me.pos.z) - 12);
      n += m.events.filter((e) => e.type === 'fallBounce' && e.id === 0).length;
    }
    steps += Number(on);
    if (on && far > 0.5) { out.push(far); falls.push(n); }
  }
  return { steps, out, falls };
}

test('a bot that backs over an edge drops close to it, and comes back up at once', () => {
  const { out, falls } = back({ health: 300 }, 300, 10);
  assert.ok(out.length >= 15 && falls.some((n) => n), `${out.length} of 180 went over the edge, ${falls.filter((n) => n).length} fell`);
  assert.ok(Math.max(...out) < 2.5, `up to ${Math.max(...out).toFixed(1)} m out`);
  assert.ok(Math.max(...falls) <= 1, `falls: ${falls}`);
});

test('a bot does not back away without a look in overtime, or when a fall costs half of its health', () => {
  assert.ok(back({ health: 300, timeLimit: 20 }, 120, 10).steps > 30, 'before overtime it does');
  assert.equal(back({ health: 300, timeLimit: 20 }, 120, 22).steps, 0, 'in overtime');
  assert.equal(back({ fallDamage: 90 }, 100, 10).steps, 0, 'a fall costs 90 of 100');
});
