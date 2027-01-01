// The Cat: her paws come down by the clock and crush nobody, and what is only drawn of her hides nobody.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { ARENAS, layouts } from '../../../src/sim/arenas/arenas.ts';
import type { Arena } from '../../../src/sim/arenas/arenas.ts';
import { BODY, ROUND, TICK_RATE } from '../../../src/sim/config.ts';
import { v3 } from '../../../src/sim/math.ts';
import type { Box } from '../../../src/sim/math.ts';
import { Boxes } from '../../../src/sim/mechanics.ts';
import { Match } from '../../../src/sim/match/match.ts';
import { cleanRules } from '../../../src/sim/rules.ts';
import { idleCmd } from '../../../src/sim/online/sync.ts';
import { Cat } from '../../../src/view/arenas/cat.ts';

const CATS = layouts(ARENAS.find((a) => a.name === 'The Cat')!), PERIOD = 10 * TICK_RATE;
const pawOf = (a: Arena): Box => a.boxes.find((b) => b.skin === 'paw')!, plateOf = (a: Arena): Box => a.boxes.find((b) => b.skin === 'dish')!;

test('whoever stands below a paw goes down with the plate and comes back up, unhurt, never inside a block and never thrown away', () => {
  for (const arena of CATS) {
    const { min, max } = plateOf(arena), paw = pawOf(arena);
    assert.ok(paw.min.y + paw.move!.y - (max.y + plateOf(arena).move!.y) > 4.59, 'less room than it says');
    for (const size of [0.35, 1, 1.7, 2.1, 2.5, 3]) for (const [dx, dz] of [[0, 0], [0.2, 0.1], [0.3, 0.3], [-0.42, 0.42], [0.49, 0], [0.6, 0], [0, -0.49], [0.55, 0.2], [0.53, 0.53]]) {
      const m = new Match(cleanRules({ timeLimit: 0 }), 1);
      m.load({ ...m.save(), arenaIndex: ARENAS.findIndex((a) => a.name === 'The Cat'), phase: 'countdown', phaseT: ROUND.countdown });
      Object.defineProperty(m, 'arena', { value: arena });
      const [me, foe] = m.players, h = BODY.half * size, at = `size ${size} at ${dx}, ${dz} for ${arena.fits}`;
      me.stats = { ...me.stats, size };
      me.pos = v3((min.x + max.x) / 2 + dx * (max.x - min.x), 0.1, (min.z + max.z) / 2 + dz * (max.z - min.z));
      let lowest = 0;
      for (let i = 0; i < PERIOD + 30; i++) {
        const { x, z } = me.pos;
        foe.pos = v3(0, 60, 0);
        m.step(m.players.map(idleCmd));
        const { pos } = me, far = Math.hypot(pos.x - x, pos.z - z), inside = m.boxes.find((b) => Math.min(pos.x + h - b.min.x, b.max.x - pos.x + h, pos.z + h - b.min.z, b.max.z - pos.z + h, pos.y + BODY.height * size - b.min.y, b.max.y - pos.y) > 0.01);
        assert.ok(!inside, `${at} is inside ${inside?.skin} after ${i} steps`);
        assert.ok(i < 5 || far < 2, `${at} is thrown ${far} m in one step`);
        lowest = Math.min(lowest, pos.y);
      }
      assert.ok(me.pos.y > -0.5 && me.hp === me.stats.maxHp, `${at}: ${me.pos.y} m, ${me.hp} health`);
      if (Math.max(Math.abs(dx), Math.abs(dz)) < 0.25) assert.ok(lowest < -3.7, `${at} was not pushed down`);
    }
  }
});

test('even the largest comes back up from under the paw, and one can ride on it', () => {
  for (const arena of CATS) for (const [size, on] of [[3, 'dish'], [2.5, 'dish'], [3, 'paw'], [1, 'paw']] as const) {
    const m = new Match(cleanRules({ timeLimit: 0 }), 1), b = on === 'paw' ? pawOf(arena) : plateOf(arena), h = BODY.half * size;
    m.load({ ...m.save(), arenaIndex: ARENAS.findIndex((a) => a.name === 'The Cat'), phase: 'countdown', phaseT: ROUND.countdown });
    Object.defineProperty(m, 'arena', { value: arena });
    const [me, foe] = m.players, mid = v3((b.min.x + b.max.x) / 2 - (on === 'paw' ? 1.6 + h : 0), b.max.y + 0.1, (b.min.z + b.max.z) / 2);
    me.stats = { ...me.stats, size };
    me.pos = { ...mid };
    let stuck = 0, back = 0;
    for (let i = 0; i < 3 * PERIOD; i++) {
      foe.pos = v3(0, 60, 0);
      me.hp = 1e9;
      const away = i > PERIOD && me.pos.y < -0.5; // after a while it wants to get out
      m.step(m.players.map((_, id) => ({ ...idleCmd(), ...(id || !away ? {} : { moveX: -1, jump: i % 20 === 0 }) })));
      const { pos } = me; // only now, because a step can put somebody elsewhere
      if (m.boxes.some((o) => Math.min(pos.x + h - o.min.x, o.max.x - pos.x + h, pos.z + h - o.min.z, o.max.z - pos.z + h, pos.y + BODY.height * size - o.min.y, o.max.y - pos.y) > 0.01)) stuck++;
      if (i > PERIOD && pos.y > -0.5) back++;
    }
    assert.equal(stuck, 0, `size ${size} on the ${on} for ${arena.fits} is inside a block`);
    assert.ok(back > 60, `size ${size} on the ${on} for ${arena.fits} never comes back, ends at ${Object.values(me.pos)}`);
  }
});

/** The cat on the screen of somebody at x, z after this many steps, drawn for a second before. */
function catAt(arena: Arena, clock: number, x = 0, z = 0): Cat {
  const cat = new Cat(new THREE.Scene());
  cat.build(arena);
  for (let i = 60; i >= 0; i--) cat.update(clock - i, v3(x, 0, z), () => false, v3(x, 3, z + 5), 5 - i / 60, 1 / 60, false);
  cat.group.updateMatrixWorld(true);
  return cat;
}

test('she sits beside the table, and her arms pass high above it, so she hides nobody', () => {
  for (const arena of CATS) {
    const edge = Math.min(...arena.boxes.map((b) => b.min.z)), paws = arena.boxes.filter((b) => b.skin === 'paw');
    for (const clock of [90, 190, 220, 250, 290, 400, 550]) {
      const p = new THREE.Vector3();
      let over = 0;
      catAt(arena, clock).group.traverse((o) => {
        if (!(o instanceof THREE.Mesh) || (o.material as THREE.Material).transparent) return; // the shadow of a paw
        const all = o.geometry.getAttribute('position');
        for (let i = 0; i < all.count; i++) {
          p.fromBufferAttribute(all, i).applyMatrix4(o.matrixWorld);
          if (p.z < edge - 1) continue;
          over++;
          const block = paws.some(({ min, max }) => p.x > min.x - 0.6 && p.x < max.x + 0.6 && p.z > min.z - 0.6 && p.z < max.z + 0.9);
          assert.ok(block || p.y > 6, `${Object.values(p)} hides the table at step ${clock}`);
        }
      });
      assert.ok(over > 500, 'no arm is above the table');
    }
  }
});

test('the drawn paws fill their blocks, up, on the way and down', () => {
  for (const arena of CATS) for (const clock of [90, 250, 420, 550]) {
    const cat = catAt(arena, clock), drawn = new THREE.Box3(), blocks = new Boxes().at(arena, [], clock).filter((b) => b.skin === 'paw' && b.min.x < 0);
    cat.group.traverse((o) => { if (o instanceof THREE.Mesh && o.visible && !(o.material as THREE.Material).transparent && o.castShadow) { const box = new THREE.Box3().setFromObject(o, true); if (box.max.z > drawn.max.z && box.getCenter(new THREE.Vector3()).x < 0) drawn.copy(box); } });
    const low = Math.min(...blocks.map((b) => b.min.y)), wide = blocks.find((b) => b.min.y === low)!;
    assert.ok(Math.abs(drawn.min.y - low) < 0.3 && Math.abs(drawn.min.x - wide.min.x) < 0.3 && Math.abs(drawn.max.x - wide.max.x) < 0.3 && Math.abs(drawn.max.z - wide.max.z) < 0.7, `step ${clock}: ${JSON.stringify(drawn)} for ${JSON.stringify(wide)}`);
  }
});

test('a shadow on the plate warns before each paw, and her eyes follow whoever is in front of this screen', () => {
  const [arena] = CATS, shadow = (clock: number): number => {
    let dark = 0;
    catAt(arena, clock).group.traverse((o) => { if (o instanceof THREE.Mesh && o.visible && (o.material as THREE.MeshBasicMaterial).transparent) dark = Math.max(dark, (o.material as THREE.MeshBasicMaterial).opacity); });
    return dark;
  };
  assert.equal(shadow(90), 0);
  assert.ok(shadow(140) > 0.05 && shadow(200) > shadow(140) + 0.3);
  assert.equal(shadow(450), 0);
  const eyes = (x: number): number => (catAt(arena, 100, x) as unknown as { eyes: THREE.Group[] }).eyes[0].rotation.y;
  assert.ok(eyes(-14) < -0.15 && eyes(14) > 0.15);
});
