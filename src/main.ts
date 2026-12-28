import { CODE, Link, newCode } from './net.ts';
import { Bot } from './sim/bot.ts';
import { cardById } from './sim/cards.ts';
import { DT, ROUND } from './sim/config.ts';
import { dist, v3 } from './sim/math.ts';
import { Match } from './sim/match.ts';
import type { Cmd, GameEvent, Phase } from './sim/match.ts';
import { Recorder } from './sim/recording.ts';
import { GuestSync, HostSync, idleCmd } from './sim/sync.ts';
import type { InputMsg, StateMsg } from './sim/sync.ts';
import { Sound } from './view/audio.ts';
import { $, Hud } from './view/hud.ts';
import { COLORS, View } from './view/view.ts';

type Mode = 'menu' | 'lobby' | 'play' | 'paused' | 'end';

const canvas = $<HTMLCanvasElement>('view');
const view = new View(canvas);
const hud = new Hud();
const sound = new Sound();
const seed = (): number => (Math.random() * 2 ** 32) >>> 0;

let mode: Mode = 'menu';
let rec: Recorder | null = null; // the last match that was run here, for F8. A guest does not run the match
let match = new Match(999, [true, true], seed()); // two bots fight behind the menu
let bots = [new Bot(seed()), new Bot(seed())];
// Development only: "?auto" lets a bot play for you, for hands-free testing.
const auto = import.meta.env.DEV && new URLSearchParams(location.search).has('auto');

// ---------- Online ----------
/** One friend connected. The host runs the match as player 0, the guest is player 1. */
interface Online {
  link: Link; role: 'host' | 'guest'; game: number; target: number; met: boolean;
  meReady: boolean; foeReady: boolean; foeAway: boolean; sentPick: number;
  host: HostSync | null; guest: GuestSync | null;
}
const VERSION = 2; // raise when host and guest pages of different age no longer fit together
let net: Online | null = null;
let me: 0 | 1 = 0;
const foeName = (): string => (net ? 'Your friend' : 'The bot');
const attract = (): boolean => mode === 'menu' || mode === 'lobby';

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
  if (was && !locked && mode === 'play' && !(net && document.hidden) && match.phase !== 'pick' && match.phase !== 'matchOver') pause();
});
addEventListener('blur', () => { if (net) clearInput(); else if (mode === 'play') pause(); });
addEventListener('mousemove', (e) => {
  if (mode !== 'play' || match.phase === 'pick') return;
  const c = (x: number): number => Math.max(-250, Math.min(250, x));
  view.yaw -= c(e.movementX) * SENSITIVITY;
  view.pitch = Math.max(-1.45, Math.min(1.45, view.pitch - c(e.movementY) * SENSITIVITY));
});
canvas.addEventListener('mousedown', (e) => {
  if (mode !== 'play' || match.phase === 'pick') return;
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
  if (match.phase === 'pick') {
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
    moveX: -s * f + c * r, moveZ: -c * f - s * r, aim: view.aimPoint(match),
    fire: firing || wantFire, jump: wantJump, block: wantBlock, reload: wantReload,
  };
  wantFire = wantJump = wantBlock = wantReload = false;
  return cmd;
}

/** Saves the match as a file that replays it exactly, for bug reports. It holds no names or addresses. */
async function saveRecording(): Promise<void> {
  if (!rec) { hud.toast(net?.role === 'guest' ? 'Only the host can save a recording' : 'Nothing to save yet, start a match first'); return; }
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
/** Puts a new match on screen. player: who sits at this screen. */
function begin(m: Match, player: 0 | 1): void {
  match = m;
  me = view.me = player;
  view.offset = [v3(), v3()];
  bots = [new Bot(seed()), new Bot(seed())];
  lastPhase = null;
  clearInput();
  $('pick').hidden = true;
  show('play');
  lock();
}
function start(target: number): void {
  sound.unlock();
  rec = new Recorder(target, [false, true], seed());
  begin(rec.match, 0);
}
function toMenu(): void {
  net?.link.close();
  net = null;
  me = view.me = 0;
  view.offset = [v3(), v3()];
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  match = new Match(999, [true, true], seed());
  bots = [new Bot(seed()), new Bot(seed())];
  lastPhase = null;
  $('pick').hidden = true;
  show('menu');
}
function pause(): void {
  clearInput();
  show('paused');
  if (locked) document.exitPointerLock();
}
function choose(i: number): void {
  if (match.phase !== 'pick' || match.picker !== me || match.phaseT < 0.35) return;
  if (net?.role === 'guest') {
    if (net.sentPick === match.round) return;
    net.sentPick = match.round;
    net.link.send({ t: 'pick', g: net.game, i, round: match.round });
    hud.reveal(i);
  } else rec?.pick(i);
  lock();
}
const wantedRounds = (): number => Math.max(1, Math.min(999, Math.floor(Number($<HTMLInputElement>('target-input').value)) || ROUND.defaultTarget));
$('startForm').addEventListener('submit', (e) => { e.preventDefault(); start(wantedRounds()); });

function lobby(title: string, text: string, o: { link?: string; ready?: boolean } = {}): void {
  $('lobbyTitle').textContent = title;
  $('lobbyText').textContent = text;
  $('linkRow').hidden = !o.link;
  if (o.link) $<HTMLInputElement>('link').value = o.link;
  $('ready').hidden = !o.ready;
  show('lobby');
}
function connect(role: 'host' | 'guest', target: number): Online {
  const o: Online = {
    role, target, game: 0, met: false, meReady: false, foeReady: false, foeAway: false, sentPick: 0, host: null, guest: null,
    link: new Link({
      open: () => o.link.send({ t: 'hello', v: VERSION, target }),
      message: (m) => { if (net === o) onMessage(o, m); },
      closed: (reason) => {
        if (net !== o) return;
        if (document.pointerLockElement) document.exitPointerLock();
        toMenu();
        lobby('Not connected', reason);
      },
    }),
  };
  net = o;
  return o;
}
function onMessage(o: Online, m: { t: string } & Record<string, unknown>): void {
  if (m.t === 'hello') {
    if (o.met) return;
    if (m.v !== VERSION) { toMenu(); lobby('Different versions', 'You and your friend have different versions of the game open. Both reload the page, then try again.'); return; }
    o.met = true;
    if (o.role === 'guest') o.target = Math.max(1, Math.min(999, Math.floor(Number(m.target)) || ROUND.defaultTarget));
    lobby('Your friend is here', `First to ${o.target} rounds wins. The match starts when both of you are ready.`, { ready: true });
    updateReady();
    sound.go();
  } else if (m.t === 'ready') { if (m.g === o.game + 1) { o.foeReady = true; updateReady(); beginOnline(o); } }
  else if (m.t === 'away') o.foeAway = m.v === true;
  else if (o.role === 'host') {
    if (m.t === 'in') o.host?.receive(m as unknown as InputMsg);
    else if (m.t === 'pick' && m.g === o.game && match.phase === 'pick' && match.picker === 1 && m.round === match.round) rec?.pick(Number(m.i));
  } else if (m.t === 'st') {
    // The first state of a new game is also the signal that it has started.
    if (m.g === o.game + 1 && o.meReady) {
      o.game++;
      o.meReady = o.foeReady = false;
      o.sentPick = 0;
      o.guest = new GuestSync(o.game);
      const next = new Match(o.target, [false, false], 1);
      next.predict = true;
      next.events = [];
      rec = null;
      begin(next, 1);
    }
    o.guest?.receive(m as unknown as StateMsg);
  }
}
function beginOnline(o: Online): void {
  if (o.role !== 'host' || !o.meReady || !o.foeReady) return;
  o.game++;
  o.meReady = o.foeReady = false;
  o.host = new HostSync(o.game);
  rec = new Recorder(o.target, [false, false], seed());
  begin(rec.match, 0);
}
function setReady(): void {
  if (!net || net.meReady) return;
  sound.unlock();
  net.meReady = true;
  net.link.send({ t: 'ready', g: net.game + 1 });
  updateReady();
  beginOnline(net);
}
function updateReady(): void {
  const waiting = !!net?.meReady;
  for (const id of ['ready', 'rematch']) $<HTMLButtonElement>(id).disabled = waiting;
  $('ready').textContent = waiting ? 'Waiting for your friend' : 'Ready';
  $('rematch').textContent = waiting ? 'Waiting for your friend' : net?.foeReady ? 'Rematch (your friend is ready)' : 'Rematch';
}
$('invite').onclick = async () => {
  sound.unlock();
  const code = newCode(), o = connect('host', wantedRounds());
  lobby('Play with a friend', 'Creating the invitation link...');
  await o.link.host(code);
  if (net !== o || o.met) return;
  lobby('Play with a friend', `Send this link to your friend and keep this page open. First to ${o.target} rounds wins.`, { link: `${location.origin}${location.pathname}#join=${code}` });
};
$('copy').onclick = async () => {
  const f = $<HTMLInputElement>('link');
  f.select();
  try { await navigator.clipboard.writeText(f.value); hud.toast('Link copied'); } catch { hud.toast('Press Ctrl+C to copy'); }
};
$('ready').onclick = setReady;
$('leave').onclick = toMenu;
document.addEventListener('visibilitychange', () => net?.link.send({ t: 'away', v: document.hidden }));
addEventListener('pagehide', () => net?.link.close());
addEventListener('hashchange', () => { if (invitation()) location.reload(); });
const invitation = (): string | null => {
  const code = location.hash.startsWith('#join=') ? location.hash.slice(6) : '';
  return CODE.test(code) ? code : null;
};
$('resume').onclick = () => { show('play'); if (match.phase !== 'pick' || match.picker !== me) lock(); };
$('quit').onclick = toMenu;
$('toMenu').onclick = toMenu;
$('rematch').onclick = () => { if (net) setReady(); else start(match.target); };

// ---------- Events from the game rules turned into pictures and sound ----------
function onEvent(e: GameEvent): void {
  const quiet = attract(), my = match.players[me], fx = view.fx;
  const vol = (p: { x: number; y: number; z: number }): number => (quiet ? 0 : 1 / (1 + dist(p, my.pos) * 0.055));
  const char = (id: 0 | 1) => view.chars[view.slot(id)], color = (id: 0 | 1): string => COLORS[view.slot(id)];
  switch (e.type) {
    case 'roundStart':
      view.startRound(match);
      view.chars.forEach((c) => c.bounce(4));
      break;
    case 'go': if (!quiet) sound.go(); break;
    case 'shoot': {
      const c = char(e.id), s = match.players[e.id].stats;
      c.kick = 1;
      fx.burst(c.muzzle, 5, 5, 0.09, '#ffe2a8', { glow: 2.5, life: 0.14, g: 0 });
      fx.flash(c.muzzle, 22, color(e.id));
      if (e.id === me && !quiet) fx.shake(0.13 + Math.min(0.15, s.bulletSize * 0.2));
      sound.shoot(vol(e.pos), 0.8 + s.bulletSize * 1.3);
      break;
    }
    case 'jump': case 'doubleJump':
      char(e.id).bounce(e.type === 'jump' ? 4 : 5);
      fx.burst(e.pos, e.type === 'jump' ? 6 : 12, 3.5, 0.11, e.type === 'jump' ? '#cfc4ea' : color(e.id), { glow: 0.9, life: 0.4, g: 2 });
      sound.jump(vol(e.pos), e.type === 'doubleJump');
      break;
    case 'land':
      char(e.id).bounce(-4.5);
      fx.burst(e.pos, 7, 3, 0.1, '#cfc4ea', { glow: 0.7, life: 0.35, g: 3 });
      sound.land(vol(e.pos));
      break;
    case 'block': sound.block(vol(e.pos)); char(e.id).bounce(3); break;
    case 'reflect':
      fx.burst(e.pos, 16, 9, 0.09, '#b9c9ff', { glow: 2.4, life: 0.35 });
      fx.wave(e.pos, 1.5, 0.25, '#8fa8ff');
      if (!quiet && e.id === me) fx.shake(0.25);
      sound.reflect(vol(e.pos));
      break;
    case 'hit':
      char(e.id).hurt();
      fx.burst(e.pos, 12 + Math.min(20, e.damage * 0.4), 8, 0.13, color(e.id), { dir: e.dir, glow: 1.5 });
      if (quiet) break;
      sound.hit(vol(e.pos));
      if (e.id === me) { fx.shake(0.3 + e.damage * 0.006); hud.hurt(e.damage); }
      else if (e.dir.y !== 1) { hud.hitMark(match.players[1 - me].hp <= 0); sound.confirm(); }
      break;
    case 'impact':
      fx.burst(e.pos, 7, 5, 0.07 + e.size * 0.2, color(e.owner), { dir: e.n, glow: 1.6, life: 0.3 });
      sound.impact(vol(e.pos));
      break;
    case 'bounce':
      fx.burst(e.pos, 5, 4, 0.07, '#5dff8f', { dir: e.n, glow: 1.8, life: 0.25 });
      sound.ricochet(vol(e.pos));
      break;
    case 'explode':
      fx.wave(e.pos, e.radius, 0.35, '#ff7a3c');
      fx.wave(e.pos, e.radius * 0.6, 0.2, '#fff0c0');
      fx.burst(e.pos, 24, 5 + e.radius * 3, 0.2, '#ff9a4a', { glow: 2, life: 0.5, g: 6 });
      fx.burst(e.pos, 10, 3 + e.radius, 0.34, '#4a3550', { glow: 0.8, life: 0.7, g: -2 });
      fx.flash(e.pos, 90, '#ff9a4a');
      if (!quiet) fx.shake(0.75 / (1 + dist(e.pos, my.pos) * 0.16));
      sound.explode(vol(e.pos));
      break;
    case 'fallBounce':
      view.world.hitField(e.pos, clock);
      fx.burst(e.pos, 40, 13, 0.18, e.saved ? '#b9c9ff' : view.world.fieldColor(), { dir: { x: 0, y: 0.8, z: 0 }, glow: 2, life: 0.8 });
      char(e.id).bounce(7);
      if (!quiet && e.id === me) { fx.shake(0.5); if (e.saved) hud.toast('Fall blocked'); }
      sound.field(vol(e.pos), e.saved);
      break;
    case 'death':
      fx.burst(e.pos, 130, 17, 0.26, color(e.id), { glow: 1.7, life: 1.3, g: 12 });
      fx.burst(e.pos, 40, 9, 0.15, '#ffffff', { glow: 2, life: 0.9 });
      fx.wave(e.pos, 5.5, 0.55, color(e.id));
      fx.flash(e.pos, 160, color(e.id));
      if (!quiet) { fx.shake(0.9); sound.death(Math.max(0.6, vol(e.pos))); }
      break;
    case 'reload': if (e.id === me) sound.reload(vol(e.pos)); break;
    case 'reloaded': if (e.id === me) sound.reloaded(vol(e.pos)); break;
    case 'picked':
      if (quiet) break;
      sound.picked();
      if (net && e.id !== me) hud.toast(`${foeName()} took ${cardById(e.card)?.name}`);
      break;
    default: break;
  }
}

let lastPhase: Phase | null = null, lastCount = 0, revealed = false;
/** Overlays and banners that depend on the phase of the match. */
function updatePhase(): void {
  if (mode !== 'play' && !(net && mode === 'paused')) return;
  const p = match.phase;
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

  let running = mode !== 'paused' && mode !== 'end', notice = '';
  if (net && !attract() && mode !== 'end') {
    // Online there is no pause, but the match waits when the other side cannot play.
    if (net.foeAway) notice = 'Your friend has switched to another window';
    else if (net.link.silence > 3) notice = 'Waiting for your friend\'s connection';
    running = !notice;
  }
  $('notice').hidden = !notice;
  $('notice').textContent = notice;
  const slow = match.phase === 'roundOver' && match.phaseT < 0.5 ? 0.3 : 1; // short slow motion on a kill
  const dt = running ? real * slow : 0;
  clock += dt;
  // Slow motion is only for the picture online: slowing the rules on both sides would add delay.
  acc += net && running && !attract() ? real : dt;
  if (net?.guest && running) {
    net.guest.apply(match, dt).forEach(onEvent);
    view.offset = net.guest.offset;
  }
  while (acc >= DT) {
    acc -= DT;
    if (net?.guest?.blocked && !attract()) continue;
    const mine = attract() || (mode === 'play' && auto) ? bots[me].think(match, me) : mode === 'play' ? humanCmd() : restCmd();
    if (net?.guest && !attract()) {
      const r = net.guest.step(match, mine);
      if (r.msg) net.link.send(r.msg);
      r.events.forEach(onEvent);
      continue;
    }
    const host = attract() ? null : net?.host;
    const cmds: [Cmd, Cmd] = [mine, host ? host.next(match) : bots[1].think(match, 1)];
    if (rec?.match === match) rec.step(cmds);
    else match.step(cmds); // the bots behind the menu
    const events = match.events;
    match.events = [];
    if (host) {
      const msg = host.after(match, events, net!.link.busy && match.phase !== 'matchOver');
      if (msg) net!.link.send(msg);
    }
    events.forEach(onEvent);
  }
  if (auto && mode === 'play') {
    view.yaw = match.players[me].yaw;
    view.pitch = match.players[me].pitch;
    if (match.phase === 'pick' && match.picker === me && match.phaseT > 1.5) choose(0);
  }
  updatePhase();
  if (mode === 'play' || (net && mode === 'paused')) hud.update(match, me, match.players[me].stats.spread * 160 + view.chars[0].kick * 7);
  view.render(match, acc / DT, dt, real, clock, attract());
}
if (import.meta.env.DEV) Object.assign(window, { game: { get match() { return match; }, get mode() { return mode; }, get net() { return net; }, view } });
requestAnimationFrame(frame);

const invited = invitation();
if (invited) {
  const o = connect('guest', ROUND.defaultTarget);
  lobby('Joining your friend', 'Connecting...');
  void o.link.join(invited);
}
