import { dist } from '../sim/math.ts';
import { gravityAt } from '../sim/mechanics.ts';
import type { V3 } from '../sim/math.ts';
import type { GameEvent, Match, Player } from '../sim/match.ts';
import type { Sound } from './audio.ts';
import type { Hud } from './hud.ts';
import { heatOf } from './heat.ts';
import type { View } from './view.ts';

const facing = ({ yaw, pitch }: Player): V3 => ({ x: -Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) });

/** The sound of the place itself, for the player on screen. on: false while nothing should be heard. */
export function surround({ arena, players }: Match, { view, sound }: { view: View; sound: Sound }, on: boolean): void {
  const at = players[view.watch].pos, place = view.world.arena;
  sound.surroundings(on ? place.noise(at) : 0, on && gravityAt(arena, at) < 1);
  if (on) for (const p of place.alarms) sound.alarm(1 / (1 + dist(p, at) * 0.08));
}

/**
 * Turns an event from the game rules into pictures and sound.
 * quiet: for the match behind the menu.
 */
export function showEvent(e: GameEvent, match: Match, { view, hud, sound }: { view: View; hud: Hud; sound: Sound }, quiet: boolean, names: string[]): void {
  const { fx, me } = view, my = match.players[view.watch]; // sounds are as loud as for the player on screen
  const vol = (p: V3): number => (quiet ? 0 : 1 / (1 + dist(p, my.pos) * 0.055));
  const char = (id: number) => view.chars[id], color = (id: number): string => view.color(id);
  switch (e.type) {
    case 'fightStart':
      view.startFight(match);
      fx.heat = view.world.heat = quiet ? 0.3 : heatOf(match);
      fx.hues = view.world.hues();
      fx.edge = view.world.arena.radius;
      view.chars.forEach((c) => c.bounce(4));
      break;
    case 'go': if (!quiet) sound.go(); break;
    case 'shoot': {
      const c = char(e.id), s = match.players[e.id].stats;
      c.kick = 1;
      fx.shot(c.muzzle, facing(match.players[e.id]), s.bulletSize, color(e.id));
      if (e.id === me && !quiet) fx.shake(0.13 + Math.min(0.15, s.bulletSize * 0.2));
      sound.shoot(vol(e.pos), 0.8 + s.bulletSize * 1.3);
      break;
    }
    case 'jump': case 'doubleJump':
      char(e.id).bounce(e.type === 'jump' ? 4 : 5);
      fx.jump(e.pos, color(e.id), e.type === 'doubleJump');
      sound.jump(vol(e.pos), e.type === 'doubleJump');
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
      if (quiet) break;
      sound.hit(vol(e.pos));
      if (e.id === me) { fx.shake(0.3 + e.damage * 0.006); hud.hurt(e.damage); }
      else if (e.by === me) { hud.hitMark(match.players[e.id].hp <= 0); view.tags.hit(e.id); sound.confirm(); }
      break;
    case 'impact':
      fx.impact(e.pos, e.n, e.size, color(e.owner));
      sound.impact(vol(e.pos));
      break;
    case 'bounce':
      fx.bounce(e.pos, e.n);
      sound.ricochet(vol(e.pos));
      break;
    case 'explode':
      fx.explode(e.pos, e.radius);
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
      view.world.pulse(e.pos, 0.6 + fx.heat);
      if (!quiet) { fx.shake(0.9); sound.death(Math.max(0.6, vol(e.pos))); }
      if (!quiet && match.players.length > 2) hud.knockOut(e.by === null || e.by === e.id ? null : [names[e.by], color(e.by)], [names[e.id], color(e.id)]);
      break;
    case 'reload': if (e.id === me) sound.reload(vol(e.pos)); break;
    case 'reloaded': if (e.id === me) sound.reloaded(vol(e.pos)); break;
    case 'picked': if (!quiet) sound.picked(); break;
    default: break;
  }
}
