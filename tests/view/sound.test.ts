import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS } from '../../src/sim/arenas/arenas.ts';
import { JOBS, Workshop } from '../../src/sound/bank.ts';
import { Band } from '../../src/sound/band.ts';
import type { Mood, Note } from '../../src/sound/band.ts';
import { DRUMS, TONES } from '../../src/sound/instruments.ts';
import { SOUNDS } from '../../src/sound/sounds/sounds.ts';

test('every sound can be heard, stays below the limit, ends softly, and all together stay small', () => {
  const shop = new Workshop();
  let bytes = 0;
  for (const id of JOBS) {
    const { sides, rate } = shop.make(id);
    let top = 0;
    for (const side of sides) {
      bytes += side.byteLength;
      for (const x of side) { if (!Number.isFinite(x)) assert.fail(`${id} has a broken number`); top = Math.max(top, Math.abs(x)); }
      if (id !== 'sound:machines:0') assert.ok(Math.abs(side.at(-1)!) < 0.02, `${id} ends with a click`);
    }
    assert.ok(top > 0.3 && top <= 0.91, `${id} has a peak of ${top}`);
    assert.ok(rate >= 8000 && sides[0].length > 0);
  }
  assert.ok(bytes < 32e6, `${bytes / 1e6} MB`);
  // Nothing is forgotten in the order.
  const all = [...Object.values(SOUNDS), ...Object.values(DRUMS)].reduce((sum, { versions }) => sum + versions, 0) + Object.values(TONES).reduce((sum, { notes: [a, b] }) => sum + (b - a) / 3 + 1, 0);
  assert.equal(JOBS.length, all);
});

/** Lets the band play. moods: [mood, heat, until which second]. */
function listen(moods: [Mood, number, number][], every = 0.03) {
  const notes: Note[] = [], bars: { t: number; part: string; mood: Mood; len: number }[] = [];
  const band: Band = new Band({ note: (n) => notes.push(n), bar: (t) => bars.push({ t, part: band.part, mood: band.mood, len: band.len }), pump: () => {} });
  for (let t = 0; t < moods.at(-1)![2]; t += every) {
    const now = moods.find((m) => t < m[2])!;
    band.mood = now[0]; band.want = now[1];
    band.run(t, t + 0.4);
  }
  return { notes, bars, band };
}

test('the music has no holes except its pauses, at any heat', () => {
  for (const mood of ['calm', 'fight', 'point'] as Mood[]) for (const heat of [0, 0.2, 0.4, 0.6, 0.8, 1]) {
    const at = `${mood} ${heat}`, { notes, bars } = listen([[mood, heat, 180]]);
    let pause = 0;
    bars.forEach((b, i) => {
      const next = bars[i + 1]?.t;
      if (!next) return;
      assert.ok(Math.abs(next - b.t - 16 * b.len) < 1e-6, `${at}: bar ${i} is not followed by the next one`);
      const inside = notes.filter((n) => n.t >= b.t - 1e-6 && n.t < next - 1e-6 && n.layer !== 'fill').length;
      if (b.part === 'rest') { pause += next - b.t; assert.equal(inside, 0, `${at}: notes in a pause`); } else assert.ok(inside >= 8, `${at}: only ${inside} notes in bar ${i} of ${b.part}`);
    });
    assert.ok(pause / 180 > 0.03 && pause / 180 < 0.4, `${at}: ${Math.round(pause)} s of pauses in 180 s`);
    for (const n of notes) {
      assert.ok(JOBS.includes(n.id), `${at}: nobody makes ${n.id}`);
      assert.ok(n.gain > 0 && n.gain <= 1.2 && n.speed > 0.7 && n.speed < 1.5 && Math.abs(n.pan) <= 1, `${at}: ${JSON.stringify(n)}`);
    }
  }
});

test('a change waits for the next bar, never starts with a pause, and match point is a whole tone higher', () => {
  const { bars, band } = listen([['calm', 0, 10], ['fight', 0.9, 20], ['point', 1, 40]]);
  const fight = bars.findIndex((b) => b.mood === 'fight'), point = bars.findIndex((b) => b.mood === 'point');
  assert.ok(bars[fight].t >= 9.6 && bars[fight].t < 10 + 2.4 && bars[fight].part !== 'rest');
  assert.equal(bars[point + 1].part, 'hero'); // after one bar of warning
  assert.equal(band.key, 2);
});

test('after a long sleep or a slow picture the music goes on and does not catch up', () => {
  const { notes, band } = listen([['fight', 0.5, 10]]);
  notes.length = 0;
  band.run(500, 500.4);
  assert.ok(notes.every((n) => n.t >= 500) && notes.length < 40);
  notes.length = 0;
  band.run(501, 501.4);
  assert.ok(notes.length > 0 && notes.every((n) => n.t >= 501 - 0.02), 'late notes');
});

test('settings from before there were languages, volumes for effects and music, a size of the crosshair, a field of view and a quality still load', async () => {
  let saved = '{"name":"Kim","calm":true,"muted":true,"volume":30,"mouse":120,"options":{"rounds":7},"sizes":[2,3],"warned":true}';
  Object.assign(globalThis, { matchMedia: () => ({ matches: false }) });
  Object.defineProperty(globalThis, 'navigator', { value: { language: 'tr-TR' }, configurable: true });
  Object.defineProperty(globalThis, 'localStorage', { value: { getItem: () => saved }, configurable: true });
  const { loadSettings } = await import(String(new URL('../../src/app/settings.ts', import.meta.url)));
  assert.deepEqual(loadSettings(), { name: 'Kim', language: 'tr', calm: true, muted: true, firstPerson: false, volume: 30, effects: 100, music: 100, mouse: 120, crosshair: 100, fov: 75, quality: 'normal', options: { rounds: 7 }, known: ARENAS.length, sizes: [2, 3], flashSeen: false, knowsAddress: false, hasBlocked: false });
  saved = '{"volume":30,"effects":"loud","music":-5,"crosshair":151,"fov":10,"quality":"best"}';
  assert.deepEqual([loadSettings().effects, loadSettings().music, loadSettings().crosshair, loadSettings().fov, loadSettings().quality], [100, 0, 150, 60, 'normal']);
});

test('each event plays the sounds that belong to it', async () => {
  // Not by name, because the type-check for the tests knows no browser.
  const { Sound } = await import(String(new URL('../../src/sound/audio.ts', import.meta.url))), { LOOK } = await import('../../src/sim/match/match.ts');
  const sound = new Sound(), at = (y: number) => ({ x: 0, y, z: 0 });
  let heard: [string, number, number][] = [];
  const play = (name: string, how: { gain: number; rank: number }): void => { heard.push([name, how.gain, how.rank]); };
  Object.assign(sound, { clicked: true, volume: { all: 1, effects: 1, music: 1 }, ctx: { currentTime: 0 }, music: { band: { key: 0 }, hole: () => {} }, mixer: { play } });
  const match = { players: [0, 1].map(() => ({ pos: at(0), stats: { bulletSize: 0.16 } })) };
  const view = { me: 1, watch: 1, chars: [{ style: { form: 'needle', power: 0 } }, { style: { form: 'ball', power: 0 } }], camera: { matrixWorld: { elements: [1, 0, 0] } } };
  const hear = (e: object): string[] => { heard = []; sound.hear(e, match, view); return heard.map(([name]) => name); };
  assert.deepEqual(hear({ type: 'shoot', id: 0, pos: at(0), look: LOOK.normal }), ['crack']); // Straight Answer has a shot of its own
  assert.deepEqual(hear({ type: 'shoot', id: 1, pos: at(0), look: LOOK.unlucky }), ['shot']);
  sound.lastShot = [];
  assert.deepEqual(hear({ type: 'shoot', id: 1, pos: at(0), look: LOOK.lucky }), ['shot', 'lucky']);
  assert.deepEqual(hear({ type: 'hit', id: 0, by: 1, pos: at(0), damage: 25 }), ['hit', 'clink']);
  assert.deepEqual(hear({ type: 'hit', id: 1, by: 0, pos: at(0), damage: 45 }), ['hit', 'heavy']);
  // Pellets that hit together are one tick, and one's own heavy hit goes before those of others.
  sound.ctx.currentTime = 1;
  assert.deepEqual([1, 2, 3].flatMap(() => hear({ type: 'hit', id: 0, by: 1, pos: at(0), damage: 50 })), ['hit', 'heavy', 'clink', 'hit', 'heavy', 'hit', 'heavy']);
  const [, [, , mine]] = heard;
  hear({ type: 'hit', id: 0, by: 0, pos: at(0), damage: 50 });
  assert.ok(mine > heard[1][2]);
  sound.ctx.currentTime = 1.1;
  assert.deepEqual(hear({ type: 'hit', id: 0, by: 1, pos: at(0), damage: 25 }), ['hit', 'clink']);
  sound.ctx.currentTime = 1.16; // a pellet that comes a little later
  assert.deepEqual(hear({ type: 'hit', id: 0, by: 1, pos: at(0), damage: 25 }), ['hit']);
  // A piano is as loud for whoever is below when it falls as when it hangs, although it falls from 6 m.
  assert.deepEqual(hear({ type: 'effect', card: 'piano', id: 0, pos: at(0), to: at(6) }), ['pianoHangs']);
  const [[, hangs]] = heard;
  assert.deepEqual(hear({ type: 'effect', card: 'piano', id: 0, pos: at(6), to: at(0) }), ['pianoFalls']);
  assert.ok(heard[0][1] > hangs);
  // Whoever knocks somebody out hears more than the others. Several at once come one after the other, and quick ones climb.
  let got: { at: number; rate: number }[] = [];
  sound.mixer.play = (name: string, how: { at: number; rate: number }): void => { if (name === 'gotEm') got.push({ at: how.at, rate: Math.round(12 * Math.log2(how.rate)) }); };
  const out = (now: number, id = 0, by: number | null = 1): typeof got => { got = []; sound.ctx.currentTime = now; sound.hear({ type: 'death', id, by, pos: at(0) }, match, view); return got.map((x) => ({ ...x, at: Math.round(x.at * 100) / 100 })); };
  assert.deepEqual([...out(5, 1, 0), ...out(5, 1, 1), ...out(5, 0, null), ...out(5, 0, 0)], []);
  assert.deepEqual([out(5), out(5), out(5), out(6), out(8)].flat(), [{ at: 0.06, rate: 0 }, { at: 0.19, rate: 3 }, { at: 0.32, rate: 5 }, { at: 0.06, rate: 7 }, { at: 0.06, rate: 0 }]);
  assert.equal([10, 11, 12, 13, 14, 15, 16].flatMap((t) => out(t)).at(-1)!.rate, 12);
});
