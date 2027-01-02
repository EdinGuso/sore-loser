// What the page has once: the picture, the signs, the cards, the sound and the settings of this person. Loaded before all other files here.
import { loadSettings } from './settings.ts';
import { ROUND } from '../sim/config.ts';
import { cleanOptions } from '../sim/rules.ts';
import { Sound } from '../sound/audio.ts';
import { $, Hud } from '../view/hud/hud.ts';
import '../view/hud/intro.ts'; // not used here, only loaded: the order of the styles, and of what reads the page, stays
import '../view/menus/lobby.ts'; // not used here, only loaded: the order of the styles, and of what reads the page, stays
import { PickScreen } from '../view/cards/pick.ts';
import { RangeScreen } from '../view/cards/range.ts';
import '../view/menus/sure.ts'; // not used here, only loaded: the order of the styles, and of what reads the page, stays
import { bigEyes, FOE } from '../view/draw.ts';
import { View } from '../view/match/view.ts';
import { writePage } from '../words/page.ts';
import { t } from '../words/words.ts';

/** The screens are drawn for 1536 x 864 and grow and shrink with the window. */
export function fit(): void { document.body.style.setProperty('--ui', String(Math.min(innerWidth / 1536, innerHeight / 864))); }
/** Without WebGL2 there is no picture, and nothing else of the game starts. Then this is all that says why: the same torn ticket as for a connection that did not work. */
function firstView(): View {
  try { return new View($<HTMLCanvasElement>('view')); } catch (e) {
    loadSettings(); // the language
    writePage();
    fit();
    addEventListener('resize', fit);
    $('messageTitle').textContent = t('No picture');
    $('messageText').textContent = t('This browser cannot draw the game in 3D: try another one, or turn on hardware acceleration in its settings.');
    [...$('stub').children].forEach((half, i) => { half.textContent = '3D'[i]; });
    document.querySelector('.sad')!.innerHTML = bigEyes(FOE[1], -16);
    $('message').classList.add('torn');
    $('menu').hidden = $('messageBack').hidden = true;
    $('message').hidden = false;
    throw e; // nothing after this runs, and the browser writes the reason into its console
  }
}
export const view = firstView();
export const hud = new Hud();
export const pick = new PickScreen(hud);
export const sound = new Sound();
export const range = new RangeScreen(hud, sound); // the shooting range
export const seed = (): number => (Math.random() * 2 ** 32) >>> 0;
export const settings = loadSettings();
// Development only: "?auto" lets a bot play for you in a match too, for hands-free testing. "?teams=4" starts matches
// with 4 players on each side, "?teams=2-3" with you and a bot against three. "?rounds=2" and "?fights=1" set those,
// "?intro=0" how many seconds the arena is shown before a fight.
const dev = new URLSearchParams(import.meta.env.DEV ? location.search : '');
export const auto = dev.has('auto');
if (dev.has('intro')) ROUND.intro = Number(dev.get('intro'));
if (dev.has('teams')) { const [a, b = a] = dev.get('teams')!.split('-').map(Number); settings.sizes = [a, b]; }
settings.options = cleanOptions({ ...settings.options, rounds: dev.get('rounds') ?? settings.options.rounds, fights: dev.get('fights') ?? settings.options.fights });
