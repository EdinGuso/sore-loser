import { Input } from './app/input.ts';
import { codeIn, joinRoom, NO_GAME, openRoom } from './app/net.ts';
import type { Line } from './app/net.ts';
import { loadSettings, saveSettings } from './app/settings.ts';
import { Bot } from './sim/bots/bot.ts';
import { CARDS } from './sim/cards/cards.ts';
import { DT, ROUND } from './sim/config.ts';
import { cleanName, VERSION } from './sim/online/lobby.ts';
import { GuestLobby } from './sim/online/lobby-guest.ts';
import { HostLobby } from './sim/online/lobby-host.ts';
import type { LobbyEvents, LobbyLink } from './sim/online/lobby.ts';
import type { Cmd, GameEvent, Match } from './sim/match/match.ts';
import { menuPlay } from './sim/match/play.ts';
import type { Play } from './sim/match/play.ts';
import { RangePlay } from './sim/match/range.ts';
import type { Recorder } from './sim/match/recording.ts';
import { cleanOptions, FUN } from './sim/rules.ts';
import type { Options } from './sim/rules.ts';
import type { Row } from './sim/match/tally.ts';
import { Sound } from './sound/audio.ts';
import { bigEyes, FOE, ME, shutEyes } from './view/draw.ts';
import { showResults } from './view/menus/end.ts';
import { announce, showEvent, surround } from './view/match/events.ts';
import { heatOf } from './view/match/heat.ts';
import { $, button, draw, Hud, make } from './view/hud/hud.ts';
import type { Banner } from './view/hud/hud.ts';
import { countIntro, showIntro } from './view/hud/intro.ts';
import { showTeams } from './view/menus/lobby.ts';
import { openPanel, startLooking, togglePanel } from './view/menus/look.ts';
import { modeOf } from './view/menus/modes.ts';
import { changes, hasMore, OptionsPanel, showChanges } from './view/menus/options/options.ts';
import { DONE, scribble } from './view/menus/pause.ts';
import { PickScreen } from './view/cards/pick.ts';
import { RangeScreen } from './view/cards/range.ts';
import { ask, stopAsking } from './view/menus/sure.ts';
import { symbol } from './view/symbols.ts';
import type { SymbolId } from './view/symbols.ts';
import { COLORS, View } from './view/match/view.ts';
import { who } from './view/menus/who.ts';
import { writePage } from './words/page.ts';
import { arenaName, LANGUAGES, speak, t, TURKISH } from './words/words.ts';
import type { Language, Plain } from './words/words.ts';

type Mode = 'menu' | 'join' | 'message' | 'lobby' | 'play' | 'paused' | 'end';

const view = new View($<HTMLCanvasElement>('view'));
const hud = new Hud();
const pick = new PickScreen(hud);
const range = new RangeScreen(); // the shooting range
const sound = new Sound();
const seed = (): number => (Math.random() * 2 ** 32) >>> 0;
const settings = loadSettings();

// Development only: "?auto" lets a bot play for you in a match too, for hands-free testing. "?teams=4" starts matches
// with 4 players on each side, "?teams=2-3" with you and a bot against three. "?rounds=2" and "?fights=1" set those,
// "?intro=0" how many seconds the arena is shown before a fight.
const dev = new URLSearchParams(import.meta.env.DEV ? location.search : '');
const auto = dev.has('auto');
if (dev.has('intro')) ROUND.intro = Number(dev.get('intro'));
if (dev.has('teams')) { const [a, b = a] = dev.get('teams')!.split('-').map(Number); settings.sizes = [a, b]; }
settings.options = cleanOptions({ ...settings.options, rounds: dev.get('rounds') ?? settings.options.rounds, fights: dev.get('fights') ?? settings.options.fights });

let mode: Mode = 'menu';
let play: Play = menuPlay(seed);
let rec: Recorder | null = null; // the last match that ran here, for F8. A guest does not run the match
let lobby: HostLobby | GuestLobby | null = null; // null on the start screen
let line: Line | null = null; // the way to the others
let link: LobbyLink | null = null; // as guest: the connection to the host
let code = '';
let names: string[] = [];
let rows: Row[] | null = null; // what everybody did, for the end screen
let bot = new Bot(seed()); // plays for you behind the menu

/** While cards are on screen, the mouse belongs to them. */
const picking = (): boolean => play.match.phase === 'pick' || play.match.phase === 'reveal';
const attract = (): boolean => mode === 'menu' || mode === 'join' || mode === 'lobby' || mode === 'message';
const duel = (): boolean => play.match.players.length === 2;
/** Whether the player who sits here still has a card to choose. */
const canPick = (): boolean => play.match.phase === 'pick' && play.match.picks.some((p) => p.id === play.me && p.chosen === null);
/** Whether pointing at something helps: at the own cards, and at a board with so many that they have no words. A guest waits for the host after choosing. */
const pointing = (): boolean => picking() && (play.match.picks.length > 4 || (canPick() && !pick.chosen));
const onEvent = (e: GameEvent): void => { if (!range.hides(e)) showEvent(e, play.match, { view, hud, sound }, attract(), names); if (range.play) range.show(e, (p) => view.onScreen(p)); };

// ---------- Input ----------
const input = new Input($<HTMLCanvasElement>('view'), {
  playing: () => mode === 'play' && !picking() && !range.open,
  look: (dx, dy) => {
    if (play.match.phase === 'intro') return;
    view.lens.yaw -= dx;
    view.lens.pitch = Math.max(-1.45, Math.min(1.45, view.lens.pitch - dy));
  },
  watch: (by) => {
    if (view.watch === play.me) return false;
    view.watchNext(play.match, by);
    return true;
  },
  key: (key, e) => {
    if (key === 'F8' && !e.repeat) { e.preventDefault(); void saveRecording(); return true; }
    if (key === 'KeyM' && !e.repeat) { settings.muted = !settings.muted; applySettings(); hud.toast(t(settings.muted ? 'Sound off' : 'Sound on')); return true; }
    if (key === 'KeyF' && !e.repeat) { $('fps').hidden = !$('fps').hidden; return true; }
    if (key === 'Escape' && goBack()) return true;
    if (mode !== 'play') return false;
    if (key === 'Tab' && range.play) { e.preventDefault(); if (!e.repeat) openShelf(!range.open); return true; }
    if (range.open && range.go(key)) { e.preventDefault(); return true; }
    // Not to the next button of the page: that is none, so the focus would leave the window, and the match would pause.
    if (key === 'Tab' && picking()) { e.preventDefault(); pick.next(e.shiftKey ? -1 : 1); return true; }
    if (play.match.phase === 'pick') {
      // By the place of the key: on French keyboards the digits need Shift. The number block has other signs without Num Lock.
      const i = ['1', '2', '3'].indexOf(key.startsWith('Digit') ? key.slice(5) : e.key);
      if (i >= 0) choose(i);
      if (key !== 'Escape') return true;
    }
    if (key === 'Escape' && !input.locked) { pause(); return true; }
    if (key === 'KeyV' && !e.repeat) { setCamera(!settings.firstPerson); hud.toast(settings.firstPerson ? 'FPS' : 'TPS'); return true; }
    return false;
  },
  released: () => { if (mode === 'play' && !(lobby?.online && document.hidden) && !picking() && !range.open && play.match.phase !== 'matchOver') pause(); },
  free: () => mode !== 'play' || pointing() || range.open,
});
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => sound.unlock(), { once: true }); // music on the start screen
addEventListener('blur', () => { if (lobby?.online) input.clear(); else if (mode === 'play') pause(); });

/** Escape closes what is open, one thing after the other. False when there is nothing to close. */
function goBack(): boolean {
  if (stopAsking()) return true;
  if (openPanel()) togglePanel(null);
  else if (mode === 'lobby' && !$('options').hidden) { if (!options.closeChoices()) showOptions(false); }
  else if (mode === 'end' && !$('tableBox').hidden) showNumbers(false);
  else if (mode === 'paused') resume();
  else if (range.open) openShelf(false);
  else if (mode === 'message' || mode === 'join') toMenu();
  else return false;
  return true;
}

/** The drawer with all cards of the shooting range. While it is open, the mouse belongs to the cards. */
function openShelf(on: boolean): void {
  range.toggle(on);
  input.clear();
  if (on) input.release(); else input.lock();
}
$('view').addEventListener('click', () => { if (range.open) openShelf(false); });

/** What the player who sits here does in the next step. */
const command = (m: Match): Cmd => (attract() || (mode === 'play' && auto) ? bot.think(m, play.me) : mode === 'play' && !range.open ? input.command(view.lens.yaw, view.aimPoint(m)) : input.rest());

/** Saves the match as a file that replays it exactly, for bug reports. It holds no names or addresses. */
async function saveRecording(): Promise<void> {
  if (range.play) { hud.toast(t('Anger Management is not recorded')); return; }
  if (!rec) { hud.toast(t(lobby?.role === 'guest' ? 'Only the host can save a recording' : 'Nothing to save yet, start a match first')); return; }
  const r = rec.save();
  const zip = new Blob([JSON.stringify(r)]).stream().pipeThrough(new CompressionStream('gzip'));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(await new Response(zip).blob());
  a.download = `sore-loser-${r.date.slice(0, 19).replaceAll(':', '-')}.json.gz`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  hud.toast(t('Recording saved in your downloads'));
}

// ---------- Personal settings ----------
/** Volume and mouse are in the pause too. */
const SLIDERS = [...document.querySelectorAll<HTMLInputElement>('[data-of]')].map((e) => ({ e, of: e.dataset.of as 'volume' | 'effects' | 'music' | 'mouse' | 'crosshair' }));
const CAMERAS = document.querySelectorAll<HTMLElement>('[data-camera]');
function applySettings(): void {
  const { calm, muted, firstPerson, volume, effects, music, mouse, crosshair, name } = settings;
  view.lens.firstPerson = firstPerson;
  view.world.calm = view.fx.calm = hud.calm = calm;
  hud.hasBlocked = settings.hasBlocked;
  document.body.classList.toggle('calm', calm);
  sound.set(muted, volume / 100, effects / 100, music / 100, calm);
  input.speed = mouse / 100;
  document.body.style.setProperty('--crosshair', String(crosshair / 100));
  $<HTMLInputElement>('name').value = $<HTMLInputElement>('myName').value = $('bandName').textContent = name;
  showPencil();
  $<HTMLInputElement>('calm').checked = calm;
  for (const id of ['soundButton', 'muteButton', 'pauseMute']) { $(id).innerHTML = symbol(muted ? 'mute' : 'sound'); $(id).setAttribute('aria-label', t(muted ? 'Sound is off' : 'Sound is on')); }
  for (const { e, of } of SLIDERS) { e.value = String(settings[of]); showSlider(e); }
  for (const b of CAMERAS) b.setAttribute('aria-pressed', String((b.dataset.camera === 'fps') === firstPerson));
  saveSettings(settings);
}
/** Behind the name on the headband, which is only as long as the browser draws it. */
function showPencil(): void {
  if ($('menu').hidden) return;
  const line = document.querySelector<SVGPathElement>('#bandLine')!, end = line.getTotalLength() / 2 + $<HTMLElement & SVGTextElement>('bandText').getComputedTextLength() / 2, a = line.getPointAtLength(end + 34), b = line.getPointAtLength(end + 44);
  Object.assign($('pencil').style, { left: `${a.x}px`, top: `${a.y - 17}px`, rotate: `${Math.atan2(b.y - a.y, b.x - a.x)}rad` });
}
void document.fonts.ready.then(showPencil);
/** How much of the line of a slider is orange. */
const showSlider = (e: HTMLInputElement): void => e.style.setProperty('--v', `${(100 * (Number(e.value) - Number(e.min))) / (Number(e.max) - Number(e.min))}%`);
const setCamera = (firstPerson: boolean): void => { settings.firstPerson = firstPerson; applySettings(); };
const toggleCalm = (): void => { settings.calm = !settings.calm; applySettings(); $('flashNote').hidden = $('joinFlash').hidden = true; hud.toast(t(settings.calm ? 'Calm effects on' : 'Calm effects off')); };
const toggleSound = (): void => { settings.muted = !settings.muted; applySettings(); sound.unlock(); sound.tick(); };
/** Everything on the screen says it in the other language at once, also behind the pause. Only a toast stays as it is until it goes away. */
function setLanguage(to: Language): void {
  settings.language = to;
  speak(to);
  writePage();
  applySettings();
  showLanguage();
  options.build();
  if (mode === 'lobby') showLobby();
  if (mode !== 'paused') return;
  showPause(); // in Anger Management nothing below does it
  rename();
  range.setup(range.play);
  updatePhase(true);
}
function showLanguage(): void {
  $('languages').replaceChildren(...(Object.keys(LANGUAGES) as Language[]).map((l) => {
    const e = button('', LANGUAGES[l], () => { setLanguage(l); $('languages').querySelector<HTMLElement>('[aria-pressed=true]')!.focus(); });
    e.lang = l;
    e.setAttribute('aria-pressed', String(l === settings.language));
    return e;
  }));
}
$('calm').oninput = toggleCalm;
for (const b of CAMERAS) b.onclick = () => setCamera(b.dataset.camera === 'fps');
// Only the browser knows whether the page fills the screen, and Escape ends it. When that was the Escape for a pause, GO ON brings it back,
// and the switch stays on until then.
let pausedAt = 0, fullAgain = false;
const showFull = (): void => { $<HTMLInputElement>('full').checked = fullAgain || !!document.fullscreenElement; };
const fillScreen = (on: boolean): void => { void (on ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(showFull); };
$('fullRow').hidden = !document.fullscreenEnabled;
$('full').oninput = () => { fullAgain = false; fillScreen($<HTMLInputElement>('full').checked); };
document.addEventListener('fullscreenchange', () => {
  fullAgain = !document.fullscreenElement && ((mode === 'play' && !picking() && !range.open) || (mode === 'paused' && performance.now() - pausedAt < 500));
  showFull();
});
$('soundButton').onclick = $('muteButton').onclick = $('pauseMute').onclick = toggleSound;
for (const { e, of } of SLIDERS) e.oninput = () => {
  settings[of] = Number(e.value);
  if (of === 'volume') settings.muted = false;
  applySettings();
  if (of === 'volume' || of === 'effects') { sound.unlock(); sound.tick(); }
};
// On the start screen, and in the lobby for whoever came by a link.
for (const id of ['name', 'myName']) {
  $(id).onchange = () => { settings.name = cleanName($<HTMLInputElement>(id).value) || settings.name; applySettings(); lobby?.rename(settings.name); };
  $(id).onfocus = () => $<HTMLInputElement>(id).select(); // typing replaces the old name
  // The host can press GO in the middle of typing. Not at every letter, or the host ends the connection because of too many messages.
  let later = 0;
  $(id).oninput = () => { later ||= window.setTimeout(() => { later = 0; lobby?.rename(cleanName($<HTMLInputElement>(id).value) || settings.name); }, 400); };
  $(id).onkeydown = (e) => {
    if (e.key === 'Escape') { $<HTMLInputElement>(id).value = settings.name; lobby?.rename(settings.name); e.stopPropagation(); }
    if (e.key === 'Escape' || e.key === 'Enter') $(id).blur();
  };
}
for (const b of document.querySelectorAll<HTMLElement>('[data-panel]')) b.onclick = () => togglePanel(b.dataset.panel!, b);
/** In words until somebody has read it once, then a symbol. Guests are connected only to the host. */
function showAddress(box: HTMLElement): void {
  const see = t(lobby?.role === 'host' ? 'The others can see your internet address' : 'The host can see your internet address'), text = t('You connect directly. {see}, so play with people you know.', { see }), key = see + settings.knowsAddress;
  if (box.dataset.key === key) return; // the lobby is drawn again and again, and somebody may be about to click
  box.dataset.key = key;
  if (!settings.knowsAddress) { box.textContent = text; return; }
  box.replaceChildren(button('round', symbol('see'), () => hud.toast(text), see));
}

// ---------- Screens ----------
/** What a click hits. Words beside a field belong to the field. */
const hitBy = (e: Event): HTMLElement => { const at = e.target as HTMLElement; return at.closest('label')?.control ?? at.closest('button') ?? at; };
/** The own cards in Anger Management are drawn anew after every click. */
const sameButton = (a: HTMLElement, b: HTMLElement): boolean => a === b || (!!b.dataset.card && a.dataset.card === b.dataset.card);
let pressed = document.body, before = pressed; // what the last two presses of the mouse or a finger hit
let counted = 0; // when a click last counted, in milliseconds
addEventListener('pointerdown', (e) => { before = pressed; pressed = hitBy(e); }, true);
// The second click of a double click hits whatever the first one has brought to this place. It counts only on the same button. Keys and screen readers click with detail 0 or 1.
addEventListener('click', (e) => {
  // Whoever goes on clicking gets through after half a second, although the browser still counts on.
  if (e.detail < 2 || sameButton(before, hitBy(e)) || e.timeStamp - counted > 500) { counted = e.timeStamp; return; }
  pressed = before; // a fast third click is no better
  e.preventDefault();
  e.stopPropagation();
}, true);
function show(m: Mode): void {
  mode = m;
  document.body.dataset.mode = m;
  for (const id of ['menu', 'join', 'message', 'lobby', 'end'] as const) $(id).hidden = m !== id;
  $('pause').hidden = m !== 'paused';
  $('hud').hidden = m !== 'play' && m !== 'paused';
  if (openPanel()) togglePanel(null);
  stopAsking();
  if (m !== 'play' && m !== 'paused') { fullAgain = false; showFull(); }
  if (m !== 'lobby' && !$('options').hidden) showOptions(false);
  if (m === 'menu') showPencil();
  if (m === 'join') { $('joinFlash').hidden = settings.flashSeen; showAddress(document.querySelector('.address')!); showLetters(); $('code').focus(); $<HTMLInputElement>('code').select(); } // an old code goes with the first letter
  if (!settings.flashSeen && (m === 'menu' || m === 'join')) { settings.flashSeen = true; saveSettings(settings); }
  if (m === 'lobby') showLobby();
  if (m === 'paused') { pausedAt = performance.now(); showPause(); }
  if (m === 'end') {
    $('endLobby').hidden = !!lobby?.online;
    $('toMenu').setAttribute('aria-label', t(lobby?.online ? 'Leave the game' : 'Back to start'));
    showNumbers(false);
  }
  // So that the keyboard works right away.
  if (m === 'lobby' && lobby?.role === 'host') $('go').focus();
  if (m === 'paused') $('resume').focus();
  if (m === 'end') {
    // Who still jumps or clicks from the fight would leave this screen before seeing it.
    const again = $<HTMLButtonElement>('rematch');
    again.disabled = true;
    setTimeout(() => { again.disabled = false; if (mode === 'end' && document.activeElement === document.body) again.focus(); }, 1000);
  }
}
function showPause(): void {
  const online = !!lobby?.online;
  $('pause').classList.toggle('online', online);
  const { arena, fun } = play.match, chosen = modeOf(lobbyOptions())?.name;
  $('pauseInfo').replaceChildren(...(range.play ? [] : [
    draw('span', '', who(chosen ?? 'own')), make('span', 'hush', t(chosen ?? 'Own rules')),
    make('div', '', '', make('b', '', arenaName(arena.name)), ...(fun ? [make('small', '', t(FUN[fun].name))] : []), ...(online ? [make('small', '', t('The match goes on.'))] : [])),
  ]));
  $('toLobby').hidden = lobby?.role !== 'host';
  $('toLobby').title = t(online ? 'End the match for everybody' : 'Teams and options');
  $('quit').title = t(online ? 'Leave the game' : 'Back to start');
}
/** All numbers of the match, on the end screen. */
function showNumbers(on: boolean): void { $('tableBox').hidden = !on; $('numbers').setAttribute('aria-expanded', String(on)); }
const lobbyOptions = (): Options => (lobby?.role === 'guest' ? lobby.state?.options : lobby?.options) ?? {};
/** again: the code of a game that another try can lead to. */
function message(title: Plain, text: Plain | '', again = ''): void {
  $('messageTitle').textContent = t(title);
  $('messageText').textContent = text && t(text);
  $('message').classList.toggle('torn', !!text);
  $('joinAgain').hidden = !again;
  $('joinAgain').onclick = () => join(again);
  show('message');
  $(again ? 'joinAgain' : 'messageBack').focus();
}

function setPlay(p: Play): void {
  play = p;
  rename();
  range.setup(p instanceof RangePlay ? p : null);
  view.setup(p.match, p.me, range.play ? true : undefined);
  bot = new Bot(seed());
  lastScene = '';
  drawn = false;
  $('pick').hidden = true;
  showIntro(null);
}
/** Takes over the names of the match, at its start and when a bot plays on for somebody. */
function rename(): void {
  names = play.match.players.map(({ id }) => lobby?.names[id] ?? '');
  const people = lobby?.state?.seats.filter((s) => s.kind !== 'bot').map((s) => s.name) ?? [];
  hud.setup(play.match, play.me, names, names.map((name, id) => id !== play.me && !people.includes(name)));
  view.tags.setup(play.match, play.me, names);
  pick.rename(names);
  showStutters();
}
/** The sign at whose connection stutters. */
function showStutters(): void {
  const bad = names.flatMap((n, id) => (lobby?.state?.seats.some((s) => s.stutters && s.name === n) ? [id] : []));
  hud.setStutters(bad);
  view.tags.setStutters(bad);
}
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
function toMenu(): void { leave(); show('menu'); }
/** Whether a friend is in the game of the host who sits here. */
const hasFriends = (): boolean => lobby?.role === 'host' && lobby.hasGuests;
/** For the buttons that take the host out of the game, and with them everybody else. */
function out(): void { if (hasFriends()) ask(t('Close the game for everybody?'), t('CLOSE IT'), toMenu); else toMenu(); }
function pause(): void {
  input.clear();
  if (range.open) range.toggle(false);
  show('paused');
  input.release();
}
function resume(): void { show('play'); if (!canPick()) input.lock(); if (fullAgain) { fullAgain = false; fillScreen(true); } }
function choose(i: number): void {
  if (play.match.phaseT < 0.35 || !play.pick(i)) return;
  pick.reveal(i); // a guest waits for the host
  input.lock();
}

// ---------- Lobby ----------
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
const options = new OptionsPanel($('options'), $('presets'), (o) => {
  if (lobby?.role !== 'host') return;
  lobby.setOptions(o);
  settings.options = lobby.options;
  saveSettings(settings);
});
function showOptions(on: boolean): void {
  togglePanel(null); // it would lie over the options
  options.closeChoices();
  $('options').hidden = !on;
  for (const e of $('lobby').children) (e as HTMLElement).inert = on && e.id !== 'options';
  if (on) $('options').querySelector<HTMLElement>('.mouth')!.focus(); else $('openOptions').focus();
}
$('openOptions').onclick = () => showOptions(true);
$('options').addEventListener('close', () => showOptions(false));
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

function showLobby(): void {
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
const JOINED = 'sore-loser-game'; // the last game this tab was in, and this browser
function join(c: string): void {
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

$('play').onclick = openLobby;
$('toRange').onclick = () => {
  leave();
  // Nothing of the match before stays, wherever it was left.
  $('hud').classList.remove('touring');
  hud.banner(null);
  hud.heat = 0;
  begin(new RangePlay(seed()));
};
$('invite').onclick = invite;
$('toJoin').onclick = () => show('join');
$('joinBack').onclick = toMenu;
/** The letters of the code are teeth. The field itself is there, but cannot be seen. wrong: why this code does not work. */
function showLetters(wrong: Plain | '' = ''): void {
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
$('numbers').onclick = () => showNumbers(!!$('tableBox').hidden);
$('toMenu').onclick = out;
const backToLobby = (): void => { setPlay(menuPlay(seed)); show('lobby'); };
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
});
addEventListener('pagehide', () => line?.close());
addEventListener('hashchange', () => { if (invited()) location.reload(); });
const invited = (): string | null => (location.hash.startsWith('#join=') ? codeIn(location.hash) : null);
// Keeps the delays in the list fresh.
setInterval(() => { if (lobby?.role === 'host' && lobby.online && !document.hidden) lobby.changed(); }, 2000);

// ---------- Banners and the card choice ----------
let lastScene = '', lastCount = 0, drawn = false;
/** Overlays and banners that depend on the phase of the match. again: only writes them anew, without sound and without leaving the pause. */
function updatePhase(again = false): void {
  if (range.play) return;
  if (!again && mode !== 'play' && !(lobby?.online && mode === 'paused')) return;
  const { match, me } = play, { phase: p, score, fights, rules } = match, mine = match.players[me].team, other = 1 - mine;
  if (lobby?.role === 'guest' && !lobby.play?.started) return; // until then the match here is made up
  // A guest can miss what is in between, for example how the starting cards were taken.
  const scene = [p, match.fight, ...(p === 'pick' ? match.picks.map((x) => x.offer) : [])].join();
  if (scene !== lastScene || again) {
    if (scene !== lastScene) lastCount = 0;
    lastScene = scene;
    if (mode === 'paused') showPause(); // online it goes on in another arena
    hud.heat = heatOf(match, false); // without the calmer start, because it only changes here
    if (p === 'pick' || p === 'intro') hud.banner(null);
    showIntro(p === 'intro' ? match : null);
    $('hud').classList.toggle('touring', p === 'intro');
    if (p === 'countdown' && !again) announce(match, { view, hud, sound }, names);
    if (again && picking()) pick.show(match, me, names, choose);
    else if (p === 'pick') {
      if (mode === 'paused' && canPick()) show('play'); // online the time to pick runs on, behind a pause nobody would see it
      sound.deal(pick.show(match, me, names, choose));
      if (pointing()) { input.clear(); input.release(); }
    }
    if (!picking() && !$('pick').hidden) { $('pick').hidden = true; if (mode === 'play') input.lock(); } // without a click, see Input
    hud.largeScore(p === 'fightOver');
    if (p === 'fightOver') {
      const w = match.winner, who = w === null ? 'both' : w === mine ? 'me' : 'foe';
      hud.banner({ word: t(w === null ? 'DRAW' : w === mine ? 'WON' : 'LOST'), who, size: match.roundWon || w === null ? 'round' : 'fight' });
      if (match.roundWon && !again) hud.confetti([COLORS[w === mine ? 0 : 1], ...match.players.filter((q) => q.team === w).flatMap((q) => q.cards.map((c) => CARDS[c].color)), '#ffffff']);
    }
    if (p === 'matchOver') {
      const won = score[mine] > score[other];
      $('end').classList.toggle('lost', !won);
      $('endTitle').textContent = won ? t(duel() ? 'You win' : 'Your team wins') : duel() ? t('{name} wins', { name: names[1 - me] }) : t('The other team wins');
      $('endScore').textContent = t('Final score {own} : {other}', { own: score[mine], other: score[other] });
      showResults(match, me, names, rows, hud);
      hud.showScore(match, me);
      view.showPodium(won ? mine : other);
      hud.banner(null);
      show('end');
      input.release();
      sound.result(won);
    }
  }
  if (match.waits) hud.banner({ word: t('DRAW'), who: 'both', size: 'round', lines: [t('Nobody moved. Move to go on')] });
  if (picking()) pick.update(match, me);
  if (p === 'intro') countIntro(ROUND.intro - match.phaseT);
  if (p === 'countdown') {
    const n = Math.ceil((ROUND.countdown - match.phaseT) / (ROUND.countdown / 3));
    // Teams that need just one more fight to win the match.
    const last = [0, 1].filter((t) => fights[t] === rules.fights - 1 && score[t] === rules.rounds - 1);
    if ((n !== lastCount || again) && n > 0) {
      lastCount = n;
      if (!again) sound.tick(heatOf(match));
      if (last.length && !again) sound.heartbeat();
      const say: Banner = { word: String(n), who: 'me', size: 'count', lines: [arenaName(match.arena.name), ...(match.fun ? [t(FUN[match.fun].name)] : [])] };
      if (last.length && rules.rounds * rules.fights > 1) say.gold = t(last.length > 1 ? 'LAST FIGHT' : 'MATCH POINT');
      hud.banner(say);
    }
  }
  if (p === 'fight') {
    const rising = match.overtime >= 0 && match.overtime < 2.5;
    if (rising && !lastCount) { lastCount = 1; sound.siren(); }
    hud.banner(rising ? { word: t('UP UP'), who: 'me', size: 'fight', lines: [t('The energy field is rising')] } : match.phaseT < 0.6 ? { word: t('FIGHT'), who: 'me', size: 'go' } : null);
  }
}

// The screens are drawn for 1536 x 864 and grow and shrink with the window.
function fit(): void { document.body.style.setProperty('--ui', String(Math.min(innerWidth / 1536, innerHeight / 864))); pick.cutAll(); }
addEventListener('resize', fit);
fit();

// ---------- Main loop ----------
let clock = 0, last = performance.now(), acc = 0, frames = 0, fpsT = 0, worst = 0;
function frame(now: number): void {
  requestAnimationFrame(frame);
  const real = Math.min(0.1, (now - last) / 1000);
  last = now;
  frames++; fpsT += real; worst = Math.max(worst, real);
  if (fpsT >= 0.5) {
    $('fps').textContent = t('{fps} fps | slowest frame {ms} ms', { fps: Math.round(frames / fpsT), ms: (worst * 1000).toFixed(0) }) + (link?.ping ? ` | ping ${link.ping} ms` : '');
    frames = fpsT = worst = 0;
  }
  if (!document.hidden && real < 0.1) view.watchSpeed(real);

  // Online there is no pause, but the match waits when the other side cannot play.
  const online = lobby?.online && !attract(), waiting = online && mode !== 'end' ? lobby!.waitFor : null;
  // The first picture of a match takes a moment. Nothing may happen before somebody can see it.
  const running = drawn && mode !== 'end' && (online ? !waiting : mode !== 'paused');
  const who = lobby?.role === 'guest' ? t('The host') : names[1 - play.me];
  $('notice').hidden = !waiting;
  $('notice').textContent = !waiting ? '' : waiting === 'away' ? t('{who} has switched to another window', { who }) : t('Waiting for the connection: {who}', { who });
  $('grab').hidden = mode !== 'play' || input.locked || auto || picking() || range.open;
  const { phase, phaseT, rules, score } = play.match;
  // Short slow motion on a kill, longer when it decides the match.
  const slow = !settings.calm && phase === 'fightOver' && phaseT < (Math.max(...score) >= rules.rounds ? 0.9 : 0.5) ? 0.3 : 1;
  const dt = running ? real * slow : 0;
  clock += dt;
  // Slow motion is only for the picture online: slowing the rules on both sides would add delay.
  acc += online && running ? real : dt;
  if (running) play.refresh(dt).forEach(onEvent);
  view.offset = play.offset;
  for (; acc >= DT; acc -= DT) for (const e of play.step(command)) {
    onEvent(e);
    // Only a block of this person comes from here. When a bot helps out for a guest, the host tells of its blocks, see refresh.
    if (e.type === 'block' && e.id === play.me && mode === 'play' && !auto && !settings.hasBlocked) { settings.hasBlocked = hud.hasBlocked = true; saveSettings(settings); }
  }
  const { match, me } = play;
  if (auto && mode === 'play') {
    view.lens.yaw = match.players[me].yaw;
    view.lens.pitch = match.players[me].pitch;
  }
  if ((auto || attract()) && canPick()) {
    const i = bot.pick(match);
    if (i !== null) { if (attract()) play.pick(i); else choose(i); }
  }
  updatePhase();
  if (mode === 'play' || (online && mode === 'paused')) {
    hud.update(match, me, view.watch, match.players[me].stats.spread * 160 + view.chars[me].kick * 7);
    hud.showPlayers(match, me, input.holds('Tab'));
    range.update();
  }
  if (mode === 'paused' && !lobby?.online) scribble(settings.calm ? DONE : (now - pausedAt) / 1000);
  view.render(match, acc / DT, dt, real, clock, attract());
  if (!drawn) { drawn = true; last = performance.now(); }
  surround(match, { view, sound }, running && !attract());
}
if (import.meta.env.DEV) Object.assign(window, { game: { TURKISH, get match() { return play.match; }, get mode() { return mode; }, get lobby() { return lobby; }, view, hud, sound } });
const EYES = { anger: bigEyes('#d9a400', 24), me: bigEyes(ME[1], 17), foe: bigEyes(FOE[1], 6), rival: bigEyes(FOE[1], 17), sad: bigEyes(FOE[1], -16), third: bigEyes('#d9a400', -8), shut: shutEyes(ME[1]) };
for (const e of document.querySelectorAll<HTMLElement>('[data-symbol]')) e.innerHTML = symbol(e.dataset.symbol as SymbolId);
for (const e of document.querySelectorAll<HTMLElement>('[data-eyes]')) e.innerHTML = EYES[e.dataset.eyes as keyof typeof EYES];
startLooking(() => mode !== 'play' || picking());
writePage();
showLanguage();
$('flashNote').hidden = settings.flashSeen;
$('version').textContent = VERSION;
applySettings();
setPlay(play);
// A link must not connect by itself: the host would see the internet address before anybody has read about it.
const first = invited();
let joined: string | null = null;
try { joined = sessionStorage.getItem(JOINED); } catch { /* not available */ }
if (first ?? joined) $<HTMLInputElement>('code').value = (first ?? joined)!; // the last game for whoever has lost the connection and then loads the page again
if (first && first === joined) join(first); else show(first ? 'join' : 'menu');
requestAnimationFrame(frame);
