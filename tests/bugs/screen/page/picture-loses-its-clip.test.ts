// Bug (2026-12-31): the clip shape in the picture of a card always had the same name. A browser takes the first one of that name on the page, and when that
// one stands in a hidden screen, the picture loses a part. Scatterbrain had no red cap in the drawer of Anger Management after a match.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Family } from '../../../../src/sim/cards/cards.ts';
import { picture, PICTURES } from '../../../../src/view/cards/pictures.ts';

test('two pictures of the same card share no name, and each one finds its own shape', () => {
  const names = (svg: string, what: RegExp): string[] => [...svg.matchAll(what)].map((x) => x[1]).sort();
  let clipped = 0;
  for (const family of Object.keys(PICTURES) as Family[]) {
    const [a, b] = [picture(family), picture(family)].map((svg) => ({ made: names(svg, / id="([^"]+)"/g), used: names(svg, /url\(#([^)]+)\)/g) }));
    assert.ok(!a.made.some((id) => b.made.includes(id)), `${family}: ${a.made.join()} twice`);
    for (const { made, used } of [a, b]) assert.deepEqual([...new Set(used)], made, family);
    clipped += Number(a.made.length > 0);
  }
  assert.ok(clipped >= 2, 'no picture has a clip shape, so this test shows nothing');
});
