// Bug (2027-01-01): after a draw in which nobody did anything the match waits, its clock stands still, and sheets that a gust had just lifted stayed up in the air until somebody pressed a key.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Scene } from 'three';
import { DT } from '../../../src/sim/config.ts';
import { Match } from '../../../src/sim/match/match.ts';
import { gust } from '../../../src/sim/mechanics.ts';
import { idleCmd } from '../../../src/sim/online/sync.ts';
import { cleanRules } from '../../../src/sim/rules.ts';

test('the sheets of Laundry Day come down while the match waits after a draw', async () => {
  const { Sheets } = await import(String(new URL('../../../src/view/arenas/sheets.ts', import.meta.url))); // not by name, because the type-check for the tests knows no browser
  const m = new Match(cleanRules({ arenas: ['Laundry Day'], health: 50, timeLimit: 90 }), 7), sheets = new Sheets(new Scene()), spots = m.players.map(({ pos }) => pos);
  const draw = (): void => sheets.update(m, m.clock, spots, null, spots[0], 0, DT);
  for (let i = 0; !m.waits && i < 200 / DT; i++) { m.step(m.players.map(idleCmd)); draw(); }
  const { up } = sheets.values;
  assert.ok(m.waits && gust(m.clock).up === 1, 'the match has to stop in the middle of a gust');
  const before = up.value;
  for (let i = 0; i < 0.5 / DT; i++) { m.step(m.players.map(idleCmd)); draw(); }
  assert.ok(before > 0.9 && gust(m.clock).up === 1, 'they were not up, or the clock went on');
  assert.deepEqual([up.value, sheets.wind, sheets.hides(m).length], [0, 0, m.arena.sheets!.length]);
});
