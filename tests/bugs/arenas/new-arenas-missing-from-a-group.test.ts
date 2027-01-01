// Bug (2026-12-31): a group of arenas is saved as a list of names. Whoever had chosen Calm or Wild did not get the nine arenas that came after that, and neither of the two was on any more.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS } from '../../../src/sim/arenas/arenas.ts';
import { calm } from '../../../src/view/menus/modes.ts';

let saved = '{}';
Object.assign(globalThis, { matchMedia: () => ({ matches: false }) });
Object.defineProperty(globalThis, 'navigator', { value: { language: 'en' }, configurable: true });
Object.defineProperty(globalThis, 'localStorage', { value: { getItem: () => saved, setItem: (_: string, s: string) => { saved = s; } }, configurable: true });
// Not by name, because the type-check for the tests knows no browser.
const { loadSettings, saveSettings } = await import(String(new URL('../../../src/app/settings.ts', import.meta.url)));
const load = (arenas: string[], known?: number): string[] => { saved = JSON.stringify({ options: { arenas }, known }); return loadSettings().options.arenas; };
const group = (is: boolean, n = ARENAS.length): string[] => ARENAS.slice(0, n).filter((a) => calm(a) === is).map((a) => a.name);

test('a saved group of arenas gets the arenas that came later', () => {
  for (const is of [true, false]) {
    assert.ok(group(is, 45).length < group(is, 54).length, 'nothing new in this group');
    assert.deepEqual(load(group(is, 45)), group(is), 'saved before the nine arenas for jumping');
    assert.deepEqual(load(group(is, 50), 50), group(is), 'saved with a number');
    // And again after the next ones.
    saveSettings(loadSettings());
    assert.equal(JSON.parse(saved).known, ARENAS.length);
    assert.deepEqual(loadSettings().options.arenas, group(is));
  }
});

test('arenas that somebody has picked one by one stay as they are', () => {
  const own = group(true, 45).slice(1);
  assert.deepEqual(load(own), own);
  assert.deepEqual(load(group(true, 45), 54), group(true, 45)); // Calm without the new ones, picked when they were there
  assert.equal(load([]), undefined);
});

test('new arenas come after all others, or nobody can tell which ones somebody had', () => {
  assert.deepEqual([44, 53].map((i) => ARENAS[i].name), ['Laundry Day', 'Belly Flop']);
});
