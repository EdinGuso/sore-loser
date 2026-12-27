import { Bot } from './sim/bot.ts';
import { DT, ROUND } from './sim/config.ts';
import { dist, v3 } from './sim/math.ts';
import { Match } from './sim/match.ts';
import type { Cmd, GameEvent, Phase } from './sim/match.ts';
import { Sound } from './view/audio.ts';
import { $, Hud } from './view/hud.ts';
import { COLORS, View } from './view/view.ts';

type Mode = 'menu' | 'play' | 'paused' | 'end';

const canvas = $<HTMLCanvasElement>('view');
const view = new View(canvas);
const hud = new Hud();
const sound = new Sound();
const idle = (): Cmd => ({ moveX: 0, moveZ: 0, aim: v3(0, 1, 0), fire: false, jump: false, block: false, reload: false });
const seed = (): number => (Math.random() * 2 ** 32) >>> 0;

let mode: Mode = 'menu';
let match = new Match(999, [true, true], seed()); // two bots fight behind the menu
let bots = [new Bot(), new Bot()];
// Development only: "?auto" lets a bot play for you, for hands-free testing.
const auto = import.meta.env.DEV && new URLSearchParams(location.search).has('auto');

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
  if (was && !locked && mode === 'play' && match.phase !== 'pick' && match.phase !== 'matchOver') pause();
});
addEventListener('blur', () => { if (mode === 'play') pause(); });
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

function humanCmd(): Cmd {
  const f = Number(keys.has('KeyW')) - Number(keys.has('KeyS')), r = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
  const s = Math.sin(view.yaw), c = Math.cos(view.yaw);
  const cmd: Cmd = {
    moveX: -s * f + c * r, moveZ: -c * f - s * r, aim: view.aimPoint(match),
    fire: firing || wantFire, jump: wantJump, block: wantBlock, reload: wantReload,
  };
  wantFire = wantJump = wantBlock = wantReload = false;
  return cmd;
}

// ---------- Screens ----------
function show(m: Mode): void {
  mode = m;
  $('menu').hidden = m !== 'menu';
  $('pause').hidden = m !== 'paused';
  $('end').hidden = m !== 'end';
  $('hud').hidden = m === 'menu' || m === 'end';
}
function start(target: number): void {
  sound.unlock();
  match = new Match(target, [false, true], seed());
  bots = [new Bot(), new Bot()];
  lastPhase = null;
  clearInput();
  $('pick').hidden = true;
  show('play');
  lock();
}
function toMenu(): void {
  match = new Match(999, [true, true], seed());
  bots = [new Bot(), new Bot()];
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
  if (match.phase !== 'pick' || match.picker !== 0 || match.phaseT < 0.35) return;
  match.pick(i);
  lock();
}
$('startForm').addEventListener('submit', (e) => {
  e.preventDefault();
  start(Math.max(1, Math.min(999, Math.floor(Number($<HTMLInputElement>('target-input').value)) || ROUND.defaultTarget)));
});
$('resume').onclick = () => { show('play'); if (match.phase !== 'pick' || match.picker !== 0) lock(); };
$('quit').onclick = toMenu;
$('toMenu').onclick = toMenu;
$('rematch').onclick = () => start(match.target);

// ---------- Events from the game rules turned into pictures and sound ----------
function onEvent(e: GameEvent): void {
  const quiet = mode === 'menu', me = match.players[0], fx = view.fx;
  const vol = (p: { x: number; y: number; z: number }): number => (quiet ? 0 : 1 / (1 + dist(p, me.pos) * 0.055));
  switch (e.type) {
    case 'roundStart':
      view.startRound(match);
      view.chars.forEach((c) => c.bounce(4));
      break;
    case 'go': if (!quiet) sound.go(); break;
    case 'shoot': {
      const c = view.chars[e.id], s = match.players[e.id].stats;
      c.kick = 1;
      fx.burst(c.muzzle, 5, 5, 0.09, '#ffe2a8', { glow: 2.5, life: 0.14, g: 0 });
      fx.flash(c.muzzle, 22, COLORS[e.id]);
      if (e.id === 0 && !quiet) fx.shake(0.13 + Math.min(0.15, s.bulletSize * 0.2));
      sound.shoot(vol(e.pos), 0.8 + s.bulletSize * 1.3);
      break;
    }
    case 'jump': case 'doubleJump':
      view.chars[e.id].bounce(e.type === 'jump' ? 4 : 5);
      fx.burst(e.pos, e.type === 'jump' ? 6 : 12, 3.5, 0.11, e.type === 'jump' ? '#cfc4ea' : COLORS[e.id], { glow: 0.9, life: 0.4, g: 2 });
      sound.jump(vol(e.pos), e.type === 'doubleJump');
      break;
    case 'land':
      view.chars[e.id].bounce(-4.5);
      fx.burst(e.pos, 7, 3, 0.1, '#cfc4ea', { glow: 0.7, life: 0.35, g: 3 });
      sound.land(vol(e.pos));
      break;
    case 'block': sound.block(vol(e.pos)); view.chars[e.id].bounce(3); break;
    case 'reflect':
      fx.burst(e.pos, 16, 9, 0.09, '#b9c9ff', { glow: 2.4, life: 0.35 });
      fx.wave(e.pos, 1.5, 0.25, '#8fa8ff');
      if (!quiet && e.id === 0) fx.shake(0.25);
      sound.reflect(vol(e.pos));
      break;
    case 'hit':
      view.chars[e.id].hurt();
      fx.burst(e.pos, 12 + Math.min(20, e.damage * 0.4), 8, 0.13, COLORS[e.id], { dir: e.dir, glow: 1.5 });
      if (quiet) break;
      sound.hit(vol(e.pos));
      if (e.id === 0) { fx.shake(0.3 + e.damage * 0.006); hud.hurt(e.damage); }
      else if (e.dir.y !== 1) { hud.hitMark(match.players[1].hp <= 0); sound.confirm(); }
      break;
    case 'impact':
      fx.burst(e.pos, 7, 5, 0.07 + e.size * 0.2, COLORS[e.owner], { dir: e.n, glow: 1.6, life: 0.3 });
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
      if (!quiet) fx.shake(0.75 / (1 + dist(e.pos, me.pos) * 0.16));
      sound.explode(vol(e.pos));
      break;
    case 'fallBounce':
      view.world.hitField(e.pos, clock);
      fx.burst(e.pos, 40, 13, 0.18, e.saved ? '#b9c9ff' : view.world.fieldColor(), { dir: { x: 0, y: 0.8, z: 0 }, glow: 2, life: 0.8 });
      view.chars[e.id].bounce(7);
      if (!quiet && e.id === 0) { fx.shake(0.5); if (e.saved) hud.toast('Fall blocked'); }
      sound.field(vol(e.pos), e.saved);
      break;
    case 'death':
      fx.burst(e.pos, 130, 17, 0.26, COLORS[e.id], { glow: 1.7, life: 1.3, g: 12 });
      fx.burst(e.pos, 40, 9, 0.15, '#ffffff', { glow: 2, life: 0.9 });
      fx.wave(e.pos, 5.5, 0.55, COLORS[e.id]);
      fx.flash(e.pos, 160, COLORS[e.id]);
      if (!quiet) { fx.shake(0.9); sound.death(Math.max(0.6, vol(e.pos))); }
      break;
    case 'reload': if (e.id === 0) sound.reload(vol(e.pos)); break;
    case 'reloaded': if (e.id === 0) sound.reloaded(vol(e.pos)); break;
    case 'picked': if (!quiet) sound.picked(); break;
    default: break;
  }
}

let lastPhase: Phase | null = null, lastCount = 0, revealed = false;
/** Overlays and banners that depend on the phase of the match. */
function updatePhase(): void {
  if (mode !== 'play') return;
  const p = match.phase;
  if (p !== lastPhase) {
    lastPhase = p;
    lastCount = 0;
    if (p === 'pick') {
      revealed = false;
      hud.banner('');
      hud.showPick(match, choose);
      sound.card();
      if (match.picker === 0) { clearInput(); if (locked) document.exitPointerLock(); }
    } else $('pick').hidden = true;
    if (p === 'roundOver') {
      const w = match.roundWinner;
      if (w === null) hud.banner('DRAW', 'No point, play again');
      else hud.banner(w === 0 ? 'ROUND WON' : 'ROUND LOST', `${match.score[0]} : ${match.score[1]}`, COLORS[w]);
    }
    if (p === 'matchOver') {
      const won = match.score[0] > match.score[1];
      $('endTitle').textContent = won ? 'You win' : 'The bot wins';
      $('endTitle').style.color = COLORS[won ? 0 : 1];
      $('endScore').textContent = `Final score ${match.score[0]} : ${match.score[1]}`;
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
  if (p === 'pick' && match.picker === 1 && !revealed && match.phaseT > ROUND.botPickReveal) { revealed = true; hud.reveal(match.botChoice); sound.card(); }
}

// ---------- Main loop ----------
let clock = 0, last = performance.now(), acc = 0, frames = 0, fpsT = 0, worst = 0;
function frame(now: number): void {
  requestAnimationFrame(frame);
  const real = Math.min(0.1, (now - last) / 1000);
  last = now;
  frames++; fpsT += real; worst = Math.max(worst, real);
  if (fpsT >= 0.5) {
    $('fps').textContent = `${Math.round(frames / fpsT)} fps | slowest frame ${(worst * 1000).toFixed(0)} ms`;
    frames = fpsT = worst = 0;
  }
  if (!document.hidden && real < 0.1) view.watchSpeed(real);

  const running = mode !== 'paused' && mode !== 'end';
  const slow = match.phase === 'roundOver' && match.phaseT < 0.5 ? 0.3 : 1; // short slow motion on a kill
  const dt = running ? real * slow : 0;
  clock += dt;
  acc += dt;
  while (acc >= DT) {
    acc -= DT;
    const human = mode === 'play' && !auto;
    match.step([human ? humanCmd() : mode === 'play' || mode === 'menu' ? bots[0].think(match, 0) : idle(), bots[1].think(match, 1)]);
    const events = match.events;
    match.events = [];
    events.forEach(onEvent);
  }
  if (auto && mode === 'play') {
    view.yaw = match.players[0].yaw;
    view.pitch = match.players[0].pitch;
    if (match.phase === 'pick' && match.picker === 0 && match.phaseT > 1.5) match.pick(0);
  }
  updatePhase();
  if (mode === 'play') hud.update(match, match.players[0].stats.spread * 160 + view.chars[0].kick * 7);
  view.render(match, acc / DT, dt, real, clock, mode === 'menu');
}
if (import.meta.env.DEV) Object.assign(window, { game: { get match() { return match; }, get mode() { return mode; }, view } });
requestAnimationFrame(frame);
