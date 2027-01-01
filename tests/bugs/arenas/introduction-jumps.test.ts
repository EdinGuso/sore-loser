// Bug (2026-12-28): the camera of the introduction jumped to the player instead of flying down, in first person at 4 of 8 places in Two Castles.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { ARENAS, SCORES } from '../../../src/sim/arenas/arenas.ts';
import { ROUND } from '../../../src/sim/config.ts';
import { Match } from '../../../src/sim/match/match.ts';
import type { Player } from '../../../src/sim/match/match.ts';
import { segBoxes, sub } from '../../../src/sim/math.ts';
import { cleanRules } from '../../../src/sim/rules.ts';
import { inTheWay } from '../../../src/view/match/flight.ts';
import { Lens, plain } from '../../../src/view/match/lens.ts';

/** A fight that begins there, with everybody in this size. */
class Start extends Match {
  begin(arena: number, score: number[], size: number): void {
    const all = this as unknown as { statsOf: (p: Player) => object; placePlayers: () => void }, stats = all.statsOf.bind(this);
    Object.assign(this, { arenaIndex: arena, score, statsOf: (p: Player) => ({ ...stats(p), size }) });
    all.placePlayers();
  }
}

/** How far the camera moves at most in a picture on its way down, how far it turns (in degrees), and what it goes through. mouse: how fast the player turns meanwhile. */
function fly(m: Match, p: Player, first: boolean, mouse = 0): { step: number; spin: number; through: string } {
  const lens = new Lens(), radius = Math.max(...m.arena.boxes.flatMap((b) => [Math.hypot(b.min.x, b.min.z), Math.hypot(b.max.x, b.max.z)])), boxes = inTheWay(m.boxes);
  Object.assign(lens, { firstPerson: first, inside: Number(first) });
  lens.start(p.yaw);
  let step = 0, spin = 0, through = '', from = null, looked = null;
  for (let t = ROUND.intro - 0.1; t < ROUND.intro + 2; t += 1 / 30) {
    const early = t < ROUND.intro;
    Object.assign(m, { phase: early ? 'intro' : 'countdown', phaseT: early ? t : t - ROUND.intro });
    if (!early) lens.yaw += mouse / 30;
    lens.place(m, p, new THREE.Vector3(p.pos.x, p.pos.y, p.pos.z), { own: true, rise: 0, radius, shake: 0, calm: false }, 1 / 30, t);
    const to = plain(lens.cam.position), look = lens.cam.quaternion.clone();
    if (early) assert.equal(lens.air, 1, 'the arena is not shown from above');
    if (from && looked) {
      const way = sub(to, from), hit = segBoxes(from, way, boxes);
      step = Math.max(step, Math.hypot(way.x, way.y, way.z));
      spin = Math.max(spin, THREE.MathUtils.radToDeg(look.angleTo(looked)));
      if (hit) through ||= `${hit.box.skin ?? hit.box.kind} after ${(t - ROUND.intro).toFixed(2)} s`;
    }
    from = to;
    looked = look;
  }
  assert.equal(lens.air, 0, 'the camera has not arrived');
  return { step, spin, through };
}

test('the camera of the introduction flies down to every place, without a jump, without a turn the long way round and not through a wall', () => {
  const wrong: string[] = [];
  for (const [i, a] of ARENAS.entries()) for (const most of a.large ? [2, 4] : [4]) for (const score of a.score ? SCORES : [[0, 0]]) for (const size of [1, 0.1, 0.6, 1.7, 3]) {
    const m = new Start(cleanRules({ teams: [...Array(most).fill(0), ...Array(most).fill(1)] }), 1);
    m.begin(i, score, size);
    for (const p of m.players) for (const first of [false, true]) {
      const { step, spin, through } = fly(m, p, first);
      if (step > 3.5 || spin > 10 || through) wrong.push(`${a.name}, ${most} in a team, score ${score.join()}, size ${size}, at ${Object.values(p.pos).join()}, ${first ? 'first' : 'third'} person: ${step.toFixed(1)} m and ${spin.toFixed(0)} degrees in a picture, through ${through || 'nothing'}`);
    }
  }
  assert.equal(wrong.length, 0, `${wrong.length} flights:\n${wrong.join('\n')}`);
});

// Bug (2026-12-31): the camera turned the shorter way to where the player looks. Whoever turned the mouse during the flight saw it change sides, half a turn in one picture.
test('the camera does not change its side when the player turns during the flight', () => {
  const m = new Start(cleanRules({}), 1);
  m.begin(ARENAS.findIndex((a) => a.name === 'Crossing'), [0, 0], 1);
  for (const p of m.players) for (const first of [false, true]) for (const mouse of [-5, 5]) {
    const { spin } = fly(m, p, first, mouse);
    assert.ok(spin > 5 && spin < 20, `${first ? 'first' : 'third'} person, ${mouse}: ${spin.toFixed(0)} degrees in a picture`);
  }
});
