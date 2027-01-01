// Bug (2026-12-29): below the lift of Going Up stood a post, 2.4 m wide, that looked like cover, but let shots through.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { ARENAS, layouts } from '../../../src/sim/arenas/arenas.ts';
import { segBoxes, v3 } from '../../../src/sim/math.ts';
import { Boxes } from '../../../src/sim/mechanics.ts';
import { ArenaView } from '../../../src/view/arenas/arena.ts';

test('what one sees in the shaft of the lift stops shots, or is thinner than an arm', () => {
  let lines = 0, cables = 0;
  for (const a of layouts(ARENAS.find((x) => x.name === 'Going Up')!)) {
    const view = new ArenaView(), boxes = new Boxes(), far = 9, y = 1.3;
    view.build(a);
    for (const clock of [0, 400]) { // down and up
      view.follow(clock, []);
      view.group.updateMatrixWorld(true);
      const all: THREE.Mesh[] = [];
      view.group.traverse((o) => { if (o instanceof THREE.Mesh && o.geometry.getAttribute('at0')) all.push(o); });
      let wide = 0;
      for (let x = -3.9; x < 3.9; x += 0.1) { // from one end of the shaft to the other
        const hit = new THREE.Raycaster(new THREE.Vector3(x, y, -far), new THREE.Vector3(0, 0, 1), 0, 2 * far).intersectObjects(all, false)[0];
        const stop = segBoxes(v3(x, y, -far), v3(0, 0, 2 * far), boxes.at(a, [], clock)), lies = !!hit && hit.distance < (stop?.t ?? 1) * 2 * far - 0.3;
        wide = lies ? wide + 1 : 0;
        assert.ok(wide < 3, `for ${a.fits}, after ${clock} steps at ${x}: seen at ${hit?.point.z}, but a shot goes on`);
        lines++;
        if (lies) cables++;
      }
    }
  }
  assert.ok(lines > 200 && cables > 1, `only ${lines}, and the cables were hit ${cables} times`);
});
