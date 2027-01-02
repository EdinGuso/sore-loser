// What each event looks like, made from the particles of particles.ts.
import { dist } from '../../sim/math.ts';
import type { Box, V3 } from '../../sim/math.ts';
import type { Style } from './shots.ts';
import { Particles, BURST, SEEN, NONE, UP, STORM, STORM_CALM, WHOLE, WHOLE_CALM } from './particles.ts';
import type { Color } from './particles.ts';

/** Particles, rings, stars, blast shells, flashes and screen shake. Everything is pooled. */
export class Effects extends Particles {
  // ---------- What happens in the game ----------
  /**
   * Behind a bullet, from the last picture to this one. color: instead of the colours of the build. way: number of
   * the first particle since the shot, so that stripes and waves go on. near: with everything, otherwise plain.
   */
  trail(from: V3, to: V3, count: number, size: number, only: Color | null, { colors, patterns, power }: Style, way: number, near: boolean): void {
    if (this.trailLeft <= 0) return;
    const grown = Math.min(1, power / 12), h = this.calm || !near ? 0 : Math.min(1, this.heat * 0.7 + grown * 0.6), dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, l = Math.hypot(dx, dy, dz) || 1;
    for (let i = 1; i <= count && this.trailLeft > 0; i++) {
      const f = i / count, p = { x: from.x + dx * f, y: from.y + dy * f, z: from.z + dz * f }, k = way + i;
      const color = only ?? colors[Math.floor(k / 3) % colors.length];
      if (patterns.includes('wave')) { const a = Math.sin(k * 0.55) * (0.1 + size); p.x -= (dz / l) * a; p.z += (dx / l) * a; }
      this.emit(p, NONE, 0.2 + 0.14 * h + 0.16 * grown, size * (0.8 + 0.15 * grown), color, 1.1);
      this.trailLeft--;
      if (Math.random() < 0.12 + 0.2 * h) { this.trailLeft--; this.burst(p, 0.3, 1.5, size * 0.4, color, { glow: 2, life: 0.4, g: 3 }); }
      if (near && patterns.includes('spiral')) {
        const a = k * 0.8, w = size + 0.12;
        this.emit({ x: p.x - (dz / l) * Math.cos(a) * w, y: p.y + Math.sin(a) * w, z: p.z + (dx / l) * Math.cos(a) * w }, NONE, 0.35, 0.045 + size * 0.1, '#dfe8f4', 1.4);
        this.trailLeft--;
      }
      if (near && Math.random() < 0.3) {
        const drift = { x: Math.random() - 0.5, y: 0.3, z: Math.random() - 0.5 };
        if (patterns.includes('petals')) { this.emit(p, drift, 0.9, 0.07 + size * 0.15, Math.random() < 0.7 ? '#ff8fd0' : '#fff0a0', 1.1, 2, 1, 'confetti'); this.trailLeft--; }
        if (patterns.includes('snow')) { this.emit(p, drift, 0.8, 0.045, '#e8fbff', 1.6, 1.6, 1); this.trailLeft--; }
        if (patterns.includes('drops')) { this.emit(p, NONE, 0.5, 0.05 + size * 0.1, '#ff2a4a', 1.2, 12); this.trailLeft--; }
      }
      if (h < 0.3) continue;
      // Two ribbons wind around the path.
      const turn = (p.x + p.y + p.z) * 2.2, w = size + 0.16 * h, side = Math.cos(turn) * w, up = Math.sin(turn) * w;
      for (const s of [1, -1]) {
        this.emit({ x: p.x - (dz / l) * side * s, y: p.y + up * s, z: p.z + (dx / l) * side * s }, { x: (dx / l) * 6, y: (dy / l) * 6, z: (dz / l) * 6 }, 0.25 + 0.2 * h, 0.03 + size * 0.12, s > 0 ? color : this.hues[k % this.hues.length], 1.5, 0, 3, 'streak');
        this.trailLeft--;
      }
    }
  }

  shot(p: V3, dir: V3, size: number, color: Color): void {
    const s = 0.5 + size * 1.6;
    this.sprite('star', p, s * 0.7, s, 0.07, '#ffe2a8', 2);
    this.sprite('glow', p, s * 1.6, s * 0.8, 0.12, color, 0.9);
    this.sprite('ring', { x: p.x + dir.x * 0.3, y: p.y + dir.y * 0.3, z: p.z + dir.z * 0.3 }, 0.1, s * 0.9, 0.18, color, 1.3, dir);
    this.burst(p, 6, 9, 0.05, '#ffe2a8', { dir, glow: 2.4, life: 0.18, g: 0, drag: 5, shape: 'streak' });
    this.burst(p, 2, 1.2, 0.13, '#8d7ab8', { dir, glow: 0.7, life: 0.4, g: -2, drag: 3 });
    if (this.boost > 0.4) this.sprite('rays', p, s, s * (1.2 + this.boost), 0.16, color, 1.4);
    this.flash(p, 14 + 8 * this.heat, color);
  }

  jump(p: V3, color: Color, double: boolean): void {
    this.sprite('ring', p, 0.2, double ? 1.5 : 1, 0.3, color, double ? 1.6 : 0.9, UP);
    this.burst(p, double ? 12 : 6, 4, 0.1, color, { dir: { x: 0, y: -0.5, z: 0 }, glow: double ? 1.5 : 0.9, life: 0.4, g: 2, drag: 3 });
    if (double) this.burst(p, 7, 7, 0.05, '#ffffff', { dir: { x: 0, y: -1, z: 0 }, glow: 1.8, life: 0.25, g: 0, drag: 3, shape: 'streak' });
  }

  land(p: V3, color: Color): void {
    const at = { x: p.x, y: p.y + 0.05, z: p.z };
    this.sprite('ring', at, 0.3, 1.3 + this.heat, 0.32, color, 0.9, UP);
    for (let i = this.many(8), n = i; i > 0; i--) { // dust that rolls outwards
      const a = (i / n) * 6.283 + Math.random() * 0.5, k = 4 + Math.random() * 2;
      this.emit(at, { x: Math.cos(a) * k, y: 0.8, z: Math.sin(a) * k }, 0.4, 0.13, this.hue('#cfc4ea', 0.4), 0.7, 0, 6);
    }
  }

  reflect(p: V3): void {
    this.sprite('star', p, 0.6, 1.3, 0.12, '#c9d5ff', 2);
    this.sprite('ring', p, 0.3, 2.2, 0.28, '#8fa8ff', 1.8);
    this.sprite('rays', p, 1.2, 2.4 + this.heat, 0.25, '#b9c9ff', 1.5);
    this.burst(p, 16, 14, 0.06, '#b9c9ff', { glow: 2.4, life: 0.35, g: 4, drag: 4, shape: 'streak' });
    this.wave(p, 1.5, 0.25, '#8fa8ff');
  }

  block(p: V3): void {
    this.sprite('ring', p, 0.8, 2.3, 0.3, '#a9c0ff', 1.2);
    this.burst(p, 8, 6, 0.06, '#c9d5ff', { glow: 1.8, life: 0.35, g: 0, drag: 4 });
  }

  hit(p: V3, dir: V3, damage: number, color: Color): void {
    const s = Math.min(2, 0.7 + damage * 0.015);
    this.sprite('star', p, s * 0.5, s * (1 + 0.3 * this.heat), 0.1, color, 1.6);
    this.sprite('rays', p, s * 0.8, s * (1.7 + this.heat), 0.24, color, 1.2);
    this.burst(p, 10 + Math.min(20, damage * 0.4), 11, 0.14, color, { dir, glow: 1.5, drag: 2.5 });
    this.burst(p, 8, 16, 0.05, '#ffffff', { dir, glow: 2, life: 0.25, g: 4, drag: 4, shape: 'streak' });
    if (this.heat > 0.5) this.burst(p, 7, 10, 0.1, this.hues[0], { dir: UP, glow: 1.3, life: 1.2, g: 9, drag: 1.8, shape: 'confetti' });
  }

  /** colors: of the build. The more cards, the more rings and sparks follow. */
  impact(p: V3, n: V3, size: number, color: Color, colors: Color[] = []): void {
    this.sprite('ring', p, 0.08, 0.5 + size * 2, 0.24, color, 1.5, n);
    if (this.busy) return;
    colors.slice(1, 4).forEach((c, i) => this.after(0.05 * (i + 1), () => {
      this.sprite('ring', p, 0.1, 0.6 + size * 2 + 0.25 * i, 0.24, c, 1.4, n);
      this.burst(p, 3, 6, 0.05 + size * 0.1, c, { dir: n, glow: 1.7, life: 0.35, g: 9 });
    }));
    this.sprite('glow', p, 0.3 + size, 0.5 + size * 2, 0.16, color, 0.8);
    this.burst(p, 6, 8, 0.04 + size * 0.1, color, { dir: n, glow: 1.9, life: 0.28, g: 10, drag: 3, shape: 'streak' });
    this.burst(p, 4, 4, 0.06 + size * 0.2, color, { dir: n, glow: 1.3, life: 0.35 });
  }

  bounce(p: V3, n: V3, color: Color = '#5dff8f'): void {
    this.sprite('ring', p, 0.1, 0.8, 0.2, color, 1.6, n);
    if (!this.busy) this.burst(p, 6, 6, 0.05, color, { dir: n, glow: 1.9, life: 0.25, drag: 2, shape: 'streak' });
  }

  /** Whether there are so many explosions at the moment that nothing small may add sparks. */
  get busy(): boolean { return this.recent.length >= (this.calm ? STORM_CALM : STORM); }

  /** False when there are too many at the moment, and this one shows only its place and size. */
  explode(p: V3, r: number, colors: Color[] = []): boolean {
    const h = this.heat, whole = this.whole.length < (this.calm ? WHOLE_CALM : WHOLE) && (!this.busy || this.lit || this.sinceFlash >= 0.34);
    this.recent.push(0);
    // The star faces the camera, the ring shows it from above. A volley at one place needs them only once.
    const blast = !this.sprites.some((s) => s.blast && s.t < SEEN && s.to >= r && dist(s.p, p) < r / 4);
    this.sprite('star', p, r * 0.5, r * 0.95, 0.11, '#fff0c0', whole ? 1.8 : 0.6, NONE, blast);
    this.sprite('ring', p, r * 0.3, r * 1.4, 0.38, '#ff5a6a', 1.7, UP, blast);
    this.wave(p, r, 0.4, '#ff6a3c');
    if (!whole) { this.burst(p, 4, 6 + r * 4, 0.2, '#ff9a4a', { glow: 1, life: 0.5, g: 6, drag: 3.5 }); return false; }
    this.whole.push(0);
    colors.slice(1, 5).forEach((c, i) => {
      this.burst(p, 7, 5 + r * 3, 0.16, c, { glow: 1.8, life: 0.7, g: 7, drag: 2.5 });
      this.after(0.04 + 0.06 * i, () => this.sprite('ring', p, r * 0.3, r * (1.1 + 0.25 * i), 0.4, c, 1.3, UP));
    });
    this.sprite('glow', p, r * 1.5, r * 0.8, 0.22, '#ffb35a', 1.3);
    this.sprite('rays', p, r * 0.7, r * (1.5 + 0.5 * h), 0.32, '#ff7a3c', 1.8);
    this.burst(p, 22, 6 + r * 4, 0.2, '#ff9a4a', { glow: 2, life: 0.5, g: 6, drag: 3.5 });
    this.burst(p, 12, 10 + r * 5, 0.06, '#ffe28a', { glow: 2.4, life: 0.45, g: 8, drag: 2.5, shape: 'streak' });
    this.burst(p, 9, 3 + r * 1.5, 0.4, '#5a3565', { glow: 0.8, life: 0.8, g: -3, drag: 2.5 });
    if (h > 0.3) {
      this.burst(p, 12, 8 + r * 2, 0.12, this.hues[0], { glow: 1.4, life: 1, g: 9, drag: 1.8, shape: 'confetti' });
      this.after(0.09, () => this.sprite('ring', p, r * 0.3, r * (1.6 + h), 0.45, this.hue('#ff5a6a', 1), 1.6, UP));
    }
    if (this.sinceFlash >= 0.34) this.flash(p, 75, '#ff9a4a');
    return true;
  }

  /** Sparks fly off machines that run, once the match is warm. */
  wake(p: V3, color: Color): void {
    if (this.calm || this.heat < 0.25 || Math.random() > (0.12 + 0.5 * this.heat) * this.detail) return;
    const a = Math.random() * 6.283;
    this.emit(p, { x: Math.cos(a) * 1.5, y: 1 + Math.random() * 3 * this.heat, z: Math.sin(a) * 1.5 }, 0.4 + 0.6 * this.heat, 0.05, this.hue(color), 1.9, 7, 0.5, 'streak');
  }

  /** Something heavy starts or stops. */
  clank(p: V3, color: Color): void {
    this.burst(p, 5, 7, 0.05, color, { glow: 1.6, life: 0.4, g: 12, shape: 'streak' });
    if (this.heat < 0.6) return;
    this.sprite('ring', p, 1, 4 + 3 * this.heat, 0.5, color, 1.2, UP);
    this.burst(p, 10, 12, 0.07, this.hues[1 % this.hues.length], { dir: UP, glow: 1.8, life: 0.7, g: 14, drag: 1, shape: 'streak' });
  }

  /** A pane gets cracks, or falls into pieces. */
  glass(p: V3, pane: Box, broken: boolean, color: Color): void {
    if (!broken) {
      this.sprite('star', p, 0.3, 0.7, 0.1, color, 1.4);
      this.burst(p, 7, 6, 0.06, color, { glow: 1.6, life: 0.5, g: 14, shape: 'confetti' });
      return;
    }
    const { min, max } = pane, any = (a: number, b: number): number => a + Math.random() * (b - a);
    this.sprite('rays', p, 0.8, 2.6 + this.heat, 0.25, color, 1.4);
    for (let i = this.many(34); i > 0; i--) {
      const at = { x: any(min.x, max.x), y: any(min.y, max.y), z: any(min.z, max.z) }, d = { x: at.x - p.x, y: at.y - p.y, z: at.z - p.z }, l = Math.hypot(d.x, d.y, d.z) + 0.6, k = 5 / l;
      this.emit(at, { x: d.x * k + any(-1, 1), y: d.y * k + any(-1, 2.5), z: d.z * k + any(-1, 1) }, any(0.7, 1.5), any(0.08, 0.26), this.hue(color, 0.4), 1.3, 17, 0.4, 'confetti');
    }
    this.burst(p, 14, 13, 0.05, '#ffffff', { glow: 2, life: 0.35, g: 6, drag: 3, shape: 'streak' });
  }

  /** A lift pad throws someone up. */
  pad(p: V3, color: Color, who: Color): void {
    const at = { x: p.x, y: p.y + 0.15, z: p.z }, h = this.heat;
    for (let i = 0; i < 3; i++) this.after(i * 0.06, () => this.sprite('ring', { ...at, y: at.y + i * 1.3 }, 0.6, 2.2 - i * 0.4 + h, 0.4, color, 1.7, UP));
    this.sprite('glow', at, 2.4, 1.2, 0.2, color, 0.9);
    this.burst(at, 20, 13, 0.07, color, { dir: { x: 0, y: 1.4, z: 0 }, glow: 2, life: 0.5, g: 8, drag: 1.5, shape: 'streak' });
    this.burst(at, 8, 6, 0.12, who, { dir: UP, glow: 1.4, life: 0.5, g: 6, drag: 2 });
  }

  /** Someone is thrown back by a bouncy wall. */
  bump(p: V3, n: V3, color: Color, who: Color): void {
    const h = this.heat, dir = { x: n.x, y: 0.35, z: n.z };
    for (let i = 0; i < 3; i++) this.after(i * 0.05, () => this.sprite('ring', { x: p.x + n.x * i * 0.5, y: p.y, z: p.z + n.z * i * 0.5 }, 0.4, 2.4 - i * 0.5 + h, 0.35, color, 1.7, n));
    this.burst(p, 16, 12, 0.07, color, { dir, glow: 2, life: 0.45, g: 8, drag: 1.5, shape: 'streak' });
    this.burst(p, 8, 6, 0.12, who, { dir, glow: 1.4, life: 0.5, g: 6, drag: 2 });
  }

  /** Someone falls into the energy field and is thrown back up. */
  splash(p: V3, color: Color): void {
    const at = { x: p.x, y: p.y + 0.3, z: p.z }, up = (y: number): V3 => ({ x: 0, y, z: 0 });
    for (let i = 0; i < 3; i++) this.after(i * 0.1, () => this.sprite('ring', at, 0.5, 4 + i * 1.5, 0.6, i === 1 ? this.hues[1 % this.hues.length] : color, 1.6, UP));
    this.wave(at, 2.2, 0.4, color);
    this.burst(at, 30, 11, 0.18, color, { dir: up(1.1), glow: 1.8, life: 0.9, g: 22, drag: 0.6 });
    this.burst(at, 18, 15, 0.07, '#ffffff', { dir: up(1.3), glow: 1.6, life: 0.6, g: 14, drag: 0.8, shape: 'streak' });
    this.flash(at, 80, color);
  }

  death(p: V3, color: Color): void {
    this.burstLeft = BURST; // never without sparks, also when many explosions came before it
    const h = this.calm ? 0 : this.heat;
    this.sprite('glow', p, 5, 2.5, 0.35, color, 1.3);
    this.sprite('star', p, 1.5, 3.2, 0.16, '#ffffff', 1.6);
    this.sprite('rays', p, 2, 6 + 2 * h, 0.5, color, 1.8);
    this.sprite('ring', p, 0.6, 6 + 5 * h, 0.55, color, 1.6, UP);
    this.after(0.12, () => this.sprite('ring', p, 0.6, 4.5 + 5 * h, 0.55, this.hues[1 % this.hues.length], 1.5, UP));
    this.wave(p, 4.5, 0.55, color);
    this.burst(p, 80, 20, 0.26, color, { glow: 1.6, life: 1.2, g: 12, drag: 1.6 });
    this.burst(p, 34, 26, 0.07, '#ffffff', { glow: 2, life: 0.6, g: 6, drag: 2.5, shape: 'streak' });
    for (const c of this.hues) this.burst(p, 14, 15, 0.13, c, { dir: { x: 0, y: 0.6, z: 0 }, glow: 1.3, life: 2.2, g: 7, drag: 1.6, shape: 'confetti' });
    this.flash(p, 110, color);
    // Fireworks above, more and more of them as the match goes on
    for (let i = Math.round(h * 9); i > 0; i--) {
      const at = { x: p.x + (Math.random() - 0.5) * 14, y: p.y + 3 + Math.random() * 7, z: p.z + (Math.random() - 0.5) * 14 }, c = i % 3 ? this.hues[i % this.hues.length] : color;
      this.after(0.15 + i * 0.13, () => {
        this.sprite('star', at, 0.8, 2, 0.12, c, 1.8);
        this.sprite('rays', at, 1, 4, 0.45, c, 1.7);
        this.burst(at, 22, 15, 0.09, c, { glow: 2, life: 0.8, g: 6, drag: 3, shape: 'streak' });
        this.burst(at, 8, 9, 0.12, '#ffffff', { glow: 1.6, life: 0.9, g: 8, drag: 2.5 });
      });
    }
  }

  // ---------- What the cards do ----------
  /** A ring, sparks and, for the big moments, a star with rays. */
  pop(p: V3, color: Color, size: number, big = false): void {
    this.sprite('ring', p, size * 0.3, size * 1.6, 0.35, color, 1.7);
    this.burst(p, big ? 22 : 10, 4 + size * 4, 0.09, color, { glow: 1.9, life: 0.5, g: 5, drag: 3 });
    if (!big) return;
    this.sprite('star', p, size * 0.6, size * 1.5, 0.16, '#ffffff', 2);
    this.sprite('rays', p, size, size * 2.6, 0.4, color, 1.8);
    this.burst(p, 14, 10, 0.06, '#ffffff', { glow: 2.2, life: 0.4, g: 3, drag: 4, shape: 'streak' });
  }

  /** A ring that runs over the ground. */
  sweep(p: V3, r: number, color: Color, dur = 0.5): void {
    this.sprite('ring', { x: p.x, y: p.y + 0.08, z: p.z }, r * 0.15, r, dur, color, 1.8, UP);
  }

  /** Drops that fly from one place to another. */
  flow(from: V3, to: V3, n: number, color: Color): void {
    const t = 0.35;
    for (let i = this.many(n); i > 0; i--) {
      const j = (): number => (Math.random() - 0.5) * 3;
      this.emit(from, { x: (to.x - from.x) / t + j(), y: (to.y - from.y) / t + j() + 3, z: (to.z - from.z) / t + j() }, t, 0.08, color, 1.7, 6);
    }
  }

  /** Little flat things that rain: feathers, notes, petals, confetti. */
  rain(p: V3, n: number, color: Color, up = 5, size = 0.1): void { this.burst(p, n, up, size, color, { dir: UP, glow: 1.2, life: 1.6, g: 6, drag: 1.6, shape: 'confetti' }); }

  /** An open Vacuum Cleaner, with every picture: streaks from all sides that turn into the middle. */
  suck(p: V3, r: number, dt: number): void {
    for (let i = Math.floor((this.calm ? 25 : 90) * dt * this.detail + Math.random()); i > 0; i--) {
      const a = Math.random() * 6.283, y = (Math.random() - 0.35) * r * 0.5, d = r * (0.4 + Math.random() * 0.6), x = Math.cos(a) * d, z = Math.sin(a) * d, t = 0.45;
      this.emit({ x: p.x + x, y: p.y + y, z: p.z + z }, { x: (-x - z * 0.5) / t, y: -y / t, z: (-z + x * 0.5) / t }, t, 0.09, i % 2 ? '#c8b0ff' : this.hue('#7a5cff'), 1.8, 0, 0, 'streak');
    }
  }

  /** What rises from a player who has collected a lot, once per picture. */
  aura(p: V3, power: number, colors: Color[], size: number, dt: number): void {
    if (this.calm || Math.random() > (power - 4) * 2.6 * dt * this.detail) return;
    const a = Math.random() * 6.283, r = 0.75 * size, c = colors[Math.floor(Math.random() * colors.length)], flame = power >= 10;
    this.emit({ x: p.x + Math.cos(a) * r, y: p.y + Math.random() * size, z: p.z + Math.sin(a) * r }, { x: 0, y: flame ? 3.4 : 1.6, z: 0 }, flame ? 0.5 : 0.9, (flame ? 0.085 : 0.05) * size, c, 1.8, flame ? -9 : -1, 0.5, 'streak');
  }

  /** Running and jumping leave something behind. */
  step(p: V3, color: Color, power: number): void {
    this.sprite('ring', { x: p.x, y: p.y + 0.04, z: p.z }, 0.12, 0.3 + 0.03 * power, 0.45, color, 0.9, UP);
    if (power >= 6) this.burst(p, 3, 3, 0.05, color, { dir: UP, glow: 2, life: 0.4, shape: 'streak' });
  }
}
