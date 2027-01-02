import type { Cmd } from '../sim/match/match.ts';
import type { V3 } from '../sim/math.ts';
import { idleCmd } from '../sim/online/sync.ts';

export interface InputUse {
  /** Whether mouse and keys belong to the player on screen right now. */
  playing(): boolean;
  look(dx: number, dy: number): void;
  /** A mouse button that was not a shot or a block, because the player watches somebody else. True when it was used. */
  watch(by: number): boolean;
  /** Every key press on the page, but not while typing. True when it was used. */
  key(code: string, e: KeyboardEvent): boolean;
  /** The player has taken the mouse away from the game, for example with Escape. */
  released(): void;
  /** Whether the mouse has to stay free, because there is something to point at. */
  free(): boolean;
}

/** Keyboard and mouse of the person who plays here, turned into commands. */
export class Input {
  /** Share of the normal mouse speed. */
  speed = 1;
  locked = false;
  private keys = new Set<string>();
  private firing = false;
  private want = { fire: false, jump: false, block: false, reload: false };
  private canvas: HTMLCanvasElement;
  private letGo = false;
  private last: Cmd = idleCmd();

  constructor(canvas: HTMLCanvasElement, use: InputUse) {
    this.canvas = canvas;
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === canvas;
      const own = this.letGo;
      this.letGo = false;
      // Captured once by a click or a key and let go by the page itself, the browser gives the mouse back later without another click.
      if (this.locked && use.free()) this.release(); else if (was && !this.locked && !own) use.released();
    });
    addEventListener('mousemove', (e) => {
      if (!use.playing()) return;
      const c = (x: number): number => Math.max(-250, Math.min(250, x)) * 0.0022 * this.speed;
      use.look(c(e.movementX), c(e.movementY));
    });
    canvas.addEventListener('mousedown', (e) => {
      if (!use.playing()) return;
      if (!this.locked) this.lock();
      if (use.watch(e.button === 2 ? -1 : 1)) return;
      if (e.button === 0) this.firing = this.want.fire = true; // want keeps clicks shorter than one step
      if (e.button === 2) this.want.block = true;
    });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.firing = false; });
    addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('keydown', (e) => {
      if (e.code !== 'Escape' && e.target instanceof HTMLInputElement && !['checkbox', 'radio', 'range'].includes(e.target.type)) return;
      if (use.key(e.code, e) || !use.playing()) return;
      if (['Space', 'Tab'].includes(e.code)) e.preventDefault();
      this.keys.add(e.code);
      if (e.repeat) return;
      if (e.code === 'Space') this.want.jump = true;
      if (e.code === 'KeyE') this.want.block = true;
      if (e.code === 'KeyR') this.want.reload = true;
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
  }

  holds(code: string): boolean { return this.keys.has(code); }

  lock(): void {
    // Some browsers return a promise, some do not. Failure is fine: the next click tries again.
    try { void Promise.resolve(this.canvas.requestPointerLock()).catch(() => {}); } catch { /* not available */ }
  }
  release(): void { if (this.locked) { this.letGo = true; document.exitPointerLock(); } }

  clear(): void {
    this.keys.clear();
    this.firing = false;
    this.want = { fire: false, jump: false, block: false, reload: false };
  }

  /** What the person wants right now. */
  command(yaw: number, aim: V3, view: Cmd['view']): Cmd {
    const on = (code: string): number => Number(this.keys.has(code));
    const f = on('KeyW') - on('KeyS'), r = on('KeyD') - on('KeyA'), s = Math.sin(yaw), c = Math.cos(yaw);
    const { fire, ...want } = this.want;
    this.want = { fire: false, jump: false, block: false, reload: false };
    return this.last = { moveX: -s * f + c * r, moveZ: -c * f - s * r, aim, view, fire: this.firing || fire, ...want };
  }

  /** Standing still, but still looking at the same place. */
  rest(): Cmd { return { ...idleCmd(), aim: this.last.aim, view: this.last.view }; }
}
