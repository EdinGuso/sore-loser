// Bug (2026-12-31): bots hardly hit somebody who stood on a lift pad and only let it throw them up and down, above all in the chimneys of Stuck Again and on
// Flying Trapeze. They aimed after the movement, and it turned round before the aim was there.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, layouts } from '../../../src/sim/arenas/arenas.ts';
import type { Arena } from '../../../src/sim/arenas/arenas.ts';
import { Bot } from '../../../src/sim/bots/bot.ts';
import { DT } from '../../../src/sim/config.ts';
import { clamp, v3 } from '../../../src/sim/math.ts';
import type { V3 } from '../../../src/sim/math.ts';
import { idleCmd } from '../../../src/sim/online/sync.ts';
import type { GameEvent } from '../../../src/sim/match/match.ts';
import { fight, put } from '../../helpers/fight.ts';

/** A bot against somebody who stays on the first lift pad of the arena, and walks away from it at last. Nobody is knocked out. */
function bounce(arena: Arena, at: V3, seed: number, seconds: number, watch: (events: GameEvent[], bot: Bot) => void, leaves = Infinity): void {
  const m = fight(arena), bot = new Bot(seed), [me, foe] = m.players, [pad] = arena.pads!;
  put(m, at, v3(pad.x, pad.y, pad.z));
  for (let i = 0; i < seconds / DT; i++) {
    for (const p of m.players) p.hp = p.stats.maxHp;
    m.events = [];
    const moveZ = i * DT > leaves ? Number(foe.pos.z < pad.z + 6) : clamp(pad.z - foe.pos.z, -1, 1);
    m.step([bot.think(m, me.id), { ...idleCmd(), moveX: clamp(pad.x - foe.pos.x, -1, 1), moveZ }]); // back onto it after a hit
    watch(m.events, bot);
  }
}

test('bots hit somebody who stays on a lift pad', () => {
  for (const [name, least] of [['Stuck Again', 9], ['Flying Trapeze', 13], ['Hourglass', 8], ['Treehouse', 11]] as const) {
    const [arena] = layouts(ARENAS.find((a) => a.name === name)!);
    let hits = 0, throws = 0;
    for (let seed = 1; seed <= 12; seed++) bounce(arena, arena.spawns[0][0], seed, 40, (events) => {
      for (const e of events) { if (e.type === 'hit' && e.id === 1) hits++; else if (e.type === 'pad' && e.id === 1) throws++; }
    });
    assert.ok(throws > 200, `${name}: only ${throws} throws`);
    assert.ok(hits / 8 > least, `${name}: ${(hits / 8).toFixed(1)} hits a minute`);
  }
});

test('a bot aims at the top of a bounce only when it has seen it once, and no longer when they leave the pad', () => {
  const arena = { ...ARENAS[0], boxes: [{ kind: 'floor' as const, min: v3(-20, -1, -20), max: v3(20, 0, 20) }], pads: [{ x: 6, y: 0, z: 0, w: 2, d: 2, up: 20 }] };
  for (let seed = 1; seed <= 6; seed++) {
    const aims: number[] = [];
    let last = 0;
    bounce(arena, v3(-6, 0, 0), seed, 9, (events, bot) => {
      last = (bot as unknown as { aim: V3 }).aim.y;
      if (events.some((e) => e.type === 'pad' && e.id === 1)) aims.push(last);
    }, 6);
    // Where it aims while the pad throws them up, for the first, second and third time: the first bounce is new to it.
    assert.ok(aims.length > 3, `only ${aims.length} throws`);
    assert.ok(aims[1] < 5 && aims[2] > 6 && last < 3, `seed ${seed}: aims ${[...aims, last].map((y) => y.toFixed(1))} m high`);
  }
});

// The mend for that had a bug of its own: it took two jumps beside a pad for throws, and the bot aimed 2 m above somebody who stood there until they left.
test('a bot hits somebody who stands beside a lift pad, also after two jumps or a ride on the pad', () => {
  const arena = { ...ARENAS[0], boxes: [{ kind: 'floor' as const, min: v3(-20, -1, -20), max: v3(20, 0, 20) }], pads: [{ x: 6, y: 0, z: 0, w: 2, d: 2, up: 20 }] }, [pad] = arena.pads, spot = 7.3;
  for (const rides of [false, true]) {
    let hits = 0, shots = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const m = fight(arena), bot = new Bot(seed), [me, foe] = m.players;
      put(m, v3(-6, 0, 0), v3(rides ? pad.x : spot, 0, 0));
      let ups = 0, still = 0, lands = false;
      for (let i = 0; still < 10 / DT; i++) {
        assert.ok(i < 30 / DT, 'nobody came to stand beside the pad');
        for (const p of m.players) p.hp = p.stats.maxHp;
        const goes = (rides && ups < 3 ? pad.x : spot) - foe.pos.x, was = foe.grounded;
        m.events = [];
        m.step([bot.think(m, me.id), { ...idleCmd(), moveX: Math.abs(goes) > 0.1 ? clamp(goes * 2, -1, 1) : 0, moveZ: clamp(-foe.pos.z, -1, 1), jump: !rides && ups < 2 && foe.grounded && i > 30 }]);
        if (rides) ups += m.events.filter((e) => e.type === 'pad').length; else if (was && !foe.grounded) ups++;
        lands ||= ups >= (rides ? 3 : 2) && foe.grounded;
        if (!lands) continue;
        still++;
        for (const e of m.events) { if (e.type === 'hit' && e.id === foe.id) hits++; else if (e.type === 'shoot') shots++; }
      }
    }
    assert.ok(shots > 60 && hits > shots / 2, `${rides ? 'after a ride' : 'after two jumps'}: ${hits} hits with ${shots} shots`);
  }
});
