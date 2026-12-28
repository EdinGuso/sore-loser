import { Input } from './input.ts';
import { codeIn, joinRoom, openRoom } from './net.ts';
import type { Line } from './net.ts';
import { loadSettings, saveSettings } from './settings.ts';
import { Bot } from './sim/bot.ts';
import { CARDS } from './sim/cards.ts';
import { DT, ROUND } from './sim/config.ts';
import { cleanName, GuestLobby, HostLobby } from './sim/lobby.ts';
import type { LobbyEvents, LobbyLink } from './sim/lobby.ts';
import type { Cmd, GameEvent, Match, Phase } from './sim/match.ts';
import { menuPlay } from './sim/play.ts';
import type { Play } from './sim/play.ts';
import type { Recorder } from './sim/recording.ts';
import { cleanOptions, FUN } from './sim/rules.ts';
import type { Options } from './sim/rules.ts';
import type { Row } from './sim/tally.ts';
import { Sound } from './view/audio.ts';
import { showResults } from './view/end.ts';
import { showEvent, surround } from './view/events.ts';
import { heatOf } from './view/heat.ts';
import { $, Hud, make } from './view/hud.ts';
import { showTeams } from './view/lobby.ts';
import { changes, describe, OptionsPanel, summary } from './view/options.ts';
import { COLORS, View } from './view/view.ts';

type Mode = 'menu' | 'message' | 'lobby' | 'play' | 'paused' | 'end';

const view = new View($<HTMLCanvasElement>('view'));
const hud = new Hud();
const sound = new Sound();
const seed = (): number => (Math.random() * 2 ** 32) >>> 0;
const settings = loadSettings();

// Development only: "?auto" lets a bot play for you in a match too, for hands-free testing. "?teams=4" starts matches
// with 4 players on each side, "?teams=2-3" with you and a bot against three. "?rounds=2" and "?fights=1" set those.
const dev = new URLSearchParams(import.meta.env.DEV ? location.search : '');
const auto = dev.has('auto');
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
const attract = (): boolean => mode === 'menu' || mode === 'lobby' || mode === 'message';
const duel = (): boolean => play.match.players.length === 2;
/** Whether the player who sits here still has a card to choose. */
const canPick = (): boolean => play.match.phase === 'pick' && play.match.picks.some((p) => p.id === play.me && p.chosen === null);
const onEvent = (e: GameEvent): void => showEvent(e, play.match, { view, hud, sound }, attract(), names);

// ---------- Input ----------
const input = new Input($<HTMLCanvasElement>('view'), {
  playing: () => mode === 'play' && !picking(),
  look: (dx, dy) => {
    view.yaw -= dx;
    view.pitch = Math.max(-1.45, Math.min(1.45, view.pitch - dy));
  },
  watch: (by) => {
    if (view.watch === play.me) return false;
    view.watchNext(play.match, by);
    return true;
  },
  key: (key, e) => {
    if (key === 'F8' && !e.repeat) { e.preventDefault(); void saveRecording(); return true; }
    if (key === 'KeyM' && !e.repeat) { settings.muted = !settings.muted; applySettings(); hud.toast(settings.muted ? 'Sound off' : 'Sound on'); return true; }
    if (key === 'KeyF' && !e.repeat) { $('fps').hidden = !$('fps').hidden; return true; }
    if (key === 'Escape' && mode === 'paused') { resume(); return true; }
    if (key === 'Escape' && mode === 'message') { toMenu(); return true; }
    if (mode !== 'play') return false;
    if (play.match.phase === 'pick') {
      const i = ['1', '2', '3'].indexOf(e.key);
      if (i >= 0) choose(i);
      if (key !== 'Escape') return true;
    }
    if (key === 'Escape' && !input.locked) { pause(); return true; }
    if (key === 'KeyV' && !e.repeat) { view.firstPerson = !view.firstPerson; hud.toast(view.firstPerson ? 'First person' : 'Third person'); return true; }
    return false;
  },
  released: () => { if (mode === 'play' && !(lobby?.online && document.hidden) && !picking() && play.match.phase !== 'matchOver') pause(); },
});
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => sound.unlock(), { once: true }); // music on the start screen
addEventListener('blur', () => { if (lobby?.online) input.clear(); else if (mode === 'play') pause(); });

/** What the player who sits here does in the next step. */
const command = (m: Match): Cmd => (attract() || (mode === 'play' && auto) ? bot.think(m, play.me) : mode === 'play' ? input.command(view.yaw, view.aimPoint(m)) : input.rest());

/** Saves the match as a file that replays it exactly, for bug reports. It holds no names or addresses. */
async function saveRecording(): Promise<void> {
  if (!rec) { hud.toast(lobby?.role === 'guest' ? 'Only the host can save a recording' : 'Nothing to save yet, start a match first'); return; }
  const r = rec.save();
  const zip = new Blob([JSON.stringify(r)]).stream().pipeThrough(new CompressionStream('gzip'));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(await new Response(zip).blob());
  a.download = `sore-loser-${r.date.slice(0, 19).replaceAll(':', '-')}.json.gz`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  hud.toast('Recording saved in your downloads');
}

// ---------- Personal settings ----------
function applySettings(): void {
  const { calm, muted, volume, effects, music, mouse, name } = settings;
  view.world.calm = view.fx.calm = hud.calm = calm;
  document.body.classList.toggle('calm', calm);
  sound.set(muted, volume / 100, effects / 100, music / 100, calm);
  input.speed = mouse / 100;
  $<HTMLInputElement>('name').value = name;
  $<HTMLInputElement>('calm').checked = calm;
  $<HTMLInputElement>('soundOn').checked = !muted;
  for (const [id, value] of Object.entries({ volume, effects, music })) $<HTMLInputElement>(id).value = String(value);
  $<HTMLInputElement>('mouse').value = String(mouse);
  $('mouseValue').textContent = `${mouse}%`;
  saveSettings(settings);
}
for (const id of ['name', 'calm', 'soundOn', 'volume', 'effects', 'music', 'mouse'] as const) {
  const field = $<HTMLInputElement>(id);
  field.addEventListener(id === 'name' ? 'change' : 'input', () => {
    if (id === 'name') settings.name = cleanName(field.value) || settings.name;
    else if (id === 'calm') settings.calm = field.checked;
    else if (id === 'soundOn') settings.muted = !field.checked;
    else settings[id] = Number(field.value);
    if (id === 'volume') settings.muted = false;
    applySettings();
    if (id === 'volume' || id === 'effects' || id === 'soundOn') { sound.unlock(); sound.tick(); }
  });
}

// ---------- Screens ----------
function show(m: Mode): void {
  mode = m;
  document.body.dataset.mode = m;
  for (const id of ['menu', 'message', 'lobby', 'end'] as const) $(id).hidden = m !== id;
  $('pause').hidden = m !== 'paused';
  $('hud').hidden = m !== 'play' && m !== 'paused';
  $(m === 'paused' ? 'pause' : m === 'lobby' ? 'lobby' : 'menu').querySelector('.slot')!.append($('settings'));
  if (m === 'menu') $('soloText').textContent = `${settings.sizes.join(' against ')} | ${summary(settings.options)}`;
  if (m === 'lobby') showLobby();
  if (m === 'paused') {
    $('pauseTitle').textContent = lobby?.online ? 'Menu' : 'Paused';
    $('pauseText').textContent = lobby?.online ? 'The match goes on while this is open.' : '';
    $('pauseRules').textContent = describe(lobbyOptions()).join(' | ');
    $('toLobby').hidden = lobby?.role !== 'host';
    $('toLobby').textContent = lobby?.online ? 'End the match for everybody' : 'Teams and options';
    $('quit').textContent = lobby?.online ? 'Leave the game' : 'Back to start';
  }
  if (m === 'end') {
    $('rematch').textContent = lobby?.online ? 'Rematch' : 'Play again';
    $('endLobby').textContent = 'Teams and options';
    $('endLobby').hidden = !!lobby?.online;
  }
  // So that the keyboard works right away.
  if (m === 'paused') $('resume').focus();
  if (m === 'end') $('rematch').focus();
}
const lobbyOptions = (): Options => (lobby?.role === 'guest' ? lobby.state?.options : lobby?.options) ?? {};
function message(title: string, text: string, back = 'Back to start'): void {
  $('messageTitle').textContent = title;
  $('messageText').textContent = text;
  $('messageBack').textContent = back;
  show('message');
  $('messageBack').focus();
}

function setPlay(p: Play): void {
  play = p;
  rename();
  view.setup(p.match, p.me, names);
  bot = new Bot(seed());
  lastPhase = null;
  $('pick').hidden = true;
}
/** Takes over the names of the match, at its start and when a bot plays on for somebody. */
function rename(): void {
  names = play.match.players.map(({ id }) => (id === play.me ? 'You' : lobby?.names[id] ?? ''));
  hud.setup(play.match, play.me, names);
  view.tags.setup(play.match, play.me, names);
  $('myName').textContent = duel() ? 'YOU' : 'YOUR TEAM';
  $('foeName').textContent = duel() ? names[1 - play.me] : 'OTHER TEAM';
}
/** Puts a new match on screen. */
function begin(p: Play): void {
  setPlay(p);
  rec = p.recorder;
  rows = null;
  input.clear();
  sound.unlock();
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
function pause(): void {
  input.clear();
  show('paused');
  input.release();
}
function resume(): void { show('play'); if (!canPick()) input.lock(); }
function choose(i: number): void {
  if (play.match.phaseT < 0.35 || !play.pick(i)) return;
  hud.reveal(i); // a guest waits for the host
  input.lock();
}

// ---------- Lobby ----------
const events: LobbyEvents = {
  changed: () => { if (mode === 'lobby') showLobby(); else if (mode === 'message' && lobby?.role === 'guest' && lobby.state) show('lobby'); },
  start: begin,
  stopped: () => { setPlay(menuPlay(seed)); input.release(); show('lobby'); },
  left: (name) => {
    const inMatch = lobby?.play && mode !== 'end' && !attract();
    hud.toast(inMatch ? `${name} has left. A bot plays on.` : `${name} has left`);
    if (inMatch) rename();
  },
  rows: (r) => { rows = r; if (mode === 'end') showResults(play.match, play.me, names, rows); },
};
const options = new OptionsPanel($('options'), (o) => {
  if (lobby?.role !== 'host') return;
  lobby.setOptions(o);
  settings.options = lobby.options;
  saveSettings(settings);
});
/** Runs something on the lobby of the host. Guests can only switch their own team. */
const asHost = (run: (l: HostLobby) => void): void => {
  if (lobby?.role !== 'host') return;
  run(lobby);
  if (!lobby.online) { const { sizes, state } = lobby, own = state.seats[0].team; settings.sizes = [sizes[own], sizes[1 - own]]; saveSettings(settings); }
};
let lastOptions: Options | null = null; // null until a guest has seen them for the first time

function showLobby(): void {
  const s = lobby?.state;
  if (!lobby || !s) return;
  const host = lobby.role === 'host', { online } = lobby, waits = s.me < 0, me = s.seats[s.me];
  $('lobbyTitle').textContent = !online ? 'Set up your match' : waits ? 'Match running' : host ? 'Your game' : `${s.seats[0].name}'s game`;
  $('codeBox').hidden = !online;
  $('roomCode').textContent = code ? `${code.slice(0, 3)} ${code.slice(3)}`.toUpperCase() : '... ...';
  $<HTMLButtonElement>('copy').disabled = !code;
  $<HTMLInputElement>('link').value = code ? `${location.origin}${location.pathname}#join=${code}` : '';
  showTeams(s, host, {
    switchTeam: (i) => { if (lobby?.role === 'guest') lobby.switchTeam(); else asHost((l) => { if (!l.switchTeam(i)) hud.toast('The other team is full'); }); },
    remove: (i) => asHost((l) => l.remove(i)),
    addBot: (team) => asHost((l) => l.addBot(team)),
    fill: (n) => asHost((l) => l.fill(n)),
    shuffle: () => asHost((l) => l.shuffle()),
  });
  options.update(s.options, host, Math.max(1, ...[0, 1].map((t) => s.seats.filter((x) => x.team === t).length)));
  $('changed').replaceChildren(...describe(s.options).map((t) => make('span', '', t)));
  const guests = s.seats.filter((x) => x.kind === 'guest'), missing = guests.filter((x) => !x.ready).length, empty = [0, 1].some((t) => !s.seats.some((x) => x.team === t));
  $('lobbyNote').textContent = s.waiting.length ? `Waiting for the next match: ${s.waiting.join(', ')}`
    : online ? 'You connect directly to each other. Host and guest can see each other\'s internet address, so play with people you know.' : '';
  $('leave').textContent = online ? 'Leave' : 'Back to start';
  $('ready').hidden = host || waits;
  $('go').hidden = !host;
  if (me) $('ready').textContent = me.ready ? 'Not ready' : 'Ready';
  $('ready').classList.toggle('waiting', !!me?.ready);
  $<HTMLButtonElement>('go').disabled = empty;
  $('go').textContent = missing ? 'Start anyway' : 'Start match';
  $('go').classList.toggle('waiting', missing > 0);
  $('lobbyText').textContent = waits ? `It stands ${s.score.join(' : ')}. You play from the next match on.`
    : empty ? 'Each team needs somebody.'
    : !host ? (me!.ready ? 'Waiting for the host to start.' : 'Press Ready when you like the teams and options.')
    : !online ? '' : !guests.length ? 'Friends type the code or open the link. Keep this page open.'
    : missing ? `${missing} not ready yet` : 'Everybody is ready';
  const changed = lastOptions ? changes(lastOptions, s.options) : [];
  if (!host && changed.length) hud.toast(`The host changed: ${changed.join(', ')}`);
  lastOptions = s.options;
}

function openLobby(online: boolean): HostLobby {
  sound.unlock();
  leave();
  lastOptions = settings.options;
  const l = lobby = new HostLobby(settings.name, settings.options, online && !dev.has('teams') ? [1, 1] : settings.sizes, online, seed, events);
  if (online) {
    line = openRoom({
      code: (c) => { if (lobby !== l) return; code = c; showLobby(); },
      failed: (reason) => { if (lobby === l) { toMenu(); message('No connection', reason); } },
      message: (m, from) => { if (lobby === l) l.receive(m, from); },
      left: (from) => { if (lobby === l) l.left(from); },
    });
  }
  return l;
}
function join(c: string): void {
  leave();
  code = c;
  // Whoever reloads the page comes back to the same game.
  history.replaceState(null, '', `${location.pathname}${location.search}#join=${c}`);
  lastOptions = null;
  message('Joining', 'Connecting to the host...', 'Cancel');
  const mine: Line = line = joinRoom(c, {
    open: (to) => {
      link = to;
      const l = lobby = new GuestLobby(to, events);
      l.hello(settings.name, token(), document.hidden);
    },
    message: (m) => { if (line === mine && lobby?.role === 'guest') lobby.receive(m); },
    closed: (reason) => { if (line === mine) { toMenu(); message('Not connected', reason); } },
  });
}
/** The same for this tab until it is closed, so that a host can send somebody away for good. */
function token(): string {
  try {
    const old = sessionStorage.getItem('sore-loser-tab') ?? crypto.randomUUID();
    sessionStorage.setItem('sore-loser-tab', old);
    return old;
  } catch { return ''; }
}

$('soloForm').addEventListener('submit', (e) => { e.preventDefault(); openLobby(false).start(); });
$('setup').onclick = () => { openLobby(false); show('lobby'); };
$('invite').onclick = () => { openLobby(true); show('lobby'); };
$('joinForm').addEventListener('submit', (e) => {
  e.preventDefault();
  sound.unlock();
  const c = codeIn($<HTMLInputElement>('code').value);
  if (c) join(c); else hud.toast('A code has 6 letters and numbers');
});
$('messageBack').onclick = toMenu;
$('leave').onclick = toMenu;
$('ready').onclick = () => { sound.unlock(); if (lobby?.role === 'guest') lobby.ready(!lobby.state?.seats[lobby.state.me]?.ready); };
$('go').onclick = () => asHost((l) => { l.start(); });
$('copy').onclick = async () => {
  const f = $<HTMLInputElement>('link');
  try { await navigator.clipboard.writeText(f.value); hud.toast('Link copied. Send it to your friends'); } catch { f.hidden = false; f.select(); hud.toast('Press Ctrl+C to copy'); }
};
$('resume').onclick = resume;
$('quit').onclick = toMenu;
$('toLobby').onclick = () => {
  const b = $('toLobby'), sure = 'Sure? Click again to end it';
  if (lobby?.online && b.textContent !== sure) { b.textContent = sure; return; }
  asHost((l) => l.stop());
};
$('toMenu').onclick = toMenu;
const backToLobby = (): void => { setPlay(menuPlay(seed)); show('lobby'); };
$('endLobby').onclick = backToLobby;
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
let lastPhase: Phase | null = null, lastCount = 0;
/** Overlays and banners that depend on the phase of the match. */
function updatePhase(): void {
  if (mode !== 'play' && !(lobby?.online && mode === 'paused')) return;
  const { match, me } = play, { phase: p, score, fights, rules } = match, mine = match.players[me].team, other = 1 - mine;
  if (p !== lastPhase) {
    lastPhase = p;
    lastCount = 0;
    hud.setHeat(heatOf(match, false)); // without the calmer start, because it only changes here
    if (p === 'pick') {
      hud.banner('');
      sound.deal(hud.showPick(match, me, choose));
      if (canPick()) { input.clear(); input.release(); }
    }
    if (!picking()) $('pick').hidden = true;
    if (p !== 'countdown') hud.matchPoint('', match);
    if (p === 'fightOver') {
      const w = match.winner, what = match.roundWon ? 'ROUND' : 'FIGHT';
      if (w === null) hud.banner('DRAW', 'No point, play again');
      else hud.banner(`${what} ${w === mine ? 'WON' : 'LOST'}`, match.roundWon ? `${score[mine]} : ${score[other]}` : `${fights[mine]} : ${fights[other]} in this round`, COLORS[w === mine ? 0 : 1]);
      if (match.roundWon) hud.confetti([COLORS[w === mine ? 0 : 1], ...match.players.filter((q) => q.team === w).flatMap((q) => q.cards.map((c) => CARDS[c].color)), '#ffffff']);
    }
    if (p === 'matchOver') {
      const won = score[mine] > score[other];
      $('endTitle').textContent = won ? (duel() ? 'You win' : 'Your team wins') : `${duel() ? names[1 - me] : 'The other team'} wins`;
      $('endTitle').style.color = COLORS[won ? 0 : 1];
      $('endScore').textContent = `Final score ${score[mine]} : ${score[other]}`;
      showResults(match, me, names, rows);
      view.showPodium(match, won ? mine : other);
      hud.banner('');
      show('end');
      input.release();
      sound.result(won);
    }
  }
  if (picking()) hud.updatePick(match, me);
  if (p === 'countdown') {
    const n = Math.ceil((ROUND.countdown - match.phaseT) / (ROUND.countdown / 3));
    // Whether a team needs just one more fight.
    const close = [0, 1].filter((t) => fights[t] === rules.fights - 1), last = close.filter((t) => score[t] === rules.rounds - 1);
    const small = [`Round ${score[0] + score[1] + 1}`, match.arena.name, match.fun ? `${FUN[match.fun].name}: ${FUN[match.fun].text}` : '', !last.length && close.length && rules.fights > 1 ? 'Round point' : ''];
    if (n !== lastCount && n > 0) {
      lastCount = n;
      sound.tick(heatOf(match));
      if (last.length) sound.heartbeat();
      hud.banner(String(n), small.filter(Boolean).join(' | '));
    }
    hud.matchPoint(last.length > 1 ? 'Last round' : last.length ? 'Match point' : '', match);
  }
  if (p === 'fight') {
    const rising = match.overtime >= 0 && match.overtime < 2.5;
    if (rising && !lastCount) { lastCount = 1; sound.siren(); }
    hud.banner(rising ? 'THE FIELD IS RISING' : match.phaseT < 0.6 ? 'FIGHT' : '');
  }
}

// The screens are drawn for 1280 x 720 and grow and shrink with the window.
function fit(): void { document.body.style.setProperty('--ui', String(Math.min(2, Math.max(0.5, Math.min(innerWidth / 1280, innerHeight / 720))))); }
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
    $('fps').textContent = `${Math.round(frames / fpsT)} fps | slowest frame ${(worst * 1000).toFixed(0)} ms${link?.ping ? ` | ping ${link.ping} ms` : ''}`;
    frames = fpsT = worst = 0;
  }
  if (!document.hidden && real < 0.1) view.watchSpeed(real);

  // Online there is no pause, but the match waits when the other side cannot play.
  const online = lobby?.online && !attract(), waiting = online && mode !== 'end' ? lobby!.waitFor : null;
  const running = mode !== 'end' && (online ? !waiting : mode !== 'paused');
  const who = lobby?.role === 'guest' ? 'The host' : names[1 - play.me];
  $('notice').hidden = !waiting;
  $('notice').textContent = !waiting ? '' : waiting === 'away' ? `${who} has switched to another window` : `Waiting for the connection: ${who}`;
  $('grab').hidden = mode !== 'play' || input.locked || auto || picking();
  const { phase, phaseT, rules, score } = play.match;
  // Short slow motion on a kill, longer when it decides the match.
  const slow = !settings.calm && phase === 'fightOver' && phaseT < (Math.max(...score) >= rules.rounds ? 0.9 : 0.5) ? 0.3 : 1;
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
  }
  if ((auto || attract()) && canPick()) {
    const i = bot.pick(match);
    if (i !== null) { if (attract()) play.pick(i); else choose(i); }
  }
  updatePhase();
  if (mode === 'play' || (online && mode === 'paused')) {
    hud.update(match, me, view.watch, match.players[me].stats.spread * 160 + view.chars[me].kick * 7);
    hud.showPlayers(match, me, input.holds('Tab'));
  }
  view.render(match, acc / DT, dt, real, clock, attract());
  surround(match, { view, sound }, running && !attract());
}
if (import.meta.env.DEV) Object.assign(window, { game: { get match() { return play.match; }, get mode() { return mode; }, get lobby() { return lobby; }, view, sound } });
$('flashNote').hidden = settings.warned;
settings.warned = true;
applySettings();
setPlay(play);
show('menu');
requestAnimationFrame(frame);
const first = invited();
if (first) join(first);
