// Bug (2026-12-29): the end screen showed up to twice the real share of hits. Fire, helpers and blocked bullets counted as hits, a bullet
// through two people counted twice, and echoes were hits but no shots.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS } from '../../src/sim/arenas.ts';
import type { CardId } from '../../src/sim/cards.ts';
import { ROUND } from '../../src/sim/config.ts';
import { Match } from '../../src/sim/match.ts';
import type { GameEvent } from '../../src/sim/match.ts';
import { v3 } from '../../src/sim/math.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import { idleCmd } from '../../src/sim/sync.ts';
import { Tally } from '../../src/sim/tally.ts';
import '../no-intro.ts';

/** Player 0 fires once at the others, who stand behind each other, and then nothing for 4 s. Returns how it was counted, and all hits on enemies. */
function shoot(cards: CardId[], { foes = 1, block = false, miss = false } = {}): { shots: number; hits: number; hurt: number } {
  const m = new Match(cleanRules({ teams: [0, ...Array<number>(foes).fill(1)], health: 300, help: false }), 1), t = new Tally(m.players.length), seen: GameEvent[] = [], s = m.save();
  s.players[0].cards = cards;
  m.load({ ...s, arenaIndex: ARENAS.findIndex((a) => a.name === 'Crossing'), phase: 'countdown', phaseT: ROUND.countdown });
  m.step(m.players.map(idleCmd));
  assert.equal(m.phase, 'fight');
  // High up, where nothing is in the way.
  m.players.forEach((p, i) => { p.pos = v3(3 * i, 20, 0); p.vel = v3(); });
  const aim = v3(miss ? -9 : 9, m.players[0].pos.y + 1, 0);
  m.events = [];
  for (let i = 0; i < 240; i++) {
    m.players.forEach((p, k) => { p.pos = v3(3 * k, 20, 0); p.vel = v3(); });
    m.step(m.players.map((_, k) => ({ ...idleCmd(), aim, fire: !k && !i, block: !!k && block && !i })));
    seen.push(...m.events);
    t.add(m, m.events);
    m.events = [];
  }
  const { shots, hits } = t.rows[0];
  if (block) {
    assert.ok(seen.some((e) => e.type === 'reflect') && seen.some((e) => e.type === 'hit' && e.id === 0 && e.by === 1), 'nothing was blocked, or it hit nobody');
    assert.equal(t.rows[1].hits, 0, 'the one who blocked did not fire it');
  }
  return { shots, hits, hurt: seen.filter((e) => e.type === 'hit' && e.by === 0 && e.id > 0).length };
}

test('one shot that hits is one hit, whatever the cards do afterwards', () => {
  assert.deepEqual(shoot([]), { shots: 1, hits: 1, hurt: 1 });
  const fire = shoot(['spicy']);
  assert.ok(fire.hurt > 2, 'nobody was on fire');
  assert.deepEqual([fire.shots, fire.hits], [1, 1]);
});

test('a bullet through two people is one hit', () => {
  const two = shoot(['pierce'], { foes: 2 });
  assert.ok(two.hurt > 1, 'it did not go through');
  assert.deepEqual([two.shots, two.hits], [1, 1]);
});

test('a shot past them is no hit, also when a helper hits', () => {
  assert.deepEqual(shoot([], { miss: true }), { shots: 1, hits: 0, hurt: 0 });
  const help = shoot(['moon'], { miss: true });
  assert.ok(help.hurt > 0, 'the helper hit nobody');
  assert.deepEqual([help.shots, help.hits], [1, 0]);
});

test('an echo is a shot and a hit of its own', () => {
  assert.deepEqual(shoot(['echo']), { shots: 2, hits: 2, hurt: 2 });
});

test('a bullet that was blocked back is a hit for nobody', () => {
  const m = new Match(cleanRules({}), 1), t = new Tally(2), hit: GameEvent = { type: 'hit', id: 0, by: 1, pos: v3(), dir: v3(), damage: 25 };
  t.add(m, [hit]);
  assert.deepEqual([t.rows[1].damage, t.rows[1].hits], [25, 0]);
  assert.equal(shoot([], { block: true }).hits, 0);
});
