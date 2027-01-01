// The wall of photos in the options has every arena. After a new arena, or when one looks different: npm run photos.
import assert from 'node:assert/strict';
import { readdirSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { ARENAS } from '../../src/sim/arenas/arenas.ts';
import { photoFile } from '../../src/view/menus/options/photos.ts';

const FOLDER = new URL('../../src/photos/', import.meta.url), files = readdirSync(FOLDER), wanted = ARENAS.map((a) => photoFile(a.name));

test('every arena has its own photo, and no photo is left of an arena that is gone', () => {
  assert.deepEqual(wanted.filter((f) => !files.includes(f)), [], 'without a photo, run: npm run photos');
  assert.deepEqual(files.filter((f) => !wanted.includes(f)), [], 'without an arena, run: npm run photos');
  assert.equal(new Set(wanted).size, wanted.length, 'two arenas have the same file');
});

test('the photos are small, and none of them is empty', () => {
  // An arena that is not in the picture gives about 3 kB of background.
  for (const f of files) { const { size } = statSync(new URL(f, FOLDER)); assert.ok(size > 6_000 && size < 30_000, `${f}: ${size} bytes`); }
});
