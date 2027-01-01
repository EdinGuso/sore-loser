// Rules that must hold at every moment of every match, whatever the players do and whichever cards they have.
import { BODY, FALL, POWER } from '../../src/sim/config.ts';
import { hypot } from '../../src/sim/math.ts';
import { LOOK, MAX_BULLETS } from '../../src/sim/match/match.ts';
import type { Match } from '../../src/sim/match/match.ts';

/** Returns a function to call after every step of one match. It lists the rules that are broken now. */
export function ruleChecker(m: Match): () => string[] {
  let fight = m.fight, last = '', alive = m.players.map((p) => p.alive);
  return () => {
    const broken: string[] = [];
    const rule = (ok: boolean, text: string): void => { if (!ok) broken.push(text); };
    for (const p of m.players) {
      const s = p.stats, h = BODY.half * s.size, tall = BODY.height * s.size, who = `player ${p.id}`;
      rule([p.pos.x, p.pos.y, p.pos.z, p.vel.x, p.vel.y, p.vel.z, p.hp, p.yaw, p.pitch].every(Number.isFinite), `${who} has a broken number`);
      rule(p.hp >= 0 && p.hp <= s.maxHp + 1e-6, `${who} has ${p.hp} of ${s.maxHp} health`);
      rule(p.hp > 0 || !p.alive || p.fx.ghost > 0, `${who} is alive without health`);
      rule(Object.values(p.fx).every((x) => Number.isFinite(x) && x >= 0), `${who} has a broken effect ${JSON.stringify(p.fx)}`);
      rule(m.bullets.filter((b) => b.by === p.id).length <= POWER.bulletsEach + 1, `${who} has too many bullets in the air`);
      rule(p.ammo >= 0 && p.ammo <= s.ammo + (s.one ? s.loyal : 0), `${who} has ${p.ammo} of ${s.ammo} bullets`);
      rule(hypot(p.pos.x, p.pos.z) <= FALL.maxRadius + 0.01, `${who} is outside the arena`);
      rule(alive[p.id] || !p.alive || m.phase === 'intro' || m.phase === 'countdown', `${who} came back to life`);
      if (!p.alive) continue;
      rule(p.pos.y >= m.fieldY - 0.7, `${who} is below the energy field`);
      const inside = m.boxes.some((b) => Math.min(
        p.pos.x + h - b.min.x, b.max.x - p.pos.x + h, p.pos.z + h - b.min.z, b.max.z - p.pos.z + h, p.pos.y + tall - b.min.y, b.max.y - p.pos.y) > 0.01);
      rule(!inside, `${who} is inside a wall`);
    }
    const standing = `${m.score.join(':')} ${m.fights.join(':')}`, up = new Set(m.players.filter((p) => p.alive && !p.fx.ghost).map((p) => p.team));
    // The fight waits for a ghost, but not when its team has nobody left to fight.
    const haunted = up.size === 1 && m.players.some((p) => p.alive && !up.has(p.team));
    for (const b of m.bullets) {
      const speed = hypot(b.vel.x, b.vel.y, b.vel.z);
      rule([b.pos.x, b.pos.y, b.pos.z, speed, b.damage, b.life, b.size].every(Number.isFinite) && b.damage >= 0 && b.life > 0, `a bullet of player ${b.by} has a broken number`);
      rule(speed < 4100, `a bullet of player ${b.by} flies with ${speed} m/s`);
      const kid = b.look === LOOK.kid, s = m.players[b.by].stats; // the small ones of Family Pack have three cards of their maker
      rule(!b.child || ((b.homing === 0 || b.look === LOOK.kept || (kid && b.homing <= s.homing)) && (b.blast === 0 || (kid && (s.blast > 0 || s.cling > 0))) && b.pierce === 0 && b.back === 0), 'the bullet of a card has cards itself');
    }
    rule(standing === last || last === '' || (m.phase === 'fightOver' && m.phaseT === 0), 'the score changed outside the end of a fight');
    rule(standing === last || last === '' || (up.size === 1 && up.has(m.winner!)), 'a point although nobody won');
    rule(m.fights.every((f) => f < m.rules.fights) && m.score.every((n) => n <= m.rules.rounds), 'a round or the match did not end');
    rule(m.phase !== 'fight' || up.size === 2 || haunted, 'the fight goes on without a team');
    rule(m.fight - fight <= 1, 'a fight was skipped');
    rule(m.bullets.length <= MAX_BULLETS, `${m.bullets.length} bullets, more than are drawn`);
    last = standing;
    fight = m.fight;
    alive = m.players.map((p) => p.alive);
    return broken;
  };
}
