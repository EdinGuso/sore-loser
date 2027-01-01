import './app/setup.ts'; // first: it makes the picture and the signs that all others use
import { VERSION } from './sim/online/lobby.ts';
import { bigEyes, FOE, ME, shutEyes } from './view/draw.ts';
import { $ } from './view/hud/hud.ts';
import { startLooking } from './view/menus/look.ts';
import { symbol } from './view/symbols.ts';
import type { SymbolId } from './view/symbols.ts';
import { writePage } from './words/page.ts';
import { ROUND } from './sim/config.ts';
import { TURKISH } from './words/words.ts';
import { view, hud, pick, sound, settings } from './app/setup.ts';
import { startControls } from './app/controls.ts';
import { applySettings, showLanguage, startSettings } from './app/settings-panel.ts';
import { mode, show, startScreens } from './app/screens.ts';
import { lobby, JOINED, join, invited, startLobby } from './app/lobby-screen.ts';
import { play, picking, setPlay, frame } from './app/loop.ts';

// The screens are drawn for 1536 x 864 and grow and shrink with the window.
function fit(): void { document.body.style.setProperty('--ui', String(Math.min(innerWidth / 1536, innerHeight / 864))); pick.cutAll(); }
addEventListener('resize', fit);

startControls();
startSettings();
startScreens();
startLobby();
fit();
if (import.meta.env.DEV) Object.assign(window, { game: { TURKISH, ROUND, get match() { return play.match; }, get mode() { return mode; }, get lobby() { return lobby; }, view, hud, sound } });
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
