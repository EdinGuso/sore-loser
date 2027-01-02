// Bug (2026-12-30): the board of the card pick and the awards at the end each had an animation called "land". Only the last one of a name counts in a page,
// so the papers of the awards no longer fell from above.
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

test('every animation has a name of its own, in all style files together', () => {
  const names = globSync('src/**/*.css').flatMap((file) => [...readFileSync(file, 'utf8').matchAll(/@keyframes ([\w-]+)/g)].map((m) => m[1]));
  assert.ok(names.length > 20);
  assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), []);
});
