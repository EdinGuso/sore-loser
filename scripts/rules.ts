// Rules that must hold at every moment of every match, whatever the players do and whichever cards they have.
import { BODY, FALL } from '../src/sim/config.ts';
import { hypot } from '../src/sim/math.ts';
import { MAX_BULLETS } from '../src/sim/match.ts';
import type { Match } from '../src/sim/match.ts';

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
      rule(p.ammo >= 0 && p.ammo <= s.ammo, `${who} has ${p.ammo} of ${s.ammo} bullets`);
      rule(hypot(p.pos.x, p.pos.z) <= FALL.maxRadius + 0.01, `${who} is outside the arena`);
      rule(alive[p.id] || !p.alive || m.phase === 'countdown', `${who} came back to life`);
      if (!p.alive) continue;
      rule(p.pos.y >= m.fieldY - 0.7, `${who} is below the energy field`);
      const inside = m.arena.boxes.some((b) => Math.min(
        p.pos.x + h - b.min.x, b.max.x - p.pos.x + h, p.pos.z + h - b.min.z, b.max.z - p.pos.z + h, p.pos.y + tall - b.min.y, b.max.y - p.pos.y) > 0.01);
      rule(!inside, `${who} is inside a wall`);
    }
    const standing = `${m.score.join(':')} ${m.fights.join(':')}`, up = new Set(m.players.filter((p) => p.alive).map((p) => p.team));
    rule(standing === last || last === '' || (m.phase === 'fightOver' && m.phaseT === 0), 'the score changed outside the end of a fight');
    rule(standing === last || last === '' || (up.size === 1 && up.has(m.winner!)), 'a point although nobody won');
    rule(m.fights.every((f) => f < m.rules.fights) && m.score.every((n) => n <= m.rules.rounds), 'a round or the match did not end');
    rule(m.phase !== 'fight' || up.size === 2, 'the fight goes on without a team');
    rule(m.fight - fight <= 1, 'a fight was skipped');
    rule(m.bullets.length <= MAX_BULLETS, `${m.bullets.length} bullets, more than are drawn`);
    last = standing;
    fight = m.fight;
    alive = m.players.map((p) => p.alive);
    return broken;
  };
}
