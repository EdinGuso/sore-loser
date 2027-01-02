// Bug (2027-01-01): whoever fell off Who Ate the Middle? was thrown up 0.8 m less high than most of its edge, and in front of Snack Machine bots
// pushed against the glass without a shot. They went on until the energy field had killed them: in 60 to 90% of the falls.
// The same day, beyond the two ends of Snack Machine: bots pushed against the red side wall and never went around it. 41 to 56% of those falls were deadly.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, layouts } from '../../../src/sim/arenas/arenas.ts';
import { Bot } from '../../../src/sim/bots/bot.ts';
import { BODY } from '../../../src/sim/config.ts';
import { v3 } from '../../../src/sim/math.ts';
import { idleCmd } from '../../../src/sim/online/sync.ts';
import { fight, inside, put } from '../../helpers/fight.ts';

/** Falls in front of the edge at many places, all along these sides. A bot, or somebody who does nothing but push back, has to stand again after so many touches of the energy field at most. */
function falls(name: string, sides: ('x' | 'z')[], who: 'bot' | 'pushes', most = 1): void {
  for (const arena of layouts(ARENAS.find((a) => a.name === name)!)) for (const k of sides) for (const s of [1, -1]) {
    const o = k === 'x' ? 'z' : 'x', edge = Math.max(...arena.boxes.filter((b) => b.kind === 'floor' || b.min.y < 0).map((b) => b.max[k])), wide = Math.max(...arena.boxes.filter((b) => b.kind === 'floor').map((b) => b.max[o])) - 1;
    let fell = 0;
    for (let at = -wide; at <= wide; at += Math.min(2.9, wide / 3.5)) {
      const m = fight(arena), [me] = m.players, bot = new Bot(Math.round(at * 10) + 500), what = `${name}, ${who}, from ${k} ${s * edge}, ${o} ${at.toFixed(1)}`;
      put(m, { ...v3(), [k]: s * (edge + BODY.half + 0.5), [o]: at, y: -2 } as typeof me.pos);
      Object.assign(me, { grounded: false, jumpsLeft: 0, coyote: 0 });
      assert.ok(!inside(m, me), `${what}: no room to fall`);
      let touches = 0;
      for (let i = 0; i < 300 && !me.grounded; i++) {
        m.events = [];
        m.step([who === 'bot' ? bot.think(m, 0) : { ...idleCmd(), [k === 'x' ? 'moveX' : 'moveZ']: -s }, idleCmd()]);
        touches += m.events.filter((e) => e.type === 'fallBounce' && e.id === 0).length;
      }
      if (touches) fell++;
      assert.ok(me.grounded && touches <= most, `${what}: ${touches} touches of the field, is at ${JSON.stringify(me.pos)}`);
    }
    assert.ok(fell > 5, `${name}, ${k} ${s * edge}: only ${fell} falls`);
  }
}

test('bots and people who only push back get onto the cake after one touch of the energy field', () => { for (const who of ['bot', 'pushes'] as const) falls('Who Ate the Middle?', ['x', 'z'], who); });

test('bots shoot the glass in front of Snack Machine and get in', () => falls('Snack Machine', ['z'], 'bot', 2));

test('bots that fell beyond an end of Snack Machine go around the side wall and get in', () => falls('Snack Machine', ['x'], 'bot', 2));

// Bug (2027-01-01): nothing behind the mountains was low enough to get onto, so a quarter to half of all who fell there never came back.
test('who falls behind a mountain of Ski Lift gets onto the ledge', () => { for (const who of ['bot', 'pushes'] as const) falls('Ski Lift', ['x'], who, 2); });
