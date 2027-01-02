import type { Match } from '../../sim/match/match.ts';
import { awards, hitRate } from '../../sim/match/tally.ts';
import type { AwardTitle, Row } from '../../sim/match/tally.ts';
import { num, percent, t } from '../../words/words.ts';
import type { Plain } from '../../words/words.ts';
import { ME } from '../draw.ts';
import { $, draw, fitting, make, miniCards } from '../hud/hud.ts';
import type { Hud } from '../hud/hud.ts';
import { symbol } from '../symbols.ts';
import type { SymbolId } from '../symbols.ts';
import { nicknames } from './nicknames.ts';

/** The symbol and the sentence of an award, by its title in src/sim/match/tally.ts. */
const AWARDS: Record<AwardTitle, [SymbolId, (n: string) => string]> = {
  'Return to Sender': ['onBlock', (n) => t('{n} bullets sent back', { n })],
  'Last One Standing': ['team', (n) => t('{n} fights won as the last of the team', { n })],
  "Gravity's Friend": ['fall', (n) => t('fell off {n} times', { n })],
  'Sharp Eye': ['see', (n) => t('{n} of all shots hit', { n })],
  'Bullet Rain': ['ammo', (n) => t('{n} bullets fired', { n })],
  Sponge: ['health', (n) => t('took {n} damage', { n })],
  'Own Goal': ['ownHit', (n) => t('{n} damage to themselves', { n })],
  'One Punch': ['push', (n) => t('{n} damage with one hit', { n })],
  Pacifist: ['peace', (n) => t('only {n} damage dealt', { n })],
  'Sore Loser': ['sulk', (n) => t('{n} damage, and still lost', { n })],
};
const COLUMNS: [SymbolId, Plain][] = [['onKnockOut', 'Knock-outs'], ['damage', 'Damage'], ['see', 'Hits'], ['cards', 'Cards']];

/** Awards and numbers of a finished match. rows: null while a guest still waits for them. */
export function showResults(m: Match, me: number, names: string[], rows: Row[] | null, hud: Hud): void {
  const mine = m.players[me].team, nicks = nicknames(m.players.map((p) => p.cards)).map((n) => t(n));
  // Where they stand on the podium changes with every picture, see renderPodium in src/view/match/view.ts.
  $('podium').replaceChildren(...m.players.map(({ id, team }) => make('div', team === mine ? 'me' : 'foe', '', make('b', id === me ? 'own' : '', names[id]), make('i', '', nicks[id]))));
  $('awards').replaceChildren(...(rows ? awards(rows, m.rules.teams, m.score, m.fight) : []).map((a, i) => {
    const [sign, say] = AWARDS[a.title], n = a.title === 'Sharp Eye' ? percent(Math.round(a.value * 100)) : num(Math.round(a.value)), text = say(n);
    const box = make('div', `award ${m.players[a.id].team === mine ? 'me' : 'foe'}`), top = draw('div', '', symbol(sign));
    box.style.setProperty('--i', String(i));
    // The number is enough, the sentence comes when somebody points at it.
    top.append(make('b', '', n));
    box.title = text;
    box.append(top, make('strong', '', t(a.title)), make('span', a.id === me ? 'own' : '', names[a.id]), make('span', 'hush', text));
    return box;
  }));
  // The winners first, and in each team who knocked out the most.
  const order = m.players.map((p) => p.id).sort((a, b) => m.score[m.players[b].team] - m.score[m.players[a].team] || (rows ? rows[b].outs - rows[a].outs || rows[b].damage - rows[a].damage : 0));
  const titles = make('tr');
  titles.append(make('th'), ...COLUMNS.map(([sign, name]) => { const th = draw('th', '', symbol(sign), make('span', 'hush', t(name))); th.title = t(name); return th; }));
  $('table').replaceChildren(titles, ...order.map((id) => {
    const p = m.players[id], r = rows?.[id], tr = make('tr', `${hud.skin(id) === ME ? 'me' : 'foe'}${id === me ? ' self' : ''}`), who = make('td'), cards = make('td');
    who.append(hud.head(id), make('div', '', '', make('b', id === me ? 'own' : '', names[id]), make('i', '', nicks[id])));
    const minis = miniCards(p);
    cards.style.setProperty('--size', fitting(minis.length, m.players.length > 4 ? 30000 : 55000, 62));
    cards.append(...minis);
    tr.append(who, ...[r ? String(r.outs) : '', r ? String(Math.round(r.damage)) : '', r ? percent(Math.round(hitRate(r) * 100)) : ''].map((t) => make('td', '', t)), cards);
    return tr;
  }));
}
