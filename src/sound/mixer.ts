import { soundId } from './bank.ts';
import { clamp, dice, fall, Filter } from './dsp.ts';
import type { SoundName } from './sounds/sounds.ts';

/** Finished sounds by name. What is not here yet is not played. */
export type Shelf = Map<string, AudioBuffer>;
/** How many of one kind at once. More of them would only be noise. */
const LIMITS: Partial<Record<Kind, number>> = { shot: 6, crack: 12, shotWild: 2, shotGlory: 1, cannon: 2, hit: 4, heavy: 1, impact: 3, bounce: 3, boom: 3, jump: 2, land: 2, reflect: 2, block: 2, bits: 2, ko: 2, gotEm: 4, glass: 2, glassTick: 2, pad: 2, moon: 2, wrap: 2, chill: 2, mark: 2, clink: 36 };
/** All others together. The ticks of one's own hits come on top, because a large shot has many: see TICKS in audio.ts. */
const VOICES = 24, SLOW_VOICES = 12;
/** The quietest sound that is worth a voice. */
const FAINT = 0.05;
type Kind = SoundName | 'bits';
/**
 * pan: -1 left to 1 right. far: 0 here to 1 at the other end. own: heard with all its weight. rank: who is heard when there is no
 * room for all. room: how much of the echo. ui: goes with the effects, but is never muffled or cut by them.
 */
export interface How { gain?: number; rate?: number; pan?: number; far?: number; own?: boolean; at?: number; room?: number; kind?: Kind; rank?: number; vary?: number; ui?: boolean }
interface Voice { src: AudioBufferSourceNode; out: GainNode; kind: Kind; loud: number; start: number; end: number }

/**
 * Threshold of the compressor, and what takes back that it makes everything louder by itself, measured in Edge. SOFT leaves
 * small sounds a little louder (3.03 would be even), because the loud ones lose so much. */
const NORMAL = { threshold: -13, undo: 1.651 }, SOFT = { threshold: -24, undo: 2.2 };

/**
 * Effects and music have their own volume. Then a compressor, a curve that never lets anything over the limit, and last the
 * volume of everything, so that it never changes how it sounds.
 */
export class Mixer {
  readonly fx: GainNode; private ui: GainNode; private music: GainNode;
  /** What effects send into the echo. */
  private hall: GainNode;
  /** Everything of the music goes through here, so that it can step back. */
  readonly duck: GainNode;
  private volume: GainNode;
  readonly ctx: BaseAudioContext;
  readonly shelf: Shelf;
  /** When pictures are slow: fewer voices and no echo. */
  slow = false;
  voices: Voice[] = [];
  private last: Partial<Record<SoundName, number>> = {};
  private muffler: BiquadFilterNode;
  private bass: BiquadFilterNode;
  private comp: DynamicsCompressorNode;
  private undo: GainNode;
  private low = { until: 0, depth: 0 };

  constructor(ctx: BaseAudioContext, shelf: Shelf) {
    this.ctx = ctx;
    this.shelf = shelf;
    this.volume = this.gain(1, ctx.destination);
    const clip = ctx.createWaveShaper(), curve = new Float32Array(4097);
    for (let i = 0; i < curve.length; i++) { const x = (i / 2048 - 1) * 3, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.2 * Math.tanh((a - 0.7) / 0.2)); }
    clip.curve = curve;
    clip.connect(this.volume);
    this.undo = this.gain(1, clip);
    this.comp = ctx.createDynamicsCompressor();
    this.comp.knee.value = 9; this.comp.ratio.value = 5; this.comp.attack.value = 0.004; this.comp.release.value = 0.14;
    this.comp.connect(this.undo);
    this.bass = ctx.createBiquadFilter();
    this.bass.type = 'lowshelf'; this.bass.frequency.value = 130;
    this.bass.connect(this.comp);
    const sum = this.gain(0.9, this.bass);
    this.muffler = ctx.createBiquadFilter();
    this.muffler.frequency.value = 20000; this.muffler.Q.value = 0.5;
    this.muffler.connect(sum);
    this.fx = this.gain(1, this.muffler);
    this.ui = this.gain(1, sum);
    this.music = this.gain(1, this.muffler);
    this.duck = this.gain(0.36, this.music);
    const echo = this.echo(this.gain(0.55, sum));
    this.hall = this.gain(1, echo);
    this.music.connect(this.gain(0.16, echo));
    this.setCalm(false);
  }

  gain(v: number, to: AudioNode): GainNode { const g = this.ctx.createGain(); g.gain.value = v; g.connect(to); return g; }

  /** The room: one short echo for everybody. */
  private echo(to: AudioNode): AudioNode {
    const { ctx } = this, hall = ctx.createConvolver(), speed = ctx.sampleRate, ir = ctx.createBuffer(2, Math.round(1.25 * speed), speed), r = dice(5);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c), f = new Filter();
      for (let i = 0; i < d.length; i++) { const t = i / speed; d[i] = t < 0.012 ? 0 : f.run(r() * 2 - 1, 900 + 6500 * fall(t, 0.16), 0.6).lp * fall(t, 0.21); }
      for (let i = 0; i < 9; i++) d[Math.round((0.011 + r() * 0.06) * speed)] += (r() < 0.5 ? -1 : 1) * (0.9 - i * 0.07);
    }
    hall.buffer = ir;
    hall.connect(to);
    const thin = ctx.createBiquadFilter();
    thin.type = 'highpass'; thin.frequency.value = 220; thin.Q.value = 0.5;
    thin.connect(hall);
    return thin;
  }

  play(name: SoundName, { gain = 1, rate = 1, pan = 0, far = 0, own = true, at = 0, room = 0.12, kind = name, rank = 1, vary = 0.04, ui = false }: How = {}): void {
    const { ctx, shelf } = this, now = ctx.currentTime;
    let ready = 0;
    while (shelf.has(soundId(name, ready))) ready++;
    const heard = gain * (1 - 0.55 * far), loud = heard + rank;
    if (!ready || heard < FAINT) return;
    this.voices = this.voices.filter((v) => v.end > now);
    const same = this.voices.filter((v) => v.kind === kind), others = this.voices.filter((v) => v.kind !== 'clink'), most = this.slow ? SLOW_VOICES : VOICES;
    const full = same.length >= (LIMITS[kind] ?? 2) ? same : kind !== 'clink' && others.length >= most ? others : null;
    if (full) { // the least important one makes room, or this one stays silent
      const v = full.reduce((a, b) => (b.loud < a.loud || (b.loud === a.loud && b.start < a.start) ? b : a));
      if (v.loud > loud) return;
      this.stop(v);
    }
    let i = Math.floor(Math.random() * ready);
    if (ready > 1 && i === this.last[name]) i = (i + 1) % ready;
    this.last[name] = i;
    const src = ctx.createBufferSource(), out = ctx.createGain(), side = ctx.createStereoPanner();
    src.buffer = shelf.get(soundId(name, i))!;
    src.playbackRate.value = rate * (1 + (Math.random() - 0.5) * 2 * vary);
    out.gain.value = gain * (vary ? 0.9 + Math.random() * 0.2 : 1);
    side.pan.value = clamp(pan, -1, 1);
    let node: AudioNode = src;
    const filter = (type: BiquadFilterType, f: number, q: number): void => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; node = node.connect(b); };
    if (far > 0.02) filter('lowpass', 900 + 17000 * (1 - far) ** 2.2, 0.3);
    if (!own) filter('highpass', 130, 0.5); // the deep part belongs to what you do yourself
    node.connect(out).connect(side).connect(ui ? this.ui : this.fx);
    if (room && !this.slow) side.connect(this.gain(room * (1 + far * 1.5), this.hall));
    src.start(now + at);
    this.voices.push({ src, out, kind, loud, start: now, end: now + at + src.buffer.duration / src.playbackRate.value });
  }

  /** Ends a sound early, without a click. */
  private stop(v: Voice): void {
    const now = this.ctx.currentTime;
    v.out.gain.cancelScheduledValues(now);
    v.out.gain.setTargetAtTime(0, now, 0.006);
    v.src.stop(now + 0.04);
    this.voices.splice(this.voices.indexOf(v), 1);
  }
  hush(kind: Kind): void { for (const v of this.voices.filter((x) => x.kind === kind)) this.stop(v); }

  /** A note of an instrument, for the interface. */
  note({ id, speed }: { id: string; speed: number }, at: number, gain: number, pan = 0): void {
    const buffer = this.shelf.get(id);
    if (!buffer) return;
    const src = this.ctx.createBufferSource(), out = this.ctx.createGain(), side = this.ctx.createStereoPanner();
    src.buffer = buffer; src.playbackRate.value = speed; out.gain.value = gain; side.pan.value = pan;
    src.connect(out).connect(side).connect(this.ui);
    side.connect(this.gain(0.35, this.hall));
    src.start(this.ctx.currentTime + at);
  }

  /** All from 0 to 1. */
  setVolume(all: number, effects: number, music: number): void {
    const t = this.ctx.currentTime;
    this.volume.gain.setTargetAtTime(all, t, 0.02);
    for (const g of [this.fx, this.ui, this.hall]) g.gain.setTargetAtTime(effects, t, 0.02);
    this.music.gain.setTargetAtTime(music, t, 0.02);
  }
  /** For people who do not like it loud and sudden: less depth, smaller peaks. */
  setCalm(on: boolean): void {
    const { threshold, undo } = on ? SOFT : NORMAL;
    this.bass.gain.value = on ? -9 : 0;
    this.comp.threshold.value = threshold;
    this.undo.gain.value = 1 / undo / 3; // the curve covers three times the range
  }
  /** Light air: as if through a wall. */
  muffle(on: boolean): void { this.muffler.frequency.setTargetAtTime(on ? 1100 : 20000, this.ctx.currentTime, 0.08); }
  /** The music steps back for something important, and something small does not bring it back earlier. */
  lower(depth: number, hold: number, back = 0.5): void {
    const g = this.duck.gain, t = this.ctx.currentTime;
    if (t < this.low.until && depth < this.low.depth) return;
    this.low = { until: t + hold, depth };
    g.cancelScheduledValues(t);
    g.setTargetAtTime(0.36 * (1 - depth), t, 0.02);
    g.setTargetAtTime(0.36, t + hold, back);
  }
}
