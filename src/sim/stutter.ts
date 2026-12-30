/** Steps without a message: from SHORT on it counts when others have it too, from CLEAR on people see it. */
export const SHORT = 10, CLEAR = 15;
const WAIT = 30; // steps until it is certain who has it too
const REST = 75; // steps in which single guests still come back after the host had a gap
const PAUSE = 60;
const STAY = 300; // steps the sign stays, so that it does not flicker

/** What the host knows of a guest after a step. missing: no command had come. late: how many steps no state had come there. */
export interface Heard { id: number; missing: boolean; late: number }

/**
 * Whose connection stutters. Only the host can tell: when all guests have waited at the same time, it is the host itself.
 * A single guest cannot be compared, so there only the direction tells, and when both failed, both get the sign.
 * Counted in steps of the match, so a page that stands still never accuses the others.
 */
export class Stutter {
  private step = 0;
  private waits: number[] = []; // steps without a command, by player
  private gaps = new Map<number, { most: number; up: boolean; down: boolean }>(); // up: commands were missing at the host, down: states at the guest
  private since = 0;
  private hostAt = -Infinity; // the last time that all had a gap
  private from = 0;
  private until: number[] = [];
  private last = '';

  /** Whether this player gets the sign. */
  has(id: number): boolean { return (this.until[id] ?? 0) > this.step; }

  /** Call when somebody has gone to another window or is back: for a moment, everybody waits for that. */
  pause(): void { this.from = this.step + PAUSE; }

  /** Call when somebody takes over a player: what was before belongs to another connection. */
  begin(id: number): void { this.waits[id] = this.until[id] = 0; this.gaps.delete(id); }

  /** Call after every step, with all guests who play. True when a sign comes or goes. */
  update(guests: Heard[]): boolean {
    if (++this.step < this.from) guests = [];
    for (const { id, missing, late } of guests) {
      this.waits[id] = missing ? (this.waits[id] ?? 0) + 1 : 0;
      const old = this.gaps.get(id), up = this.waits[id] >= SHORT, down = late >= SHORT;
      if (up || down) this.gaps.set(id, { most: Math.max(this.waits[id], late, old?.most ?? 0), up: up || !!old?.up, down: down || !!old?.down });
      if (up && guests.length === 1) this.since = this.step; // whether states were missing too, the guest can only tell afterwards
    }
    if (!guests.length) { this.gaps.clear(); this.waits = []; }
    if (!this.gaps.size) this.since = this.step;
    else if (this.step - this.since >= WAIT) {
      const all = [...this.gaps].filter(([id]) => guests.some((g) => g.id === id)), clear = all.filter(([, g]) => g.most >= CLEAR).map(([id]) => id);
      if (all.length > 1 && all.length >= guests.length) this.hostAt = this.step;
      const who = guests.length === 1 ? all.flatMap(([id, { up, down }]) => [...(down ? [0] : []), ...(up ? [id] : [])]) : this.step - this.hostAt <= REST ? [0] : clear;
      if (clear.length) for (const id of who) this.until[id] = this.step + STAY;
      this.gaps.clear();
      this.since = this.step;
    }
    const now = this.until.map((_, id) => this.has(id)).join(), changed = now !== this.last;
    this.last = now;
    return changed;
  }
}
