import { CODE, Link, newCode } from './net.ts';
import { Bot } from './sim/bot.ts';
import { DT, ROUND } from './sim/config.ts';
import { cleanTarget, Lobby } from './sim/lobby.ts';
import type { Cmd, GameEvent, Match, Phase } from './sim/match.ts';
import { menuPlay, soloPlay } from './sim/play.ts';
import type { Play } from './sim/play.ts';
import type { Recorder } from './sim/recording.ts';
import { idleCmd } from './sim/sync.ts';
import { Sound } from './view/audio.ts';
import { showEvent } from './view/events.ts';
import { $, Hud } from './view/hud.ts';
import { COLORS, View } from './view/view.ts';

type Mode = 'menu' | 'lobby' | 'play' | 'paused' | 'end';

const canvas = $<HTMLCanvasElement>('view');
const view = new View(canvas);
const hud = new Hud();
const sound = new Sound();
const seed = (): number => (Math.random() * 2 ** 32) >>> 0;

let mode: Mode = 'menu';
let play: Play = menuPlay(seed);
let rec: Recorder | null = null; // the last match that ran here, for F8. A guest does not run the match
let net: { lobby: Lobby; link: Link } | null = null; // set while a friend is invited or connected
let bot = new Bot(seed()); // plays for you behind the menu
// Development only: "?auto" lets it play for you in a match too, for hands-free testing.
const auto = import.meta.env.DEV && new URLSearchParams(location.search).has('auto');
const foeName = (): string => (net ? 'Your friend' : 'The bot');
const attract = (): boolean => mode === 'menu' || mode === 'lobby';
const onEvent = (e: GameEvent): void => showEvent(e, play.match, { view, hud, sound }, attract(), net && foeName());

// ---------- Input ----------
const keys = new Set<string>();
let firing = false, wantFire = false, wantJump = false, wantBlock = false, wantReload = false;
let locked = false;
const SENSITIVITY = 0.0022;

function lock(): void {
  // Some browsers return a promise, some do not. Failure is fine: the next click tries again.
  try { void Promise.resolve(canvas.requestPointerLock()).catch(() => {}); } catch { /* not available */ }
}
function clearInput(): void {
  keys.clear();
  firing = wantFire = wantJump = wantBlock = wantReload = false;
}
document.addEventListener('pointerlockchange', () => {
  const was = locked;
  locked = document.pointerLockElement === canvas;
  if (was && !locked && mode === 'play' && !(net && document.hidden) && play.match.phase !== 'pick' && play.match.phase !== 'matchOver') pause();
});
addEventListener('blur', () => { if (net) clearInput(); else if (mode === 'play') pause(); });
addEventListener('mousemove', (e) => {
  if (mode !== 'play' || play.match.phase === 'pick') return;
  const c = (x: number): number => Math.max(-250, Math.min(250, x));
  view.yaw -= c(e.movementX) * SENSITIVITY;
  view.pitch = Math.max(-1.45, Math.min(1.45, view.pitch - c(e.movementY) * SENSITIVITY));
});
canvas.addEventListener('mousedown', (e) => {
  if (mode !== 'play' || play.match.phase === 'pick') return;
  if (!locked) lock();
  if (e.button === 0) firing = wantFire = true; // wantFire keeps clicks shorter than one step
  if (e.button === 2) wantBlock = true;
});
addEventListener('mouseup', (e) => { if (e.button === 0) firing = false; });
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement) return;
  if (e.code === 'KeyM' && !e.repeat) { sound.setMuted(!sound.muted); hud.toast(sound.muted ? 'Sound off' : 'Sound on'); }
  if (e.code === 'F8' && !e.repeat) { e.preventDefault(); void saveRecording(); }
  if (e.code === 'KeyF' && !e.repeat) $('fps').hidden = !$('fps').hidden;
  if (mode !== 'play') return;
  if (play.match.phase === 'pick') {
    const i = ['1', '2', '3'].indexOf(e.key);
    if (i >= 0) choose(i);
    return;
  }
  if (e.code === 'Escape' && !locked) { pause(); return; }
  if (['Space', 'Tab'].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  if (e.repeat) return;
  if (e.code === 'Space') wantJump = true;
  if (e.code === 'KeyE') wantBlock = true;
  if (e.code === 'KeyR') wantReload = true;
  if (e.code === 'KeyV') { view.firstPerson = !view.firstPerson; hud.toast(view.firstPerson ? 'First person' : 'Third person'); }
});
addEventListener('keyup', (e) => keys.delete(e.code));

let lastCmd: Cmd = idleCmd();
/** Standing still, but still looking at the same place. */
const restCmd = (): Cmd => ({ ...idleCmd(), aim: lastCmd.aim });
function humanCmd(): Cmd {
  const f = Number(keys.has('KeyW')) - Number(keys.has('KeyS')), r = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
  const s = Math.sin(view.yaw), c = Math.cos(view.yaw);
  const cmd: Cmd = lastCmd = {
    moveX: -s * f + c * r, moveZ: -c * f - s * r, aim: view.aimPoint(play.match),
    fire: firing || wantFire, jump: wantJump, block: wantBlock, reload: wantReload,
  };
  wantFire = wantJump = wantBlock = wantReload = false;
  return cmd;
}

/** What the player who sits here does in the next step. */
const command = (m: Match): Cmd => (attract() || (mode === 'play' && auto) ? bot.think(m, play.me) : mode === 'play' ? humanCmd() : restCmd());

/** Saves the match as a file that replays it exactly, for bug reports. It holds no names or addresses. */
async function saveRecording(): Promise<void> {
  if (!rec) { hud.toast(net?.lobby.role === 'guest' ? 'Only the host can save a recording' : 'Nothing to save yet, start a match first'); return; }
  const r = rec.save();
  const zip = new Blob([JSON.stringify(r)]).stream().pipeThrough(new CompressionStream('gzip'));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(await new Response(zip).blob());
  a.download = `sore-loser-${r.date.slice(0, 19).replaceAll(':', '-')}.json.gz`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  hud.toast('Recording saved in your downloads');
}

// ---------- Screens ----------
function show(m: Mode): void {
  mode = m;
  $('menu').hidden = m !== 'menu';
  $('lobby').hidden = m !== 'lobby';
  $('pause').hidden = m !== 'paused';
  $('end').hidden = m !== 'end';
  $('hud').hidden = m !== 'play' && m !== 'paused';
  $('pauseTitle').textContent = net ? 'Menu' : 'Paused';
  $('pauseText').textContent = net ? 'The match goes on while this is open.' : '';
  $('foeName').textContent = net ? 'FRIEND' : 'BOT';
}
function setPlay(p: Play): void {
  play = p;
  view.me = p.me;
  bot = new Bot(seed());
  lastPhase = null;
  $('pick').hidden = true;
}
/** Puts a new match on screen. */
function begin(p: Play): void {
  setPlay(p);
  rec = p.recorder;
  clearInput();
  show('play');
  lock();
}
function start(target: number): void {
  sound.unlock();
  begin(soloPlay(target, seed));
}
function toMenu(): void {
  net?.link.close();
  net = null;
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  setPlay(menuPlay(seed));
  show('menu');
}
function pause(): void {
  clearInput();
  show('paused');
  if (locked) document.exitPointerLock();
}
function choose(i: number): void {
  if (play.match.phaseT < 0.35 || !play.pick(i)) return;
  if (play.match.phase === 'pick') hud.reveal(i); // a guest waits for the host
  lock();
}
const wantedRounds = (): number => cleanTarget($<HTMLInputElement>('target-input').value);
$('startForm').addEventListener('submit', (e) => { e.preventDefault(); start(wantedRounds()); });

function lobby(title: string, text: string, o: { link?: string; ready?: boolean } = {}): void {
  $('lobbyTitle').textContent = title;
  $('lobbyText').textContent = text;
  $('linkRow').hidden = !o.link;
  if (o.link) $<HTMLInputElement>('link').value = o.link;
  $('ready').hidden = !o.ready;
  show('lobby');
}
function connect(role: 'host' | 'guest', target: number): { lobby: Lobby; link: Link } {
  const link = new Link({
    open: () => friend.hello(),
    message: (m) => { if (net === o) friend.receive(m); },
    closed: (reason) => {
      if (net !== o) return;
      if (document.pointerLockElement) document.exitPointerLock();
      toMenu();
      lobby('Not connected', reason);
    },
  });
  const friend = new Lobby(role, target, link, seed, {
    otherVersion: () => { toMenu(); lobby('Different versions', 'You and your friend have different versions of the game open. Both reload the page, then try again.'); },
    met: () => {
      lobby('Your friend is here', `First to ${friend.target} rounds wins. The match starts when both of you are ready.`, { ready: true });
      updateReady();
      sound.go();
    },
    readyChanged: updateReady,
    start: begin,
  });
  const o = { lobby: friend, link };
  net = o;
  return o;
}
function setReady(): void {
  if (!net) return;
  sound.unlock();
  net.lobby.ready();
}
function updateReady(): void {
  const waiting = !!net?.lobby.meReady;
  for (const id of ['ready', 'rematch']) $<HTMLButtonElement>(id).disabled = waiting;
  $('ready').textContent = waiting ? 'Waiting for your friend' : 'Ready';
  $('rematch').textContent = waiting ? 'Waiting for your friend' : net?.lobby.foeReady ? 'Rematch (your friend is ready)' : 'Rematch';
}
$('invite').onclick = async () => {
  sound.unlock();
  const code = newCode(), o = connect('host', wantedRounds());
  lobby('Play with a friend', 'Creating the invitation link...');
  await o.link.host(code);
  if (net !== o || o.lobby.met) return;
  lobby('Play with a friend', `Send this link to your friend and keep this page open. First to ${o.lobby.target} rounds wins.`, { link: `${location.origin}${location.pathname}#join=${code}` });
};
$('copy').onclick = async () => {
  const f = $<HTMLInputElement>('link');
  f.select();
  try { await navigator.clipboard.writeText(f.value); hud.toast('Link copied'); } catch { hud.toast('Press Ctrl+C to copy'); }
};
$('ready').onclick = setReady;
$('leave').onclick = toMenu;
document.addEventListener('visibilitychange', () => net?.lobby.away(document.hidden));
addEventListener('pagehide', () => net?.link.close());
addEventListener('hashchange', () => { if (invitation()) location.reload(); });
const invitation = (): string | null => {
  const code = location.hash.startsWith('#join=') ? location.hash.slice(6) : '';
  return CODE.test(code) ? code : null;
};
$('resume').onclick = () => { show('play'); if (play.match.phase !== 'pick' || play.match.picker !== play.me) lock(); };
$('quit').onclick = toMenu;
$('toMenu').onclick = toMenu;
$('rematch').onclick = () => { if (net) setReady(); else start(play.match.target); };

// ---------- Banners and the card choice ----------
let lastPhase: Phase | null = null, lastCount = 0, revealed = false;
/** Overlays and banners that depend on the phase of the match. */
function updatePhase(): void {
  if (mode !== 'play' && !(net && mode === 'paused')) return;
  const { match, me } = play, p = match.phase;
  if (p !== lastPhase) {
    lastPhase = p;
    lastCount = 0;
    if (p === 'pick') {
      revealed = false;
      hud.banner('');
      hud.showPick(match, me, foeName(), choose);
      sound.card();
      if (match.picker === me) { clearInput(); if (locked) document.exitPointerLock(); }
    } else $('pick').hidden = true;
    if (p === 'roundOver') {
      const w = match.roundWinner;
      if (w === null) hud.banner('DRAW', 'No point, play again');
      else hud.banner(w === me ? 'ROUND WON' : 'ROUND LOST', `${match.score[me]} : ${match.score[1 - me]}`, COLORS[view.slot(w)]);
    }
    if (p === 'matchOver') {
      const won = match.score[me] > match.score[1 - me];
      $('endTitle').textContent = won ? 'You win' : `${foeName()} wins`;
      $('endTitle').style.color = COLORS[won ? 0 : 1];
      $('endScore').textContent = `Final score ${match.score[me]} : ${match.score[1 - me]}`;
      updateReady();
      hud.banner('');
      show('end');
      if (locked) document.exitPointerLock();
      sound.result(won);
    }
  }
  if (p === 'countdown') {
    const n = Math.ceil((ROUND.countdown - match.phaseT) / (ROUND.countdown / 3));
    if (n !== lastCount && n > 0) { lastCount = n; sound.tick(); hud.banner(String(n), `Round ${match.round} | ${match.arena.name}`); }
  }
  if (p === 'fight') hud.banner(match.phaseT < 0.6 ? 'FIGHT' : '');
  if (p === 'pick' && !net && match.picker === 1 && !revealed && match.phaseT > ROUND.botPickReveal) { revealed = true; hud.reveal(match.botChoice); sound.card(); }
}

// ---------- Main loop ----------
let clock = 0, last = performance.now(), acc = 0, frames = 0, fpsT = 0, worst = 0;
function frame(now: number): void {
  requestAnimationFrame(frame);
  const real = Math.min(0.1, (now - last) / 1000);
  last = now;
  frames++; fpsT += real; worst = Math.max(worst, real);
  if (fpsT >= 0.5) {
    $('fps').textContent = `${Math.round(frames / fpsT)} fps | slowest frame ${(worst * 1000).toFixed(0)} ms${net?.link.ping ? ` | ping ${net.link.ping} ms` : ''}`;
    frames = fpsT = worst = 0;
  }
  if (!document.hidden && real < 0.1) view.watchSpeed(real);

  // Online there is no pause, but the match waits when the other side cannot play.
  const online = net && !attract() ? net.lobby : null, waiting = mode === 'end' ? null : online?.waiting;
  const running = mode !== 'end' && (online ? !waiting : mode !== 'paused');
  const notice = !waiting ? '' : waiting === 'away' ? 'Your friend has switched to another window' : 'Waiting for your friend\'s connection';
  $('notice').hidden = !notice;
  $('notice').textContent = notice;
  const slow = play.match.phase === 'roundOver' && play.match.phaseT < 0.5 ? 0.3 : 1; // short slow motion on a kill
  const dt = running ? real * slow : 0;
  clock += dt;
  // Slow motion is only for the picture online: slowing the rules on both sides would add delay.
  acc += online && running ? real : dt;
  if (running) play.refresh(dt).forEach(onEvent);
  view.offset = play.offset;
  for (; acc >= DT; acc -= DT) play.step(command).forEach(onEvent);
  const { match, me } = play;
  if (auto && mode === 'play') {
    view.yaw = match.players[me].yaw;
    view.pitch = match.players[me].pitch;
    if (match.phase === 'pick' && match.picker === me && match.phaseT > 1.5) choose(0);
  }
  updatePhase();
  if (mode === 'play' || (net && mode === 'paused')) hud.update(match, me, match.players[me].stats.spread * 160 + view.chars[0].kick * 7);
  view.render(match, acc / DT, dt, real, clock, attract());
}
if (import.meta.env.DEV) Object.assign(window, { game: { get match() { return play.match; }, get mode() { return mode; }, get net() { return net?.lobby; }, view } });
requestAnimationFrame(frame);

const invited = invitation();
if (invited) {
  const o = connect('guest', ROUND.defaultTarget);
  lobby('Joining your friend', 'Connecting...');
  void o.link.join(invited);
}
