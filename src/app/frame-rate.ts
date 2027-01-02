/** How long the pictures of the last 10 seconds took, in ms, and what the display behind F says about them. */
export class FrameRate {
  private times: number[] = [];
  private sum = 0;
  private last = 0;
  /** What was before this moment does not count: the time in another tab, and the first picture of a match. */
  from(now: number): void { this.last = now; }
  add(now: number): void {
    const ms = now - this.last;
    if (ms <= 0) return; // a picture can carry a time from before `from`
    this.last = now;
    this.times.push(ms);
    this.sum += ms;
    while (this.sum - this.times[0] >= 10_000) this.sum -= this.times.shift()!;
  }
  /** Pictures a second: in the last half second, and in the worst 1% of the time. That one is null in the first second. */
  read(): { fps: number; low: number | null } {
    const { times, sum } = this;
    let n = 0, t = 0;
    while (t < 500 && n < times.length) t += times[times.length - ++n];
    const fps = Math.round(t && (1000 * n) / t);
    if (sum < 1000) return { fps, low: null };
    const sorted = Float64Array.from(times).sort();
    let i = sorted.length, worst = 0;
    while (worst < sum / 100) worst += sorted[--i];
    return { fps, low: Math.round(1000 / sorted[i]) };
  }
}
