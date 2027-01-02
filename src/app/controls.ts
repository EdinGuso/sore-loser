// Keys and mouse, and what Escape closes.
import { Input } from './input.ts';
import { $ } from '../view/hud/hud.ts';
import { openPanel, togglePanel } from '../view/menus/look.ts';
import { stopAsking } from '../view/menus/sure.ts';
import { t } from '../words/words.ts';
import { linesOf } from '../sim/match/recording.ts';
import { view, hud, pick, range, sound, settings } from './setup.ts';
import { applySettings, setCamera } from './settings-panel.ts';
import { mode, showNumbers, pause, resume } from './screens.ts';
import { rec, lobby, toMenu, options, showOptions } from './lobby-screen.ts';
import { play, picking, pointing, choosing, choose, startTraining } from './loop.ts';

// ---------- Input ----------
/** Whether the mouse has to stay free, because there is something to point at. */
const free = (): boolean => mode !== 'play' || pointing() || range.open;
export const input = new Input($<HTMLCanvasElement>('view'), {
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
    if (key === 'Tab' && range.play && !picking()) { e.preventDefault(); if (!e.repeat && !range.learning) openShelf(!range.open); return true; }
    if (range.open && range.go(key)) { e.preventDefault(); return true; }
    // Not to the next button of the page: that is none, so the focus would leave the window, and the match would pause.
    if (key === 'Tab' && picking()) { e.preventDefault(); pick.next(e.shiftKey ? -1 : 1); return true; }
    if (key === 'KeyT' && range.play && !range.open) {
      if (e.repeat) return true;
      if (range.play.training) range.play.endTraining(); else startTraining();
      return true;
    }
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
  free,
});
/** The only place that catches and frees the mouse, beside a click into the game. Every new screen calls it, and what changes `free` without one.
 *  Over many cards without an own one to choose it is caught too, and `Input` lets it go at once: only then does the browser give it back for the fight without a click. */
export function holdMouse(): void {
  if (input.locked ? free() : mode !== 'play' || range.open || choosing()) input.release(); else input.lock();
}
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
  holdMouse();
}
/** Saves the match as a file that replays it exactly, for bug reports. It holds no names or addresses. */
async function saveRecording(): Promise<void> {
  if (range.play) { hud.toast(t('Anger Management is not recorded')); return; }
  if (!rec) { hud.toast(t(lobby?.role === 'guest' ? 'Only the host can save a recording' : 'Nothing to save yet, start a match first')); return; }
  const r = rec.save(), lines = linesOf(r);
  const text = new ReadableStream<string>({ pull: (to) => { const { value, done } = lines.next(); if (done) to.close(); else to.enqueue(value); } });
  const zip = text.pipeThrough(new TextEncoderStream()).pipeThrough(new CompressionStream('gzip'));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(await new Response(zip).blob());
  a.download = `sore-loser-${r.date.slice(0, 19).replaceAll(':', '-')}.json.gz`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  hud.toast(t('Recording saved in your downloads'));
}

export function startControls(): void {
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => sound.unlock(), { once: true }); // music on the start screen
  addEventListener('blur', () => { if (lobby?.online) input.clear(); else if (mode === 'play') pause(); });
  $('view').addEventListener('click', () => { if (range.open) openShelf(false); });
}
