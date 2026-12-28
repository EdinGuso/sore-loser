import { CARDS } from '../sim/cards.ts';
import { dist } from '../sim/math.ts';
import { gravityAt } from '../sim/mechanics.ts';
import type { V3 } from '../sim/math.ts';
import { centre, LOOK } from '../sim/match.ts';
import type { GameEvent, Match, Player } from '../sim/match.ts';
import type { Sound } from './audio.ts';
import type { Hud } from './hud.ts';
import { heatOf } from './heat.ts';
import { wornBy } from './looks.ts';
import { PAIRS, pairsOf } from './pairs.ts';
import type { View } from './view.ts';

const facing = ({ yaw, pitch }: Player): V3 => ({ x: -Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) });

/** The sound of the place itself, for the player on screen. on: false while nothing should be heard. */
export function surround(match: Match, { view, sound }: { view: View; sound: Sound }, on: boolean): void {
  const at = match.players[view.watch].pos, place = view.world.arena;
  sound.surroundings(on ? place.noise(at) : 0, on && gravityAt(match.arena, at) < 1);
  if (on) view.fx.heat = view.world.heat = heatOf(match); // climbs during a fight
  if (on) for (const p of place.alarms) sound.alarm(1 / (1 + dist(p, at) * 0.08));
}

type Screen = { view: View; hud: Hud; sound: Sound };
const STAGES = ['Warming up', 'Getting silly', 'Out of hand', 'Nobody is in control'];
const WORDS = ['POW', 'OUCH', 'RUDE', 'BONK', 'WHAM', 'SPLAT', 'YIKES'];
/** What has already been announced in a match. */
const told = new WeakMap<Match, { names: Set<string>; stage: number }>();

/** At the start of a fight: names of special pairs, what Plagiarism copies, and how wild it gets. */
function announce(match: Match, { view, hud }: Screen, names: string[]): void {
  const seen = told.get(match) ?? { names: new Set<string>(), stage: 0 };
  told.set(match, seen);
  const stage = Math.floor(heatOf(match, false) * 4 + 0.1);
  if (stage > seen.stage) { seen.stage = stage; hud.callout(STAGES[stage - 1], '', '#ffd23d'); }
  for (const p of match.players) {
    const cards = match.cardsOf(p), color = view.color(p.id), copied = cards.length > p.cards.length ? cards.at(-1)! : null;
    if (copied) hud.callout(CARDS[copied].name, `${names[p.id]} copied it`, CARDS[copied].color);
    for (const pair of pairsOf(wornBy(cards))) {
      if (seen.names.has(p.id + pair)) continue;
      seen.names.add(p.id + pair);
      const [name, a, b] = PAIRS[pair];
      hud.callout(name, `${names[p.id]}: ${CARDS[a].name} + ${b ? CARDS[b].name : 'a legendary'}`, color);
    }
  }
}

/** A special card has done its work. */
function showEffect(e: GameEvent & { type: 'effect' }, match: Match, { view, hud, sound }: Screen, vol: number, quiet: boolean): void {
  const { fx, me } = view, p = match.players[e.id], { color } = CARDS[e.card], char = view.chars[e.id], mine = e.id === me && !quiet, body = centre(p);
  const pairs = view.shots.styles[e.id].pairs;
  sound.effect(e.card, vol);
  switch (e.card) {
    case 'snack': fx.pop(e.pos, '#ffd08a', 0.7); fx.rain(e.pos, 12, '#c8843c', 4); hud.word(`+${p.stats.snack}`, view.onScreen(body), '#7dffa6'); char.bounce(6); break;
    case 'parry':
      fx.pop(e.pos, '#ffffff', 1.4, true);
      if (pairs.has('holy')) for (const [i, c] of ['#ffe89a', '#ffffff', '#8fa8ff'].entries()) fx.sweep({ x: body.x, y: body.y - 0.5 + i * 0.5, z: body.z }, 2 + i, c, 0.6);
      if (mine) { view.punch(1); hud.callout('PERFECT', '', '#ffffff', true); }
      break;
    case 'swap':
      for (const q of [e.pos, e.to]) { fx.pop(q, color, 1.5); fx.burst(q, 14, 5, 0.3, '#d8d0f0', { glow: 0.7, life: 0.7, g: -1, drag: 3 }); }
      view.shots.beam(view.chars[e.id].muzzle.clone().set(e.pos.x, e.pos.y, e.pos.z), view.chars[e.id].muzzle.clone().set(e.to.x, e.to.y, e.to.z), color, 0.4, 0.09);
      break;
    case 'pep': fx.sweep(e.pos, 10, color, 0.7); fx.rain(e.pos, 16, color, 7); break;
    case 'angle': fx.pop(e.pos, '#ffe89a', 1.6, true); break;
    case 'chill': fx.pop(e.pos, '#a8ecff', 0.8); fx.burst(e.pos, 10, 5, 0.07, '#ffffff', { glow: 1.8, life: 0.7, g: 4 }); break;
    case 'mark': fx.pop(e.pos, color, 1.1); if (!quiet) fx.sweep(p.pos, 2.4, color); break;
    case 'one': fx.pop(e.pos, '#ffd23d', 2.2, true); fx.flow(e.pos, centre(p), 14, '#ffd23d'); if (mine) { view.punch(1); fx.shake(0.4); } break;
    case 'wrap': for (let i = 0; i < 6; i++) fx.pop({ x: e.pos.x + Math.random() - 0.5, y: e.pos.y + Math.random() - 0.5, z: e.pos.z + Math.random() - 0.5 }, '#d8f4ff', 0.25); break;
    case 'stomp':
      fx.sweep(e.pos, 4.5, '#ffb35a', 0.45);
      fx.sweep(e.pos, 3, '#ffffff', 0.35);
      fx.burst(e.pos, 26, 9, 0.22, '#a89ac4', { dir: { x: 0, y: 0.6, z: 0 }, glow: 0.7, life: 0.7, g: 16 });
      if (pairs.has('stones')) { fx.sweep(e.pos, 6, '#ff5a2e', 0.9); fx.burst(e.pos, 16, 5, 0.3, '#ff7a3c', { dir: { x: 0, y: 1.6, z: 0 }, glow: 1.2, life: 1.2, g: 9 }); }
      view.world.pulse(e.pos, 0.8);
      if (!quiet) fx.shake(0.7 / (1 + dist(e.pos, match.players[view.watch].pos) * 0.14));
      break;
    case 'sore':
      fx.pop(e.pos, '#b8c4ff', 2.6, true);
      fx.burst(e.pos, 30, 6, 0.2, '#cfd8ff', { glow: 1.2, life: 1.2, g: -4, drag: 2 });
      if (!quiet) { hud.callout(mine ? 'YOU ARE A GHOST' : 'THE GHOST IS BACK', mine ? 'Take them with you' : 'Run', '#b8c4ff', true); view.punch(0.7); }
      break;
    case 'moon': fx.pop(e.pos, pairs.has('redMoon') ? '#ff3d5a' : '#fff2a0', 0.4); break;
    case 'lap': fx.pop(e.pos, '#ffd83d', 1.5, true); fx.rain(e.pos, 26, '#ffe03d', 8); break;
    case 'back': fx.pop(e.pos, color, 0.45); break;
    default: break;
  }
}

/**
 * Turns an event from the game rules into pictures and sound.
 * quiet: for the match behind the menu.
 */
export function showEvent(e: GameEvent, match: Match, screen: Screen, quiet: boolean, names: string[]): void {
  const { view, hud, sound } = screen;
  const { fx, me } = view, my = match.players[view.watch]; // sounds are as loud as for the player on screen
  const vol = (p: V3): number => (quiet ? 0 : 1 / (1 + dist(p, my.pos) * 0.055));
  const char = (id: number) => view.chars[id], color = (id: number): string => view.color(id);
  const style = (id: number) => view.shots.styles[id], cause = 'by' in e && e.by !== null ? e.by : 'owner' in e ? e.owner : 'id' in e ? e.id : null;
  fx.boost = cause === null ? 0 : Math.min(1, view.chars[cause].power / 15);
  switch (e.type) {
    case 'fightStart':
      view.startFight(match);
      fx.heat = view.world.heat = quiet ? 0.3 : heatOf(match);
      fx.hues = view.world.hues();
      fx.edge = view.world.arena.radius;
      view.chars.forEach((c) => c.bounce(4));
      if (!quiet) announce(match, screen, names);
      break;
    case 'go': if (!quiet) sound.go(); break;
    case 'shoot': {
      const c = char(e.id), s = match.players[e.id].stats, dir = facing(match.players[e.id]), { form, pairs, colors } = style(e.id), v = vol(e.pos);
      const gold = e.look === LOOK.lucky || e.look === LOOK.last;
      c.kick = 1;
      fx.shot(c.muzzle, dir, s.bulletSize, gold ? '#ffc62e' : color(e.id));
      if (e.id === me && !quiet) fx.shake(0.13 + Math.min(0.15, s.bulletSize * 0.2) + (form === 'comet' ? 0.4 : 0) + (c.power >= 15 ? 0.12 : 0));
      if (form === 'needle') view.beamFrom(match, e.id, dir, pairs.has('line') && e.look === LOOK.last ? '#ffc62e' : colors.at(-1)!, pairs.has('line') && e.look === LOOK.last ? 1 : 0.25, 0.05);
      if (form === 'comet') fx.pop(c.muzzle, '#ffd23d', 1.3, true);
      if (e.look === LOOK.paid) fx.rain(c.muzzle, 4, pairs.has('money') ? '#7dffb0' : '#ff8a8a', 3);
      if (pairs.has('rocket')) fx.rain(e.pos, 3, '#fff0c0', 4);
      sound.shoot(v, 0.8 + s.bulletSize * 1.3);
      const kinds = ['', 'lucky', 'unlucky', 'last', 'paid'] as const, kind = kinds[e.look];
      if (kind) sound.special(v, kind);
      if (form === 'needle') sound.special(v, 'crack'); else if (form === 'comet') sound.special(v, 'cannon'); else if (form === 'bubble') sound.special(v * 0.7, 'bubble');
      break;
    }
    case 'jump': case 'doubleJump':
      char(e.id).bounce(e.type === 'jump' ? 4 : 5);
      fx.jump(e.pos, color(e.id), e.type === 'doubleJump');
      if (match.players[e.id].stats.airJumps > 1 && e.type === 'doubleJump') fx.rain(e.pos, 5, '#fff0c0', 3);
      if (char(e.id).power >= 6) fx.sweep(e.pos, 1.6, style(e.id).colors.at(-1)!, 0.35);
      sound.jump(vol(e.pos), e.type === 'doubleJump', match.players[e.id].jumpsLeft, match.players[e.id].stats.airJumps > 1);
      break;
    case 'pad':
      char(e.id).bounce(9);
      fx.pad(e.pos, view.world.hues()[0], color(e.id));
      if (fx.heat > 0.3) view.world.pulse(e.pos, fx.heat * 0.4);
      sound.pad(vol(e.pos));
      break;
    case 'glass': {
      const pane = match.arena.boxes[e.i];
      if (!pane) break;
      fx.glass(e.pos, pane, e.broken, view.world.hues()[2]);
      sound.glass(vol(e.pos), e.broken);
      break;
    }
    case 'land':
      char(e.id).bounce(-4.5);
      fx.land(e.pos, color(e.id));
      sound.land(vol(e.pos));
      break;
    case 'block': fx.block(e.pos); sound.block(vol(e.pos)); char(e.id).bounce(3); break;
    case 'reflect':
      fx.reflect(e.pos);
      if (!quiet && e.id === me) fx.shake(0.25);
      sound.reflect(vol(e.pos));
      break;
    case 'hit':
      char(e.id).hurt();
      fx.hit(e.pos, e.dir, e.damage, color(e.id));
      if (e.by !== null && e.by !== e.id) {
        const by = match.players[e.by], from = style(e.by);
        if (by.stats.lifesteal && by.alive) fx.flow(e.pos, centre(by), 5 + e.damage * 0.12, '#ff2a4a');
        if (by.stats.knock > 1.5) char(e.id).bounce(10);
        if (from.pairs.has('dice')) fx.burst(e.pos, 8, 9, 0.16, '#ffffff', { glow: 1, life: 0.9, g: 16 });
        if (!quiet && char(e.by).power >= 15 && Math.random() < 0.6) hud.word(WORDS[Math.floor(Math.random() * WORDS.length)], view.onScreen(e.pos), from.colors[Math.floor(Math.random() * from.colors.length)]);
      }
      if (quiet) break;
      sound.hit(vol(e.pos));
      if (e.id === me) { fx.shake(0.3 + e.damage * 0.006); hud.hurt(e.damage); }
      else if (e.by === me) { hud.hitMark(match.players[e.id].hp <= 0); view.tags.hit(e.id); sound.confirm(); }
      break;
    case 'impact':
      fx.impact(e.pos, e.n, e.size, color(e.owner), char(e.owner).power >= 6 ? style(e.owner).colors : []);
      sound.impact(vol(e.pos));
      break;
    case 'bounce':
      {
        const { colors, pairs } = style(e.owner), note = e.key ? Math.max(0, match.players[e.owner].stats.bounces - 1 - Number(e.key.split(':')[1])) : 0;
        fx.bounce(e.pos, e.n, colors[(note + 1) % colors.length]);
        if (pairs.has('popcorn')) fx.burst(e.pos, 4, 5, 0.13, '#fff3c8', { dir: e.n, glow: 1.1, life: 0.8, g: 12 });
        sound.ricochet(vol(e.pos), note);
      }
      break;
    case 'explode':
      fx.explode(e.pos, e.radius, style(e.owner).colors);
      if (style(e.owner).pairs.has('popcorn')) fx.burst(e.pos, 14, 8, 0.24, '#fff3c8', { glow: 1.1, life: 1, g: 13 });
      if (fx.heat > 0.3) view.world.pulse(e.pos, fx.heat * 0.6);
      if (!quiet) fx.shake(0.75 / (1 + dist(e.pos, my.pos) * 0.16));
      sound.explode(vol(e.pos));
      break;
    case 'fallBounce':
      view.world.pulse(e.pos);
      fx.splash(e.pos, e.saved ? '#b9c9ff' : view.world.fieldColor());
      char(e.id).bounce(7);
      if (!quiet && e.id === me) { fx.shake(0.5); if (e.saved) hud.toast('Fall blocked'); }
      sound.field(vol(e.pos), e.saved);
      break;
    case 'death':
      fx.death(e.pos, color(e.id));
      view.knockOut(match, e.id);
      view.world.pulse(e.pos, 0.6 + fx.heat);
      if (!quiet) { fx.shake(0.9); sound.death(Math.max(0.6, vol(e.pos))); }
      if (!quiet && match.players.length > 2) hud.knockOut(e.by === null || e.by === e.id ? null : [names[e.by], color(e.by)], [names[e.id], color(e.id)]);
      break;
    case 'reload': if (e.id === me) sound.reload(vol(e.pos)); break;
    case 'reloaded': if (e.id === me) sound.reloaded(vol(e.pos)); break;
    case 'picked':
      if (quiet) break;
      sound.picked();
      if (CARDS[e.card].tier === 'legendary') { sound.legendary(); hud.legend(names[e.id], e.card, color(e.id)); }
      break;
    case 'effect': showEffect(e, match, screen, vol(e.pos), quiet); break;
    default: break;
  }
}
