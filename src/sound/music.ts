import { drumId } from './bank.ts';
import { Band, LAYERS } from './band.ts';
import type { Layer, Mood, Note, Stage } from './band.ts';
import type { Mixer } from './mixer.ts';

/** Notes are planned this far ahead, because pictures are not punctual. */
const AHEAD = 0.4;
const DRUMS: Layer[] = ['beat', 'hats', 'war', 'snaps', 'shaker', 'fill'];

/** Plays what the band plans. */
export class Music implements Stage {
  readonly band = new Band(this);
  /** For calm effects: the music stays small and never stops suddenly. */
  calm = false;
  private mixer: Mixer;
  private gate: GainNode;
  private door: BiquadFilterNode;
  private pumped: GainNode;
  private layers: Record<Layer, GainNode>;
  private back = 0; // when the band goes on after a knock-out
  private cymbal: AudioBufferSourceNode | undefined;

  constructor(mixer: Mixer) {
    this.mixer = mixer;
    this.gate = mixer.gain(1, mixer.duck);
    this.door = mixer.ctx.createBiquadFilter();
    this.door.frequency.value = 18000; this.door.Q.value = 0.4;
    this.door.connect(this.gate);
    this.pumped = mixer.gain(1, this.door);
    this.layers = Object.fromEntries(LAYERS.map((name) => [name, mixer.gain(0, DRUMS.includes(name) ? this.door : this.pumped)])) as Record<Layer, GainNode>;
  }

  /** Call this with every picture. */
  update(mood: Mood, heat: number): void {
    const t = this.mixer.ctx.currentTime;
    this.band.mood = mood === 'point' && this.calm ? 'fight' : mood;
    this.band.want = this.calm ? Math.min(0.4, heat) : heat;
    this.band.run(t + 0.02, t + AHEAD);
  }

  bar(t: number, layers: Record<Layer, number>, muffled: boolean): void {
    for (const name of LAYERS) this.layers[name].gain.setTargetAtTime(layers[name], t, layers[name] ? 0.06 : 0.2);
    this.door.frequency.setTargetAtTime(muffled ? 2600 : 18000, t, 0.25);
  }
  pump(t: number, depth: number): void {
    const g = this.pumped.gain;
    g.setTargetAtTime(1 - depth, t, 0.004);
    g.setTargetAtTime(1, t + 0.05, 0.07);
  }
  note({ id, layer, t, gain, speed, pan, sec, skip = 0 }: Note, to: AudioNode = this.layers[layer]): AudioBufferSourceNode | undefined {
    const { ctx, shelf } = this.mixer, buffer = shelf.get(id);
    if (!buffer) return undefined;
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = buffer;
    s.playbackRate.value = speed;
    g.gain.value = gain;
    if (sec) { g.gain.setValueAtTime(gain, t + sec); g.gain.setTargetAtTime(0, t + sec, 0.035); }
    let node: AudioNode = s.connect(g);
    if (pan) { const p = ctx.createStereoPanner(); p.pan.value = pan; node = node.connect(p); }
    node.connect(to);
    s.start(t, skip);
    if (sec) s.stop(t + sec + 0.25);
    return s;
  }

  /** A knock-out: the band stops for a moment, as if it had to look as well, and comes back on a beat. */
  hole(least: number): void {
    if (this.calm) return;
    const t = this.mixer.ctx.currentTime, back = this.band.beat(t + least), g = this.gate.gain;
    if (back <= this.back) return;
    if (t < this.back) this.cymbal?.stop(); // it would come in the middle of the longer silence
    this.back = back;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(0, t, 0.012);
    g.setValueAtTime(0, back - 0.012);
    g.linearRampToValueAtTime(1, back);
    this.cymbal = this.band.mood === 'calm' ? undefined : this.note({ id: drumId('crash', 0), layer: 'fill', t: back, gain: 0.06 + 0.1 * this.band.heat, speed: 1, pan: 0 }, this.mixer.duck);
  }
}
