// The introduction of an arena says what is special there, and the camera finds its way down to every player.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, layouts } from '../../src/sim/arenas/arenas.ts';
import type { Arena } from '../../src/sim/arenas/arenas.ts';
import { BODY } from '../../src/sim/config.ts';
import { add, len, scale, segBoxes, v3 } from '../../src/sim/math.ts';
import { FUN } from '../../src/sim/rules.ts';
import { free, lookout, pullOf } from '../../src/view/match/flight.ts';
import { linesOf } from '../../src/view/arenas/lines.ts';
import { speak, t } from '../../src/words/words.ts';

const linesIn = (name: string): string => linesOf(ARENAS.find((a) => a.name === name)!).map(([sign]) => sign).join();

test('every arena is introduced by what is special there', () => {
  assert.deepEqual(['Crossing', 'Springs', 'Glass House', 'Moon Garden', 'Night Shift', 'Slap Shot', 'Pinball'].map(linesIn),
    ['arena', 'pad', 'pane', 'float', 'belt', 'ice,bounces,pane,lift', 'pad,bounces,lift']);
  for (const a of ARENAS.flatMap(layouts)) {
    const lines = linesOf(a), plain = !a.pads?.length && !a.belts?.length && !a.zones?.length && !a.sheets?.length && a.boxes.every((b) => !b.glass && !b.ice && !b.bouncy && !b.move);
    assert.equal(lines[0][0] === 'arena', plain, a.name);
    for (const [, text] of lines) assert.ok(text.length < 45, `${a.name}: "${text}" is too long`);
  }
  for (const { name, text } of Object.values(FUN)) assert.ok(`${name}: ${text}`.length < 45, name);
});

// Bug (2026-12-29): Hourglass said "Glass: two hits, and it is gone", but the walls of its two glass rooms never break. Springs called its lift pads jump pads.
test('the words about glass and pads are true', () => {
  const hourglass = layouts(ARENAS.find((a) => a.name === 'Hourglass')!), glass = (a: Arena): string => linesOf(a).find(([sign]) => sign === 'pane')![1];
  for (const a of hourglass) {
    assert.ok(a.boxes.some((b) => b.skin === 'bulb' && !b.glass) && a.boxes.every((b) => !b.glass || b.kind === 'floor'), 'now the walls break, too');
    assert.match(glass(a), /in the floor/);
  }
  assert.doesNotMatch(glass(ARENAS.find((a) => a.name === 'Glass House')!), /floor/);
  for (const a of ARENAS) assert.doesNotMatch(a.text, /jump pad/i, a.name);
});

test('each arena for jumping tells its own trick, small and large', () => {
  const jumpy = ['The Carpet Is Lava', 'Flamingo Crossing', 'The Wave', 'Stuck Again', 'Who Ate the Middle?', 'Domino Effect', 'Flying Trapeze', 'Walk the Plank', 'Belly Flop'];
  for (const a of ARENAS.filter((x) => jumpy.includes(x.name)).flatMap(layouts)) for (const [, text] of linesOf(a)) assert.doesNotMatch(text, /^(Lift pads: step|Platforms move|Blocks move)/, a.name);
});

// Bug (2026-12-31): Sniper in Glass House said "Glass: two hits, and it is gone" and below it "Glass: 25% of the health". Hockey on ice did the same with "Ice:".
test('no line about an arena begins with the name of a fun modifier, in both languages', () => {
  let signs = '';
  for (const language of ['en', 'tr'] as const) {
    speak(language);
    const names = Object.values(FUN).map(({ name }) => `${t(name)}:`);
    for (const a of ARENAS.flatMap(layouts)) for (const [sign, text] of linesOf(a)) { signs += sign; assert.ok(!names.some((n) => text.startsWith(n)), `${a.name}: ${text}`); }
  }
  speak('en');
  assert.match(signs, /ice.*pane|pane.*ice/, 'no ice or glass was seen');
});

/** Where the camera is behind a player who has just been placed, and above the arena. */
function places(a: Arena, at: { x: number; y: number; z: number }) {
  const out = Math.hypot(at.x, at.z), back = v3(at.x / out, 0, at.z / out), pivot = add(at, v3(0, BODY.height * 0.68 + 0.55, 0)), away = add(scale(back, 5), v3(0, 0.4, 0));
  const hit = segBoxes(pivot, away, a.boxes, 0.25), r = Math.max(...a.boxes.flatMap((b) => [Math.hypot(b.min.x, b.min.z), Math.hypot(b.max.x, b.max.z)]));
  return { back, there: add(pivot, away, hit ? hit.t - 0.01 : 1), above: add(scale(back, lookout(a.name, r).far), v3(0, lookout(a.name, r).high, 0)) };
}

test('the camera reaches every player without going through a wall', () => {
  let bent = 0;
  for (const a of ARENAS.flatMap(layouts)) for (const side of a.spawns) for (const at of side) {
    const { above, there, back } = places(a, at), pull = pullOf(above, there, back, a.boxes, 1), where = `${a.name} at ${Object.values(at).join()}`;
    assert.ok(pull && free(above, pull, there, a.boxes, 1), where);
    if (!free(above, scale(add(above, there), 0.5), there, a.boxes, 1)) bent++;
    assert.ok(len(there) > 1);
  }
  assert.ok(bent > 5, 'a straight way would do everywhere, so the test shows nothing');
});
