// Bug (2026-12-31): bots took every step of the folds in Squeeze Box for a floor to ride on. They hopped on one spot there, and never got to somebody beside the end of the accordion.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Bot } from '../../../../src/sim/bots/bot.ts';
import { DT } from '../../../../src/sim/config.ts';
import { teamsOf } from '../../../../src/sim/rules.ts';
import { idleCmd } from '../../../../src/sim/online/sync.ts';
import { fight } from '../../../helpers/fight.ts';

test('a bot reaches somebody who stays beside the end of the accordion', () => {
  for (const size of [1, 3]) {
    const shots: number[] = [];
    for (let seed = 1; seed <= 6; seed++) {
      const m = fight('Squeeze Box', [], { teams: teamsOf(size, size), bots: 1 }), bot = new Bot(seed), [me] = m.players, foe = m.players.find((p) => p.team !== me.team)!, side = Math.sign(foe.pos.x);
      for (const p of m.players) if (p !== me && p !== foe) Object.assign(p, { alive: false, hp: 0 });
      let n = 0;
      for (let i = 0; i < 40 / DT; i++) {
        // The end of the accordion on this side pushes the other one along.
        const end = Math.max(...m.boxes.flatMap((b) => (b.skin === 'keys' && Math.sign(b.min.x + b.max.x) === side ? [Math.abs(b.min.x), Math.abs(b.max.x)] : [])));
        Object.assign(foe.pos, { x: side * (end + 0.55), y: 0, z: 1 });
        me.hp = foe.hp = 100;
        m.events = [];
        m.step(m.players.map((p) => (p === me ? bot.think(m, 0) : idleCmd())));
        n += m.events.filter((e) => e.type === 'shoot' && e.id === 0).length;
      }
      shots.push(n);
    }
    assert.ok(shots.filter((n) => n >= 8).length >= 5, `${size} against ${size}: shots in 40 seconds ${shots}`);
  }
});
