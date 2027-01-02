// The lobby, and the way into a game and out of it.
import { codeIn, joinRoom, NO_GAME, openRoom } from './net.ts';
import type { Line } from './net.ts';
import { saveSettings } from './settings.ts';
import type { LobbyEvents, LobbyLink } from '../sim/online/lobby.ts';
import { GuestLobby } from '../sim/online/lobby-guest.ts';
import { HostLobby } from '../sim/online/lobby-host.ts';
import { menuPlay } from '../sim/match/play.ts';
import type { Play } from '../sim/match/play.ts';
import { RangePlay } from '../sim/match/range.ts';
import type { Recorder } from '../sim/match/recording.ts';
import type { Options } from '../sim/rules.ts';
import type { Row } from '../sim/match/tally.ts';
import { showResults } from '../view/menus/end.ts';
import { $, make } from '../view/hud/hud.ts';
import { showTeams } from '../view/menus/lobby.ts';
import { togglePanel } from '../view/menus/look.ts';
import { modeOf } from '../view/menus/modes.ts';
import { changes, hasMore, OptionsPanel, showChanges } from '../view/menus/options/options.ts';
import { ask, stopAsking } from '../view/menus/sure.ts';
import { t } from '../words/words.ts';
import type { Plain } from '../words/words.ts';
import { hud, range, sound, seed, settings } from './setup.ts';
import { input } from './controls.ts';
import { showAddress } from './settings-panel.ts';
import { mode, attract, show, showNumbers, message, resume } from './screens.ts';
import { play, names, canPick, setPlay, rate, rename, showStutters, startTraining } from './loop.ts';

export let rec: Recorder | null = null; // the last match that ran here, for F8. A guest does not run the match
export let lobby: HostLobby | GuestLobby | null = null; // null on the start screen
let line: Line | null = null; // the way to the others
export let link: LobbyLink | null = null; // as guest: the connection to the host
let code = '';
export let rows: Row[] | null = null; // what everybody did, for the end screen
/** Puts a new match on screen. */
function begin(p: Play): void {
  setPlay(p);
  if (!range.play) rec = p.recorder; // F8 still saves the match before a visit to the range
  rows = null;
  waited = false;
  input.clear();
  sound.unlock();
  if (lobby?.online) settings.knowsAddress = true;
  saveSettings(settings);
  show('play');
  if (!canPick()) input.lock();
}
/** Leaves the game and everybody in it. */
function leave(): void {
  line?.close();
  line = link = lobby = null;
  code = '';
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  input.release();
  if (!attract()) setPlay(menuPlay(seed));
}
export function toMenu(): void { leave(); show('menu'); }
/** Whether a friend is in the game of the host who sits here. */
const hasFriends = (): boolean => lobby?.role === 'host' && lobby.hasGuests;
/** For the buttons that take the host out of the game, and with them everybody else. */
function out(): void { if (hasFriends()) ask(t('Close the game for everybody?'), t('CLOSE IT'), toMenu); else toMenu(); }
const events: LobbyEvents = {
  changed: () => {
    if (!hasFriends()) stopAsking();
    showStutters();
    if (mode === 'lobby') showLobby(); else if (mode === 'message' && lobby?.role === 'guest' && lobby.state) show('lobby');
  },
  start: begin,
  stopped: () => { setPlay(menuPlay(seed)); input.release(); show('lobby'); if (lobby?.role === 'guest') hud.toast(t('The host has ended the match')); },
  left: (name) => {
    const inMatch = lobby?.play && mode !== 'end' && !attract();
    hud.toast(inMatch ? t('{name} has left. A bot plays on.', { name }) : t('{name} has left', { name }));
    if (inMatch) rename();
  },
  back: (back, fresh) => {
    const many = back.length + fresh.length > 2; // so many names would not fit
    const list = (who: string[]): string => (who.length < 2 ? who[0] : many ? t('{n} friends', { n: who.length }) : t('{a} and {b}', { a: who[0], b: who[1] }));
    const say = (who: string[], one: '{who} is back' | '{who} plays now', more: '{who} are back' | '{who} play now'): string[] => (who.length ? [t(who.length > 1 ? more : one, { who: list(who) })] : []);
    hud.toast([...say(back, '{who} is back', '{who} are back'), ...say(fresh, '{who} plays now', '{who} play now')].join('. '));
    rename();
  },
  rows: (r) => { rows = r; if (mode === 'end') showResults(play.match, play.me, names, rows, hud); },
};
export const options = new OptionsPanel($('options'), $('presets'), (o) => {
  if (lobby?.role !== 'host') return;
  lobby.setOptions(o);
  settings.options = lobby.options;
  saveSettings(settings);
});
export function showOptions(on: boolean): void {
  togglePanel(null); // it would lie over the options
  options.closeChoices();
  $('options').hidden = !on;
  for (const e of $('lobby').children) (e as HTMLElement).inert = on && e.id !== 'options';
  if (on) $('options').querySelector<HTMLElement>('.mouth')!.focus(); else $('openOptions').focus();
}
/** Runs something on the lobby of the host. Guests can only switch their own team. */
const asHost = (run: (l: HostLobby) => void): void => {
  if (lobby?.role !== 'host') return;
  run(lobby);
  if (!lobby.online) { const { sizes, state } = lobby, own = state.seats[0].team; settings.sizes = [sizes[own], sizes[1 - own]]; saveSettings(settings); }
};
/** A code as people read it. */
const spaced = (c: string): string => `${c.slice(0, 3)} ${c.slice(3)}`.toUpperCase();
let waited = false; // whether this guest was waiting for the match when the list was drawn last
let lastOptions: Options | null = null; // null until a guest has seen them for the first time

export function showLobby(): void {
  const s = lobby?.state;
  if (!lobby || !s) return;
  // New teeth would swallow a click that is just happening on one, for example the click that ends typing a name.
  if (document.querySelector('.jaw button:active')) { addEventListener('mouseup', () => setTimeout(events.changed), { once: true }); return; }
  const host = lobby.role === 'host', { online } = lobby, waits = s.me < 0, me = s.seats[s.me], team = s.back ?? s.joins ?? 0;
  $('lobby').classList.toggle('guest', !host);
  $('codeBox').hidden = !online;
  $('invite').hidden = online;
  $('roomCode').textContent = code ? spaced(code) : '... ...';
  $<HTMLButtonElement>('copy').disabled = !code;
  $<HTMLInputElement>('link').value = code ? `${location.origin}${location.pathname}#join=${code}` : '';
  showTeams(s, host, {
    switchTeam: (i) => { if (lobby?.role === 'guest') lobby.switchTeam(); else asHost((l) => { if (!l.switchTeam(i)) hud.toast(t('The other team is full')); }); },
    remove: (i) => asHost((l) => l.remove(i)),
    addBot: (team) => asHost((l) => l.addBot(team)),
    fill: (n) => asHost((l) => l.fill(n)),
    shuffle: () => asHost((l) => l.shuffle()),
  });
  options.update(s.options, host, Math.max(1, ...[0, 1].map((t) => s.seats.filter((x) => x.team === t).length)));
  if (!host) showChanges($('changed'), s.options);
  $('openOptions').classList.toggle('new', host && hasMore(s.options));
  const guests = s.seats.filter((x) => x.kind === 'guest'), asleep = guests.filter((x) => !x.ready), empty = [0, 1].some((t) => !s.seats.some((x) => x.team === t));
  if (online) showAddress($('lobbyNote'));
  $('lobbyNote').hidden = !online;
  const alone = Number(waits && s.back === null && s.joins === null); // then the only name would be your own
  $('queue').textContent = s.waiting.length > alone ? t('Waiting for the next match: {names}', { names: s.waiting.join(', ') }) : '';
  // Who waits sits on the bench and sees how the match stands.
  $('lobby').classList.toggle('waiting', waits);
  $('bench').hidden = $('stands').hidden = !waits;
  if (waits) {
    const [own, other] = [s.score[team], s.score[1 - team]];
    $('stands').textContent = `${own} : ${other}`;
    $('stands').ariaLabel = t('It stands {own} : {other}', { own, other });
  }
  $('leave').setAttribute('aria-label', t(online ? 'Leave' : 'Back to start'));
  $('ready').hidden = host || waits;
  $('go').hidden = !host;
  $('ready').setAttribute('aria-pressed', String(!!me?.ready));
  $<HTMLButtonElement>('go').disabled = empty;
  const chosen = modeOf(s.options), about = chosen ? t(chosen.text) : '';
  $('lobbyText').textContent = waits ? t(s.back !== null ? 'You play again in the next fight.' : s.joins !== null ? 'You play in the next fight.' : 'You play in the next match.')
    : empty ? t('Each team needs somebody.')
    : !online ? about : !guests.length ? t('Send friends the code. Keep this page open.')
    : !host && !me!.ready ? t('You are still asleep')
    : asleep.length ? (asleep.length > 1 ? t('{n} are still asleep', { n: asleep.length }) : t('{name} is still asleep', { name: asleep[0].name }))
    : host ? `${t('Everybody is ready')}\n${about}` : t('Waiting for {name}', { name: s.seats.find((x) => x.kind === 'host')?.name ?? t('The host') });
  if (waited && !waits && !s.playing) hud.toast(t('The match is over'));
  waited = waits;
  const changed = lastOptions ? changes(lastOptions, s.options) : [];
  const other = lastOptions && chosen !== modeOf(lastOptions);
  if (!host && changed.length) hud.toast(t('The host changed: {what}', { what: chosen && other ? t(chosen.name) : changed.join(', ') }));
  lastOptions = s.options;
}

/** Everybody starts alone with bots. Only an invitation needs the internet. */
function openLobby(): void {
  sound.unlock();
  leave();
  lastOptions = settings.options;
  lobby = new HostLobby(settings.name, settings.options, settings.sizes, false, seed, events);
  show('lobby');
}
/** Lets friends into the lobby that is open. Teams and options stay as they are. */
function invite(): void {
  const l = lobby;
  if (l?.role !== 'host' || l.online) return;
  l.online = true;
  line = openRoom({
    code: (c) => { if (lobby !== l) return; code = c; showLobby(); },
    failed: (reason) => {
      if (lobby !== l) return;
      l.online = false;
      line = null;
      hud.toast(t('Inviting did not work. {reason}', { reason: t(reason) }));
      if (mode === 'lobby') showLobby();
    },
    message: (m, from) => { if (lobby === l) l.receive(m, from); },
    left: (from) => { if (lobby === l) l.left(from); },
  });
  showLobby();
  $('copy').focus();
}
/** Anger Management. The click that calls this catches the mouse. */
function toRange(training: boolean): void {
  leave();
  // Nothing of the match before stays, wherever it was left.
  $('hud').classList.remove('touring');
  hud.banner(null);
  hud.heat = 0;
  settings.hasChosen = true;
  begin(new RangePlay(seed()));
  if (training) startTraining();
}
export const JOINED = 'sore-loser-game'; // the last game this tab was in, and this browser
export function join(c: string): void {
  leave();
  code = c;
  $<HTMLInputElement>('code').value = c; // for whoever loses the connection
  // Whoever reloads the page comes back to the same game.
  try { sessionStorage.setItem(JOINED, c); } catch { /* then the page asks again */ }
  history.replaceState(null, '', `${location.pathname}${location.search}#join=${c}`);
  lastOptions = null;
  waited = false;
  [...$('stub').children].forEach((half, i) => { half.textContent = spaced(c).split(' ')[i]; });
  message('Looking for the game...', '');
  const mine: Line = line = joinRoom(c, {
    open: (to) => {
      link = to;
      const l = lobby = new GuestLobby(to, events);
      l.hello(settings.name, token(), document.hidden, browserToken());
    },
    message: (m) => { if (line === mine && lobby?.role === 'guest') lobby.receive(m); },
    closed: (reason, again) => {
      if (line !== mine) return;
      toMenu();
      if (reason === NO_GAME) { show('join'); showLetters(reason); } else message('Not connected', reason, again ? c : '');
    },
  });
}
/** The same for this tab and this game until the tab is closed. It tells the host who is back, and whom to send away for good. Another host must not learn it. */
function token(): string {
  try {
    const key = `sore-loser-tab-${code}`, old = sessionStorage.getItem(key) ?? crypto.randomUUID();
    sessionStorage.setItem(key, old);
    return old;
  } catch { return ''; }
}
/** The same for every tab of this browser, for whoever comes back in another one. Only of the last game, so that nothing piles up. */
function browserToken(): string {
  try {
    const [game, old] = (localStorage.getItem(JOINED) ?? '').split(' '), mine = game === code && old ? old : crypto.randomUUID();
    localStorage.setItem(JOINED, `${code} ${mine}`);
    return mine;
  } catch { return ''; }
}
/** The letters of the code are teeth. The field itself is there, but cannot be seen. wrong: why this code does not work. */
export function showLetters(wrong: Plain | '' = ''): void {
  const field = $<HTMLInputElement>('code'), whole = codeIn(field.value), letters = [...(whole ?? field.value.replace(/[^a-z0-9]/gi, ''))].slice(0, 6);
  if (whole && field.value.length > 7) field.value = whole; // somebody has pasted the whole link
  const teeth = $('letters').children, n = letters.length;
  while (teeth.length < 6) $('letters').append(document.createElement('i'));
  [...teeth].forEach((t, i) => { t.textContent = letters[i]?.toUpperCase() ?? ''; t.className = i < n ? '' : i === n ? 'gap next' : 'gap'; });
  $('join').classList.toggle('full', n === 6 && (!wrong || !!whole)); // the right code can be tried again
  $('join').classList.toggle('wrong', !!wrong);
  $('code').ariaInvalid = String(!!wrong);
  $('joinNote').textContent = wrong && t(wrong);
}
const backToLobby = (): void => { setPlay(menuPlay(seed)); show('lobby'); };
export const invited = (): string | null => (location.hash.startsWith('#join=') ? codeIn(location.hash) : null);

export function startLobby(): void {
  $('openOptions').onclick = () => showOptions(true);
  $('options').addEventListener('close', () => showOptions(false));
  $('play').onclick = openLobby;
  $('toRange').onclick = () => {
    if (settings.hasChosen) toRange(false);
    else ask(t('New here?'), t('JUST SHOOT'), () => toRange(false), { words: [t('TRAINING'), make('small', '', t('about 1 minute'))], run: () => toRange(true) });
  };
  range.onDone = () => { settings.notNew = true; saveSettings(settings); };
  $('invite').onclick = invite;
  $('toJoin').onclick = () => show('join');
  $('joinBack').onclick = toMenu;
  $('code').oninput = () => showLetters();
  $('joinForm').addEventListener('submit', (e) => {
    e.preventDefault();
    sound.unlock();
    const c = codeIn($<HTMLInputElement>('code').value);
    if (c) { settings.knowsAddress = true; saveSettings(settings); join(c); } /* the note is on this page */ else showLetters('That is not a code. A code never has A, E, I, O, U, L, 0 or 1');
  });
  $('messageBack').onclick = toMenu;
  $('leave').onclick = out;
  $('ready').onclick = () => { sound.unlock(); if (lobby?.role === 'guest') lobby.ready(!lobby.state?.seats[lobby.state.me]?.ready); };
  $('go').onclick = () => asHost((l) => { l.start(); });
  $('copy').onclick = async () => {
    const f = $<HTMLInputElement>('link');
    try { await navigator.clipboard.writeText(f.value); hud.toast(t('Link copied. Send it to your friends')); } catch { f.hidden = false; f.select(); hud.toast(t('Press Ctrl+C to copy')); }
  };
  $('resume').onclick = resume;
  $('quit').onclick = out;
  $('toLobby').onclick = () => {
    const stop = (): void => asHost((l) => l.stop());
    if (hasFriends()) ask(t('End the match for everybody?'), t('END IT'), stop); else stop();
  };
  $('endTraining').onclick = () => { range.play?.endTraining(); resume(); };
  $('numbers').onclick = () => showNumbers(!!$('tableBox').hidden);
  $('toMenu').onclick = out;
  $('endLobby').onclick = backToLobby;
  $('rematch').onkeydown = (e) => { if (e.repeat) e.preventDefault(); }; // a key held since the fight presses nothing
  $('rematch').onclick = () => {
    if (!lobby?.online) { asHost((l) => { l.start(); }); return; }
    // Everybody meets in the lobby again, with the same teams.
    if (lobby.role === 'guest') lobby.ready(true);
    backToLobby();
  };
  document.addEventListener('visibilitychange', () => {
    lobby?.away(document.hidden);
    sound.background(document.hidden);
    rate.from(performance.now());
  });
  addEventListener('pagehide', () => line?.close());
  addEventListener('hashchange', () => { if (invited()) location.reload(); });
  // Keeps the delays in the list fresh.
  setInterval(() => { if (lobby?.role === 'host' && lobby.online && !document.hidden) lobby.changed(); }, 2000);
}
