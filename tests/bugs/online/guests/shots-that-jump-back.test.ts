// Bug (found 2027-01-01): at a near wall, the small bullets of Family Pack jumped back on the screen of the guest who had fired.
// The host let the late shot itself catch up, but not what it left at a wall on the way.
// Found with it (2027-01-02): kept bullets of Keep the Change and the ring of Clearance Sale did not catch up at all, so they jumped everywhere.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CardId } from '../../../../src/sim/cards/cards.ts';
import { ARENAS } from '../../../../src/sim/arenas/arenas.ts';
import { cover, floor } from '../../../../src/sim/arenas/kit.ts';
import { dist, v3 } from '../../../../src/sim/math.ts';
import type { V3 } from '../../../../src/sim/math.ts';
import { Match } from '../../../../src/sim/match/match.ts';
import { idleCmd } from '../../../../src/sim/online/sync.ts';
import type { StateMsg } from '../../../../src/sim/online/sync.ts';
import { bullet } from '../../../helpers/fight.ts';
import { online, sent } from '../../../helpers/online.ts';
import '../../../helpers/no-intro.ts';

const PICTURES = 60;
/** Where all bullets of player 1 are, by their numbers. */
const places = (m: Match): Map<number, V3> => new Map(m.bullets.filter((b) => b.by === 1).map((b) => [b.id, { ...b.pos }]));

/**
 * Player 1 fires or reloads once at a wall, as a guest with this delay (steps each way) and in a match without any. Both have to look the same, but the
 * guest may be one picture early or late. Returns how far a bullet is from there at most (99: it should be gone), and how many there are besides the shot.
 */
function shot(far: number, delay: number, cards: CardId[], what: 'fire' | 'reload'): { off: number; left: number } {
  const o = online(delay), alone = new Match(o.host.rules, 1), seen: Map<number, V3>[] = [], real: Map<number, V3>[] = [];
  const arena = { ...ARENAS[0], boxes: [floor(0, 0, 0, 120, 120, 3), cover(0, 0, -far - 0.5, 60, 30, 1)], large: undefined, pads: undefined };
  for (const m of [o.host, o.guest, alone]) Object.defineProperty(m, 'arena', { value: arena });
  for (const m of [o.host, alone]) {
    const s = m.save();
    s.players[1].cards = cards;
    m.load({ ...s, arenaIndex: 0 });
    m.players[1].ammo = m.players[1].stats.ammo;
  }
  const hold = (): void => { for (const m of [o.host, o.guest, alone]) m.players.forEach((p, i) => Object.assign(p, { pos: i ? v3() : v3(40, 0, 50), vel: v3() })); };
  let done = 0;
  for (let i = -320; i < PICTURES; i++) {
    const cmd = { ...idleCmd(), aim: v3(0.4, 1.9, -far), [what]: !i };
    if (i === -60) for (const m of [o.host, alone]) { m.players[1].ammo = 2; if (cards.includes('change')) Object.assign(m.players[1].fx, { kept: 3, keep: 10 }); }
    hold();
    alone.step([idleCmd(), cmd]);
    done += o.step(cmd).host.filter((e) => e.type === (what === 'fire' ? 'shoot' : 'reload') && e.id === 1).length;
    if (i >= 0) { real.push(places(alone)); seen.push(places(o.guest)); }
  }
  assert.ok(o.host.phase === 'fight' && done === 1, `the host has seen ${done} shots`);
  let off = 0;
  for (let i = 1; i < PICTURES - 1; i++) for (const [id, pos] of seen[i])
    off = Math.max(off, Math.min(...[i - 1, i, i + 1].map((k) => { const at = real[k].get(id); return at ? dist(at, pos) : 99; })));
  return { off, left: new Set(real.flatMap((x) => [...x.keys()])).size - 1 };
}

const near = (cards: CardId[], walls: number[], delays: number[], what: 'fire' | 'reload' = 'fire'): void => {
  for (const far of walls) for (const delay of delays) {
    const { off, left } = shot(far, delay, cards, what), name = `${cards}, wall at ${far} m, delay ${delay}`;
    assert.ok(left > 1, `${name}: the shot left nothing at the wall`);
    assert.ok(off < 0.05, `${name}: a bullet was ${off.toFixed(2)} m from its way`);
  }
};

test('a guest sees the small ones of Family Pack fly away from a near wall without a jump', () => near(['pack'], [2, 4, 7], [3, 6, 9]));

test('so does everything else that a shot leaves at a wall', () => {
  for (const more of [['boom'], ['cling'], ['bounce'], ['echo'], ['pierce'], ['pierce', 'bounce', 'cling', 'boom', 'echo']] as CardId[][]) near(['pack', ...more], [2, 4], [3, 9]);
  near(['bounce', 'pierce', 'cling'], [2], [9]); // without small ones: slime, and the copy that bounces while the bullet goes through
});

test('a bullet whose place was rounded into the edge of a floor or wall does not fly through it at the guest', () => {
  for (const size of [0.16, 0.2, 0.33]) for (let mm = 0; mm < 8; mm++) for (const down of [true, false]) {
    const o = online(0), before = size * 0.6 + mm / 1000 + 0.0001, speed = down ? v3(0, -5, 0) : v3(0, 0, -40);
    const arena = { ...ARENAS[0], boxes: [floor(0, 0, 0, 120, 120, 3), cover(0, 0, -10.5, 60, 30, 1)], large: undefined, pads: undefined };
    for (const m of [o.host, o.guest]) Object.defineProperty(m, 'arena', { value: arena });
    o.host.bullets = [bullet(down ? v3(5, before, 0) : v3(5, 5, before - 10), speed, { size, owner: 1, by: 1 })];
    o.guest.load(sent<StateMsg>({ t: 'st', g: 1, n: 1, ack: 0, s: o.host.save(), e: [] }).s);
    for (const m of [o.host, o.guest]) {
      m.players.forEach((p, i) => Object.assign(p, { pos: v3(-40, 0, 40 * i) }));
      assert.equal(m.bullets.length, 1, 'there was no bullet');
      for (let i = 0; i < 3; i++) m.step([idleCmd(), idleCmd()]);
      assert.equal(m.bullets.length, 0, `${m.predict ? 'guest' : 'host'}, size ${size}, ${before} m before the ${down ? 'floor' : 'wall'}`);
    }
  }
});

test('kept bullets of Keep the Change and the ring of Clearance Sale do not jump either, with a wall or without', () => {
  near(['change'], [4, 50], [3, 6, 9]);
  near(['sale'], [4, 50], [3, 6, 9], 'reload');
  near(['sale', 'bounce'], [2], [9], 'reload');
});
