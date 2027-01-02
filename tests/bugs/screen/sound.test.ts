// Bugs in the first version of the new sound (2026-12-28), found before it was published.
import assert from 'node:assert/strict';
import { test } from 'node:test';

// Not by name, because the type-check for the tests knows no browser.
const { Sound } = await import(String(new URL('../../../src/sound/audio.ts', import.meta.url)));

/** Stands in for everything that Web Audio makes: any call works, connect returns the next one. */
const node = (made: object): unknown => new Proxy(made, {
  get: (o, k) => (k in o ? o[k as keyof typeof o] : k === 'connect' ? (to: unknown) => to : k === 'getChannelData' ? () => new Float32Array(99) : Object.assign(() => node({}), { value: 0, setTargetAtTime() {}, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} })),
});
class Context {
  state = 'suspended'; currentTime = 0; sampleRate = 80; destination = node({});
  /** When each sound was started, until it was stopped. */
  playing = new Map<object, number>();
  constructor() {
    return new Proxy(this, { get: (o, k) => (k in o ? o[k as keyof this] : () => { const s: object = { start: (t: number) => o.playing.set(s, t), stop: () => o.playing.delete(s) }; return node(s); }) });
  }
  async resume() { this.state = 'running'; }
  async suspend() { this.state = 'suspended'; }
}
type Out = { ctx: Context; loops: Map<string, unknown>; music: { band: { mood: string }; hole: (least: number) => void }; mixer: { shelf: Map<string, unknown> } } & Record<'set' | 'unlock' | 'update' | 'tick' | 'background', (...a: unknown[]) => void>;
class Quiet { onmessage = null; }
/** A game with the sound on. */
function start(worker: unknown, context: unknown = Context) {
  Object.assign(globalThis, { AudioContext: context, Worker: worker });
  const sound: Out = new Sound();
  sound.set(false, 1, 1, 1, false);
  sound.unlock();
  const { ctx, music, mixer } = sound;
  return { sound, ctx, music, mixer };
}
const blocked = class { constructor() { throw new Error('blocked'); } };

test('the game runs without sound when the browser refuses the worker or the sound', () => {
  for (const [worker, context] of [[blocked, Context], [Quiet, blocked]]) {
    const { sound } = start(worker, context);
    sound.update('fight', 0.5, 1, 1, false, false);
    sound.tick(1);
    sound.set(true, 1, 1, 1, true);
  }
});

test('a page in the background is silent, although it draws no pictures that could turn the machines off', () => {
  const { sound, ctx } = start(Quiet);
  assert.equal(ctx.state, 'running');
  sound.background(true);
  assert.equal(ctx.state, 'suspended');
  sound.background(false);
  assert.equal(ctx.state, 'running');
  sound.set(true, 1, 1, 1, false);
  void ctx.suspend();
  sound.background(false);
  assert.equal(ctx.state, 'suspended', 'the sound is off');
});

// Bug (2027-01-01): whoever turned the sound off in a gust and on again later heard the rest of that gust.
test('after the sound was off, what runs all the time begins silent, and a click changes nothing while it is on', async () => {
  const { sound, ctx } = start(Quiet), set: number[][] = [];
  sound.loops.set('gust', [{}, { gain: { setValueAtTime: (...a: number[]) => set.push(a) } }]);
  sound.unlock();
  assert.deepEqual(set, []);
  ctx.currentTime = 3;
  for (const [off, on] of [[() => sound.set(true, 1, 1, 1, false), () => sound.set(false, 1, 1, 1, false)], [() => sound.background(true), () => sound.background(false)]]) {
    off();
    await ctx.suspend();
    set.length = 0;
    on();
    assert.deepEqual(set, [[0, 3]]);
    assert.equal(ctx.state, 'running');
  }
});

test('no cymbal in the silence after the knock-out that decides the match, and a second knock-out does not end it early', () => {
  const { ctx, music, mixer } = start(Quiet);
  mixer.shelf.set('drum:crash:0', {});
  music.band.mood = 'fight';
  const cymbals = (): number[] => [...ctx.playing.values()];
  music.hole(0.4);
  const [first] = cymbals();
  assert.ok(first >= 0.4 && first < 1.5);
  music.hole(2.4);
  assert.equal(cymbals().length, 1);
  assert.ok(cymbals()[0] >= 2.4);
  ctx.currentTime = 0.5;
  music.hole(0.4);
  assert.equal(cymbals().length, 1);
  assert.ok(cymbals()[0] >= 2.4);
});

// Bug (2027-01-02): calm effects never made anything less deep. The filter that lowers the bass hung beside the way of the sound, and nothing went through it.
test('everything that can be heard goes through the filter for the bass', async () => {
  const { Mixer } = await import(String(new URL('../../../src/sound/mixer.ts', import.meta.url)));
  type Part = { type?: string; to: Part[]; gain: { value: number } };
  const part = (): Part => { const to: Part[] = []; return node({ to, gain: { value: 0 }, connect: (x: Part) => { to.push(x); return x; } }) as Part; };
  const destination = part(), ctx = new Proxy({ destination, sampleRate: 80, currentTime: 0 }, { get: (o, k) => (k in o ? o[k as keyof typeof o] : part) });
  const mixer = new Mixer(ctx, new Map()) as Record<'fx' | 'ui' | 'music' | 'hall' | 'bass', Part> & { setCalm: (on: boolean) => void };
  const ways = (from: Part, passed: Part[] = []): Part[][] => (from === destination ? [passed] : from.to.flatMap((x) => ways(x, [...passed, from])));
  for (const name of ['fx', 'ui', 'music', 'hall'] as const) {
    const all = ways(mixer[name]);
    assert.ok(all.length > 0, `${name} leads nowhere`);
    for (const way of all) assert.ok(way.includes(mixer.bass), `${name} goes around the filter`);
  }
  mixer.setCalm(true);
  assert.ok(mixer.bass.gain.value < 0);
});
