// Bug (2027-01-01): on a computer with fewer than 13 pictures a second, a body that was hit once jumped between flat and tall until the end of the fight.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Camera, Scene, Vector3 } from 'three';
import { Match } from '../../../src/sim/match/match.ts';
import { cleanRules } from '../../../src/sim/rules.ts';
import { Character } from '../../../src/view/characters/character.ts';

test('a body comes to rest soon after a hit, however slow the pictures are', () => {
  for (const pictures of [144, 60, 30, 20, 12, 11, 10]) {
    const [p] = new Match(cleanRules({}), 1).players, body = new Character(new Scene(), '#ff8a3c', '#4dabff', false, null), seen = body as unknown as { squash: number }, all: number[] = [];
    p.alive = true;
    body.dress(p, [], 0);
    body.hurt();
    for (let i = 0; i < 2 * pictures; i++) { body.update(p, new Vector3(), 0, 0, 1 / pictures, i / pictures, new Camera(), null, false); all.push(Math.abs(seen.squash)); }
    assert.ok(Math.max(...all) > 0.01, `${pictures} pictures a second: the hit does not show`);
    assert.ok(Math.max(...all.slice(pictures)) < 0.03, `${pictures} pictures a second: still ${Math.max(...all.slice(pictures))} after a second`);
  }
});
