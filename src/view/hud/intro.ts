import type { Match } from '../../sim/match/match.ts';
import { FUN } from '../../sim/rules.ts';
import { arenaName, t } from '../../words/words.ts';
import { $, draw, make } from './hud.ts';
import { linesOf } from '../arenas/lines.ts';
import type { Line } from '../arenas/lines.ts';
import { symbol } from '../symbols.ts';
import './intro.css';

/** The box that introduces the arena before a fight. null: hides it. */
export function showIntro(m: Match | null): void {
  $('intro').hidden = !m;
  if (!m) return;
  const box = make('div', 'about'), row = ([sign, text]: Line, cls = ''): HTMLElement => make('p', cls, '', draw('span', '', symbol(sign)), text);
  box.role = 'status';
  box.append(make('h2', '', arenaName(m.arena.name)), ...linesOf(m.arena).map((l) => row(l)));
  if (m.fun) box.append(row(['dice', `${t(FUN[m.fun].name)}: ${t(FUN[m.fun].text)}`], 'fun'));
  const left = make('b', 'left');
  left.ariaHidden = 'true';
  $('intro').replaceChildren(box, left);
}
/** The seconds until the countdown. */
export function countIntro(seconds: number): void {
  const e = $('intro').querySelector('.left'), text = String(Math.max(1, Math.ceil(seconds)));
  if (e && e.textContent !== text) e.textContent = text;
}
