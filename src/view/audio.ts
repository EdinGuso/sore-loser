import type { Family } from '../sim/cards.ts';

/** All sounds are generated here, there are no audio files. */
export class Sound {
  muted = false;
  /** From 0 to 1. */
  volume = 0.5;
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private muffle!: BiquadFilterNode;
  private noise!: AudioBuffer;
  private engine: GainNode | null = null;

  /** Browsers only allow sound after a click or key press. */
  unlock(): void {
    if (this.ctx) { void this.ctx.resume(); return; }
    this.ctx = new AudioContext();
    const comp = this.ctx.createDynamicsCompressor();
    this.out = this.ctx.createGain();
    this.out.gain.value = this.muted ? 0 : this.volume;
    this.muffle = this.ctx.createBiquadFilter();
    this.muffle.frequency.value = 20000;
    this.out.connect(this.muffle).connect(comp).connect(this.ctx.destination);
    this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  set(muted: boolean, volume: number): void {
    this.muted = muted;
    this.volume = volume;
    if (this.ctx) this.out.gain.setTargetAtTime(muted ? 0 : volume, this.ctx.currentTime, 0.02);
  }

  private env(vol: number, dur: number, delay: number): { g: GainNode; t: number } | null {
    if (!this.ctx || this.muted || vol < 0.01) return null;
    const t = this.ctx.currentTime + delay, g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    g.connect(this.out);
    return { g, t };
  }

  private tone(type: OscillatorType, from: number, to: number, dur: number, vol: number, delay = 0): void {
    const e = this.env(vol, dur, delay);
    if (!e) return;
    const o = this.ctx!.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, e.t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), e.t + dur);
    o.connect(e.g);
    o.start(e.t);
    o.stop(e.t + dur);
  }

  private hiss(from: number, to: number, dur: number, vol: number, kind: BiquadFilterType = 'lowpass', delay = 0): void {
    const e = this.env(vol, dur, delay);
    if (!e) return;
    const s = this.ctx!.createBufferSource(), f = this.ctx!.createBiquadFilter();
    s.buffer = this.noise;
    f.type = kind;
    f.frequency.setValueAtTime(from, e.t);
    f.frequency.exponentialRampToValueAtTime(Math.max(30, to), e.t + dur);
    s.connect(f).connect(e.g);
    s.start(e.t, Math.random() * 0.4);
    s.stop(e.t + dur);
  }

  /** The place of the player on screen, all the time. machines: how loud they are, from 0 to 1. light: whether the air is light. */
  surroundings(machines: number, light: boolean): void {
    if (!this.ctx) return;
    this.muffle.frequency.setTargetAtTime(light ? 1100 : 20000, this.ctx.currentTime, 0.08);
    if (!this.engine) {
      this.engine = this.ctx.createGain();
      this.engine.gain.value = 0;
      const deep = this.ctx.createBiquadFilter(), s = this.ctx.createBufferSource(), o = this.ctx.createOscillator(), tone = this.ctx.createGain();
      deep.frequency.value = 170;
      s.buffer = this.noise;
      s.loop = true;
      o.frequency.value = 52;
      tone.gain.value = 0.35;
      s.connect(deep).connect(this.engine);
      o.connect(tone).connect(this.engine);
      this.engine.connect(this.out);
      s.start();
      o.start();
    }
    this.engine.gain.setTargetAtTime(machines * 0.35, this.ctx.currentTime, 0.12);
  }

  shoot(v: number, heavy: number): void {
    const p = (0.92 + Math.random() * 0.16) / Math.min(2.2, heavy);
    this.tone('square', 420 * p, 70 * p, 0.12, 0.22 * v);
    this.tone('sine', 190 * p, 45, 0.18, 0.55 * v);
    this.hiss(5200 * p, 400, 0.13, 0.4 * v);
  }
  hit(v: number): void { this.tone('triangle', 330, 90, 0.13, 0.6 * v); this.hiss(1800, 300, 0.09, 0.45 * v); }
  confirm(): void { this.tone('sine', 1250, 1700, 0.07, 0.22); }
  block(v: number): void { this.tone('sine', 280, 760, 0.22, 0.3 * v); this.tone('triangle', 560, 1100, 0.18, 0.12 * v); }
  reflect(v: number): void { this.tone('triangle', 1500, 620, 0.28, 0.4 * v); this.tone('sine', 2300, 1900, 0.35, 0.16 * v); }
  impact(v: number): void { this.hiss(2600, 500, 0.06, 0.22 * v); }
  /** note: how often this bullet has bounced, so a long way round plays a scale. */
  ricochet(v: number, note = 0): void { const f = 620 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26][note % 12] / 12); this.tone('sine', f, f * 1.6, 0.09, 0.16 * v); }
  explode(v: number): void { this.hiss(1500, 60, 0.5, 0.9 * v); this.tone('sine', 130, 28, 0.45, 0.9 * v); }
  /** left: jumps that are left in the air. The last one of a chicken clucks. */
  jump(v: number, second: boolean, left = 0, bird = false): void {
    const f = second ? 380 * 1.15 ** Math.max(0, 3 - left) : 260;
    this.tone('sine', f, f * 1.9, 0.11, 0.2 * v);
    if (bird && second && !left) { this.tone('square', 900, 1500, 0.05, 0.08 * v, 0.05); this.tone('square', 1300, 700, 0.09, 0.08 * v, 0.12); }
  }
  land(v: number): void { this.tone('sine', 130, 55, 0.09, 0.32 * v); }
  glass(v: number, broken: boolean): void {
    if (!broken) { this.tone('triangle', 2900, 2500, 0.05, 0.2 * v); this.hiss(6500, 4000, 0.05, 0.25 * v, 'highpass'); return; }
    this.hiss(5200, 2600, 0.45, 0.75 * v, 'highpass');
    for (let i = 0; i < 7; i++) this.tone('triangle', 2000 + Math.random() * 3200, 1700 + Math.random() * 1500, 0.12 + Math.random() * 0.2, 0.13 * v, i * 0.035 + Math.random() * 0.05);
  }
  /** A gate is about to move. */
  alarm(v: number): void { this.tone('square', 990, 980, 0.07, 0.12 * v); }
  /** Boing. */
  pad(v: number): void { this.tone('sine', 140, 620, 0.22, 0.5 * v); this.tone('triangle', 210, 930, 0.26, 0.22 * v, 0.03); this.tone('sine', 480, 700, 0.2, 0.14 * v, 0.2); }
  reload(v: number): void { this.hiss(3000, 1500, 0.04, 0.3 * v, 'bandpass'); }
  reloaded(v: number): void { this.hiss(2600, 1800, 0.04, 0.45 * v, 'bandpass'); this.tone('square', 520, 760, 0.05, 0.1 * v, 0.05); }
  field(v: number, saved: boolean): void {
    this.tone('sawtooth', 90, 620, 0.35, 0.3 * v);
    if (!saved) this.hiss(4500, 500, 0.3, 0.4 * v);
  }
  death(v: number): void { this.explode(v); this.tone('sawtooth', 520, 40, 0.7, 0.25 * v); }
  /** The countdown. heat: with a deeper drum the wilder the match is. */
  tick(heat = 0): void {
    this.tone('sine', 520, 520, 0.12, 0.25);
    if (heat > 0.25) { this.tone('sine', 150, 42, 0.3, 0.7 * heat); this.hiss(900, 80, 0.12, 0.25 * heat); }
  }
  heartbeat(): void { for (const d of [0, 0.17]) this.tone('sine', 78, 40, 0.2, d ? 0.6 : 0.9, d); }
  go(): void { this.tone('triangle', 780, 1040, 0.3, 0.35); }
  /** The energy field starts to rise. */
  siren(): void { for (let i = 0; i < 3; i++) this.tone('sawtooth', 330, 660, 0.45, 0.2, i * 0.5); }
  card(): void { this.hiss(1200, 4200, 0.12, 0.2, 'bandpass'); }
  picked(): void { [523, 659, 784].forEach((f, i) => this.tone('triangle', f, f, 0.2, 0.25, i * 0.07)); }
  result(won: boolean): void { (won ? [523, 659, 784, 1046] : [440, 392, 330, 262]).forEach((f, i) => this.tone('triangle', f, f, 0.32, 0.3, i * 0.13)); }
  /** What a special kind of shot adds to the sound of the gun. */
  special(v: number, kind: 'lucky' | 'unlucky' | 'last' | 'paid' | 'crack' | 'cannon' | 'bubble'): void {
    if (kind === 'lucky') { this.tone('triangle', 1318, 1318, 0.12, 0.2 * v); this.tone('triangle', 1760, 1760, 0.3, 0.22 * v, 0.07); }
    else if (kind === 'unlucky') this.hiss(700, 160, 0.22, 0.5 * v);
    else if (kind === 'last') { for (const [f, k] of [[392, 0.4], [786, 0.22], [1180, 0.12]]) this.tone('sine', f, f * 0.99, 1.3, k * v); }
    else if (kind === 'paid') { this.hiss(6000, 3000, 0.06, 0.35 * v, 'highpass'); this.tone('triangle', 2093, 2093, 0.16, 0.14 * v, 0.05); }
    else if (kind === 'crack') { this.hiss(9000, 2200, 0.05, 0.9 * v, 'highpass'); this.hiss(2400, 300, 0.45, 0.22 * v, 'bandpass', 0.12); }
    else if (kind === 'cannon') { this.tone('sine', 110, 24, 0.7, 1 * v); this.hiss(3200, 80, 0.5, 0.8 * v); this.tone('sawtooth', 220, 40, 0.3, 0.3 * v); }
    else { this.tone('sine', 150, 320, 0.25, 0.35 * v); this.tone('sine', 620, 1100, 0.12, 0.12 * v, 0.1); }
  }

  /** The moment a card has done its work. */
  effect(card: Family, v: number): void {
    const notes = (list: number[], gap: number, dur: number, vol: number, type: OscillatorType = 'triangle'): void => list.forEach((f, i) => this.tone(type, f, f, dur, vol * v, i * gap));
    switch (card) {
      case 'parry': notes([2637, 3520], 0.03, 0.7, 0.28, 'sine'); break;
      case 'snack': for (let i = 0; i < 3; i++) this.hiss(2600 - i * 500, 900, 0.05, 0.4 * v, 'bandpass', i * 0.08); break;
      case 'swap': this.tone('sine', 420, 1700, 0.16, 0.3 * v); this.tone('sine', 1700, 420, 0.18, 0.3 * v, 0.15); break;
      case 'pep': notes([523, 659, 784, 1046], 0.05, 0.16, 0.18, 'square'); this.hiss(1800, 2600, 0.4, 0.15 * v, 'bandpass'); break;
      case 'angle': notes([523, 659, 784, 1046, 1318], 0.012, 0.8, 0.14, 'sine'); break;
      case 'chill': for (let i = 0; i < 4; i++) this.tone('sine', 2400 + Math.random() * 1600, 3000, 0.05, 0.1 * v, i * 0.035); break;
      case 'mark': this.tone('sawtooth', 1500, 2300, 0.09, 0.09 * v); this.tone('sawtooth', 2200, 1600, 0.09, 0.09 * v, 0.08); break;
      case 'one': this.hiss(3200, 1400, 0.05, 0.5 * v, 'bandpass'); notes([784, 1175], 0.07, 0.25, 0.22); break;
      case 'wrap': for (let i = 0; i < 5; i++) this.tone('sine', 500 + Math.random() * 700, 1500, 0.03, 0.2 * v, i * 0.03); break;
      case 'stomp': this.tone('sine', 95, 24, 0.5, 0.95 * v); this.hiss(700, 80, 0.4, 0.6 * v); break;
      case 'sore': this.tone('sawtooth', 90, 900, 0.6, 0.22 * v); this.hiss(400, 5000, 0.6, 0.3 * v, 'bandpass'); for (let i = 0; i < 8; i++) this.tone('sine', 70, 45, 0.12, 0.5 * v, 0.6 + i * (0.32 - i * 0.02)); break;
      case 'moon': this.tone('sine', 1568, 1560, 0.22, 0.09 * v); break;
      case 'lap': notes([659, 784, 1046, 1318], 0.06, 0.2, 0.2); break;
      case 'back': for (let i = 0; i < 3; i++) this.tone('triangle', 300, 520, 0.05, 0.1 * v, i * 0.09); break;
      default: break;
    }
  }

  /** The cards turn over, with more to hear the better the best one is. best: 0 common to 3 legendary. */
  deal(best: number): void {
    this.card();
    if (best === 2) [440, 554, 659].forEach((f, i) => this.tone('triangle', f, f, 0.4, 0.14, 0.35 + i * 0.05));
    if (best === 3) this.legendary(0.75);
  }
  legendary(delay = 0): void {
    this.tone('sine', 70, 28, 1.2, 0.9, delay);
    this.hiss(300, 5200, 0.7, 0.2, 'bandpass', Math.max(0, delay - 0.7));
    [262, 392, 523, 659, 784, 1046].forEach((f, i) => { this.tone('triangle', f, f, 1.1, 0.15, delay + i * 0.05); this.tone('sawtooth', f / 2, f / 2, 0.7, 0.04, delay + i * 0.05); });
  }
}
