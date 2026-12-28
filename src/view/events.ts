import { CARDS } from '../sim/cards.ts';
import { dist } from '../sim/math.ts';
import type { V3 } from '../sim/math.ts';
import type { GameEvent, Match } from '../sim/match.ts';
import type { Sound } from './audio.ts';
import type { Hud } from './hud.ts';
import { heatOf } from './heat.ts';
import { COLORS } from './view.ts';
import type { View } from './view.ts';

/**
 * Turns an event from the game rules into pictures and sound.
 * quiet: for the match behind the menu. friend: what to call the opponent, or null against the bot.
 */
export function showEvent(e: GameEvent, match: Match, { view, hud, sound }: { view: View; hud: Hud; sound: Sound }, quiet: boolean, friend: string | null): void {
  const { fx, me } = view, my = match.players[me];
  const vol = (p: V3): number => (quiet ? 0 : 1 / (1 + dist(p, my.pos) * 0.055));
  const char = (id: 0 | 1) => view.chars[view.slot(id)], color = (id: 0 | 1): string => COLORS[view.slot(id)];
  switch (e.type) {
    case 'roundStart':
      view.startRound(match);
      view.world.heat = quiet ? 0.3 : heatOf(match);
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
      view.world.pulse(e.pos);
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
      if (friend && e.id !== me) hud.toast(`${friend} took ${CARDS[e.card].name}`);
      break;
    default: break;
  }
}
