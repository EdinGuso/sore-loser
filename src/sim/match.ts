import { ARENAS } from './arenas.ts';
import type { Arena } from './arenas.ts';
import { CARD_IDS, isCardId, statsFor } from './cards.ts';
import type { CardId, Stats } from './cards.ts';
import { BLOCK, BODY, DT, FALL, GUN, MAX_LAG, MOVE, ROUND } from './config.ts';
import { add, asin, atan2, clamp, copy, cos, dist, dot, hypot, len, makeRng, norm, rand, scale, segBoxes, segSphere, sin, sub, v3 } from './math.ts';
import type { V3 } from './math.ts';

/** Everything a player can ask for in one tick. Human, bot or (later) network input all use this. */
export interface Cmd {
  moveX: number; moveZ: number; // wanted world direction, length 0..1
  aim: V3; // world point being aimed at
  fire: boolean; jump: boolean; block: boolean; reload: boolean;
  lag?: number; // how many steps old the opponent was on this player's screen, 0 when left out
}

export interface Player {
  id: 0 | 1; pos: V3; prev: V3; vel: V3; yaw: number; pitch: number;
  hp: number; alive: boolean; grounded: boolean; jumpsLeft: number;
  coyote: number; jumpBuf: number; ammo: number; reloadT: number; fireCd: number;
  blockT: number; blockCd: number; cards: CardId[]; stats: Stats;
  seed: number; shots: number; // own random sequence and bullet counter, so a guest can predict its own shots exactly
}

export interface Bullet {
  id: number; owner: 0 | 1; pos: V3; prev: V3; vel: V3; damage: number; size: number;
  bounces: number; homing: number; blast: number; life: number;
}

export type Phase = 'countdown' | 'fight' | 'roundOver' | 'pick' | 'matchOver';

export type GameEvent =
  | { type: 'shoot'; id: 0 | 1; pos: V3; key: string }
  | { type: 'jump' | 'doubleJump' | 'land' | 'block' | 'reload' | 'reloaded'; id: 0 | 1; pos: V3 }
  | { type: 'hit'; id: 0 | 1; pos: V3; dir: V3; damage: number }
  // key: the same for the same happening on host and guest, so it is shown only once
  | { type: 'reflect'; id: 0 | 1; pos: V3; key: string }
  | { type: 'impact' | 'bounce'; owner: 0 | 1; pos: V3; n: V3; size: number; key: string }
  | { type: 'explode'; owner: 0 | 1; pos: V3; radius: number; direct: boolean; key: string }
  | { type: 'fallBounce'; id: 0 | 1; pos: V3; saved: boolean }
  | { type: 'death'; id: 0 | 1; pos: V3 }
  | { type: 'picked'; id: 0 | 1; card: CardId }
  | { type: 'roundStart' | 'go' | 'roundOver' | 'matchOver' };

/** Complete state of a match as plain data, as sent from host to guest. */
export interface MatchState {
  target: number; score: number[]; phase: Phase; phaseT: number; round: number; arenaIndex: number;
  roundWinner: 0 | 1 | null; picker: 0 | 1; offer: CardId[];
  players: Omit<Player, 'stats' | 'prev'>[]; bullets: Omit<Bullet, 'prev'>[];
}

/**
 * No match has more bullets than this. They all have to be drawn and to reach the guest, or they hit without
 * being seen. With the limits in statsFor, one player can have 585 in the air.
 */
export const MAX_BULLETS = 5000;
const PHASES: Phase[] = ['countdown', 'fight', 'roundOver', 'pick', 'matchOver'];

export const centre = (p: Player): V3 => v3(p.pos.x, p.pos.y + (BODY.height * p.stats.size) / 2, p.pos.z);
export const eye = (p: Player): V3 => v3(p.pos.x, p.pos.y + BODY.height * p.stats.size * 0.68, p.pos.z);
const hitRadius = (p: Player): number => BODY.height * p.stats.size * 0.5;

export class Match {
  target: number;
  isBot: [boolean, boolean];
  rng: () => number;
  players: [Player, Player];
  bullets: Bullet[] = [];
  events: GameEvent[] = [];
  score: [number, number] = [0, 0];
  phase: Phase = 'countdown';
  phaseT = 0;
  round = 0;
  arenaIndex = 0;
  roundWinner: 0 | 1 | null = null;
  picker: 0 | 1 = 0;
  offer: CardId[] = [];
  botChoice = 0;
  /** Set on the guest: moves everything, but leaves damage, deaths and match flow to the host. */
  predict = false;
  private lag: [number, number] = [0, 0];
  /** Where the players were after each of the last steps, newest last. Not kept on the guest. */
  private past: Pick<Player, 'pos' | 'blockT'>[][] = [];

  constructor(target: number, isBot: [boolean, boolean], seed: number) {
    this.target = target;
    this.isBot = isBot;
    this.rng = makeRng(seed);
    this.arenaIndex = Math.floor(this.rng() * ARENAS.length);
    this.players = [this.makePlayer(0), this.makePlayer(1)];
    this.startRound();
  }

  get arena(): Arena { return ARENAS[this.arenaIndex]; }

  private makePlayer(id: 0 | 1): Player {
    return {
      id, pos: v3(), prev: v3(), vel: v3(), yaw: 0, pitch: 0, hp: 0, alive: true, grounded: false,
      jumpsLeft: 2, coyote: 0, jumpBuf: 0, ammo: 0, reloadT: 0, fireCd: 0, blockT: 0, blockCd: 0,
      cards: [], stats: statsFor([]), seed: Math.floor(this.rng() * 2 ** 32), shots: 0,
    };
  }

  private startRound(): void {
    this.round++;
    this.arenaIndex = (this.arenaIndex + 1) % ARENAS.length;
    this.bullets = [];
    this.past = [];
    const flip = this.round % 2;
    for (const p of this.players) {
      p.stats = statsFor(p.cards);
      p.pos = copy(this.arena.spawns[(p.id + flip) % 2]);
      p.prev = copy(p.pos);
      p.vel = v3();
      p.yaw = atan2(p.pos.x, p.pos.z);
      p.pitch = 0;
      p.hp = p.stats.maxHp;
      p.alive = true;
      p.grounded = true;
      p.jumpsLeft = 2;
      p.ammo = p.stats.ammo;
      p.reloadT = p.fireCd = p.blockT = p.blockCd = p.coyote = p.jumpBuf = 0;
    }
    this.setPhase('countdown');
    this.events.push({ type: 'roundStart' });
  }

  private setPhase(p: Phase): void { this.phase = p; this.phaseT = 0; }

  /**
   * Advances the game by one fixed step. The guest can hold back what it shows of its opponent (that
   * player and the bullets flying at them), because it sees them later than itself.
   */
  step(cmds: [Cmd, Cmd], hold: 0 | 1 | null = null): void {
    this.phaseT += DT;
    if (this.phase === 'pick') {
      if (this.isBot[this.picker] && this.phaseT >= ROUND.botPickTime) this.pick(this.botChoice);
      return;
    }
    if (this.phase === 'matchOver') return;

    const live = this.phase !== 'countdown';
    for (const p of this.players) p.prev = copy(p.pos);
    if (!this.predict) this.past = [...this.past, this.players.map((p) => ({ pos: p.prev, blockT: p.blockT }))].slice(-MAX_LAG);
    for (const p of this.players) {
      this.lag[p.id] = clamp(cmds[p.id].lag ?? 0, 0, MAX_LAG);
      if (p.alive && p.id !== hold) this.stepPlayer(p, cmds[p.id], live);
    }
    this.separate(hold);
    this.stepBullets(hold);
    if (this.predict) return;

    if (this.phase === 'countdown' && this.phaseT >= ROUND.countdown) {
      this.setPhase('fight');
      this.past = []; // no shot reaches back to before the fight
      this.events.push({ type: 'go' });
    } else if (this.phase === 'fight') {
      const dead = this.players.filter((p) => !p.alive);
      if (dead.length) {
        // Both dying in the same tick is a draw: no point, no card, new round.
        this.roundWinner = dead.length === 2 ? null : ((1 - dead[0].id) as 0 | 1);
        if (this.roundWinner !== null) this.score[this.roundWinner]++;
        this.setPhase('roundOver');
        this.events.push({ type: 'roundOver' });
      }
    } else if (this.phase === 'roundOver' && this.phaseT >= ROUND.overTime) {
      this.bullets = [];
      if (this.roundWinner === null) this.startRound();
      else if (this.score[this.roundWinner] >= this.target) {
        this.setPhase('matchOver');
        this.events.push({ type: 'matchOver' });
      } else {
        this.picker = (1 - this.roundWinner) as 0 | 1;
        const pool = [...CARD_IDS];
        this.offer = [0, 1, 2].map(() => pool.splice(Math.floor(this.rng() * pool.length), 1)[0]);
        this.botChoice = Math.floor(this.rng() * 3);
        this.setPhase('pick');
      }
    }
  }

  pick(i: number): void {
    if (this.phase !== 'pick' || !this.offer[i]) return;
    this.players[this.picker].cards.push(this.offer[i]);
    this.events.push({ type: 'picked', id: this.picker, card: this.offer[i] });
    this.startRound();
  }

  save(): MatchState {
    const { target, score, phase, phaseT, round, arenaIndex, roundWinner, picker, offer } = this;
    const mm = (v: V3): V3 => v3(Math.round(v.x * 1000) / 1000, Math.round(v.y * 1000) / 1000, Math.round(v.z * 1000) / 1000);
    return {
      target, score, phase, phaseT, round, arenaIndex, roundWinner, picker, offer,
      players: this.players.map(({ stats: _s, prev: _p, ...rest }) => rest),
      bullets: this.bullets.map(({ prev: _p, ...b }) => ({ ...b, pos: mm(b.pos), vel: mm(b.vel) })),
    };
  }

  /** Takes over a state from the network. Everything is checked, because the other side could send anything. */
  load(s: MatchState): void {
    const num = (x: unknown): number => { if (typeof x !== 'number' || !Number.isFinite(x)) throw new Error('bad state'); return x; };
    const vec = (a: V3): V3 => v3(num(a.x), num(a.y), num(a.z));
    const id = (x: unknown): 0 | 1 => (x === 1 ? 1 : 0);
    const cards = (a: unknown[]): CardId[] => a.slice(0, 2000).filter(isCardId);
    this.target = num(s.target);
    this.score = [num(s.score[0]), num(s.score[1])];
    this.phase = PHASES.includes(s.phase) ? s.phase : 'countdown';
    this.phaseT = num(s.phaseT);
    this.round = num(s.round);
    this.arenaIndex = clamp(Math.floor(num(s.arenaIndex)), 0, ARENAS.length - 1);
    this.roundWinner = s.roundWinner === null ? null : id(s.roundWinner);
    this.picker = id(s.picker);
    this.offer = cards(s.offer).slice(0, 3);
    this.players.forEach((p, i) => {
      const n = s.players[i], own = cards(n.cards);
      if (own.join() !== p.cards.join()) p.cards = own;
      p.stats = statsFor(p.cards);
      p.pos = vec(n.pos); p.prev = copy(p.pos); p.vel = vec(n.vel);
      p.alive = !!n.alive; p.grounded = !!n.grounded;
      for (const k of ['yaw', 'pitch', 'hp', 'jumpsLeft', 'coyote', 'jumpBuf', 'ammo', 'reloadT', 'fireCd', 'blockT', 'blockCd', 'seed', 'shots'] as const) p[k] = num(n[k]);
    });
    this.bullets = s.bullets.slice(0, MAX_BULLETS).map((b) => {
      const pos = vec(b.pos);
      return {
        id: num(b.id), owner: id(b.owner), pos, prev: copy(pos), vel: vec(b.vel), damage: num(b.damage), size: num(b.size),
        bounces: num(b.bounces), homing: num(b.homing), blast: num(b.blast), life: num(b.life),
      };
    });
  }

  private stepPlayer(p: Player, c: Cmd, live: boolean): void {
    const s = p.stats;
    const dir = norm(sub(c.aim, eye(p)));
    p.yaw = atan2(-dir.x, -dir.z);
    p.pitch = asin(clamp(dir.y, -1, 1));

    // Horizontal movement
    let mx = live ? c.moveX : 0, mz = live ? c.moveZ : 0;
    const ml = hypot(mx, mz);
    if (ml > 1) { mx /= ml; mz /= ml; }
    const speed = hypot(p.vel.x, p.vel.z);
    let accel = p.grounded ? MOVE.groundAccel : ml > 0.05 ? MOVE.airAccel : 12;
    if (speed > MOVE.speed * 1.15) accel = p.grounded ? 45 : 22; // let knockback carry
    const tx = mx * MOVE.speed - p.vel.x, tz = mz * MOVE.speed - p.vel.z;
    const tl = hypot(tx, tz);
    if (tl > 1e-6) {
      const k = Math.min(1, (accel * DT) / tl);
      p.vel.x += tx * k;
      p.vel.z += tz * k;
    }

    // Jumping
    p.coyote = p.grounded ? MOVE.coyote : p.coyote - DT;
    p.jumpBuf = live && c.jump ? MOVE.jumpBuffer : p.jumpBuf - DT;
    if (p.jumpBuf > 0) {
      if (p.coyote > 0) {
        p.vel.y = MOVE.jump;
        p.jumpsLeft = 1;
        p.coyote = p.jumpBuf = 0;
        this.events.push({ type: 'jump', id: p.id, pos: copy(p.pos) });
      } else if (p.jumpsLeft > 0) {
        p.vel.y = MOVE.doubleJump;
        p.jumpsLeft--;
        p.jumpBuf = 0;
        this.events.push({ type: 'doubleJump', id: p.id, pos: copy(p.pos) });
      }
    }
    p.vel.y = Math.max(-MOVE.maxFall, p.vel.y - MOVE.gravity * DT);
    this.moveBody(p);

    // Block
    p.blockT = Math.max(0, p.blockT - DT);
    p.blockCd = Math.max(0, p.blockCd - DT);
    if (live && c.block && p.blockCd <= 0) {
      p.blockT = BLOCK.active;
      p.blockCd = s.blockCooldown;
      this.events.push({ type: 'block', id: p.id, pos: centre(p) });
    }

    this.fallCheck(p);

    // Gun
    p.fireCd = Math.max(0, p.fireCd - DT);
    if (p.reloadT > 0) {
      p.reloadT -= DT;
      if (p.reloadT <= 0) {
        p.reloadT = 0;
        p.ammo = s.ammo;
        this.events.push({ type: 'reloaded', id: p.id, pos: copy(p.pos) });
      }
    } else if (live && (p.ammo <= 0 || (c.reload && p.ammo < s.ammo))) {
      p.reloadT = s.reload;
      this.events.push({ type: 'reload', id: p.id, pos: copy(p.pos) });
    } else if (this.phase === 'fight' && c.fire && p.fireCd <= 0 && p.alive) {
      this.shoot(p, dir);
    }
  }

  private shoot(p: Player, dir: V3): void {
    const s = p.stats;
    p.ammo--;
    p.fireCd = s.fireInterval;
    const from = eye(p);
    const right = norm(v3(-dir.z, 0, dir.x));
    const up = v3(right.y * dir.z - right.z * dir.y, right.z * dir.x - right.x * dir.z, right.x * dir.y - right.y * dir.x);
    for (let i = 0; i < s.pellets; i++) {
      const a = rand(p) * Math.PI * 2, r = Math.sqrt(rand(p)) * s.spread;
      const d = norm(add(add(dir, right, cos(a) * r), up, sin(a) * r));
      const b: Bullet = {
        id: ++p.shots * 2 + p.id, owner: p.id, pos: copy(from), prev: copy(from), vel: scale(d, s.bulletSpeed),
        damage: s.damage, size: s.bulletSize, bounces: s.bounces, homing: s.homing, blast: s.blast, life: GUN.bulletLife,
      };
      if (this.catchUp(b)) this.bullets.push(b);
    }
    this.events.push({ type: 'shoot', id: p.id, pos: from, key: `s${p.shots}` });
  }

  /** Moves the player's box one axis at a time and stops it at arena boxes. */
  private moveBody(p: Player): void {
    const h = BODY.half * p.stats.size, tall = BODY.height * p.stats.size;
    const wasGrounded = p.grounded, fallSpeed = -p.vel.y;
    p.grounded = false;
    for (const k of ['x', 'z', 'y'] as const) {
      p.pos[k] += p.vel[k] * DT;
      for (const b of this.arena.boxes) {
        const over =
          p.pos.x + h > b.min.x && p.pos.x - h < b.max.x && p.pos.z + h > b.min.z && p.pos.z - h < b.max.z &&
          p.pos.y + tall > b.min.y && p.pos.y < b.max.y;
        if (!over) continue;
        if (k === 'y') {
          if (p.vel.y <= 0) { p.pos.y = b.max.y; p.grounded = true; } else p.pos.y = b.min.y - tall - 1e-4;
        } else {
          p.pos[k] = p.vel[k] > 0 ? b.min[k] - h - 1e-4 : b.max[k] + h + 1e-4;
        }
        p.vel[k] = 0;
      }
    }
    if (p.grounded) {
      p.jumpsLeft = 2;
      if (!wasGrounded && fallSpeed > 4) this.events.push({ type: 'land', id: p.id, pos: copy(p.pos) });
    } else if (wasGrounded && p.jumpsLeft === 2 && p.vel.y <= 0) {
      p.jumpsLeft = 1; // walked off an edge: the ground jump is only left during coyote time
    }
    const r = hypot(p.pos.x, p.pos.z);
    if (r > FALL.maxRadius) {
      p.pos.x *= FALL.maxRadius / r;
      p.pos.z *= FALL.maxRadius / r;
    }
  }

  /** The energy field under the arena hurts and throws the player back up. A block prevents the damage. */
  private fallCheck(p: Player): void {
    if (p.pos.y > FALL.y || p.vel.y > 0) return;
    const saved = p.blockT > 0;
    p.pos.y = FALL.y;
    p.vel.y = FALL.bounce;
    p.jumpsLeft = 1;
    // If a platform is right above, push the player out from under it.
    const h = BODY.half * p.stats.size + 0.6;
    const roof = this.arena.boxes.find((b) =>
      b.kind === 'floor' && p.pos.x > b.min.x - h && p.pos.x < b.max.x + h && p.pos.z > b.min.z - h && p.pos.z < b.max.z + h);
    if (roof) {
      const exits = [
        { d: p.pos.x - roof.min.x, x: -1, z: 0 }, { d: roof.max.x - p.pos.x, x: 1, z: 0 },
        { d: p.pos.z - roof.min.z, x: 0, z: -1 }, { d: roof.max.z - p.pos.z, x: 0, z: 1 },
      ].sort((a, b) => a.d - b.d)[0];
      const push = 7 + Math.max(0, exits.d) * 4;
      if (exits.x) p.vel.x = exits.x * push; else p.vel.z = exits.z * push;
    }
    this.events.push({ type: 'fallBounce', id: p.id, pos: copy(p.pos), saved });
    if (!saved) this.hurt(p, FALL.damage, v3(0, 1, 0), null);
  }

  private hurt(p: Player, damage: number, dir: V3, from: Player | null): void {
    if (!p.alive || this.phase !== 'fight' || this.predict) return;
    p.hp -= damage;
    if (from && from !== p && from.alive) from.hp = Math.min(from.stats.maxHp, from.hp + damage * from.stats.lifesteal);
    this.events.push({ type: 'hit', id: p.id, pos: centre(p), dir, damage });
    if (p.hp <= 0) {
      p.hp = 0;
      p.alive = false;
      this.events.push({ type: 'death', id: p.id, pos: centre(p) });
    }
  }

  private push(p: Player, dir: V3, amount: number): void {
    p.vel = add(p.vel, dir, amount / p.stats.size);
  }

  private separate(hold: 0 | 1 | null): void {
    const [a, b] = this.players;
    if (!a.alive || !b.alive) return;
    const min = BODY.half * (a.stats.size + b.stats.size);
    const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = hypot(dx, dz);
    if (d >= min || Math.abs(a.pos.y - b.pos.y) > BODY.height) return;
    const nx = d > 1e-3 ? dx / d : 1, nz = d > 1e-3 ? dz / d : 0, k = (min - d) * 12;
    if (hold !== 0) { a.vel.x -= nx * k; a.vel.z -= nz * k; }
    if (hold !== 1) { b.vel.x += nx * k; b.vel.z += nz * k; }
  }

  private stepBullets(hold: 0 | 1 | null): void {
    const keep: Bullet[] = [];
    for (const b of this.bullets) {
      const by = b.owner;
      // A bullet with a new owner was just reflected.
      if (1 - by === hold || (this.stepBullet(b) && (b.owner === by || this.catchUp(b)))) keep.push(b);
    }
    this.bullets = keep;
  }

  /**
   * A delayed player shoots at an opponent from a moment ago. So the bullet starts at that moment and
   * flies through the opponent's real past up to now: what was hit on the shooter's screen is hit.
   * The opponent then sees the bullet already on its way, just as the delayed player sees theirs.
   */
  private catchUp(b: Bullet): boolean {
    const by = b.owner, foe = this.players[1 - by], { pos, blockT } = foe;
    let flying = true;
    for (let i = this.predict ? this.lag[by] : Math.min(this.lag[by], this.past.length); i > 0 && flying && b.owner === by; i--) {
      Object.assign(foe, this.past.at(-i)?.[foe.id]);
      flying = this.stepBullet(b);
    }
    Object.assign(foe, { pos, blockT });
    return flying;
  }

  private stepBullet(b: Bullet): boolean {
    b.prev = copy(b.pos);
    b.life -= DT;
    if (b.life <= 0 || b.pos.y < FALL.y - 1) return false;

    if (b.homing > 0) {
      const t = this.players[1 - b.owner];
      if (t.alive) {
        const speed = len(b.vel);
        const want = norm(sub(centre(t), b.pos)), cur = scale(b.vel, 1 / speed);
        // Only curve towards targets that are roughly ahead.
        if (dot(want, cur) > 0.2) b.vel = scale(norm(add(cur, want, Math.min(0.5, 2.6 * b.homing * DT))), speed);
      }
    } else b.vel.y -= GUN.bulletGravity * DT;

    let left = 1;
    for (let guard = 0; guard < 4 && left > 1e-3; guard++) {
      const d = scale(b.vel, DT * left);
      const wall = segBoxes(b.pos, d, this.arena.boxes, Math.min(0.35, b.size * 0.6));
      const wallT = wall ? wall.t : 1.0001;

      const foe = this.players[1 - b.owner];
      if (foe.alive) {
        const c = centre(foe);
        if (foe.blockT > 0) {
          const t = segSphere(b.pos, d, c, hitRadius(foe) + BLOCK.reach + b.size);
          if (t >= 0 && t <= wallT) {
            b.pos = add(b.pos, d, t);
            const back = norm(sub(centre(this.players[b.owner]), b.pos));
            b.vel = scale(back, Math.min(80, len(b.vel) * BLOCK.reflectSpeed));
            b.owner = foe.id;
            b.life = GUN.bulletLife;
            this.events.push({ type: 'reflect', id: foe.id, pos: copy(b.pos), key: `r${b.id}:${b.bounces}` });
            return true;
          }
        }
        const t = segSphere(b.pos, d, c, hitRadius(foe) + b.size * 0.6);
        if (t >= 0 && t <= wallT) {
          b.pos = add(b.pos, d, t);
          const dir = norm(b.vel);
          this.push(foe, dir, b.damage * GUN.knockback);
          this.hurt(foe, b.damage, dir, this.players[b.owner]);
          if (b.blast > 0) this.explode(b, foe);
          return false;
        }
      }

      if (!wall) { b.pos = add(b.pos, d); return true; }
      b.pos = add(add(b.pos, d, wall.t), wall.n, 0.002);
      left *= 1 - wall.t;
      if (b.bounces <= 0) {
        if (b.blast > 0) this.explode(b, null);
        else this.events.push({ type: 'impact', owner: b.owner, pos: copy(b.pos), n: wall.n, size: b.size, key: `i${b.id}` });
        return false;
      }
      b.bounces--;
      b.vel = add(b.vel, wall.n, -2 * dot(b.vel, wall.n));
      this.events.push({ type: 'bounce', owner: b.owner, pos: copy(b.pos), n: wall.n, size: b.size, key: `b${b.id}:${b.bounces}` });
    }
    return true;
  }

  /** Blast damage fades with distance. It pushes everyone and hurts the shooter only a little. */
  private explode(b: Bullet, direct: Player | null): void {
    this.events.push({ type: 'explode', owner: b.owner, pos: copy(b.pos), radius: b.blast, direct: !!direct, key: `e${b.id}` });
    for (const p of this.players) {
      if (!p.alive || p.blockT > 0) continue;
      const c = centre(p);
      const d = Math.max(0, dist(c, b.pos) - hitRadius(p));
      if (d > b.blast) continue;
      const f = 1 - (d / b.blast) * 0.7;
      const dir = norm(add(sub(c, b.pos), v3(0, 0.6, 0)));
      this.push(p, dir, (5 + b.damage * 0.15) * f);
      if (p === direct) continue;
      const own = p.id === b.owner;
      this.hurt(p, b.damage * f * (own ? 0.15 : 0.6), dir, this.players[b.owner]);
    }
  }
}
