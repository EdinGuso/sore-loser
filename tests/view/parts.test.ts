// The long tables that are put together from several files. A name that stands in two of them would replace the other one without an error of the type-check.
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { test } from 'node:test';
import { ARENAS, PLACES } from '../../src/sim/arenas/arenas.ts';
import { SOUNDS } from '../../src/sound/sounds/sounds.ts';
import { PROPS, SKINS } from '../../src/view/arenas/props/props.ts';
import { LOOKS } from '../../src/view/characters/looks/looks.ts';

/** The names in all tables of the files in this folder whose own name ends like this, such as KITCHEN_SKINS. */
async function namesIn(folder: string, end: string): Promise<string[]> {
  const url = new URL(`../../src/${folder}/`, import.meta.url), names: string[] = [];
  let tables = 0;
  for (const file of readdirSync(url)) for (const [name, table] of Object.entries(await import(new URL(file, url).href))) {
    if (name.endsWith(end)) { tables++; names.push(...Object.keys(table as object)); }
  }
  assert.ok(tables > 3, `only ${tables} tables with ${end} in src/${folder}`);
  return names;
}

for (const [folder, end, whole] of [
  ['view/arenas/props', '_SKINS', SKINS], ['view/arenas/props', '_PROPS', PROPS], ['view/characters/looks', '_LOOKS', LOOKS], ['sound/sounds', '_SOUNDS', SOUNDS],
] as const) test(`no name stands in two tables with ${end}, and none is missing in the whole`, async () => {
  const names = await namesIn(folder, end);
  assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), []);
  assert.deepEqual(names.sort(), Object.keys(whole).sort());
});

test('every arena has a place of its own, and no place is left out', () => {
  assert.deepEqual(Object.values(PLACES).sort((a, b) => a - b), ARENAS.map((_a, i) => i));
});
