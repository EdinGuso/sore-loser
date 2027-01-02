// The match on the screen: its people, banners and cards, and the main loop.
import { FrameRate } from './frame-rate.ts';
import { saveSettings } from './settings.ts';
import { Bot } from '../sim/bots/bot.ts';
import { CARDS } from '../sim/cards/cards.ts';
import { DT, ROUND } from '../sim/config.ts';
import type { Cmd, GameEvent, Match } from '../sim/match/match.ts';
import { menuPlay } from '../sim/match/play.ts';
import type { Play } from '../sim/match/play.ts';
import { RangePlay } from '../sim/match/range.ts';
import { FUN } from '../sim/rules.ts';
import { showResults } from '../view/menus/end.ts';
import { announce, showEvent, surround } from '../view/match/events.ts';
import { heatOf } from '../view/match/heat.ts';
import { $ } from '../view/hud/hud.ts';
import type { Banner } from '../view/hud/hud.ts';
import { countIntro, showIntro } from '../view/hud/intro.ts';
import { DONE, scribble } from '../view/menus/pause.ts';
import { COLORS } from '../view/match/view.ts';
import { arenaName, t } from '../words/words.ts';
import { view, hud, pick, range, sound, seed, settings, auto } from './setup.ts';
import { input, holdMouse } from './controls.ts';
import { mode, attract, pausedAt, show, showPause } from './screens.ts';
import { lobby, link, rows } from './lobby-screen.ts';

export let play: Play = menuPlay(seed);
export let names: string[] = [];
let bot = new Bot(seed()); // plays for you behind the menu
/** While cards are on screen, the mouse belongs to them. */
export const picking = (): boolean => play.match.phase === 'pick' || play.match.phase === 'reveal';
const duel = (): boolean => play.match.players.length === 2;
/** Whether the player who sits here still has a card to choose. */
const canPick = (): boolean => play.match.phase === 'pick' && play.match.picks.some((p) => p.id === play.me && p.chosen === null);
/** The same on the screen: a guest waits for the host after choosing. Until the cards are drawn, `chosen` is still that of the last time. */
export const choosing = (): boolean => canPick() && !(pick.chosen && !$('pick').hidden);
/** Whether pointing at something helps: at the own cards, and at a board with so many that they have no words. */
export const pointing = (): boolean => picking() && (play.match.picks.length > 4 || choosing());
const onEvent = (e: GameEvent): void => { if (!range.hides(e)) showEvent(e, play.match, { view, hud, sound }, attract(), names); if (range.play) range.show(e, (p) => view.onScreen(p)); };
/** What the player who sits here does in the next step. */
const command = (m: Match): Cmd => (attract() || (mode === 'play' && auto) ? bot.think(m, play.me) : mode === 'play' && !range.open ? input.command(view.lens.yaw, view.aimPoint(m), view.lens.view) : input.rest());
export function setPlay(p: Play): void {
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
/** The training in Anger Management, from its first step on. */
export function startTraining(): void {
  range.play!.train();
  view.lens.start(play.match.players[play.me].yaw);
  input.clear();
}
/** Takes over the names of the match, at its start and when a bot plays on for somebody. */
export function rename(): void {
  names = play.match.players.map(({ id }) => lobby?.names[id] ?? '');
  const people = lobby?.state?.seats.filter((s) => s.kind !== 'bot').map((s) => s.name) ?? [];
  hud.setup(play.match, play.me, names, names.map((name, id) => id !== play.me && !people.includes(name)));
  view.tags.setup(play.match, play.me, names);
  pick.rename(names);
  showStutters();
}
/** The sign at whose connection stutters. */
export function showStutters(): void {
  const bad = names.flatMap((n, id) => (lobby?.state?.seats.some((s) => s.stutters && s.name === n) ? [id] : []));
  hud.setStutters(bad);
  view.tags.setStutters(bad);
}
export function choose(i: number): void {
  if (play.match.phaseT < 0.35 || !play.pick(i)) return;
  pick.reveal(i); // a guest waits for the host
  holdMouse();
}
// ---------- Banners and the card choice ----------
let lastScene = '', lastCount = 0, drawn = false;
/** Overlays and banners that depend on the phase of the match. again: only writes them anew, without sound and without leaving the pause. */
export function updatePhase(again = false): void {
  if (range.play && !picking() && $('pick').hidden) return; // only the training has a card pick there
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
    if (p === 'countdown' && !again) announce(match, { view, hud, sound }, names);
    if (again && picking()) pick.show(match, me, names, choose);
    else if (p === 'pick') {
      if (mode === 'paused' && canPick()) { $('pick').hidden = true; show('play'); } // online the time to pick runs on, behind a pause nobody would see it. Hidden: see `choosing`
      sound.deal(pick.show(match, me, names, choose));
      if (pointing()) { input.clear(); holdMouse(); }
    }
    if (!picking() && !$('pick').hidden) { $('pick').hidden = true; holdMouse(); }
    hud.largeScore(p === 'fightOver');
    if (p === 'fightOver') {
      const w = match.winner, who = w === null ? 'both' : w === mine ? 'me' : 'foe';
      hud.banner({ word: t(w === null ? 'DRAW' : w === mine ? 'WON' : 'LOST'), who, size: match.roundWon || w === null ? 'round' : 'fight' });
      if (match.roundWon && !again) hud.confetti([COLORS[w === mine ? 0 : 1], ...match.players.filter((q) => q.team === w).flatMap((q) => q.cards.map((c) => CARDS[c].color)), '#ffffff']);
    }
    if (p === 'matchOver') {
      settings.notNew = true;
      saveSettings(settings);
      const won = score[mine] > score[other];
      $('end').classList.toggle('lost', !won);
      $('endTitle').textContent = won ? t(duel() ? 'You win' : 'Your team wins') : duel() ? t('{name} wins', { name: names[1 - me] }) : t('The other team wins');
      $('endScore').textContent = t('Final score {own} : {other}', { own: score[mine], other: score[other] });
      showResults(match, me, names, rows, hud);
      hud.showScore(match, me);
      view.showPodium(won ? mine : other);
      hud.banner(null);
      show('end');
      sound.result(won);
    }
  }
  $('hud').classList.toggle('touring', p === 'intro' || !!view.lens.finale); // a guest can hear of the end after seeing it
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
  if (p === 'fight' && !range.play) {
    const rising = match.overtime >= 0 && match.overtime < 2.5;
    if (rising && !lastCount) { lastCount = 1; sound.siren(); }
    hud.banner(rising ? { word: t('UP UP'), who: 'me', size: 'fight', lines: [t('The energy field is rising')] } : match.phaseT < 0.6 ? { word: t('FIGHT'), who: 'me', size: 'go' } : null);
  }
}
// ---------- Main loop ----------
/** What the key F shows. It always counts, or it would know nothing at first. */
export const rate = new FrameRate();
let clock = 0, last = performance.now(), acc = 0, told = 0;
export function showRate(): void {
  const { fps, low } = rate.read();
  $('fps').textContent = t('{fps} fps | 1% low {low}', { fps: fps ?? '-', low: low ?? '-' }) + (link?.ping ? ` | ping ${link.ping} ms` : '');
}
export function frame(now: number): void {
  requestAnimationFrame(frame);
  const real = Math.min(0.1, (now - last) / 1000);
  if (drawn) rate.add(now); // not the time in which a match is built
  last = now;
  if (now - told >= 500) {
    told = now;
    showRate();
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
  for (; acc >= DT; acc -= DT) play.step(command).forEach(onEvent);
  if (hud.knowsFall && !settings.knowsFall) { settings.knowsFall = true; saveSettings(settings); }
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
  // These screens have no gap. In the pause one sees the picture, also when it is open over the cards. The first picture of a match is always drawn, because it takes a moment.
  view.idle = drawn && (mode === 'join' || mode === 'message' || mode === 'lobby' || (mode === 'play' && !$('pick').hidden));
  view.render(match, acc / DT, dt, real, clock, attract());
  range.lead((p) => view.pointer(p)); // now the camera stands where it is seen
  if (!drawn) { drawn = true; last = performance.now(); rate.from(last); }
  surround(match, { view, sound }, running && !attract());
}
