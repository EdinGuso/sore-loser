import type { LobbyState, Seat } from '../sim/lobby.ts';
import { TEAM_SIZE } from '../sim/rules.ts';
import { language, t } from '../words/words.ts';
import { FOE, headshot, ME, skinOf } from './draw.ts';
import { $, button, draw, make } from './hud.ts';
import { symbol } from './symbols.ts';
import type { SymbolId } from './symbols.ts';
import { arm, hand } from './who.ts';

/** What the person here wants to change. i: the place in the list of seats. */
export interface LobbyUse {
  switchTeam(i: number): void;
  remove(i: number): void;
  addBot(team: number): void;
  fill(size: number): void;
  shuffle(): void;
}

// ---------- Arms and hands, drawn once ----------
const flip = (what: string): string => `<g transform="translate(1536) scale(-1 1)">${what}</g>`;
/** A picture as large as the screen, which stays in the middle. */
const scene = (name: string, what: string): string => `<svg class="scene ${name}" viewBox="0 0 1536 864" aria-hidden="true">${what}</svg>`;
$('lobby').prepend(draw('div', 'wall', scene('', `<path d="M-1500-400H806L704 1040H-1500z" fill="${ME[0]}"/><path d="M806-400H3000V1040H704z" fill="${FOE[0]}"/><path d="M806-400 704 1040h-26L780-400z" fill="${ME[1]}"/><path d="M806-400 704 1040h14L820-400z" fill="${FOE[1]}" opacity=".7"/>`)));
const PULL = 'M738 1100C742 900 744 700 746 598 756 500 756 380 752 262 748 158 560 226 534 100';
$('invitation').insertAdjacentHTML('beforebegin', scene('arms', arm(PULL, ME, 36) + flip(arm(PULL, FOE, 36))));
$('invitation').insertAdjacentHTML('beforeend', scene('hands', hand(530, 84, ME, 0, 0.94) + flip(hand(530, 84, FOE, 0, 0.94))));
const REACH = 'M-900 716H-80C60 700 40 560 134 452';
$('joinForm').insertAdjacentHTML('beforebegin', scene('arms', arm(REACH, FOE, 40) + flip(arm(REACH, FOE, 40))));
$('joinForm').insertAdjacentHTML('beforeend', scene('hands', hand(128, 436, FOE, -14, 1.15) + flip(hand(128, 436, FOE, -14, 1.15))));
const HOLD = 'M-900 800H-80C160 800 250 560 446 400';
$('stub').insertAdjacentHTML('beforebegin', scene('arms', `<g class="one">${arm(HOLD, FOE, 40)}</g><g class="other">${flip(arm(HOLD, FOE, 40))}</g>`));
$('stub').insertAdjacentHTML('afterend', scene('hands', `<g class="one">${hand(450, 376, FOE, -8, 1.15)}</g><g class="other">${flip(hand(450, 376, FOE, -8, 1.15))}</g>`));
$('bench').innerHTML = headshot({ look: [-0.8, -0.6] });

const SLOW = 150; // ms, below that nobody has a disadvantage

/** A round button with a symbol. name: what it says when somebody points at it. */
const tool = (id: string, sign: SymbolId, name: string, run: () => void): HTMLElement => Object.assign(button('round', symbol(sign), run, name), { id });
const delay = ({ kind, ping, stutters }: Seat): string => (stutters ? t('stutters') : kind === 'guest' && ping > SLOW ? `${ping} ms` : '');

let drawn = ''; // what the teeth show now, without the delays
let known: string[] = []; // whose teeth are there already, so that only new ones grow

/** Every team is a mouth and every player a tooth. Your own team is on the left, as in the match. */
export function showTeams(s: LobbyState, host: boolean, use: LobbyUse): void {
  // The delays change all the time. New teeth each time would swallow a click that is just happening.
  const now = JSON.stringify([language(), s.me, s.back, s.joins, s.playing, host, s.seats.map(({ ping: _, stutters: _s, ...rest }) => rest)]);
  if (now === drawn) { s.seats.forEach((seat, i) => { $(`ping-${i}`).textContent = delay(seat); }); return; }
  drawn = now;
  const own = s.seats[s.me]?.team ?? s.back ?? s.joins ?? 0, focused = document.activeElement?.id, duel = s.seats.length === 2;
  // The same order as at the start of the match, so that everybody already wears the hat from the fight.
  const [hosts, rest] = [true, false].map((x) => s.seats.filter((seat) => (seat.team === s.seats[0].team) === x));
  const numbers = Array.from({ length: TEAM_SIZE }, (_, i) => [hosts[i], rest[i]]).flat().filter((x) => x);
  [own, 1 - own].forEach((team, side) => {
    const seats = s.seats.map((seat, i) => ({ seat, i })).filter((x) => x.seat.team === team);
    $(`team${side}`).setAttribute('aria-label', s.me < 0 ? t('Team {n}', { n: side + 1 }) : t(side ? 'Other team' : 'Your team'));
    $(`team${side}`).replaceChildren(...seats.map(({ seat, i }) => {
      const { name, kind, ready } = seat, me = i === s.me, waits = kind === 'guest' && !ready && !s.playing, tooth = make('li', kind);
      tooth.classList.toggle('me', me);
      tooth.classList.toggle('waits', waits);
      tooth.classList.toggle('fresh', !known.includes(name));
      tooth.title = name;
      const who = make('b', name.split(' ').some((word) => word.length > 11) ? 'long longer' : name.length > 8 ? 'long' : '', name), state = make('span', 'state'), ping = make('small', '', delay(seat));
      ping.id = `ping-${i}`;
      // On your own tooth is the pencil instead, see #nameTag.
      if (kind === 'guest' && !s.playing) state.append(...(ready && !me ? [draw('span', '', symbol('tick'))] : []), make('span', 'hush', t(ready ? 'ready' : 'not ready')));
      if (kind === 'bot') state.append(make('span', 'hush', t('bot')));
      state.append(ping);
      const head = headshot({ skin: skinOf(!side), hat: duel ? null : numbers.indexOf(seat), bot: kind === 'bot', mood: waits ? 'sleep' : 'ready', look: [side ? -0.7 : 0.7, 0] });
      tooth.append(draw('span', '', waits ? head.replace('</svg>', '<circle class="bubble" cx="34" cy="68" r="26" fill="#d8f3ff" stroke="#8cc6de" stroke-width="5"/></svg>') : head), who, state);
      const tools = make('span', 'tools');
      if (host || me) tools.append(tool(`swap-${i}`, 'swap', me ? t('Switch team') : t('Move {name} to the other team', { name }), () => use.switchTeam(i)));
      if (host && !me) tools.append(tool(`kick-${i}`, 'cross', t('Remove {name}', { name }), () => use.remove(i)));
      tooth.append(tools);
      return tooth;
    }), ...(host && seats.length < TEAM_SIZE ? [make('li', 'free', '', tool(`bot-${team}`, 'plus', t('Add a bot'), () => use.addBot(team)))] : []));
  });
  known = s.seats.map((x) => x.name);
  // The field for the name lies over the own tooth, and not in it, because that one is new after every change.
  const all = [...$('team0').children], at = all.findIndex((x) => x.classList.contains('me'));
  $('nameTag').style.setProperty('--at', String(at - (all.length - 1) / 2));
  $('lobby').style.setProperty('--name', `${all[at]?.querySelector('b')?.offsetHeight ?? 0}px`); // one line or two
  if (host && $('teamTools').lang !== language()) {
    $('teamTools').lang = language();
    $('teamTools').replaceChildren(...Array.from({ length: TEAM_SIZE }, (_, i) => Object.assign(button('', `${i + 1}v${i + 1}`, () => use.fill(i + 1)), { id: `fill-${i + 1}` })),
      tool('shuffle', 'shuffle', t('Mix the teams'), () => use.shuffle()));
  }
  $('teamTools').hidden = !host;
  const sizes = [own, 1 - own].map((t) => s.seats.filter((x) => x.team === t).length);
  for (let n = 1; host && n <= TEAM_SIZE; n++) $(`fill-${n}`).setAttribute('aria-pressed', String(sizes.every((x) => x === n)));
  // The teeth are new, but whoever uses the keyboard is still at the same button.
  if (focused && document.activeElement?.id !== focused) document.getElementById(focused)?.focus();
}
