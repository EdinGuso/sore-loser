import type { Match } from '../sim/match.ts';
import { awards, hitRate } from '../sim/tally.ts';
import type { Row } from '../sim/tally.ts';
import { cardList, $, make } from './hud.ts';

/** Awards and numbers of a finished match. rows: null while a guest still waits for them. */
export function showResults(m: Match, me: number, names: string[], rows: Row[] | null): void {
  const mine = m.players[me].team;
  $('awards').replaceChildren(...(rows ? awards(rows, m.players.map((p) => p.cards.length)) : []).map((a, i) => {
    const box = make('div', `award ${m.players[a.id].team === mine ? 'you' : 'bot'}`);
    box.style.setProperty('--i', String(i));
    box.append(make('strong', '', a.title), make('b', '', names[a.id]), make('span', '', a.text));
    return box;
  }));
  const line = (tag: string, cells: string[], className = ''): HTMLElement => { const tr = make('tr', className); tr.append(...cells.map((c) => make(tag, '', c))); return tr; };
  // The winners first, and in each team who knocked out the most.
  const order = m.players.map((p) => p.id).sort((a, b) => m.score[m.players[b].team] - m.score[m.players[a].team] || (rows ? rows[b].outs - rows[a].outs || rows[b].damage - rows[a].damage : 0));
  $('table').replaceChildren(line('th', ['', 'Knock-outs', 'Damage', 'Hits', 'Cards']), ...order.map((id) => {
    const p = m.players[id], r = rows?.[id];
    return line('td', [names[id], r ? String(r.outs) : '', r ? String(Math.round(r.damage)) : '', r ? `${Math.round(hitRate(r) * 100)}%` : '', cardList(p) || 'none'], `${p.team === mine ? 'you' : 'bot'}${id === me ? ' me' : ''}`);
  }));
}
