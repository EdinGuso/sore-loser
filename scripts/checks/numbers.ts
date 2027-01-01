// All numbers of the tuning values, cards, tickets and arenas as lines of text, saved in tests/saved/numbers.txt. A fingerprint only says that something plays differently. Here
// a wrong number is a line of its own, also of a card or an arena that the fixed matches never meet.
import { ARENAS, layouts, SCORES } from '../../src/sim/arenas/arenas.ts';
import { CARD_IDS, CARDS, limit, statsFor } from '../../src/sim/cards/cards.ts';
import type { Stats } from '../../src/sim/cards/cards.ts';
import * as config from '../../src/sim/config.ts';
import type { Box } from '../../src/sim/math.ts';
import { ODDS } from '../../src/sim/cards/offer.ts';
import { chipsOf } from '../../src/view/cards/chips.ts';

const num = (x: number): string => String(Number(x.toFixed(4)));
/** One line for each number, or for each list of numbers. */
const list = (name: string, x: unknown): string[] =>
  Array.isArray(x) ? [`${name}: ${x.join(', ')}`] : x && typeof x === 'object' ? Object.entries(x).flatMap(([k, v]) => list(`${name} ${k}`, v)) : [`${name}: ${typeof x === 'number' ? num(x) : x}`];
/** Everything about a part of an arena in one line. */
const line = (x: object): string => JSON.stringify(x, (_, v: unknown) => (typeof v === 'number' ? Number(num(v)) : v)).replace(/"/g, '').replace(/([:,])/g, '$1 ');

/** side: -1 for the same box after half a turn. */
function box({ min, max, kind, skin, move, ...rest }: Box, side = 1): string {
  const middle = (a: number, b: number): string => num((side * (a + b)) / 2);
  return `${kind}${skin ? ` ${skin}` : ''} ${num(max.x - min.x)} x ${num(max.z - min.z)} at x ${middle(min.x, max.x)}, z ${middle(min.z, max.z)}, from y ${num(min.y)} to ${num(max.y)}` +
    `${move ? `, moves ${line({ ...move, x: side * move.x, z: side * move.z })}` : ''}${Object.keys(rest).length ? `, ${line(rest)}` : ''}`;
}
/** Most boxes stand there twice, the same after half a turn. They get one line. */
function boxes(all: Box[]): string[] {
  const here = all.map((b) => box(b)), done = new Set<number>();
  return all.flatMap((b, i) => {
    if (done.has(i)) return [];
    const turned = box(b, -1), twin = here.findIndex((text, k) => k > i && !done.has(k) && text === turned);
    done.add(twin);
    return [twin < 0 ? here[i] : `2x ${here[i]}`];
  });
}
/** The least or the most of every value of a player. */
const limits = (x: number): Stats => { const s = Object.fromEntries(Object.keys(statsFor([])).map((k) => [k, x])) as Stats; limit(s); return s; };

export const numbers = (): string => [
  ...list('config', { ...config }),
  ...list('player', statsFor([])), ...list('least', limits(-Infinity)), ...list('most', limits(Infinity)),
  ...ODDS.map((o, i) => `odds ${i}: ${o.join(', ')}`),
  ...CARD_IDS.flatMap((id) => {
    const { tier, plus, more, less, max, not } = CARDS[id];
    return [`card ${id}: ${tier}, at most ${max}, not with ${not.join(', ') || 'nothing'}`, ...list(`card ${id}`, { ...plus && { plus }, ...more && { more }, ...less && { less } })];
  }),
  ...CARD_IDS.map((id) => `ticket ${id}: ${chipsOf(CARDS[id]).map(({ kind, when, parts, words }) => `${kind} ${when ? `${when} > ` : ''}${parts.map((p) => p.join(' ')).join(', ')}: ${words}`).join(' | ')}`),
  ...ARENAS.flatMap((a) => layouts(a).flatMap((l, i) => {
    const name = `${a.name}${a.score ? ` ${SCORES[i].join(':')}` : i ? ' large' : ''}`;
    return [
      `${name}: for teams of ${l.fits.join(' to ')}`,
      ...boxes(l.boxes), ...l.spawns.map((s, team) => `places of team ${team} ${s.map(line).join(' ')}`),
      ...(['pads', 'belts', 'zones', 'sheets'] as const).flatMap((k) => (l[k] ?? []).map((x) => `${k} ${line(x)}`)),
    ].map((text, k) => (k ? `${name}: ${text}` : text));
  })),
].join('\n') + '\n';
