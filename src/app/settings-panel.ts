// The personal settings and the language: takes them over and shows them.
import { saveSettings } from './settings.ts';
import type { Settings } from './settings.ts';
import { cleanName } from '../sim/online/lobby.ts';
import { $, button } from '../view/hud/hud.ts';
import { togglePanel } from '../view/menus/look.ts';
import { symbol } from '../view/symbols.ts';
import { writePage } from '../words/page.ts';
import { QUALITY } from '../view/match/quality.ts';
import type { Quality } from '../view/match/quality.ts';
import { LANGUAGES, speak, t } from '../words/words.ts';
import type { Language } from '../words/words.ts';
import { view, hud, range, sound, settings } from './setup.ts';
import { input } from './controls.ts';
import { mode, showPause } from './screens.ts';
import { lobby, options, showLobby } from './lobby-screen.ts';
import { rename, showRate, updatePhase } from './loop.ts';

// ---------- Personal settings ----------
/** Volume and mouse are in the pause too. */
const SLIDERS = [...document.querySelectorAll<HTMLInputElement>('[data-of]')].map((e) => ({ e, of: e.dataset.of as 'volume' | 'effects' | 'music' | 'mouse' | 'crosshair' | 'fov' }));
const CAMERAS = document.querySelectorAll<HTMLElement>('[data-camera]'), QUALITIES = document.querySelectorAll<HTMLElement>('[data-quality]'), STEPS = document.querySelectorAll<HTMLElement>('[data-flashing]');
export function applySettings(): void {
  const { flashing, muted, firstPerson, volume, effects, music, mouse, crosshair, fov, quality, name } = settings, calm = flashing > 0;
  view.lens.firstPerson = firstPerson;
  view.lens.fov = fov;
  view.choose(QUALITY[quality]);
  applyFlashing();
  hud.knowsFall = settings.knowsFall;
  document.body.classList.toggle('calm', calm);
  sound.set(muted, volume / 100, effects / 100, music / 100, calm);
  input.speed = mouse / 100;
  document.body.style.setProperty('--crosshair', String(crosshair / 100));
  $<HTMLInputElement>('name').value = $<HTMLInputElement>('myName').value = $('bandName').textContent = name;
  showPencil();
  for (const id of ['soundButton', 'muteButton', 'pauseMute']) { $(id).innerHTML = symbol(muted ? 'mute' : 'sound'); $(id).setAttribute('aria-label', t(muted ? 'Sound is off' : 'Sound is on')); }
  for (const { e, of } of SLIDERS) { e.value = String(settings[of]); showSlider(e); }
  for (const b of CAMERAS) b.setAttribute('aria-pressed', String((b.dataset.camera === 'fps') === firstPerson));
  for (const b of QUALITIES) b.setAttribute('aria-pressed', String(b.dataset.quality === quality));
  for (const b of STEPS) b.setAttribute('aria-pressed', String(Number(b.dataset.flashing) === flashing));
  // The name of the last step stands only at its button.
  $('flashNote').textContent = $('joinFlash').textContent = t('This game flashes and shakes.\n{name}: in the settings.\nIt still flashes: not safe for everybody.', { name: STEPS[2].title });
  saveSettings(settings);
}
/** In the picture and the signs. Nobody sees the fight on the start screen flash while the note beside it says that it does. */
export function applyFlashing(): void {
  const step = mode === 'menu' && !$('flashNote').hidden ? 2 : settings.flashing;
  view.world.calm = view.fx.calm = hud.calm = step > 0;
  view.fx.dim = hud.dim = step === 2;
}
/** Behind the name on the headband, which is only as long as the browser draws it. */
export function showPencil(): void {
  if ($('menu').hidden) return;
  const line = document.querySelector<SVGPathElement>('#bandLine')!, end = line.getTotalLength() / 2 + $<HTMLElement & SVGTextElement>('bandText').getComputedTextLength() / 2, a = line.getPointAtLength(end + 34), b = line.getPointAtLength(end + 44);
  Object.assign($('pencil').style, { left: `${a.x}px`, top: `${a.y - 17}px`, rotate: `${Math.atan2(b.y - a.y, b.x - a.x)}rad` });
}
/** How much of the line of a slider is orange. */
const showSlider = (e: HTMLInputElement): void => e.style.setProperty('--v', `${(100 * (Number(e.value) - Number(e.min))) / (Number(e.max) - Number(e.min))}%`);
export const setCamera = (firstPerson: boolean): void => { settings.firstPerson = firstPerson; applySettings(); };
const toggleSound = (): void => { settings.muted = !settings.muted; applySettings(); sound.unlock(); sound.tick(); };
/** Everything on the screen says it in the other language at once, also behind the pause. Only a toast stays as it is until it goes away. */
function setLanguage(to: Language): void {
  settings.language = to;
  speak(to);
  writePage();
  applySettings();
  showLanguage();
  showRate();
  options.build();
  if (mode === 'lobby') showLobby();
  if (mode !== 'paused') return;
  showPause(); // in Anger Management nothing below does it
  rename();
  range.setup(range.play);
  updatePhase(true);
}
export function showLanguage(): void {
  $('languages').replaceChildren(...(Object.keys(LANGUAGES) as Language[]).map((l) => {
    const e = button('', LANGUAGES[l], () => { setLanguage(l); $('languages').querySelector<HTMLElement>('[aria-pressed=true]')!.focus(); });
    e.lang = l;
    e.setAttribute('aria-pressed', String(l === settings.language));
    return e;
  }));
}
/** In words until somebody has read it once, then a symbol. Guests are connected only to the host. */
export function showAddress(box: HTMLElement): void {
  const see = t(lobby?.role === 'host' ? 'The others can see your internet address' : 'The host can see your internet address'), text = t('You connect directly. {see}, so play with people you know.', { see }), key = see + settings.knowsAddress;
  if (box.dataset.key === key) return; // the lobby is drawn again and again, and somebody may be about to click
  box.dataset.key = key;
  if (!settings.knowsAddress) { box.textContent = text; return; }
  box.replaceChildren(button('round', symbol('see'), () => hud.toast(text), see));
}

export function startSettings(): void {
  void document.fonts.ready.then(showPencil);
  for (const b of CAMERAS) b.onclick = () => setCamera(b.dataset.camera === 'fps');
  for (const b of QUALITIES) b.onclick = () => { settings.quality = b.dataset.quality as Quality; applySettings(); };
  for (const b of STEPS) b.onclick = () => {
    settings.flashing = Number(b.dataset.flashing) as Settings['flashing'];
    $('flashNote').hidden = $('joinFlash').hidden = true;
    applySettings();
    hud.toast(b.title);
  };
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
}
