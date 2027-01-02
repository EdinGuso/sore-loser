// Both languages say the same, and no text goes around the table of words. What the type-check cannot see.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, test } from 'node:test';
import { ARENAS, layouts } from '../../src/sim/arenas/arenas.ts';
import { CARD_IDS, CARDS } from '../../src/sim/cards/cards.ts';
import { FUN } from '../../src/sim/rules.ts';
import { chipsOf, whole } from '../../src/view/cards/chips.ts';
import { linesOf } from '../../src/view/arenas/lines.ts';
import { LINES } from '../../src/words/tr-arenas.ts';
import { DOES } from '../../src/words/tr-does.ts';
import { MENUS } from '../../src/words/tr-menus.ts';
import { NAMES } from '../../src/words/tr-names.ts';
import { arenaName, arenaText, cardName, cardText, isPlain, num, percent, speak, t, TURKISH } from '../../src/words/words.ts';

afterEach(() => speak('en'));
const texts = Object.entries(TURKISH.texts), pairs = [...Object.values(TURKISH.cards), ...Object.values(TURKISH.arenas)].flat();
const read = (file: string): string => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const html = read('index.html').replace(/<!--.*?-->/gs, '').replaceAll('&#10;', '\n');
/** All code in a folder and in those below it. */
const filesIn = (folder: string): string[] => readdirSync(new URL(`../../${folder}`, import.meta.url), { recursive: true }).map(String).filter((f) => f.endsWith('.ts')).map((f) => `${folder}/${f.replaceAll('\\', '/')}`);
const files = ['src/main.ts', 'src/sound/audio.ts', ...filesIn('src/app'), ...filesIn('src/view')];
assert.ok(files.length > 45, 'the code was not found');
/** Texts in quotes. */
const quoted = (code: string): string[] => [...code.matchAll(/'((?:[^'\\\n]|\\.)*)'|"([^"\n]*)"/g)].map((m) => (m[1] ?? m[2]).replaceAll("\\'", "'"));

test('there is no placeholder left', () => {
  const left = [...texts.map(([, tr]) => tr), ...pairs].filter((tr) => tr.startsWith('~'));
  assert.equal(left.length, 0, `${left.length} texts are not in Turkish yet, for example ${left.slice(0, 3).join(' | ')}`);
});

test('Turkish has the holes and the digits of English, and nothing that the page or the fonts cannot show', () => {
  const sorted = (s: string, what: RegExp): string => [...new Set(s.match(what))].sort().join();
  for (const [en, tr] of texts) for (const what of [/\{\w+\}/g, /\d+/g]) assert.equal(sorted(tr, what), sorted(en, what), en);
  for (const tr of [...texts.map(([, x]) => x), ...pairs]) {
    assert.ok(tr.trim() === tr && tr, `"${tr}"`);
    assert.doesNotMatch(tr, /[^\n -~çğıöşüâîûÇĞİÖŞÜ]|[<>&]/, tr);
  }
});

test('an ending never follows a hole', () => {
  // Turkish endings change with the word before them, and nobody knows what will stand there. A unit is no ending.
  for (const [en, tr] of texts) assert.doesNotMatch(tr.replace(/^~.*|^\{n\}(x|kat)$/, ''), /\}['a-zçğıöşü]/, en);
});

test('every Turkish text belongs to one English one that is used', () => {
  const all = [DOES, LINES, MENUS, NAMES].flatMap((x) => Object.keys(x)), used = new Set([...files, 'src/words/words.ts', 'src/sim/cards/cards.ts', 'src/sim/rules.ts', 'src/sim/match/tally.ts'].flatMap((f) => quoted(read(f))));
  assert.deepEqual(all.filter((x, i) => all.indexOf(x) !== i), [], 'in two files');
  assert.deepEqual(all.filter((x) => !used.has(x.replaceAll('\n', '\\n')) && !html.includes(`>${x}<`) && !html.includes(`"${x}"`)), [], 'no English text is like this any more');
});

test('every text of index.html is in Turkish, too', () => {
  /** The same in both languages. */
  const same = ['SORE LOSER', 'W A S D', 'R', '1 2 3', 'V', 'M', 'F', 'F8', 'TAB', 'T', 'zz', 'FPS', 'TPS'];
  const all = [...html.slice(html.indexOf('<body>')).matchAll(/>([^<>]*[a-z][^<>]*)<|(?:aria-label|title)="([^"]+)"/gi)].map((m) => (m[1] ?? m[2]).trim()).filter(Boolean);
  assert.ok(all.length > 50, 'the texts were not found');
  assert.deepEqual(all.filter((x) => !same.includes(x) && !isPlain(x)), []);
});

test('no sentence in the code goes around the table', () => {
  /** Names of arenas as the code finds them, names that are no words, and what only programmers see. */
  const known = new Set([...texts.map(([en]) => en), ...ARENAS.map((a) => a.name), 'ticket on #']);
  const found = files.flatMap((f) => {
    const code = read(f).replace(/\/\*[^]*?\*\/|\/\/ .*$/gm, '');
    return [...quoted(code), ...[...code.matchAll(/`([^`\n]*)`/g)].map((m) => m[1].replace(/\$\{[^}]*\}/g, '#'))].filter((s) => /^[A-Z][a-z]+,? [a-z#]|^(#,? )?[a-z]+( [a-z#]+){2,}[.?!]?$|^[A-Z]{2,}( [A-Z]+)+$/.test(s) && !known.has(s.replaceAll('\\n', '\n'))).map((s) => `${f}: ${s}`);
  });
  assert.deepEqual(found, []);
});

test('the rules know no language, or friends with different ones would drift apart', () => {
  for (const f of filesIn('src/sim')) {
    assert.doesNotMatch(read(f), /toLocale|Intl\./, f);
    // Also an import that only runs a file, one in the middle of the code, and a package.
    for (const [, to] of read(f).matchAll(/(?<!['"])\b(?:from|import)\s*\(?\s*['"]([^'"]+)/g)) assert.ok(to.startsWith('.') && new URL(to, `file:///${f}`).pathname.startsWith('/src/sim/'), `${f} needs ${to}`);
  }
});

test('numbers are written as the language writes them, and a mark behind a line is never seen', () => {
  assert.deepEqual([num(0.35), percent(15), t('{n} s', { n: 1.5 }), t('All|people')], ['0.35', '15%', '1.5 s', 'All']);
  speak('tr');
  assert.deepEqual([num(0.35), percent(15)], ['0,35', '%15']);
  assert.match(t('{n} s', { n: 1.5 }), /1,5/);
  assert.deepEqual([12_345, 1.2e6].map((n) => whole(n).replace(/\s/, ' ')), ['12 bin', '1,2 Mn']);
});

test('cards and arenas say everything in Turkish, in as much room', () => {
  const digits = (id: (typeof CARD_IDS)[number]): string[] => chipsOf(CARDS[id]).flatMap((c) => `${c.parts.map(([, n]) => n ?? '').join(' ')} ${c.words}`.replaceAll(',', '.').match(/\d+(\.\d+)?/g) ?? []).sort();
  const before = CARD_IDS.map(digits);
  speak('tr');
  CARD_IDS.forEach((id, i) => {
    assert.deepEqual(digits(id), before[i], id);
    assert.ok(cardName(id) !== CARDS[id].name && cardText(id) !== CARDS[id].text, id);
  });
  for (const a of ARENAS) {
    assert.ok(arenaName(a.name) !== a.name && arenaText(a) !== a.text, a.name);
    for (const l of layouts(a)) for (const [, text] of linesOf(l)) assert.ok(text.replace('~', '').length < 45, `${a.name}: "${text}" is too long`);
  }
  for (const { name, text } of Object.values(FUN)) assert.ok(`${t(name)}: ${t(text)}`.replaceAll('~', '').length < 45, name);
});
