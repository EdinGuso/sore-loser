/** How much somebody may send: a number per second, and a reserve for short bursts. Knows no clock, so it can be tested. */
export class Limit {
  private left: number;
  private at = 0;
  private perSecond: number;
  private reserve: number;

  constructor(perSecond: number, reserve: number) {
    this.perSecond = perSecond;
    this.reserve = this.left = reserve;
  }

  /** now: in seconds. False when it is too much. */
  allows(now: number): boolean {
    this.left = Math.min(this.reserve, this.left + Math.max(0, now - this.at) * this.perSecond) - 1;
    this.at = now;
    if (this.left >= 0) return true;
    this.left = 0;
    return false;
  }
}
