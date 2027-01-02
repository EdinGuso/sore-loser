// The signs of the training in Anger Management: what to do now, with its key, and an arrow to where.
import { FAR_ONE, MAT, RANGE } from '../../sim/match/range.ts';
import type { RangePlay } from '../../sim/match/range.ts';
import type { Task, Training } from '../../sim/match/training.ts';
import type { V3 } from '../../sim/math.ts';
import type { Sound } from '../../sound/audio.ts';
import { t } from '../../words/words.ts';
import type { Plain } from '../../words/words.ts';
import { INK } from '../draw.ts';
import type { Hud } from '../hud/hud.ts';
import { $, draw, make } from '../dom.ts';
import { symbol } from '../symbols.ts';
import './training.css';

/** A mouse with its left (-1) or right (1) button in red. */
const mouse = (side: 1 | -1): string => `<svg class="mouse" viewBox="-42 -68 84 114" aria-hidden="true"><g stroke="${INK}" stroke-width="9" stroke-linejoin="round"><path d="M0-62c24 0 36 15 36 37v28c0 22-12 37-36 37s-36-15-36-37v-28c0-22 12-37 36-37z" fill="#fff"/><path d="M0-62c24 0 36 15 36 37v9H0z" transform="scale(${side} 1)" fill="#ff4a4a"/><path d="M-36-16H36"/></g></svg>`;
const kbd = (...keys: string[]): string => keys.map((k) => `<kbd>${k}</kbd>`).join('');
/** What is pressed: drawn, and what a screen reader says. */
type Keys = [drawn: string, read: () => string];
const SHOOT: Keys = [mouse(-1), () => t('Left mouse')];
export const PICK_KEYS = kbd('1', '2', '3');
const SIGNS: Record<Exclude<Task, 'pick'>, [Plain, ...Keys]> = {
  run: ['RUN AROUND', `<span class="wasd">${kbd('W', 'A', 'S', 'D')}</span>`, () => 'W A S D'],
  jump: ['JUMP AGAIN MID-AIR', kbd('SPACE', 'SPACE'), () => t('Space')],
  pad: ['STEP ON THE PAD', symbol('pad'), () => ''],
  hit: ['HIT A DUMMY', ...SHOOT],
  far: ['FAR ONE: AIM HIGHER', ...SHOOT],
  block: ['BLOCK THE BULLET', `${mouse(1)}<b>/</b>${kbd('E')}`, () => t('Right mouse, E')],
  again: ['NOW HIT A DUMMY', ...SHOOT],
};
const PAPER = ['#ffdd1f', '#ff8a2b', '#38bdff', '#7dffa6', '#ffffff'];

export class TrainingScreen {
  private hud: Hud;
  private sound: Sound;
  private rows = new Map<keyof typeof SIGNS, HTMLElement>();
  /** What the rows were made for. */
  private made: readonly Task[] | null = null;
  private praised: Training | null = null;
  private ticks = 0;
  private warned = false;

  constructor(hud: Hud, sound: Sound) { this.hud = hud; this.sound = sound; }

  /** The next picture writes everything anew. */
  reset(): void { this.made = null; $('training').replaceChildren(); }

  /** Call once per picture. Returns whether the last step was done just now. */
  update({ training, match, warns }: RangePlay): boolean {
    if (!training) { if (this.made) this.reset(); this.warned = false; return false; }
    const { tasks, done, near, over } = training;
    if (tasks !== this.made) this.make(tasks, over);
    for (const [task, row] of this.rows) {
      const away = task === 'block' && !match.onMat;
      const text = t(away ? 'STAND ON THE MAT' : task === 'far' && near && !done.has(task) ? 'FURTHER BACK' : SIGNS[task][0]), box = row.querySelector('strong')!;
      if (box.textContent !== text) box.textContent = text;
      row.classList.toggle('away', away);
      row.classList.toggle('done', done.has(task));
      row.classList.toggle('now', task === 'block' && warns);
    }
    if (warns && !this.warned) this.sound.tick();
    if (done.size > this.ticks) this.sound.deal(0);
    this.warned = warns;
    this.ticks = done.size;
    if (!over || training === this.praised) return false;
    this.praised = training;
    this.sound.result(true);
    this.hud.confetti(PAPER, 1);
    return true;
  }

  private make(tasks: readonly Task[], over: boolean): void {
    this.made = tasks;
    this.rows = new Map(tasks.filter((task) => task !== 'pick').map((task) => {
      const [, drawn, read] = SIGNS[task], keys = draw('span', 'keys', drawn);
      if (read()) { keys.role = 'img'; keys.ariaLabel = read(); }
      return [task, make('div', 'task', '', draw('i', '', symbol('tick'), make('span', 'hush', t('Done'))), keys, make('strong'))];
    }));
    $('training').replaceChildren(...(over ? [make('strong', 'end', t('DONE'))] : this.rows.values()));
  }

  /** The arrow over the goal of the moment. to: see View.pointer. */
  point(play: RangePlay, to: (p: V3) => { x: number; y: number; turn: number }): void {
    const goal = play.training && this.goal(play, play.training), arrow = $('trainingArrow');
    arrow.hidden = !goal;
    if (!goal) return;
    const { x, y, turn } = to(goal);
    arrow.style.cssText = `--x:${x.toFixed(1)}px;--y:${y.toFixed(1)}px;rotate:${turn.toFixed(2)}rad`;
  }

  private goal({ match }: RangePlay, { tasks, done }: Training): V3 | null {
    const dummy = (id: number): V3 => { const { x, y, z } = match.players[id].pos; return { x, y: y + 2.6, z }; }, [pad] = RANGE.pads!;
    switch (tasks.find((task) => !done.has(task) && task !== 'run' && task !== 'jump')) {
      case 'pad': return { x: pad.x, y: 1, z: pad.z }; // higher, it touches the signs
      case 'hit': case 'again': return dummy(1);
      case 'far': return dummy(FAR_ONE); // also when it is too near, or nobody knows what to go back from
      case 'block': return match.onMat ? null : { x: MAT.x, y: 0.3, z: MAT.z };
      default: return null;
    }
  }
}
