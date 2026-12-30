/** Steps without a message: from SHORT on it counts when others have it too, from CLEAR on people see it. */
export const SHORT = 10, CLEAR = 15;
const WAIT = 30; // steps until it is certain who has it too
const STAY = 300; // steps the sign stays, so that it does not flicker

/** What the host knows of a guest after a step. missing: no command had come. late: how many steps no state had come there. */
export interface Heard { id: number; missing: boolean; late: number }

/**
 * Whose connection stutters. Only the host can tell: when all guests have waited at the same time, it is the host itself.
 * Counted in steps of the match, so a page that stands still never accuses the others.
 */
export class Stutter {
  private step = 0;
  private waits: number[] = []; // steps without a command, by player
  private gaps = new Map<number, { most: number; up: boolean }>(); // up: commands were missing at the host
  private since = 0;
  private until: number[] = [];
  private last = '';

  /** Whether this player gets the sign. */
  has(id: number): boolean { return (this.until[id] ?? 0) > this.step; }

  /** Call after every step, with all guests who play. True when a sign comes or goes. */
  update(guests: Heard[]): boolean {
    this.step++;
    for (const { id, missing, late } of guests) {
      this.waits[id] = missing ? (this.waits[id] ?? 0) + 1 : 0;
      const old = this.gaps.get(id), most = Math.max(this.waits[id], late);
      if (most >= SHORT) this.gaps.set(id, { most: Math.max(most, old?.most ?? 0), up: !!old?.up || this.waits[id] >= SHORT });
    }
    if (!guests.length) { this.gaps.clear(); this.waits = []; }
    if (!this.gaps.size) this.since = this.step;
    else if (this.step - this.since >= WAIT) {
      const all = [...this.gaps], clear = all.filter(([, g]) => g.most >= CLEAR).map(([id]) => id);
      // With a single guest nobody can compare. Whose commands were missing as well, now or just before, is taken for the cause.
      const [[first, { up }]] = all, host = all.length >= guests.length && (all.length > 1 || (!up && !this.has(first)));
      for (const id of host && clear.length ? [0] : clear) this.until[id] = this.step + STAY;
      this.gaps.clear();
    }
    const now = this.until.map((_, id) => this.has(id)).join(), changed = now !== this.last;
    this.last = now;
    return changed;
  }
}
