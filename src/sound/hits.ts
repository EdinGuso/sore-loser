import { clamp } from './dsp.ts';
import type { How } from './mixer.ts';
import type { SoundName } from './sounds/sounds.ts';

/** Bullets of one shot that arrive within this time belong together. */
const TOGETHER = 0.07;
/** How many strikes, times the root of how many bullets hit: about 7 for 9 bullets and 15 for 45. More would be a tone again. */
const STRIKES = 1.8;
/** Seconds between two strikes at the start and at the end of a row, and from the blow to the first one. */
const GAPS = [0.032, 0.068], LEAD = 0.06;
type Play = (name: SoundName, how: How) => void;

/**
 * One's own hits. One bullet is a crisp tick. Many are a sledgehammer on a steel door, and then bolts that fall one by one, never in the same
 * distance of time, or the ear hears a tone. The more have hit, the longer, deeper and louder. A new shot ends the row of the last one, so that each has its own beginning.
 */
export class Hits {
  /** Those of this picture: how many, and what all of them took. */
  private fresh = 0;
  private damage = 0;
  private at: How = {};
  /** The shot that is heard: since when, how many bullets, for how many the blow was, strikes so far, and when the next one comes. */
  private start = -9;
  private n = 0;
  private blown = 0;
  private done = 0;
  private next = -9;
  /** How long its row may be: with a quick gun there is a breath before the next shot. */
  private room = 9;
  /** How many hits came lately, for guns that hit quickly one by one. */
  private lately = 0;
  private last = -9;

  /** at: where the sound of the last one comes from. */
  add(damage: number, at: How): void { this.fresh++; this.damage += damage; this.at = at; }

  /** With every picture, after all hits of it. hush: ends the strikes that are still to come. */
  play(now: number, calm: boolean, play: Play, hush: () => void): void {
    const { fresh, damage } = this;
    if (!fresh) return;
    this.fresh = this.damage = 0;
    play('hit', { ...this.at, gain: 0.64 * clamp(0.75 + damage * 0.012, 0.75, 1.4), rate: clamp(1.15 - damage * 0.004, 0.7, 1.15) });
    this.lately = this.lately * Math.exp((this.last - now) / 0.25) + fresh;
    this.last = now;
    const soft = calm ? 0.6 : 1, running = this.next > now, tick = { room: 0, rank: 3, vary: 0, ui: true, kind: 'clink' } as const;
    if (fresh === 1 && !(running && this.n > 2)) {
      const row = this.lately - 1;
      play('clink', { ...tick, gain: 1.348 / (1 + row * 0.14) });
      if (row > 0.8) play('strike', { ...tick, gain: soft * Math.min(0.55, row * 0.12), rate: 0.9 + Math.random() * 0.4, pan: Math.random() * 0.5 - 0.25, at: Math.random() * 0.012 });
      return;
    }
    if (now - this.start > TOGETHER && (!running || fresh * 3 > this.n)) {
      hush();
      const since = now - this.start;
      this.room = since < 0.7 ? since * 0.6 : 9;
      this.start = this.next = now;
      this.n = this.blown = this.done = 0;
    }
    const n = this.n += fresh, size = Math.log2(n), want = Math.min(n, Math.round(STRIKES * Math.sqrt(n) * (calm ? 0.7 : 1)));
    if (n > 1.9 * this.blown) {
      if (!this.blown) this.next = now + LEAD;
      this.blown = n;
      play('blow', { ...tick, rank: 4, gain: soft * 1.3 * (0.03 + 0.19 * size), rate: 1.35 * 2 ** (-0.12 * size) });
    }
    for (; this.done < want && this.next - this.start < this.room; this.done++) {
      const k = this.done, [a, b] = GAPS;
      // A large shot is louder and deeper, and its row gets quieter and slower to its end, like something that falls apart.
      play('strike', { ...tick, at: Math.max(0, this.next - now), gain: soft * 0.32 * 2 ** (0.3 * size) * Math.max(0.25, 0.9 ** k) * (0.75 + Math.random() * 0.5),
        rate: 1.3 * 2 ** (-0.08 * size) * 2 ** ((Math.random() - 0.5) * 0.8), pan: (Math.random() - 0.5) * Math.min(1.2, size * 0.2) });
      this.next = Math.max(now, this.next) + (a + (b - a) * Math.min(1, k / 14)) * (0.45 + Math.random() * 1.1);
    }
  }
}
