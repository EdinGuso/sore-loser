import type { Arena } from '../sim/arenas.ts';
import type { Box } from '../sim/math.ts';
import { arenaText, t } from '../words/words.ts';
import type { Plain } from '../words/words.ts';
import type { SymbolId } from './symbols.ts';

type Extra<T> = { [K in keyof T]-?: undefined extends T[K] ? K : never }[keyof T];
/** Everything that an arena or one of its boxes can have and need not. The type-check names a new one that has no line here. */
type Mechanic = Exclude<Extra<Arena>, 'large' | 'score'> | Exclude<Extra<Box>, 'src'>;
export type Line = [SymbolId, string];
/** Glass that does not look like it. */
export const NOT_PANES = ['doll', 'door', 'sign'];
/** Every line is shorter than 45 letters. */
type Text = [SymbolId, Plain];
const LINES: Record<Mechanic, Text | ((boxes: Box[]) => Text | null)> = {
  pads: (boxes) => ['pad', boxes.some((b) => b.skin === 'gouda') ? 'Lift pads: they lead to the tunnels above' : boxes.some((b) => b.skin === 'springboard') ? 'Green ends: run on, fly to the next board' : 'Lift pads: step on one and fly'],
  belts: (boxes) => ['belt', boxes.some((b) => b.skin === 'floater') ? 'Water: stand still and go down the drain' : boxes.some((b) => b.skin === 'pool') ? 'Waves: they carry you back to your side' : 'Belts: stand still and travel anyway'],
  ice: ['ice', 'Ice: hard to start, harder to stop'],
  bouncy: (boxes) => ['bounces', boxes.some((b) => b.skin === 'tongue') ? 'The tongue throws you and all bullets back' : 'Diamond walls throw you and all bullets back'],
  glass: (boxes) => (boxes.every((b) => NOT_PANES.includes(b.skin!)) ? null : ['pane', boxes.every((b) => b.kind === 'floor' && !b.skin) ? 'Glass in the floor: two hits, and it is gone' : 'Glass: two hits, and it is gone']),
  skin: (boxes) => (boxes.some((b) => b.skin === 'doll') ? ['see', 'Dolls: some of them shoot back'] : boxes.some((b) => b.skin === 'door') ? ['door', 'Doors: look for feet, two hits break them'] : boxes.some((b) => b.skin === 'first') ? ['arena', 'Your score is green, theirs is pink'] : null),
  sheets: ['see', 'Sheets stop eyes, but no bullets'],
  zones: ['float', 'Light air: jump high, come down later'],
  move: (boxes) => ['lift', boxes.some((b) => b.skin === 'paw') ? 'Paws: they push you under the table' : boxes.some((b) => b.skin === 'pan') ? 'One pan goes up, the other one comes down' : boxes.some((b) => b.skin === 'crate') ? 'The lift goes up and down all the time' : boxes.some((b) => b.skin === 'tower') ? 'Every 10 seconds, the page turns' : boxes.some((b) => b.skin === 'fan') ? 'Run with the wave, not against it' : boxes.some((b) => b.kind === 'floor') ? 'Platforms move. Mind the gap' : 'Blocks move, and do not say sorry'],
};

/** What is special about an arena, worked out from its data. Without anything it is its own short text. */
export function linesOf(a: Arena): Line[] {
  const lines = (Object.keys(LINES) as Mechanic[]).flatMap((key): Line[] => {
    const own = a[key as keyof Arena], boxes = a.boxes.filter((b) => b[key as keyof Box] !== undefined), line = LINES[key];
    return (Array.isArray(own) && own.length) || boxes.length ? [typeof line === 'function' ? line(boxes.length ? boxes : a.boxes) : line].flatMap((l): Line[] => (l ? [[l[0], t(l[1])]] : [])) : [];
  });
  return lines.length ? lines : [['arena', arenaText(a)]];
}
