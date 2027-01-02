import type { CardId } from '../cards/cards.ts';
import { DT } from '../config.ts';
import { hypot } from '../math.ts';
import type { GameEvent } from './match.ts';
import { FAR_ONE, FAR_SHOT } from './range.ts';
import type { RangeMatch } from './range.ts';

/*
 * The training in Anger Management: small tasks, and each one is done when the match says so. It knows nothing of the screen, where
 * everything is drawn anew when the language changes. What changes the match for it stands in range.ts.
 */

/** again: a hit with the new card. */
export type Task = 'run' | 'jump' | 'pad' | 'hit' | 'far' | 'block' | 'pick' | 'again';
/** One after the other. Those of one step stand there together and may be done in any order. */
const STEPS: Task[][] = [['run', 'jump', 'pad'], ['hit', 'far'], ['block'], ['pick'], ['again']];
/** Always the same list: the screen writes its signs anew when it gets another one. */
const NOTHING: readonly Task[] = [];
/** Cards whose work one sees with the first shot, all of the same tier. */
export const TRAINING_CARDS: CardId[] = ['buck', 'boom', 'big.r'];
/** Metres to run. */
const RUN = 4;
/** From FAR on, nobody is sent back from FAR_ONE. Whoever comes nearer is sent back GAP later, or the words would flicker at the line. Shots from there count, see FAR_SHOT. */
const FAR = 20, GAP = 0.3;
/** Steps that the last tick stays before the next step, and that the end stays. */
const REST = Math.round(0.5 / DT), END = Math.round(3 / DT);

export class Training {
  readonly done = new Set<Task>();
  /** The player stands too near to FAR_ONE. */
  near = false;
  /** What has come since the last press: the sign before a shot, or also its hit. And how many presses in a row came only after the hit. */
  told: 'sign' | 'hit' | null = null;
  late = 0;
  private at = 0;
  private ran = 0;
  private rest = REST;

  /** What is to be done now. Empty when everything is done. */
  get tasks(): readonly Task[] { return STEPS[this.at] ?? NOTHING; }
  /** Whether everything is done, and only the praise still stands there. */
  get over(): boolean { return this.at === STEPS.length; }

  /** Call after every step of the match. Whether the next step, or after the last one the normal range, begins now. */
  next(m: RangeMatch, events: GameEvent[]): boolean {
    const [p] = m.players, far = m.players[FAR_ONE].pos;
    this.ran += hypot(p.pos.x - p.prev.x, p.pos.z - p.prev.z);
    this.near = hypot(p.pos.x - far.x, p.pos.z - far.z) < (this.near ? FAR : FAR - GAP);
    if (this.ran >= RUN) this.tick('run');
    for (const e of events) {
      if (e.type === 'hit' && !e.by && e.by !== null && e.id) {
        this.tick('again');
        this.tick('hit'); // the far one is a dummy too
        if (e.id === FAR_ONE && m.flown >= FAR_SHOT) this.tick('far');
      } else if ('id' in e && !e.id) {
        if (e.type === 'doubleJump') this.tick('jump');
        else if (e.type === 'pad') this.tick('pad');
        else if (e.type === 'reflect') this.tick('block');
        else if (e.type === 'picked') this.tick('pick');
      }
    }
    if (!this.tasks.every((t) => this.done.has(t)) || this.rest-- > 0) return false;
    this.at++;
    this.rest = this.over ? END : REST;
    return true;
  }

  private tick(task: Task): void { if (this.tasks.includes(task)) this.done.add(task); }
}
