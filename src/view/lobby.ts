import type { LobbyState, Seat } from '../sim/lobby.ts';
import { TEAM_SIZE } from '../sim/rules.ts';
import { headshot, skinOf } from './draw.ts';
import { $, draw, make } from './hud.ts';
import { symbol } from './symbols.ts';
import type { SymbolId } from './symbols.ts';

/** What the person here wants to change. i: the place in the list of seats. */
export interface LobbyUse {
  switchTeam(i: number): void;
  remove(i: number): void;
  addBot(team: number): void;
  fill(size: number): void;
  shuffle(): void;
}

const SLOW = 150; // ms, below that nobody has a disadvantage

/** A round button with a symbol. name: what it says when somebody points at it. */
function button(id: string, sign: SymbolId, name: string, run: () => void): HTMLElement {
  const b = draw('button', 'round', symbol(sign)) as HTMLButtonElement;
  b.type = 'button';
  b.id = id;
  b.onclick = run;
  b.setAttribute('aria-label', name);
  return b;
}
const delay = ({ kind, ping, stutters }: Seat): string => (stutters ? 'stutters' : kind === 'guest' && ping > SLOW ? `${ping} ms` : '');

let drawn = ''; // what the teeth show now, without the delays
let known: string[] = []; // whose teeth are there already, so that only new ones grow

/** Every team is a mouth and every player a tooth. Your own team is on the left, as in the match. */
export function showTeams(s: LobbyState, host: boolean, use: LobbyUse): void {
  // The delays change all the time. New teeth each time would swallow a click that is just happening.
  const now = JSON.stringify([s.me, s.back, s.joins, s.playing, host, s.seats.map(({ ping: _, stutters: _s, ...rest }) => rest)]);
  if (now === drawn) { s.seats.forEach((seat, i) => { $(`ping-${i}`).textContent = delay(seat); }); return; }
  drawn = now;
  const own = s.seats[s.me]?.team ?? s.back ?? s.joins ?? 0, focused = document.activeElement?.id, duel = s.seats.length === 2;
  // The same order as at the start of the match, so that everybody already wears the hat from the fight.
  const [hosts, rest] = [true, false].map((x) => s.seats.filter((seat) => (seat.team === s.seats[0].team) === x));
  const numbers = Array.from({ length: TEAM_SIZE }, (_, i) => [hosts[i], rest[i]]).flat().filter((x) => x);
  [own, 1 - own].forEach((team, side) => {
    const seats = s.seats.map((seat, i) => ({ seat, i })).filter((x) => x.seat.team === team);
    $(`team${side}`).setAttribute('aria-label', s.me < 0 ? `Team ${side + 1}` : side ? 'Other team' : 'Your team');
    $(`team${side}`).replaceChildren(...seats.map(({ seat, i }) => {
      const { name, kind, ready } = seat, me = i === s.me, waits = kind === 'guest' && !ready && !s.playing, tooth = make('li', kind), title = name;
      tooth.classList.toggle('me', me);
      tooth.classList.toggle('waits', waits);
      tooth.classList.toggle('fresh', !known.includes(name));
      tooth.title = name;
      const who = make('b', title.split(' ').some((word) => word.length > 12) ? 'long longer' : title.length > 8 ? 'long' : '', title), state = make('span', 'state'), ping = make('small', '', delay(seat));
      ping.id = `ping-${i}`;
      if (kind === 'guest' && !s.playing) state.append(...(ready ? [draw('span', '', symbol('tick'))] : [make('span', '', 'zz')]), make('span', 'hush', ready ? 'ready' : 'not ready'));
      if (kind === 'bot') state.append(make('span', 'hush', 'bot'));
      tooth.append(draw('span', '', headshot({ skin: skinOf(!side), hat: duel ? null : numbers.indexOf(seat), bot: kind === 'bot', mood: waits ? 'sleep' : 'ready', look: [side ? -0.7 : 0.7, 0] })), who, state, ping);
      const tools = make('span', 'tools');
      if (host || me) tools.append(button(`swap-${i}`, 'swap', me ? 'Switch team' : `Move ${name} to the other team`, () => use.switchTeam(i)));
      if (host && !me) tools.append(button(`kick-${i}`, 'cross', `Remove ${name}`, () => use.remove(i)));
      tooth.append(tools);
      return tooth;
    }), ...(host && seats.length < TEAM_SIZE ? [((): HTMLElement => { const gap = make('li', 'free'); gap.append(button(`bot-${team}`, 'plus', 'Add a bot', () => use.addBot(team))); return gap; })()] : []));
  });
  known = s.seats.map((x) => x.name);
  if (host && !$('teamTools').childElementCount) {
    $('teamTools').append(...Array.from({ length: TEAM_SIZE }, (_, i) => {
      const b = make('button', '', `${i + 1}v${i + 1}`) as HTMLButtonElement;
      b.type = 'button';
      b.id = `fill-${i + 1}`;
      b.onclick = () => use.fill(i + 1);
      return b;
    }), button('shuffle', 'shuffle', 'Mix the teams', () => use.shuffle()));
  }
  $('teamTools').hidden = !host;
  const sizes = [own, 1 - own].map((t) => s.seats.filter((x) => x.team === t).length);
  for (let n = 1; host && n <= TEAM_SIZE; n++) $(`fill-${n}`).setAttribute('aria-pressed', String(sizes.every((x) => x === n)));
  // The teeth are new, but whoever uses the keyboard is still at the same button.
  if (focused && document.activeElement?.id !== focused) document.getElementById(focused)?.focus();
}
