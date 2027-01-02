import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Scene } from 'three';
import { ARENAS, layouts } from '../../src/sim/arenas/arenas.ts';
import { DT, SHEETS } from '../../src/sim/config.ts';
import { Match } from '../../src/sim/match/match.ts';
import { gust } from '../../src/sim/mechanics.ts';
import { cleanRules } from '../../src/sim/rules.ts';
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
      // What runs all the time goes on at its start: the step there is one of those that it has anyway.
      if (id === 'sound:machines:0' || id === 'sound:gust:0') assert.ok(Math.abs(side.at(-1)! - side[0]) <= side.reduce((most, x, i) => Math.max(most, Math.abs(x - side[Math.max(0, i - 1)])), 0), `${id} clicks where it begins again`);
      else assert.ok(Math.abs(side.at(-1)!) < 0.02, `${id} ends with a click`);
    }
    assert.ok(top > 0.3 && top <= 0.91, `${id} has a peak of ${top}`);
    assert.ok(rate >= 8000 && sides[0].length > 0);
  }
  assert.ok(bytes < 32e6, `${bytes / 1e6} MB`);
  // Nothing is forgotten in the order.
  const all = [...Object.values(SOUNDS), ...Object.values(DRUMS)].reduce((sum, { versions }) => sum + versions, 0) + Object.values(TONES).reduce((sum, { notes: [a, b] }) => sum + (b - a) / 3 + 1, 0);
  assert.equal(JOBS.length, all);
});

test('the more bullets of a shot hit, the more strikes one hears, longer, deeper and louder, and never in an even row', async () => {
  const { Hits } = await import(String(new URL('../../src/sound/hits.ts', import.meta.url)));
  type Strike = { name: string; at: number; gain: number; rate: number };
  /** pictures: [when, how many hit]. Gives what is heard until the last one, without what a new shot has ended. */
  const hear = (pictures: [number, number][], calm = false): Strike[] => {
    const hits = new Hits();
    let all: Strike[] = [];
    for (const [now, n] of pictures) {
      for (let i = 0; i < n; i++) hits.add(5, {});
      hits.play(now, calm, (name: string, how: Strike) => { if (name !== 'hit') all.push({ name, gain: how.gain, rate: how.rate, at: now + (how.at ?? 0) }); }, () => { all = all.filter((s) => s.at <= now); });
    }
    return all.sort((a, b) => a.at - b.at);
  };
  assert.deepEqual(hear([[1, 1]]).map(({ name, at }) => [name, at]), [['clink', 1]], 'one bullet is one crisp tick');
  const strikes = (all: Strike[]): Strike[] => all.filter(({ name }) => name === 'strike'), mean = (x: number[]): number => x.reduce((a, b) => a + b, 0) / x.length;
  const pitch: number[][] = [[], []], long = [0, 0, 0, 0], gaps: number[] = [];
  for (let round = 0; round < 20; round++) {
    const sizes = [3, 9, 45, 125].map((n) => hear([[1, n]])), rows = sizes.map(strikes);
    rows.slice(1).forEach((row, i) => assert.ok(row.length >= 1.5 * rows[i].length, 'more strikes'));
    rows.forEach((row, i) => { long[i] += row.at(-1)!.at - 1; });
    [rows[1], rows[3]].forEach((row, i) => pitch[i].push(...row.map((s) => s.rate)));
    assert.ok(rows[3][0].gain > rows[0][0].gain && Math.max(...sizes[3].map((s) => s.gain)) > 2 * Math.max(...sizes[0].map((s) => s.gain)), 'louder');
    gaps.push(...rows[2].slice(1).map((s, i) => s.at - rows[2][i].at));
    // Spread over three pictures it is the same shot.
    assert.ok(Math.abs(strikes(hear([[1, 30], [1 + 1 / 60, 10], [1 + 2 / 60, 5]])).length - rows[2].length) <= 1);
    assert.ok(strikes(hear([[1, 45]], true)).length < rows[2].length, 'calm effects');
    // Shot after shot: the new one ends the old row, and there is a breath before it.
    const shots = [0, 1, 2, 3, 4].map((i): [number, number] => [1 + i * 0.28, 45]), all = hear(shots);
    for (const [now] of shots.slice(2)) assert.ok(all.every(({ at }) => at >= now || at < now - 0.04), 'no breath before the next shot');
    // One straggler does not end the row of the others.
    assert.ok(strikes(hear([[1, 45], [1.1, 1]])).length >= rows[2].length - 1);
  }
  assert.ok(mean(pitch[1]) < 0.9 * mean(pitch[0]), 'deeper');
  assert.ok(Math.min(...gaps) > 0.01 && mean(gaps) > 0.025 && Math.max(...gaps) > 2 * Math.min(...gaps), 'even or too close together, which the ear hears as a tone');
  long.slice(1).forEach((sec, i) => assert.ok(sec > 1.3 * long[i], 'longer'));
  // A gun that hits quickly, one by one: nothing is left out.
  assert.equal(hear(Array.from({ length: 40 }, (_, i): [number, number] => [1 + i / 20, 1])).filter(({ name }) => name === 'clink').length, 40);
});

test('the ticks of a large shot take no room from other sounds, and none of them is refused', async () => {
  const { Mixer } = await import(String(new URL('../../src/sound/mixer.ts', import.meta.url)));
  // Stands in for everything that Web Audio makes: any call works, connect returns the next one.
  const node = (made: object): unknown => new Proxy(made, { get: (o, k) => (k in o ? o[k as keyof typeof o] : k === 'connect' ? (to: unknown) => to : k === 'getChannelData' ? () => new Float32Array(99) : Object.assign(() => node({}), { value: 0, cancelScheduledValues() {}, setTargetAtTime() {} })) });
  const kinds = ['shot', 'crack', 'hit', 'impact', 'bounce', 'boom', 'clink'], shelf = new Map(kinds.map((k) => [`sound:${k}:0`, { duration: k === 'clink' ? 0.12 : 1 }]));
  for (const slow of [false, true]) {
    const mixer = new Mixer(node({ currentTime: 0, sampleRate: 80, destination: {} }), shelf), count = (kind: string): number => mixer.voices.filter((v: { kind: string }) => v.kind === kind).length;
    mixer.slow = slow;
    const others = (): number[] => kinds.slice(0, -1).map(count), all = (): void => { for (const k of kinds.slice(0, -1)) for (let i = 0; i < 9; i++) mixer.play(k); };
    all();
    const before = others();
    assert.equal(before.reduce((a, b) => a + b), slow ? 12 : 24, 'no room was left');
    for (let i = 0; i < 24; i++) mixer.play('clink', { at: i / 100, gain: 1 / (1 + i / 8), rank: 3 });
    assert.deepEqual([count('clink'), others()], [24, before], 'a tick was refused or took the place of something else');
    mixer.voices = mixer.voices.filter((v: { kind: string }) => v.kind === 'clink');
    all();
    assert.deepEqual([count('clink'), others()], [24, before], 'the ticks took the room of something else');
  }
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

test('settings from before there were languages, volumes for effects and music, a size of the crosshair, a field of view, a quality and three steps of flashing still load', async () => {
  let saved = '{"name":"Kim","calm":true,"muted":true,"volume":30,"mouse":120,"options":{"rounds":7},"sizes":[2,3],"warned":true,"flashSeen":true}';
  Object.assign(globalThis, { matchMedia: () => ({ matches: false }) });
  Object.defineProperty(globalThis, 'navigator', { value: { language: 'tr-TR' }, configurable: true });
  Object.defineProperty(globalThis, 'localStorage', { value: { getItem: () => saved }, configurable: true });
  const { loadSettings } = await import(String(new URL('../../src/app/settings.ts', import.meta.url)));
  assert.deepEqual(loadSettings(), { name: 'Kim', language: 'tr', flashing: 1, muted: true, firstPerson: false, volume: 30, effects: 100, music: 100, mouse: 120, crosshair: 100, fov: 75, quality: 'normal', options: { rounds: 7 }, known: ARENAS.length, sizes: [2, 3], knowsFlashing: false, knowsAddress: false, hasChosen: false, notNew: false, knowsFall: false });
  saved = '{"volume":30,"effects":"loud","music":-5,"crosshair":151,"fov":10,"quality":"best"}';
  assert.deepEqual([loadSettings().effects, loadSettings().music, loadSettings().crosshair, loadSettings().fov, loadSettings().quality], [100, 0, 150, 60, 'normal']);
  // Whoever has blocked before there was a training is not new. They have not chosen yet.
  saved = '{"hasBlocked":true}';
  assert.deepEqual([loadSettings().notNew, loadSettings().hasChosen], [true, false]);
  saved = '{"hasBlocked":false,"notNew":"yes","hasChosen":1}';
  assert.deepEqual([loadSettings().notNew, loadSettings().hasChosen], [false, false]);
  // What was saved counts more than the wish of the system for less motion, and the new name more than the old one.
  const flashing = (s: object, reduced = false): number => { saved = JSON.stringify(s); Object.assign(globalThis, { matchMedia: () => ({ matches: reduced }) }); return loadSettings().flashing; };
  assert.deepEqual([flashing({}), flashing({}, true), flashing({ calm: false }, true), flashing({ calm: true }), flashing({ flashing: 0, calm: true }, true), flashing({ flashing: 2 }), flashing({ flashing: 9 }), flashing({ flashing: 'much' }, true)], [0, 1, 0, 1, 0, 2, 2, 1]);
});

test('the gust of Laundry Day is heard from its sign on, in no other arena, and never while the match stands still', async () => {
  const { Sound } = await import(String(new URL('../../src/sound/audio.ts', import.meta.url))), { surround } = await import(String(new URL('../../src/view/match/events.ts', import.meta.url))), { Sheets } = await import(String(new URL('../../src/view/arenas/sheets.ts', import.meta.url)));
  const sound = new Sound(), params: Record<string, number> = {}, started: string[] = [];
  const param = (name: string) => ({ setTargetAtTime: (v: number) => { params[name] = v; } });
  const ctx = { currentTime: 0, createBufferSource: () => ({ playbackRate: param('speed'), connect() {}, start() { started.push('source'); } }) };
  Object.assign(sound, { clicked: true, volume: { all: 1, effects: 1, music: 0 }, ctx, shelf: new Map([['sound:gust:0', {}]]), music: {}, mixer: { fx: {}, muffle() {}, gain: () => ({ gain: param('gain') }) } });
  for (const arena of ARENAS.flatMap(layouts)) for (const calm of arena.sheets ? [false, true] : [false]) {
    const sheets = new Sheets(new Scene()), match = new Match(cleanRules({}), 1), view = { me: 0, watch: 0, sheets, world: { arena: { noise: () => 0, alarms: [] } }, fx: { detail: 1 }, cat: { voices: [] } }, spots = match.players.map(({ pos }) => pos);
    Object.defineProperty(match, 'arena', { value: arena, configurable: true });
    sheets.calm = calm;
    const at = (clock: number, phase = 'fight', on = true): number => {
      match.load({ ...match.save(), phase: phase as 'fight', clock });
      sheets.update(match, clock, spots, null, spots[0], 0, DT);
      surround(match, { view, sound }, on);
      return params.gain ?? 0;
    };
    const loud = Array.from({ length: 30 / DT }, (_, c) => at(c)), all = `${arena.name}, calm ${calm}`;
    if (!arena.sheets) { assert.equal(Math.max(...loud), 0, all); continue; }
    loud.forEach((v, c) => { const { up, sign } = gust(c); assert.equal(v > 0, up + sign > 0 || gust(c + 1).up > 0, `${all}, step ${c}`); });
    const first = loud.findIndex((v) => v > 0) * DT, most = Math.max(...loud);
    assert.ok(Math.abs(first - (SHEETS.first - SHEETS.sign)) < 0.05, `${all}: first heard after ${first} s`);
    assert.ok(Math.max(...loud.slice(0, SHEETS.first / DT)) < 0.75 * most, 'the sign is quieter');
    // From the sign to the sheets that are up, it never gets quieter: no breath between them.
    for (let c = Math.ceil((SHEETS.first - SHEETS.sign) / DT) + 1; c < (SHEETS.first + 0.5) / DT; c++) assert.ok(loud[c] >= loud[c - 1], `${all}: quieter at step ${c}`);
    // In the middle of a gust: the pause, the cards, and a draw in which nobody did anything.
    const now = (SHEETS.first + 1) / DT;
    assert.deepEqual([at(now), at(now, 'fight', false), at(now, 'pick'), at(now, 'reveal'), at(now, 'intro')], [most, 0, 0, 0, 0], all);
    Object.defineProperty(match, 'waits', { value: true });
    assert.equal(at(now, 'fightOver'), 0, all);
    // A new arena begins silent, although the last one ended in a gust.
    Object.defineProperty(match, 'arena', { value: ARENAS.flatMap(layouts).find((a) => !a.sheets) });
    sheets.update(match, now, spots, null, spots[0], 0, DT);
    assert.equal(sheets.blow, 0);
  }
  sound.update('fight', 0, 0, 1, false, false);
  assert.equal(started.length, 1, 'one source for the whole game');
  // As loud as it gets, it is below the sounds of a fight.
  const shop = new Workshop(), loudness = (id: string, gain: number): number => { const [d] = shop.make(id).sides; return gain * Math.sqrt(d.reduce((sum, x) => sum + x * x, 0) / d.length); };
  const wind = loudness('sound:gust:0', params.gain);
  for (const [id, gain] of [['siren', 0.4], ['purr', 0.4]] as const) assert.ok(wind < 0.6 * loudness(`sound:${id}:0`, gain), `louder than ${id}`);
  assert.ok(wind > 0.02);
});

test('each event plays the sounds that belong to it', async () => {
  // Not by name, because the type-check for the tests knows no browser.
  const { Sound } = await import(String(new URL('../../src/sound/audio.ts', import.meta.url))), { LOOK } = await import('../../src/sim/match/match.ts');
  const sound = new Sound(), at = (y: number) => ({ x: 0, y, z: 0 });
  let heard: [string, number, number][] = [];
  const play = (name: string, how: { gain: number; rank: number }): void => { heard.push([name, how.gain, how.rank]); };
  Object.assign(sound, { clicked: true, volume: { all: 1, effects: 1, music: 1 }, ctx: { currentTime: 0 }, music: { band: { key: 0 }, hole: () => {}, update() {} }, shelf: new Map(), mixer: { play, muffle() {}, hush() {} } });
  const match = { players: [0, 1].map(() => ({ pos: at(0), stats: { bulletSize: 0.16 } })) };
  const view = { me: 1, watch: 1, chars: [{ style: { form: 'needle', power: 0 } }, { style: { form: 'ball', power: 0 } }], camera: { matrixWorld: { elements: [1, 0, 0] } } };
  const hear = (e: object): string[] => { heard = []; sound.hear(e, match, view); sound.update('fight', 0, 0, 0, false, false); return heard.map(([name]) => name); };
  assert.deepEqual(hear({ type: 'shoot', id: 0, pos: at(0), look: LOOK.normal }), ['crack']); // Straight Answer has a shot of its own
  assert.deepEqual(hear({ type: 'shoot', id: 1, pos: at(0), look: LOOK.unlucky }), ['shot']);
  sound.lastShot = [];
  assert.deepEqual(hear({ type: 'shoot', id: 1, pos: at(0), look: LOOK.lucky }), ['shot', 'lucky']);
  assert.deepEqual(hear({ type: 'hit', id: 0, by: 1, pos: at(0), damage: 25 }), ['hit', 'clink']);
  assert.deepEqual(hear({ type: 'hit', id: 1, by: 0, pos: at(0), damage: 45 }), ['hit', 'heavy']);
  // One's own heavy hit goes before those of others.
  sound.ctx.currentTime = 1;
  assert.deepEqual(hear({ type: 'hit', id: 0, by: 1, pos: at(0), damage: 50 }), ['heavy', 'hit', 'clink']);
  const [[, , mine]] = heard;
  hear({ type: 'hit', id: 0, by: 0, pos: at(0), damage: 50 });
  assert.ok(mine > heard[1][2]);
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
