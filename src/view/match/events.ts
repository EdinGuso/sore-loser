import { CARDS } from '../../sim/cards/cards.ts';
import { fried } from '../../sim/cards/powers.ts';
import { POWER } from '../../sim/config.ts';
import { add, dist, sub } from '../../sim/math.ts';
import { gravityAt } from '../../sim/mechanics.ts';
import type { V3 } from '../../sim/math.ts';
import { centre, LOOK } from '../../sim/match/match.ts';
import type { GameEvent, Match, Player } from '../../sim/match/match.ts';
import { cardName, t } from '../../words/words.ts';
import type { Plain } from '../../words/words.ts';
import type { Sound } from '../../sound/audio.ts';
import type { Hud } from '../hud/hud.ts';
import { heatOf } from './heat.ts';
import { wornBy } from '../characters/looks/looks.ts';
import { PAIRS, pairsOf } from '../cards/pairs.ts';
import type { View } from './view.ts';

const facing = ({ yaw, pitch }: Player): V3 => ({ x: -Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) });

/** Whether the own shield stood still in the last picture, see `fried`. */
let still = false;
/** The sound of the place itself, for the player on screen. on: false while nothing should be heard. */
export function surround(match: Match, { view, sound }: { view: View; sound: Sound }, on: boolean): void {
  const at = match.players[view.watch].pos, place = view.world.arena, heat = heatOf(match), { phase, score, fights, rules } = match;
  // Whether a team can win the match with this fight. It counts until the cards or the end.
  const quiet = phase === 'pick' || phase === 'reveal' || phase === 'intro', point = !quiet && [0, 1].some((t) => score[t] === rules.rounds || (score[t] === rules.rounds - 1 && fights[t] === rules.fights - 1));
  // While cards are chosen and while a match waits, the clock of the wind stands still, maybe in the middle of a gust.
  sound.update(!on || quiet ? 'calm' : point ? 'point' : 'fight', heat, on && phase !== 'intro' ? place.noise(at) : 0, on && !quiet && !match.waits ? view.sheets.blow : 0, on && gravityAt(match.arena, at) < 1, view.fx.slow);
  if (!on) return;
  view.fx.heat = view.world.heat = heat; // climbs during a fight
  if (phase === 'intro') return; // from up there one hears nothing
  for (const p of place.alarms) sound.alarm(p, match, view);
  for (const { what, at } of view.cat.voices) sound.cat(what, at, match, view);
  const me = match.players[view.me], was = still;
  still = fried(me);
  if (was && !still && me.alive && me.blockCd > 0) sound.loads(); // not when a new fight has begun
}

type Screen = { view: View; hud: Hud; sound: Sound };
const STAGES: Plain[] = ['Warming up', 'Getting silly', 'Out of hand', 'Nobody is in control'];
const WORDS: Plain[] = ['POW', 'OUCH', 'RUDE', 'BONK', 'WHAM', 'SPLAT', 'YIKES'];
/** What has already been announced in a match. */
const told = new WeakMap<Match, { names: Set<string>; stage: number }>();

/** In the countdown: names of special pairs, what Plagiarism copies, and how wild it gets. */
export function announce(match: Match, { view, hud }: Screen, names: string[]): void {
  const seen = told.get(match) ?? { names: new Set<string>(), stage: 0 };
  told.set(match, seen);
  const stage = Math.floor(heatOf(match, false) * 4 + 0.1);
  if (stage > seen.stage) { seen.stage = stage; hud.callout(t(STAGES[stage - 1]), '', '#ffd23d'); }
  for (const p of match.players) {
    const cards = match.cardsOf(p), color = view.color(p.id), copied = cards.length > p.cards.length ? cards.at(-1)! : null;
    if (copied) hud.callout(cardName(copied), t('{name} copied it', { name: names[p.id] }), CARDS[copied].color);
    for (const pair of pairsOf(wornBy(cards))) {
      if (seen.names.has(p.id + pair)) continue;
      seen.names.add(p.id + pair);
      const [name, a, b] = PAIRS[pair];
      hud.callout(t(name), `${names[p.id]}: ${cardName(a)} + ${b ? cardName(b) : t('a legendary')}`, color);
    }
  }
}

const UNDONE = 30; // steps between two swaps, at most
/** The last swap of each player, by number. Both who changed places have the same one. */
const swaps = new WeakMap<Match, ({ fight: number; clock: number } | undefined)[]>();
/** When this swap undoes one of a moment ago: the two who stand where they began. The event does not say who the other one is. spots: where the feet were in the picture before. */
function undone(e: GameEvent & { type: 'effect' }, match: Match, spots: V3[]): number[] | null {
  const { fight, clock } = match, last = swaps.get(match) ?? [], first = last[e.id];
  const nearest = (to: V3, at: (p: Player) => V3): number | undefined => match.players.filter((p) => p.alive && p.id !== e.id).sort((a, b) => dist(at(a), to) - dist(at(b), to))[0]?.id;
  const set = (other: number | undefined, swap?: { fight: number; clock: number }): void => { last[e.id] = swap; if (other !== undefined) last[other] = swap; };
  swaps.set(match, last);
  // Two swaps of one step are told of only after both. So the other one of a second swap is looked up where they are now, and that of a first one where they were.
  const other = nearest(e.pos, centre);
  if (first && other !== undefined && last[other] === first && first.fight === fight && Math.abs(clock - first.clock) <= UNDONE) { set(other); return [e.id, other]; }
  set(nearest(e.to, (p) => add(spots[p.id], sub(centre(p), p.pos))), { fight, clock });
  return null;
}

/** A special card has done its work. */
function showEffect(e: GameEvent & { type: 'effect' }, match: Match, { view, hud }: Screen, quiet: boolean, names: string[]): void {
  const { fx, me } = view, p = match.players[e.id], my = match.players[me], { color } = CARDS[e.card], char = view.chars[e.id], mine = e.id === me && !quiet, body = centre(p);
  const { pairs } = char.style;
  switch (e.card) {
    case 'snack': fx.pop(e.pos, '#ffd08a', 0.7); fx.rain(e.pos, 12, '#c8843c', 4); hud.word(`+${p.stats.snack}`, view.onScreen(body), '#7dffa6'); char.bounce(6); break;
    case 'parry':
      fx.pop(e.pos, '#ffffff', 1.4, true);
      if (pairs.has('holy')) for (const [i, c] of ['#ffe89a', '#ffffff', '#8fa8ff'].entries()) fx.sweep({ x: body.x, y: body.y - 0.5 + i * 0.5, z: body.z }, 2 + i, c, 0.6);
      if (mine) { view.punch(1); hud.callout(t('PERFECT'), '', '#ffffff', true); }
      break;
    case 'swap':
      for (const q of [e.pos, e.to]) { fx.pop(q, color, 1.5); fx.burst(q, 14, 5, 0.3, '#d8d0f0', { glow: 0.7, life: 0.7, g: -1, drag: 3 }); }
      view.shots.beam(view.chars[e.id].muzzle.clone().set(e.pos.x, e.pos.y, e.pos.z), view.chars[e.id].muzzle.clone().set(e.to.x, e.to.y, e.to.z), color, 0.4, 0.09);
      if (!quiet) { const both = undone(e, match, view.spots); if (both) view.tags.say(both, t('NEVER MIND'), color); }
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
      if (dist(e.pos, e.to) > 0.1) { // a ghost has knocked somebody out, whose life flows over to it
        fx.pop(e.pos, '#ffd23d', 2.6, true);
        fx.flow(e.to, e.pos, 30, '#ffd23d');
        fx.sweep(p.pos, 5, '#ffd23d', 0.6);
        char.bounce(9);
        if (!quiet) { hud.callout(t('REVENGE'), t(mine ? 'You are back' : 'The ghost is alive again'), '#ffd23d', true); if (mine) view.punch(1); }
        break;
      }
      fx.pop(e.pos, '#b8c4ff', 2.6, true);
      fx.burst(e.pos, 30, 6, 0.2, '#cfd8ff', { glow: 1.2, life: 1.2, g: -4, drag: 2 });
      if (!quiet) { hud.callout(t(mine ? 'YOU ARE A GHOST' : 'A GHOST'), t(mine ? 'Knock somebody out to come back' : p.team === my.team ? 'On your side' : 'Run|away'), '#b8c4ff', true); view.punch(0.7); }
      break;
    case 'moon': fx.pop(e.pos, pairs.has('redMoon') ? '#ff3d5a' : '#fff2a0', 0.4); break;
    case 'lap': fx.pop(e.pos, '#ffd83d', 1.5, true); fx.rain(e.pos, 26, '#ffe03d', 8); break;
    case 'back': fx.pop(e.pos, color, 0.45); break;
    case 'loyal': fx.pop(char.muzzle, color, 0.35); break;
    case 'spicy': fx.burst(e.pos, 9, 5, 0.16, '#ff7a1f', { dir: { x: 0, y: 1, z: 0 }, glow: 2, life: 0.5, g: -3, drag: 2 }); break;
    case 'nap': fx.pop(e.pos, color, 0.6); break;
    case 'shove':
      fx.sweep(p.pos, 5, color, 0.4);
      fx.sweep(e.pos, 5, '#ffffff', 0.3);
      fx.burst(e.pos, 20, 15, 0.08, color, { glow: 1.8, life: 0.35, g: 2, drag: 3, shape: 'streak' });
      view.world.pulse(e.pos, 0.5);
      if (mine) fx.shake(0.3);
      break;
    case 'change': fx.pop(char.muzzle, '#ffc62e', 1, true); fx.rain(e.pos, 10, '#ffc62e', 6); break;
    case 'ram':
      fx.pop(e.pos, '#ffffff', 1.6, true);
      fx.burst(e.pos, 24, 14, 0.1, color, { dir: { x: p.vel.x * 0.1, y: 0.7, z: p.vel.z * 0.1 }, glow: 1.6, life: 0.7 });
      hud.word(t('EXCUSE ME'), view.onScreen(e.pos), '#ffe03d');
      if (mine) view.punch(0.6);
      if (!quiet) fx.shake(0.6 / (1 + dist(e.pos, match.players[view.watch].pos) * 0.16));
      break;
    case 'vacuum': fx.pop(e.pos, color, 2, true); fx.sweep(e.pos, 9, '#c8b0ff', 0.6); break;
    case 'piano':
      if (dist(e.pos, e.to) > 0.1) { fx.pop(e.to.y > e.pos.y ? e.to : e.pos, '#d8b08a', 0.8); break; } // it hangs up there, or lets go
      view.shots.crash(match, e.pos);
      // Nobody sees what falls on their own head. A meter more than it reaches, because a guest is already a little further.
      if (!quiet && p.team !== my.team && dist(e.pos, centre(my)) < POWER.pianoSize * 0.6 + my.stats.size + 1) hud.callout(t('SPECIAL DELIVERY'), t('from {name}', { name: names[e.id] }), color);
      fx.pop(e.pos, '#ffe0a8', 2.2, true);
      fx.sweep(e.pos, 4, '#ffffff', 0.45);
      fx.burst(e.pos, 26, 11, 0.24, '#5a3a8a', { dir: { x: 0, y: 1, z: 0 }, glow: 0.6, life: 1.3, g: 18, shape: 'confetti' });
      fx.burst(e.pos, 26, 12, 0.2, '#ffffff', { dir: { x: 0, y: 1.2, z: 0 }, glow: 1, life: 1.5, g: 18, shape: 'confetti' });
      view.world.pulse(e.pos, 0.8);
      if (!quiet) fx.shake(0.8 / (1 + dist(e.pos, match.players[view.watch].pos) * 0.14));
      break;
    case 'sale':
      fx.sweep(p.pos, 6, color, 0.5);
      fx.pop(e.pos, '#ffe03d', 1.4, true);
      fx.rain(e.pos, 30, '#ff3d3d', 8, 0.16);
      if (mine) hud.word(t('SALE'), view.onScreen({ x: e.pos.x, y: e.pos.y + 1, z: e.pos.z }), '#ffe03d');
      break;
    default: break;
  }
}

/**
 * Turns an event from the game rules into pictures and sound.
 * quiet: for the match behind the menu.
 */
export function showEvent(e: GameEvent, match: Match, screen: Screen, quiet: boolean, names: string[]): void {
  const { view, hud, sound } = screen;
  const { fx, me } = view, my = match.players[view.watch];
  const char = (id: number) => view.chars[id], color = (id: number): string => view.color(id);
  const style = (id: number) => view.chars[id].style, cause = 'by' in e && e.by !== null ? e.by : 'owner' in e ? e.owner : 'id' in e ? e.id : null;
  fx.boost = cause === null ? 0 : Math.min(1, style(cause).power / 15);
  if (!quiet) sound.hear(e, match, view);
  switch (e.type) {
    case 'fightStart':
      view.startFight(match);
      fx.heat = view.world.heat = quiet ? 0.3 : heatOf(match);
      fx.hues = view.world.hues();
      view.chars.forEach((c) => c.bounce(4));
      break;
    case 'shoot': {
      const c = char(e.id), s = match.players[e.id].stats, dir = facing(match.players[e.id]), { form, pairs, colors, power } = style(e.id);
      const gold = e.look === LOOK.lucky || e.look === LOOK.last;
      c.kick = 1;
      fx.shot(c.muzzle, dir, s.bulletSize, gold ? '#ffc62e' : color(e.id));
      if (e.id === me && !quiet) fx.shake(0.13 + Math.min(0.15, s.bulletSize * 0.2) + (form === 'comet' ? 0.4 : 0) + (power >= 15 ? 0.12 : 0));
      if (form === 'needle') view.beamFrom(match, e, pairs.has('line') && e.look === LOOK.last ? '#ffc62e' : colors.at(-1)!, pairs.has('line') && e.look === LOOK.last ? 1 : 0.25, 0.05);
      if (form === 'comet') fx.pop(c.muzzle, '#ffd23d', 1.3, true);
      if (e.look === LOOK.paid) fx.rain(c.muzzle, 4, pairs.has('money') ? '#7dffb0' : '#ff8a8a', 3);
      if (pairs.has('rocket')) fx.rain(e.pos, 3, '#fff0c0', 4);
      break;
    }
    case 'jump': case 'doubleJump':
      char(e.id).bounce(e.type === 'jump' ? 4 : 5);
      fx.jump(e.pos, color(e.id), e.type === 'doubleJump');
      if (match.players[e.id].stats.airJumps > 1 && e.type === 'doubleJump') fx.rain(e.pos, 5, '#fff0c0', 3);
      if (style(e.id).power >= 6) fx.sweep(e.pos, 1.6, style(e.id).colors.at(-1)!, 0.35);
      break;
    case 'pad':
      char(e.id).bounce(9);
      fx.pad(e.pos, view.world.hues()[0], color(e.id));
      if (fx.heat > 0.3) view.world.pulse(e.pos, fx.heat * 0.4);
      break;
    case 'bump':
      char(e.id).bounce(9);
      fx.bump(e.pos, e.n, view.world.hues()[0], color(e.id));
      if (!quiet && e.id === me) fx.shake(0.3);
      break;
    case 'glass': {
      const pane = match.arena.boxes[e.i];
      if (!pane) break;
      fx.glass(e.pos, pane, e.broken, view.world.hues()[2]);
      break;
    }
    case 'land':
      char(e.id).bounce(-4.5);
      fx.land(e.pos, color(e.id));
      if (match.arena.boxes.some((b) => b.skin === 'pool' && b.max.y === e.pos.y)) fx.burst(e.pos, 22, 9, 0.15, '#e6f2ff', { dir: { x: 0, y: 1.2, z: 0 }, glow: 1.1, life: 0.7, g: 20 });
      break;
    case 'block': fx.block(e.pos); char(e.id).bounce(3); break;
    case 'reflect':
      fx.reflect(e.pos);
      if (!quiet && e.id === me) fx.shake(0.25);
      break;
    case 'hit':
      char(e.id).hurt(!fx.dim);
      fx.hit(e.pos, e.dir, e.damage, color(e.id));
      if (e.by !== null && e.by !== e.id) {
        const by = match.players[e.by], from = style(e.by);
        if (by.stats.lifesteal && by.alive) fx.flow(e.pos, centre(by), Math.min(60, 5 + e.damage * 0.12), '#ff2a4a');
        if (by.stats.knock > 1.5) char(e.id).bounce(10);
        if (from.pairs.has('dice')) fx.burst(e.pos, 8, 9, 0.16, '#ffffff', { glow: 1, life: 0.9, g: 16 });
        if (!quiet && from.power >= 15 && Math.random() < 0.6) hud.word(t(WORDS[Math.floor(Math.random() * WORDS.length)]), view.onScreen(e.pos), from.colors[Math.floor(Math.random() * from.colors.length)]);
      }
      if (quiet) break;
      if (e.id === me) { fx.shake(0.3 + e.damage * 0.006); hud.hurt(e.damage); }
      else if (e.by === me) { hud.hitMark(match.players[e.id].hp <= 0); view.tags.hit(e.id); }
      break;
    case 'impact':
      fx.impact(e.pos, e.n, e.size, color(e.owner), style(e.owner).power >= 6 ? style(e.owner).colors : []);
      break;
    case 'bounce':
      {
        const { colors, pairs } = style(e.owner), note = e.key ? Math.max(0, match.players[e.owner].stats.bounces - 1 - Number(e.key.split(':')[1])) : 0;
        fx.bounce(e.pos, e.n, colors[(note + 1) % colors.length]);
        if (pairs.has('popcorn') && !fx.busy) fx.burst(e.pos, 4, 5, 0.13, '#fff3c8', { dir: e.n, glow: 1.1, life: 0.8, g: 12 });
      }
      break;
    case 'explode': {
      const whole = fx.explode(e.pos, e.radius, style(e.owner).colors);
      if (whole && style(e.owner).pairs.has('popcorn')) fx.burst(e.pos, 14, 8, 0.24, '#fff3c8', { glow: 1.1, life: 1, g: 13 });
      if (fx.lit && fx.heat > 0.3) view.world.pulse(e.pos, fx.heat * 0.6, true);
      if (!quiet) { const near = 0.75 / (1 + dist(e.pos, my.pos) * 0.16); fx.shake(near, near); } // many at once shake as much as the nearest one
      break;
    }
    case 'fallBounce':
      view.world.pulse(e.pos);
      fx.splash(e.pos, e.saved ? '#b9c9ff' : view.world.fieldColor());
      char(e.id).bounce(7);
      if (!quiet && e.id === me) {
        fx.shake(0.5);
        if (e.saved && match.players[me].fx.fried && !hud.knowsFall) { hud.knowsFall = true; hud.toast(t('Fall blocked. No shield until you land')); }
      }
      break;
    case 'death':
      fx.death(e.pos, color(e.id));
      view.knockOut(match, e.id, e.by);
      view.world.pulse(e.pos, 0.6 + fx.heat);
      if (!quiet) fx.shake(0.9);
      if (!quiet && match.players.length > 2) hud.knockOut(e.by === e.id ? null : e.by, e.id);
      break;
    case 'fightOver': if (!quiet) view.end(match); break;
    case 'picked':
      // Everybody else has the ticket in front of them.
      if (!quiet && CARDS[e.card].tier === 'legendary' && match.picks.some((p) => p.id === me && p.chosen === null)) hud.legend(names[e.id], e.card, color(e.id));
      break;
    case 'effect': showEffect(e, match, screen, quiet, names); break;
    default: break;
  }
}
