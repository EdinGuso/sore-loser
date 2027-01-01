// The five modes in the lobby, and what a host has chosen beside them.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanOptions } from '../../src/sim/rules.ts';
import type { Options } from '../../src/sim/rules.ts';
import { modeOf, MODES, withMode } from '../../src/view/menus/modes.ts';

const own: Options = { arenas: ['Ferry', 'Ring'], bots: 2 };

// Bug (2026-12-31): a click on a mode threw away the arenas and the strength of the bots.
test('a mode keeps the chosen arenas and the strength of the bots, and sets everything else', () => {
  for (const mode of MODES) {
    const o = withMode(mode, { ...own, rounds: 9, gravity: 60, pickTime: 10 });
    assert.deepEqual(o, { ...mode.options, ...own }, mode.name);
    assert.deepEqual(cleanOptions(o), o, `${mode.name} changes on the way to the lobby`);
    assert.equal(modeOf(o), mode);
    // Going on to the next one leaves nothing of this one.
    assert.deepEqual(withMode(MODES[0], o), own);
  }
});

test('nothing chosen stays nothing chosen, and own rules are no mode', () => {
  for (const mode of MODES) assert.deepEqual(withMode(mode, {}), mode.options);
  assert.equal(modeOf({}), MODES[0]);
  for (const o of [{ rounds: 9 }, { ...MODES[2].options, health: 150 }, { fun: ['glass'] }] as Options[]) assert.equal(modeOf(o), null);
  // The order in which somebody clicks does not matter.
  assert.equal(modeOf({ fallDamage: 100, speed: 130, fun: ['ice'] })?.name, 'Hockey');
});

test('no mode chooses arenas or bots by itself, or it could not keep them', () => {
  for (const { name, options } of MODES) assert.ok(!('arenas' in options) && !('bots' in options), name);
});
