import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FrameRate } from '../../src/app/frame-rate.ts';

type Pictures = [number, number][];
/** Draws pictures, given as [how many, how long each took in ms], from a moment on. Returns when the last one was. */
const draw = (rate: FrameRate, now: number, pictures: Pictures): number => {
  for (const [n, ms] of pictures) for (let i = 0; i < n; i++) rate.add(now += ms);
  return now;
};
/** What stands on the screen after these pictures. */
const after = (...pictures: Pictures): ReturnType<FrameRate['read']> => {
  const rate = new FrameRate();
  draw(rate, 0, pictures);
  return rate.read();
};

test('a steady picture has the same number twice, with 60 and with 120 Hz', () => {
  assert.deepEqual(after([700, 1000 / 60]), { fps: 60, low: 60 });
  assert.deepEqual(after([1300, 1000 / 120]), { fps: 120, low: 120 });
});

test('one hitch of 300 ms counts for 10 seconds, then it is over', () => {
  const hitch: Pictures = [[600, 1000 / 60], [1, 300]];
  assert.deepEqual(after(...hitch, [60, 1000 / 60]), { fps: 60, low: 3 });
  assert.equal(after(...hitch, [590, 1000 / 60]).low, 3);
  assert.equal(after(...hitch, [610, 1000 / 60]).low, 60);
});

test('1% of the time counts, not 1% of the pictures', () => {
  // One picture of 50 ms is less than 1% of 10 seconds, two are 1%.
  assert.equal(after([980, 10], [1, 50], [20, 10]).low, 100);
  assert.equal(after([980, 10], [2, 50], [20, 10]).low, 20);
});

test('it also works before 10 seconds are over, but says nothing in the first one', () => {
  assert.deepEqual(after([59, 1000 / 60]), { fps: 60, low: null });
  assert.equal(after([120, 1000 / 60]).low, 60);
  assert.equal(after([120, 1000 / 60], [1, 40]).low, 25);
});

test('the time in another tab is no slow picture', () => {
  const rate = new FrameRate(), left = draw(rate, 0, [[120, 1000 / 60]]), back = left + 90_000;
  rate.from(back);
  rate.add(left + 10); // still one from before
  draw(rate, back, [[60, 1000 / 60]]);
  assert.deepEqual(rate.read(), { fps: 60, low: 60 });
});

test('before the first picture, and after the computer was asleep, there is no 0', () => {
  assert.deepEqual(after(), { fps: null, low: null });
  assert.deepEqual(after([1, 3_600_000]), { fps: null, low: null });
  assert.deepEqual(after([120, 1000 / 60], [1, 3_600_000]), { fps: 60, low: 60 });
});
