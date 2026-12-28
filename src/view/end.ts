import type { Match } from '../sim/match.ts';
import { awards, hitRate } from '../sim/tally.ts';
import type { Row } from '../sim/tally.ts';
import { ME } from './draw.ts';
import { $, draw, fitting, make, miniCards } from './hud.ts';
import type { Hud } from './hud.ts';
import { symbol } from './symbols.ts';
import type { SymbolId } from './symbols.ts';

/** The symbol of an award, by its title in src/sim/tally.ts. */
const SIGNS: Record<string, SymbolId> = {
  'Return to Sender': 'onBlock', 'Last One Standing': 'team', "Gravity's Friend": 'fall', 'Sharp Eye': 'see', 'Bullet Rain': 'ammo', Sponge: 'health', 'Sore Loser': 'cards',
};
const COLUMNS: [SymbolId, string][] = [['onKnockOut', 'Knock-outs'], ['damage', 'Damage'], ['see', 'Hits'], ['cards', 'Cards']];

/** Awards and numbers of a finished match. rows: null while a guest still waits for them. */
export function showResults(m: Match, me: number, names: string[], rows: Row[] | null, hud: Hud): void {
  const mine = m.players[me].team;
  $('awards').replaceChildren(...(rows ? awards(rows, m.players.map((p) => p.cards.length)) : []).map((a, i) => {
    const box = make('div', `award ${m.players[a.id].team === mine ? 'me' : 'foe'}`), top = draw('div', '', symbol(SIGNS[a.title] ?? 'star'));
    box.style.setProperty('--i', String(i));
    // The number is enough, the sentence comes when somebody points at it.
    top.append(make('b', '', /[\d.]+%?/.exec(a.text)?.[0] ?? ''));
    box.title = a.text;
    box.append(top, make('strong', '', a.title), make('span', a.id === me ? 'own' : '', names[a.id]), make('span', 'hush', a.text));
    return box;
  }));
  // The winners first, and in each team who knocked out the most.
  const order = m.players.map((p) => p.id).sort((a, b) => m.score[m.players[b].team] - m.score[m.players[a].team] || (rows ? rows[b].outs - rows[a].outs || rows[b].damage - rows[a].damage : 0));
  const titles = make('tr');
  titles.append(make('th'), ...COLUMNS.map(([sign, name]) => { const th = draw('th', '', symbol(sign)); th.title = name; th.append(make('span', 'hush', name)); return th; }));
  $('table').replaceChildren(titles, ...order.map((id) => {
    const p = m.players[id], r = rows?.[id], tr = make('tr', `${hud.skin(id) === ME ? 'me' : 'foe'}${id === me ? ' self' : ''}`), who = make('td'), cards = make('td');
    who.append(hud.head(id), make('b', id === me ? 'own' : '', names[id]));
    const minis = miniCards(p);
    cards.style.setProperty('--size', fitting(minis.length, m.players.length > 4 ? 30000 : 55000, 62));
    cards.append(...minis);
    tr.append(who, ...[r ? String(r.outs) : '', r ? String(Math.round(r.damage)) : '', r ? `${Math.round(hitRate(r) * 100)}%` : ''].map((t) => make('td', '', t)), cards);
    return tr;
  }));
}
