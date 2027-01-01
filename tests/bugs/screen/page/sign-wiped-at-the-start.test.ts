// Bug (2026-12-30): at the start of a team match, the signs beside the names of those with a bad connection were wiped. The page writes the names
// with their signs first, and the view then wrote the names once more without them.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Match } from '../../../../src/sim/match/match.ts';
import { cleanRules } from '../../../../src/sim/rules.ts';
import { bareView, mute } from '../../../helpers/view.ts';

test('the view does not write the names again at the start of a match', () => {
  let signs = ['Mia'];
  const view = bareView({ shots: mute(), crowd: mute(), dolls: mute(), world: mute(), cat: mute(), tags: { setup: () => { signs = []; } } });
  view.setup(new Match(cleanRules({ teams: [0, 1, 0, 1] }), 1), 0);
  assert.equal((view.chars as unknown as object[]).length, 4);
  assert.deepEqual(signs, ['Mia']);
});
