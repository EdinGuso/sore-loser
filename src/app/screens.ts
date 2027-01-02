// Which screen is open, the pause, and the full screen.
import { saveSettings } from './settings.ts';
import { FUN } from '../sim/rules.ts';
import type { Options } from '../sim/rules.ts';
import { $, draw, make } from '../view/hud/hud.ts';
import { openPanel, togglePanel } from '../view/menus/look.ts';
import { modeOf } from '../view/menus/modes.ts';
import { stopAsking } from '../view/menus/sure.ts';
import { who } from '../view/menus/who.ts';
import { arenaName, t } from '../words/words.ts';
import type { Plain } from '../words/words.ts';
import { range, settings } from './setup.ts';
import { input, holdMouse } from './controls.ts';
import { applyFlashing, showPencil, showAddress } from './settings-panel.ts';
import { lobby, showOptions, showLobby, join, showLetters } from './lobby-screen.ts';
import { play, picking } from './loop.ts';

type Mode = 'menu' | 'join' | 'message' | 'lobby' | 'play' | 'paused' | 'end';
export let mode: Mode = 'menu';
export const attract = (): boolean => mode === 'menu' || mode === 'join' || mode === 'lobby' || mode === 'message';
// Only the browser knows whether the page fills the screen, and Escape ends it. When that was the Escape for a pause, GO ON brings it back,
// and the switch stays on until then.
export let pausedAt = 0, fullAgain = false;
const showFull = (): void => { $<HTMLInputElement>('full').checked = fullAgain || !!document.fullscreenElement; };
const fillScreen = (on: boolean): void => { void (on ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(showFull); };
/** What a click hits. Words beside a field belong to the field. */
const hitBy = (e: Event): HTMLElement => { const at = e.target as HTMLElement; return at.closest('label')?.control ?? at.closest('button') ?? at; };
/** The own cards in Anger Management are drawn anew after every click. */
const sameButton = (a: HTMLElement, b: HTMLElement): boolean => a === b || (!!b.dataset.card && a.dataset.card === b.dataset.card);
let pressed = document.body, before = pressed; // what the last two presses of the mouse or a finger hit
let counted = 0; // when a click last counted, in milliseconds
export function show(m: Mode): void {
  mode = m;
  document.body.dataset.mode = m;
  applyFlashing();
  for (const id of ['menu', 'join', 'message', 'lobby', 'end'] as const) $(id).hidden = m !== id;
  $('pause').hidden = m !== 'paused';
  $('hud').hidden = m !== 'play' && m !== 'paused';
  if (openPanel()) togglePanel(null);
  stopAsking();
  if (m !== 'play' && m !== 'paused') { fullAgain = false; showFull(); }
  if (m !== 'lobby' && !$('options').hidden) showOptions(false);
  if (m === 'menu') { showPencil(); $('newHere').hidden = settings.notNew; }
  if (m === 'join') { $('joinFlash').hidden = settings.knowsFlashing; showAddress(document.querySelector('.address')!); showLetters(); $('code').focus(); $<HTMLInputElement>('code').select(); } // an old code goes with the first letter
  if (!settings.knowsFlashing && (m === 'menu' || m === 'join')) { settings.knowsFlashing = true; saveSettings(settings); }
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
  holdMouse();
}
export function showPause(): void {
  const online = !!lobby?.online;
  $('pause').classList.toggle('online', online);
  const { arena, fun } = play.match, chosen = modeOf(lobbyOptions())?.name;
  $('pauseInfo').replaceChildren(...(range.play ? [] : [
    draw('span', '', who(chosen ?? 'own')), make('span', 'hush', t(chosen ?? 'Own rules')),
    make('div', '', '', make('b', '', arenaName(arena.name)), ...(fun ? [make('small', '', t(FUN[fun].name))] : []), ...(online ? [make('small', '', t('The match goes on.'))] : [])),
  ]));
  $('toLobby').hidden = lobby?.role !== 'host';
  $('endTraining').hidden = !range.play?.training; // in its place
  $('toLobby').title = t(online ? 'End the match for everybody' : 'Teams and options');
  $('quit').title = t(online ? 'Leave the game' : 'Back to start');
}
/** All numbers of the match, on the end screen. */
export function showNumbers(on: boolean): void { $('tableBox').hidden = !on; $('numbers').setAttribute('aria-expanded', String(on)); }
const lobbyOptions = (): Options => (lobby?.role === 'guest' ? lobby.state?.options : lobby?.options) ?? {};
/** again: the code of a game that another try can lead to. */
export function message(title: Plain, text: Plain | '', again = ''): void {
  $('messageTitle').textContent = t(title);
  $('messageText').textContent = text && t(text);
  $('message').classList.toggle('torn', !!text);
  $('joinAgain').hidden = !again;
  $('joinAgain').onclick = () => join(again);
  show('message');
  $(again ? 'joinAgain' : 'messageBack').focus();
}
export function pause(): void {
  input.clear();
  if (range.open) range.toggle(false);
  show('paused');
}
export function resume(): void { show('play'); if (fullAgain) { fullAgain = false; fillScreen(true); } }

export function startScreens(): void {
  $('fullRow').hidden = !document.fullscreenEnabled;
  $('full').oninput = () => { fullAgain = false; fillScreen($<HTMLInputElement>('full').checked); };
  document.addEventListener('fullscreenchange', () => {
    fullAgain = !document.fullscreenElement && ((mode === 'play' && !picking() && !range.open) || (mode === 'paused' && performance.now() - pausedAt < 500));
    showFull();
  });
  addEventListener('pointerdown', (e) => { before = pressed; pressed = hitBy(e); }, true);
  // The second click of a double click hits whatever the first one has brought to this place. It counts only on the same button. Keys and screen readers click with detail 0 or 1.
  addEventListener('click', (e) => {
    // Whoever goes on clicking gets through after half a second, although the browser still counts on.
    if (e.detail < 2 || sameButton(before, hitBy(e)) || e.timeStamp - counted > 500) { counted = e.timeStamp; return; }
    pressed = before; // a fast third click is no better
    e.preventDefault();
    e.stopPropagation();
  }, true);
}
