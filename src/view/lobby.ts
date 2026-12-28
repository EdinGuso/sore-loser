import type { LobbyState } from '../sim/lobby.ts';
import { TEAM_SIZE } from '../sim/rules.ts';
import { $, make } from './hud.ts';

/** What the person here wants to change. i: the place in the list of seats. */
export interface LobbyUse {
  switchTeam(i: number): void;
  remove(i: number): void;
  addBot(team: number): void;
  fill(size: number): void;
  shuffle(): void;
}

const SWAP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h14l-4-4M20 16H6l4 4" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';

function button(id: string, text: string, className: string, run: () => void): HTMLButtonElement {
  const b = make('button', className, text) as HTMLButtonElement;
  b.type = 'button';
  b.id = id;
  b.onclick = run;
  return b;
}
/** icon: from this file, never from outside. */
function iconButton(id: string, icon: string, name: string, run: () => void): HTMLButtonElement {
  const b = button(id, '', 'icon', run);
  b.innerHTML = icon;
  b.title = name;
  b.setAttribute('aria-label', name);
  return b;
}

let drawn = ''; // what the list of players shows now, without the delays

/** Both teams with their players. Your own team is on the left, as in the match. */
export function showTeams(s: LobbyState, host: boolean, use: LobbyUse): void {
  // The delays change all the time. A new list each time would swallow a click that is just happening.
  const now = JSON.stringify([s.me, s.playing, host, s.seats.map(({ ping: _, ...rest }) => rest)]);
  if (now === drawn) {
    s.seats.forEach(({ kind, ping }, i) => { if (kind === 'guest' && i !== s.me) $(`seat-${i}`).firstChild!.textContent = `${ping} ms`; });
    return;
  }
  drawn = now;
  const own = s.seats[s.me]?.team ?? 0, focused = document.activeElement?.id;
  [own, 1 - own].forEach((team, side) => {
    const seats = s.seats.map((seat, i) => ({ ...seat, i })).filter((x) => x.team === team);
    $(`team${side}`).previousElementSibling!.textContent = s.me < 0 ? `Team ${side + 1}` : side ? 'Other team' : 'Your team';
    $(`team${side}`).replaceChildren(...seats.map(({ i, name, kind, ready, ping }) => {
      const row = make('li', kind), who = make('b', '', name);
      const state = make('small', '', i === s.me ? 'you' : kind === 'guest' ? `${ping} ms` : kind);
      state.id = `seat-${i}`;
      if (kind === 'guest' && !s.playing) state.append(make('span', ready ? 'mark' : '', ready ? 'ready' : 'not ready'));
      who.append(state);
      row.classList.toggle('me', i === s.me);
      row.append(make('i', 'blob'), who);
      if (host || i === s.me) row.append(iconButton(`swap-${i}`, SWAP, i === s.me ? 'Switch team' : `Move ${name} to the other team`, () => use.switchTeam(i)));
      if (host && i !== s.me) row.append(iconButton(`kick-${i}`, CROSS, `Remove ${name}`, () => use.remove(i)));
      return row;
    }), ...Array.from({ length: TEAM_SIZE - seats.length }, (_, k) => {
      const row = make('li', 'free');
      row.append(host && !k ? button(`bot-${team}`, '+ Add a bot', '', () => use.addBot(team)) : make('span', '', 'free'));
      return row;
    }));
  });
  if (host && !$('teamTools').childElementCount) {
    $('teamTools').append(...Array.from({ length: TEAM_SIZE }, (_, i) => button(`fill-${i + 1}`, `${i + 1} v ${i + 1}`, 'small', () => use.fill(i + 1))), button('shuffle', 'Shuffle', 'small', () => use.shuffle()));
  }
  $('teamTools').hidden = !host;
  const sizes = [own, 1 - own].map((t) => s.seats.filter((x) => x.team === t).length);
  for (let n = 1; host && n <= TEAM_SIZE; n++) $(`fill-${n}`).setAttribute('aria-pressed', String(sizes.every((x) => x === n)));
  // The list is new, but whoever uses the keyboard is still at the same button.
  if (focused && document.activeElement?.id !== focused) document.getElementById(focused)?.focus();
}
