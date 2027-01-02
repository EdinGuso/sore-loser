// What a match is made of: commands, players, bullets, events and phases, with the numbers and small functions that all parts of the rules need.
import type { CardId, Family, Stats } from '../cards/cards.ts';
import { BODY } from '../config.ts';
import { v3 } from '../math.ts';
import type { V3 } from '../math.ts';
import type { Panes } from '../mechanics.ts';
import type { Fx } from '../cards/powers.ts';
import type { Match } from './match.ts';

/** Everything a player can ask for in one tick. Human, bot or (later) network input all use this. */
export interface Cmd {
  moveX: number; moveZ: number; // wanted world direction, length 0..1
  aim: V3; // world point being aimed at
  view?: [number, number]; // yaw and pitch of the camera, where the figure looks. Left out: towards aim. Near things lie aside of the view, because the camera is not in the head
  fire: boolean; jump: boolean; block: boolean; reload: boolean;
  lag?: number; // how many steps old the opponent was on this player's screen, 0 when left out
}

export interface Player {
  id: number; team: number; pos: V3; prev: V3; vel: V3; yaw: number; pitch: number;
  hp: number; alive: boolean; grounded: boolean; jumpsLeft: number;
  coyote: number; jumpBuf: number; ammo: number; reloadT: number; fireCd: number;
  blockT: number; blockCd: number; cards: CardId[]; stats: Stats; fx: Fx;
  dry: number; // offers in a row without an epic card
  seed: number; shots: number; // own random sequence and bullet counter, so a guest can predict its own shots exactly
}

/** From the way of a shot to the way of the view, which begins at the camera and not at the gun. at: life that the bullet has left when it is at the point under the crosshair. */
export interface Turn extends V3 { at: number }

/**
 * shoot and load write all fields in the same order. Then nearly all bullets are of one kind for the computer, and it finds each field at the same
 * place. In different orders, a step of a guest with 900 bullets took a quarter longer. The order is part of the saved state: recordings and the
 * fingerprints compare it as text.
 */
export interface Bullet {
  id: number; owner: number; pos: V3; prev: V3; vel: V3; damage: number; size: number;
  bounces: number; homing: number; blast: number; life: number;
  by: number; // who fired it. owner changes when it is blocked
  child: boolean; // made by a card, and triggers no other card, see LOOK.kid for the one exception
  look: number; // what kind of shot it was, only for the picture
  pierce: number; skip: number; // things it can still go through, and the player it went through last or -1. Of a piano that hangs: the player below it
  back: number; // Boomerang Tax: 0 off, 1 on, 2 on the way back
  mode: number; // whether it flies at all, see MODE
  thrown: number; // how often a shield has thrown it back
  turn: Turn | null; // Through and Through, until it has flown through what was under the crosshair
  first?: number; // of a copy: number of the bullet that was fired. Only for the tally and not sent
}
/** Values of Bullet.look. kid: a small one of Family Pack, which has Boom, Clingy and Seeker of its maker and counts as a hit. */
export const LOOK = { normal: 0, lucky: 1, unlucky: 2, last: 3, paid: 4, kept: 5, kid: 6, piano: 7, sale: 8 };
/** Values of Bullet.mode. stuck: on a wall, Clingy. hole and hoover: Vacuum Cleaner, open and on the way. wait: Echo Chamber. hang: Special Delivery, before it falls. */
export const MODE = { fly: 0, stuck: 1, hole: 2, wait: 3, hoover: 4, hang: 5 };

/** A player who lost the round and what they may choose from. box: what is in the Mystery Box. chosen is a place in offer. */
export interface CardPick { id: number; offer: CardId[]; box: CardId[]; fallback: number; chosen: number | null }

export type Phase = 'intro' | 'countdown' | 'fight' | 'fightOver' | 'pick' | 'reveal' | 'matchOver';

export type GameEvent =
  | { type: 'shoot'; id: number; pos: V3; dir: V3; look: number; key: string } // dir: without the spread. Near something the figure looks elsewhere, see Cmd.view
  | { type: 'jump' | 'doubleJump' | 'land' | 'block' | 'reload' | 'reloaded' | 'pad'; id: number; pos: V3 }
  // by: the player who did it, null for the energy field. Only for the tally and not sent: cost, the health that it really took, and shot, the number of the bullet if that player fired it
  | { type: 'hit'; id: number; by: number | null; pos: V3; dir: V3; damage: number; cost?: number; shot?: number }
  // key: the same for the same happening on host and guest, so it is shown only once
  | { type: 'reflect'; id: number; pos: V3; key: string }
  | { type: 'impact' | 'bounce'; owner: number; pos: V3; n: V3; size: number; key: string }
  | { type: 'explode'; owner: number; pos: V3; radius: number; direct: boolean; key: string }
  | { type: 'fallBounce'; id: number; pos: V3; saved: boolean }
  | { type: 'death'; id: number; by: number | null; pos: V3 }
  // Thrown back by a bouncy wall. pos: the place on the wall
  | { type: 'bump'; id: number; pos: V3; n: V3 }
  | { type: 'picked'; id: number; card: CardId }
  // i: place of the pane in the boxes of the arena
  | { type: 'glass'; i: number; pos: V3; broken: boolean }
  // A special card has done its work. to: a second place, where there is one
  | { type: 'effect'; id: number; card: Family; pos: V3; to: V3 }
  | { type: 'fightStart' | 'go' | 'fightOver' | 'matchOver' };

/** What changes during a match as plain data, as sent from host to guest. The rules are sent only once. */
export interface MatchState {
  score: number[]; fights: number[]; phase: Phase; phaseT: number; clock: number; fight: number; arenaIndex: number;
  winner: number | null; opened: number; picks: CardPick[]; panes: Panes;
  players: Omit<Player, 'stats' | 'prev' | 'team'>[]; bullets: Omit<Bullet, 'prev' | 'first'>[];
}

/**
 * No match has more bullets than this. They all have to be drawn and to reach the guest, or they hit without
 * being seen. One player can have POWER.bulletsEach in the air.
 */
export const MAX_BULLETS = 5000;
/** Metres from the middle where a bullet is gone for good. A message can hold twice as much. */
export const FAR = 4000;
/** Whether a place from the network can be real. */
export const inReach = (p: V3): boolean => [p.x, p.y, p.z].every((x) => Math.abs(x) <= 2 * FAR);
/** Cards of one player that are read from the network. More than anybody gets in 100 rounds, and still quick to draw. */
export const MAX_CARDS = 500;
export const PHASES: Phase[] = ['intro', 'countdown', 'fight', 'fightOver', 'pick', 'reveal', 'matchOver'];

/** Whether the next fight has begun or is about to, so that everything about the last one is over. */
export const underWay = (p: Phase): boolean => p === 'intro' || p === 'countdown' || p === 'fight';

/** Rounds won by each team before this fight. The score already counts the round of a fight that is over. */
export const scoreBefore = ({ score, winner, roundWon, phase }: Pick<Match, 'score' | 'winner' | 'roundWon' | 'phase'>): number[] =>
  (roundWon && !underWay(phase) ? score.map((s, team) => s - Number(team === winner)) : score);

/** Whether somebody can be hit at all: alive and no ghost. */
export const solid = ({ alive, fx }: Player): boolean => alive && !fx.ghost;
export const centre = (p: Player): V3 => v3(p.pos.x, p.pos.y + (BODY.height * p.stats.size) / 2, p.pos.z);
export const eye = (p: Player): V3 => v3(p.pos.x, p.pos.y + BODY.height * p.stats.size * 0.68, p.pos.z);
/** Whether this is more than looking around. */
export const does = (c: Cmd): boolean => !!(c.moveX || c.moveZ || c.fire || c.jump || c.block || c.reload);
export const hitRadius = (p: Player): number => BODY.height * p.stats.size * 0.5;
