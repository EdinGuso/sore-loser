import type { Family } from '../sim/cards/cards.ts';
import { CARDS, TIERS } from '../sim/cards/cards.ts';
import { dist } from '../sim/math.ts';
import type { V3 } from '../sim/math.ts';
import { LOOK } from '../sim/match/match.ts';
import type { GameEvent, Match } from '../sim/match/match.ts';
import { drumId, soundId, toneId } from './bank.ts';
import type { Made } from './bank.ts';
import type { Mood } from './band.ts';
import { clamp, join } from './dsp.ts';
import type { ToneName } from './instruments.ts';
import { Mixer } from './mixer.ts';
import type { How, Shelf } from './mixer.ts';
import { Music } from './music.ts';
import type { SoundName } from './sounds/sounds.ts';
import type { Voice } from '../view/arenas/cat.ts';
import type { View } from '../view/match/view.ts';

type Of<K, E = GameEvent> = E extends { type: infer T } ? (K extends T ? E : never) : never;
/** Half tones of a scale that never sounds wrong. */
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26];
/** What a special card sounds like when it has done its work: sound, how loud, how much echo. */
const EFFECTS: Partial<Record<Family, [SoundName, number, number]>> = {
  parry: ['parry', 0.32, 0.4], snack: ['snack', 0.4, 0.1], swap: ['swap', 0.42, 0.3], pep: ['pep', 0.3, 0.2], angle: ['angle', 0.35, 0.4], chill: ['chill', 0.25, 0.3], mark: ['mark', 0.2, 0.1],
  one: ['one', 0.5, 0.2], wrap: ['wrap', 0.3, 0.1], stomp: ['stomp', 0.65, 0.3], sore: ['sore', 0.5, 0.4], moon: ['moon', 0.14, 0.1], lap: ['lap', 0.35, 0.2], back: ['back', 0.25, 0.1],
  loyal: ['loyal', 0.12, 0], spicy: ['spicy', 0.2, 0.1], nap: ['nap', 0.3, 0.1], shove: ['shove', 0.42, 0.2], change: ['change', 0.24, 0.1], ram: ['ram', 0.6, 0.15], vacuum: ['vacuum', 0.36, 0.2], piano: ['piano', 0.6, 0.3], sale: ['sale', 0.34, 0.2],
};
/** [marimba notes] for a picked card, more the better it is. */
const PICKED = [[77, 81], [77, 81, 84], [74, 77, 81, 84, 89], [77, 81, 84, 89, 93]];

/**
 * Every hit ticks. Those of one moment come one after the other, or they would be one loud tick: seconds between two, and how many
 * can wait, so that no row is longer than a quarter of a second. fade: how long a tick makes the next ones quieter. Without that, a
 * row would press all other sounds down, above all with calm effects.
 */
const TICKS = { apart: 0.01, most: 24, fade: 0.07 };
/** Half tones that every quick knock-out goes up. All of them stay in the D minor of the music. */
const CLIMB = [0, 3, 5, 7, 10, 12];

/** All sounds and the music are worked out by code, there are no audio files. What they are made of is in src/sound. */
export class Sound {
  private ctx: AudioContext | null = null;
  private mixer!: Mixer;
  private music!: Music;
  private shelf: Shelf = new Map();
  private volume = { all: 0, effects: 0, music: 0 };
  private clicked = false;
  /** What runs all the time, each with its volume. */
  private loops = new Map<SoundName, [AudioBufferSourceNode, GainNode]>();
  private heat = 0;
  private lastShot: number[] = [];
  private lastTick = -9;
  private crowd = 0;
  private lastOut = -9;
  private row = 0;

  /** muted, and all from 0 to 1. Nothing is prepared or worked out while the sound is off. */
  set(muted: boolean, all: number, effects: number, music: number, calm: boolean): void {
    const v = this.volume = { all: muted ? 0 : all ** 0.75, effects, music }; // half on the slider is 4.5 dB less than full
    if (v.all) this.prepare();
    if (!this.ctx) return;
    this.mixer.setVolume(v.all, effects, music);
    this.mixer.setCalm(calm);
    this.music.calm = calm;
    if (v.all) this.wake();
    else setTimeout(() => { if (!this.volume.all) void this.ctx!.suspend(); }, 150); // after it has faded out
  }

  /** Works out the sounds in the background. Until one is there, it is not played. */
  private prepare(): void {
    if (this.ctx) return;
    let worker: Worker;
    try {
      this.ctx = new AudioContext(); // takes 0.1 s, so not at the first click
      this.mixer = new Mixer(this.ctx, this.shelf);
      this.music = new Music(this.mixer);
      worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    } catch { return; } // a browser that refuses one of them plays without sound
    worker.onmessage = ({ data: { id, rate, sides } }: MessageEvent<Made>) => {
      const b = new AudioBuffer({ length: sides[0].length, numberOfChannels: sides.length, sampleRate: rate });
      sides.forEach((d, i) => b.copyToChannel(d, i));
      this.shelf.set(id, b);
    };
  }

  /** Browsers only allow sound after a click or key press. */
  unlock(): void { this.clicked = true; this.wake(); }
  private wake(): void {
    if (!this.on) return;
    // While the sound was off, the volume of the loops stood still, maybe in the middle of a gust that is long over.
    if (this.ctx!.state === 'suspended') for (const [, out] of this.loops.values()) out.gain.setValueAtTime(0, this.ctx!.currentTime);
    void this.ctx!.resume();
  }
  /** A page in the background draws no pictures, so nothing would turn the machines off. */
  background(hidden: boolean): void { if (hidden) void this.ctx?.suspend(); else this.wake(); }
  private get on(): boolean { return this.clicked && !!this.ctx && this.volume.all > 0; }

  /** With every picture. machines: how loud they are here, from 0 to 1. wind: how strong the gust is, from 0 to 1. light: whether the air is light. slow: whether pictures are. */
  update(mood: Mood, heat: number, machines: number, wind: number, light: boolean, slow: boolean): void {
    this.heat = heat;
    if (!this.on) return;
    const { mixer, shelf } = this;
    mixer.slow = slow;
    mixer.muffle(light);
    if (this.volume.music && shelf.has(toneId('choir', 72).id)) this.music.update(mood, heat); // the last instrument of the menu music
    this.loop('machines', machines * 0.3);
    this.loop('gust', wind * 0.22, 0.5 + 0.75 * wind);
  }
  /** Something that goes on and on. It begins when it is first heard. */
  private loop(name: SoundName, gain: number, rate = 1): void {
    const { ctx, mixer, shelf, loops } = this, buffer = shelf.get(soundId(name, 0)), now = ctx!.currentTime;
    if (gain && buffer && !loops.has(name)) {
      const s = ctx!.createBufferSource(), out = mixer.gain(0, mixer.fx);
      s.buffer = buffer;
      s.loop = true;
      s.connect(out);
      s.start();
      loops.set(name, [s, out]);
    }
    const [s, out] = loops.get(name) ?? [];
    out?.gain.setTargetAtTime(gain, now, 0.12);
    s?.playbackRate.setTargetAtTime(rate, now, 0.12);
  }

  private play(name: SoundName, how: How = {}): void { if (this.on && this.volume.effects) this.mixer.play(name, how); }
  /** Over everything, in the key of the music. */
  private over(name: SoundName, gain: number, room = 0.15, at = 0): void { this.play(name, { gain, room, at, rate: this.key, rank: 9, vary: 0, ui: true }); }
  private note(name: ToneName, note: number, at: number, gain: number, pan = 0): void { if (this.on) this.mixer.note(toneId(name, note + this.music.band.key), at, gain, pan); }
  private lower(depth: number, hold: number, back?: number): void { if (this.on && this.volume.effects) this.mixer.lower(depth, hold, back); }
  private get key(): number { return this.on ? 2 ** (this.music.band.key / 12) : 1; }

  /** Where something is for the player on screen: left or right, near or far, and how loud. */
  private place(p: V3, own: boolean, { players }: Match, view: View): Required<Pick<How, 'pan' | 'far' | 'own' | 'rank' | 'gain'>> {
    if (own) return { pan: 0, far: 0, own, rank: 2, gain: 1 };
    const at = players[view.watch].pos, eye = view.camera.matrixWorld.elements, dx = p.x - at.x, dy = p.y - at.y, dz = p.z - at.z, d = Math.hypot(dx, dy, dz);
    // The first column of the camera's matrix points to the right.
    return { pan: ((dx * eye[0] + dz * eye[2]) / Math.max(1, d)) * Math.min(1, d / 6) * 0.85, far: clamp(d / 48, 0, 1), own, rank: 1 / (1 + d * 0.1), gain: 1 / (1 + d * 0.075) };
  }

  /** Everything that happens in a match. The type-check names an event that is missing. */
  private events: { [K in GameEvent['type']]: ((e: Of<K>, m: Match, view: View) => void) | null } = {
    fightStart: null, // the countdown ticks
    go: () => this.over('go', 0.32),
    shoot: (e, m, view) => {
      const own = e.id === view.watch, at = this.place(e.pos, own, m, view), { gain } = at, size = m.players[e.id].stats.bulletSize, { power, form } = view.chars[e.id].style;
      const now = this.ctx!.currentTime, pause = now - (this.lastShot[e.id] ?? -9), rate = 1 / Math.min(1.9, 0.8 + size * 1.2);
      if (pause < 0.05) return;
      this.lastShot[e.id] = now;
      if (form === 'comet' || size > 0.75) this.play('cannon', { ...at, gain: 0.42 * gain, rate: 1.05, room: 0.25 });
      if (form === 'needle') this.play('crack', { ...at, gain: gain * (own ? 0.62 : 0.45), rate, room: 0.4 }); // Straight Answer has a shot of its own
      else this.play('shot', { ...at, gain: gain * (own ? 0.56 : 0.38), rate, room: 0.1 });
      // Only now and then, or many cards would get tiring: the first shot after a moment without one.
      if (power >= 5 && (own || pause > 0.8)) this.play('shotWild', { ...at, gain: 0.14 * gain * join(power, 3, 11), rate: rate ** 0.5 * this.key, room: 0.25, vary: 0.004 });
      if (power >= 11 && pause > 2.5) this.play('shotGlory', { ...at, gain: 0.36 * gain * join(power, 8, 17), rate: this.key, room: 0.3, vary: 0.004 });
      const special = ({ [LOOK.lucky]: ['lucky', 0.1, 0.1, this.key], [LOOK.last]: ['last', 0.5, 0.35, 1], [LOOK.paid]: ['paid', 0.16, 0.25, 1] } as Record<number, [SoundName, number, number, number]>)[e.look];
      if (special) this.play(special[0], { ...at, gain: special[1] * gain, room: special[2], rate: special[3], vary: 0.01 });
      if (form === 'bubble') this.play('bubble', { ...at, gain: 0.3 * gain });
    },
    jump: (e, m, view) => this.at('jump', 0.18, e, m, view),
    doubleJump: (e, m, view) => {
      const { jumpsLeft, stats } = m.players[e.id];
      this.at('jumpAir', 0.18, e, m, view, { rate: 1.12 ** Math.max(0, 3 - jumpsLeft) });
      if (stats.airJumps > 1 && !jumpsLeft) this.at('cluck', 0.2, e, m, view);
    },
    land: (e, m, view) => this.at('land', 0.2, e, m, view),
    bump: (e, m, view) => this.at('pad', 0.3, e, m, view, { rate: 1.35 }),
    pad: (e, m, view) => this.at('pad', 0.26, e, m, view),
    block: (e, m, view) => this.at('block', 0.22, e, m, view, { rate: this.key }),
    reload: (e, m, view) => { if (e.id === view.me) this.at('magOut', 0.22, e, m, view); },
    reloaded: (e, m, view) => { if (e.id === view.me) this.at('magIn', 0.28, e, m, view); },
    reflect: (e, m, view) => this.at('reflect', 0.34, e, m, view, { room: 0.25 + 0.2 * this.heat }),
    hit: (e, m, view) => {
      const mine = e.by === view.me && e.id !== view.me, at = this.place(e.pos, e.id === view.watch, m, view), gain = mine ? 1 : at.gain;
      this.play('hit', { ...at, own: true, rank: mine ? 2 : at.rank, gain: 0.8 * clamp(0.75 + e.damage * 0.012, 0.75, 1.4) * (mine ? 0.8 : gain), rate: clamp(1.15 - e.damage * 0.004, 0.7, 1.15) });
      if (e.damage >= 45) this.play('heavy', { ...at, own: true, rank: mine ? 2 : at.rank, gain: 0.6 * gain });
      const now = this.ctx!.currentTime, { apart, most, fade } = TICKS, start = Math.max(now, this.lastTick + apart);
      if (!mine || start - now > (most - 0.5) * apart) return;
      this.crowd = 1 + this.crowd * Math.exp((this.lastTick - start) / fade);
      this.lastTick = start;
      this.play('clink', { at: start - now, gain: 1.348 / this.crowd ** (this.music.calm ? 1 : 0.75), room: 0, rank: 3, vary: 0, ui: true });
    },
    impact: (e, m, view) => this.at('impact', 0.32, e, m, view, { rate: 1 / Math.min(1.6, 0.85 + e.size), vary: 0.15 }),
    bounce: (e, m, view) => {
      // How often this bullet has bounced, so a long way round plays a scale.
      const note = e.key ? Math.max(0, m.players[e.owner].stats.bounces - 1 - Number(e.key.split(':')[1])) : 0;
      this.at('bounce', 0.24, e, m, view, { rate: 2 ** (SCALE[note % SCALE.length] / 12) * this.key, vary: 0.003 });
    },
    explode: (e, m, view) => {
      const at = this.place(e.pos, false, m, view), big = e.radius > 3.6;
      this.play(big ? 'boomBig' : 'boom', { ...at, own: true, kind: 'boom', gain: (big ? 0.7 : 0.55) * at.gain ** 0.8, rate: 1 - 0.12 * this.heat, room: 0.2 + 0.2 * this.heat });
      this.lower(0.35, 0.15, 0.25);
    },
    glass: (e, m, view) => this.at(e.broken ? 'glass' : 'glassTick', e.broken ? 0.42 : 0.2, e, m, view, { room: 0.2 }),
    fallBounce: (e, m, view) => this.at(e.saved ? 'fieldSaved' : 'field', e.saved ? 0.25 : 0.4, e, m, view, { room: 0.2 + 0.2 * this.heat }),
    death: (e, m, view) => {
      const at = { ...this.place(e.pos, false, m, view), own: true, rank: 5 }, v = Math.max(0.7, at.gain), { power } = view.chars[e.id].style;
      if (this.on) this.music.hole(0.42);
      this.play('ko', { ...at, gain: 0.8 * v, room: 0.25 + 0.25 * this.heat });
      this.play(power < 4 ? 'bitsFew' : power < 10 ? 'bitsMany' : 'bitsAll', { ...at, kind: 'bits', at: 0.3, gain: 0.26 * v, room: 0.2 });
      if (e.by === view.me && e.id !== view.me) {
        // After the tick of the hit. Several at once come one after the other, and with every quick one it climbs.
        const now = this.ctx!.currentTime, start = Math.max(now + 0.06, this.lastOut + 0.13);
        this.row = start - this.lastOut < 1.5 ? Math.min(this.row + 1, CLIMB.length - 1) : 0;
        this.lastOut = start;
        this.play('gotEm', { gain: 0.475, room: 0.2, at: start - now, rate: 2 ** (CLIMB[this.row] / 12) * this.key, rank: 6, vary: 0, ui: true });
      }
      if (this.heat > 0.6) this.play('boomBig', { ...at, kind: 'boom', at: 0.02, gain: 0.4 * v * join(this.heat, 0.5, 1), rate: 0.8, room: 0.4 });
    },
    fightOver: (_, m, view) => {
      if (!m.roundWon) return;
      this.play('slide', { at: 0.2, gain: 0.3, room: 0.25, rank: 4 });
      if (Math.max(...m.score) >= m.rules.rounds) { if (this.on) this.music.hole(2.4); return; } // the end of the match has its own music
      this.over(m.winner === m.players[view.me].team ? 'roundWon' : 'roundLost', 0.32, 0.2, 0.9);
      this.lower(0.9, 2.4);
    },
    matchOver: null, // see result
    picked: (e, m, view) => {
      const tier = TIERS.indexOf(CARDS[e.card].tier), mine = e.id === view.me || m.picks.length === 1;
      this.play('slap', { gain: mine ? 0.24 : 0.12, rank: 4, ui: true });
      if (!mine && tier < 3) return;
      PICKED[tier].forEach((m, i) => { this.note('marimba', m, 0.04 + i * 0.07, 0.13, i % 2 ? 0.2 : -0.2); if (tier) this.note('bell', m + 12 > 96 ? m : m + 12, 0.05 + i * 0.07, 0.04 * tier, i % 2 ? -0.4 : 0.4); });
      if (tier === 3) this.over('angle', 0.3, 0.4, 0.3);
    },
    effect: (e, m, view) => {
      const far = dist(e.pos, e.to) > 0.1, comes = far && e.card === 'piano', known: [SoundName, number, number] | undefined = comes ? (e.to.y > e.pos.y ? ['pianoHangs', 0.48, 0.25] : ['pianoFalls', 0.56, 0.25]) : far && e.card === 'sore' ? ['angle', 0.45, 0.4] : EFFECTS[e.card], own = e.id === view.watch;
      const at = this.place(comes && e.to.y < e.pos.y ? e.to : e.pos, own, m, view); // a piano is heard from below it, because whoever is there has to hear it
      if (far && e.card === 'sore') this.mixer.hush('sore'); // its heart beats like all others again
      if (known) this.play(known[0], { ...at, gain: known[1] * at.gain * (own ? 1 : 0.8), room: known[2] });
    },
  };
  /** A sound at the place of e. Without an id it belongs to nobody. */
  private at(name: SoundName, gain: number, e: { id?: number; pos: V3 }, m: Match, view: View, how: How = {}): void {
    const at = this.place(e.pos, e.id === view.watch, m, view);
    this.play(name, { ...at, gain: gain * at.gain, ...how });
  }
  hear(e: GameEvent, match: Match, view: View): void {
    if (this.on) (this.events[e.type] as ((e: GameEvent, m: Match, view: View) => void) | null)?.(e, match, view);
  }

  /** A gate is about to move. */
  alarm(pos: V3, match: Match, view: View): void { this.at('alarm', 0.14, { pos }, match, view); }
  /** The cat of The Cat, and her paws when they come down. */
  cat(what: Voice['what'], p: V3, match: Match, view: View): void {
    const at = this.place(p, false, match, view), [name, gain, rate] = ({ paw: ['stomp', 0.3, 0.8], meow: ['meow', 0.3, 1], purr: ['purr', 0.4, 1] } as const)[what];
    this.play(name, { ...at, gain: gain * (what === 'paw' ? at.gain : Math.max(0.55, at.gain)), rate, room: 0.3 });
  }
  /** The countdown. heat: with a deeper drum the wilder the match is. */
  tick(heat = 0): void {
    this.over('tick', 0.3, 0.1);
    if (heat > 0.25 && this.on && this.volume.effects) this.mixer.note({ id: drumId('tom', 0), speed: 0.9 }, 0, 0.35 * heat);
  }
  heartbeat(): void { this.over('heart', 0.6, 0); }
  /** The own shield loads again after a landing. */
  loads(): void { this.over('loads', 0.2); }
  /** The energy field starts to rise. */
  siren(): void { this.over('siren', 0.4, 0.4); this.lower(0.5, 2); }
  /** The cards turn over, with more to hear the better the best one is. best: 0 common to 3 legendary. */
  deal(best: number): void {
    this.play('flip', { gain: 0.24, rank: 4, ui: true });
    if (best === 2) this.over('epic', 0.22, 0.4, 0.35);
    if (best === 3) { this.over('legendary', 0.46, 0.15, 0.15); this.lower(0.9, 3.05, 0.7); } // its last chord comes when the card drops out of the mouth
  }
  /** The end of the match. */
  result(won: boolean): void { this.over(won ? 'won' : 'lost', won ? 0.5 : 0.38); this.lower(0.95, won ? 2.6 : 3.4, 0.8); }
}
