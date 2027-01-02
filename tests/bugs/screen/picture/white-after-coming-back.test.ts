// Bug (2027-01-02): whoever was knocked out by a hit still glowed white for a moment when they came back, as if somebody had hit them there.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Match } from '../../../../src/sim/match/match.ts';
import { cleanRules } from '../../../../src/sim/rules.ts';
import { Character } from '../../../../src/view/characters/character.ts';
import type { Piece } from '../../../../src/view/characters/crowd.ts';

test('the white of the last hit is over when somebody comes back', () => {
  const m = new Match(cleanRules({}), 1), [p] = m.players, c = new Character(new THREE.Scene(), '#ff8a3c', '#4dabff', false, null), seen = c as unknown as { skin: Piece; hurtT: number };
  const draw = (alive: boolean): void => { p.alive = alive; c.update(p, new THREE.Vector3(), 0, 0, 1 / 60, 0, new THREE.Camera(), null, false); };
  c.dress(p, [], 0);
  c.hurt();
  draw(true);
  assert.ok(seen.skin.glow > 1 && seen.hurtT > 0, 'the hit was not seen');
  for (let i = 0; i < 60; i++) draw(false);
  draw(true);
  assert.ok(seen.skin.glow < 1, 'still white');
  assert.equal(seen.hurtT, 0, 'the eyes are still shut');
});
