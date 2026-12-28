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
  ricochet(v: number): void { this.tone('sine', 700 + Math.random() * 300, 1500, 0.08, 0.16 * v); }
  explode(v: number): void { this.hiss(1500, 60, 0.5, 0.9 * v); this.tone('sine', 130, 28, 0.45, 0.9 * v); }
  jump(v: number, second: boolean): void { this.tone('sine', second ? 380 : 260, second ? 720 : 480, 0.11, 0.2 * v); }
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
}
