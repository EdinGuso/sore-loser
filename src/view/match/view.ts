import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type { Arena } from '../../sim/arenas/arenas.ts';
import type { CardId } from '../../sim/cards/cards.ts';
import { BODY, DT, POWER, ROUND } from '../../sim/config.ts';
import { add, scale, segBoxes, v3 } from '../../sim/math.ts';
import type { V3 } from '../../sim/math.ts';
import { thick } from '../../sim/match/bullets.ts';
import { over } from '../../sim/mechanics.ts';
import { MODE } from '../../sim/match/match.ts';
import type { Match, Player } from '../../sim/match/match.ts';
import { noFx, pays } from '../../sim/cards/powers.ts';
import { moonUp } from '../../sim/cards/powers-bullets.ts';
import { Cat } from '../arenas/cat.ts';
import { Character, GUN_X } from '../characters/character.ts';
import { Crowd } from '../characters/crowd.ts';
import { Dolls, hidden } from '../characters/dolls.ts';
import { Effects } from './effects.ts';
import { Finale, starOf } from './finale.ts';
import { covers } from './flight.ts';
import { Lens, plain } from './lens.ts';
import { QUALITY } from './quality.ts';
import { Shots } from './shots.ts';
import { $ } from '../hud/hud.ts';
import { Sheets } from '../arenas/sheets.ts';
import { LESS_RED, shared } from '../arenas/surfaces.ts';
import { Tags } from '../characters/tags.ts';
import { World } from '../arenas/world.ts';

/** Own team and other team, as seen from this screen. */
export const COLORS = ['#ff8a3c', '#3cc4ff'];
const GLOW = 0.5; // how much of it is added around bright things
const PODIUM_Y = 26; // above everything else

export class View {
  readonly lens = new Lens();
  readonly camera = this.lens.cam;
  fx: Effects;
  world: World;
  chars: Character[] = []; // by the number of the player
  tags = new Tags();
  /** Nobody needs a new picture, so none is drawn. But everything in it goes on. */
  idle = false;
  /** Lowered automatically when the frame rate stays low. */
  quality = 1;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  bloom: UnrealBloomPass;
  private scene = new THREE.Scene();
  crowd: Crowd;
  shots: Shots;
  private dolls = new Dolls();
  readonly sheets = new Sheets(this.scene);
  readonly cat: Cat;
  private fpGun = new THREE.Object3D(); // the place of the gun in first person, seen from the camera
  private dealt = ''; // the cards of everybody when these were worked out
  private cards: CardId[][] = [];
  spots: THREE.Vector3[] = []; // where the feet of the players are drawn
  private teams: number[] = [];
  /** Which player is sitting at this screen. */
  me = 0;
  /** The player the camera follows: me, or a teammate once I am out of a team fight. */
  watch = 0;
  private outT = 0; // seconds since I am out
  private outBy: (number | null)[] = []; // who made the last knock-out in each team
  private ring: THREE.Mesh; // under my feet in team matches
  /** Added to the drawn position of each player, to hide small network corrections. */
  offset: V3[] = [];
  private podium: { mesh: THREE.Group; winner: number } | null = null; // on the end screen
  private slow = 0;
  private smooth = 0;
  private sinceRaise = 99;
  private ceiling = 1;
  private steps = QUALITY.normal;

  constructor(canvas: HTMLCanvasElement) {
    // three.js always asks for a canvas that one can see through, which the browser then blends with the page. Without a context it tries by itself, and reports why there is none.
    const context = canvas.getContext('webgl2', { alpha: false, depth: false, antialias: false, powerPreference: 'high-performance' }) ?? undefined;
    this.renderer = new THREE.WebGLRenderer({ canvas, context });
    this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.world = new World(this.scene);
    this.cat = new Cat(this.scene);
    this.fx = new Effects(this.scene);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.84, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false }));
    this.ring.rotation.x = -Math.PI / 2;
    this.scene.add(this.ring);
    this.crowd = new Crowd(this.scene);
    this.shots = new Shots(this.scene, this.crowd, this.fx);
    this.scene.add(this.camera);

    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), GLOW, 0.55, 0.9);
    // The glow is blurred anyway. With half the pixels it looks the same and takes 1.6 ms less.
    const setSize = this.bloom.setSize.bind(this.bloom);
    this.bloom.setSize = (w, h) => setSize(w / 2, h / 2);
    this.composer.addPass(this.bloom);
    // The glow is added while the colours of the screen are worked out, not in a step of its own, and the smoothing reads 10 bits per colour: 3 ms less at 1920 x 1080 on a weak graphics card.
    // With 8 bits it is not faster, and see-through things get stripes. three.js has no name for 10 bits and takes the one of the graphics card.
    const colors = new OutputPass(), { material } = colors, read = 'texture2D( tDiffuse, vUv )', flat = this.composer.renderTarget1;
    if (!material.fragmentShader.includes(read) || !material.fragmentShader.includes('// color space')) throw new Error('three.js has another shader for the colours');
    material.fragmentShader = material.fragmentShader.replace('uniform sampler2D tDiffuse;', '$& uniform sampler2D glow;').replace(read, '$& + texture2D( glow, vUv )')
      .replace('uniform sampler2D tDiffuse;', '$& uniform float dim;').replace('// color space', `vec4 c = gl_FragColor; ${LESS_RED} gl_FragColor = c;`);
    colors.uniforms.dim = shared.dim;
    colors.uniforms.glow = { value: this.bloom.renderTargetsHorizontal[0].texture };
    this.bloom.blendMaterial.visible = false;
    flat.depthBuffer = false;
    Object.assign(flat.texture, { type: 'UNSIGNED_INT_2_10_10_10_REV', internalFormat: 'RGB10_A2' });
    this.composer.addPass(colors);
    this.composer.addPass(new FXAAPass()); // much cheaper than MSAA on integrated graphics
    this.resize();
    addEventListener('resize', () => this.resize());
    setTimeout(() => this.prepare(), 1000); // not while the page still loads
  }

  resize(): void {
    const w = innerWidth || 1, h = innerHeight || 1, full = Math.min(devicePixelRatio * this.steps.scale, Math.sqrt(this.steps.pixels / (w * h)));
    // Whole numbers, and the same for both: three.js rounds the canvas down, but its last step to the nearest. That then reads beside the dots.
    const [across, down] = [w, h].map((x) => Math.max(1, Math.round(x * full * this.quality)));
    this.renderer.setSize(across, down, false);
    this.composer.setSize(across, down);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** Takes over the choice of this person. */
  choose(steps: typeof this.steps): void {
    if (steps === this.steps) return;
    this.steps = steps;
    // Not every browser can draw into 11 bits, and then the picture would be black.
    const { format, type } = this.renderer.extensions.has('EXT_color_buffer_float') ? steps : QUALITY.normal, scene = this.composer.renderTarget2;
    scene.dispose(); // the next picture makes it anew
    Object.assign(scene.texture, { format, type });
    this.world.sun.shadow.mapSize.setScalar(steps.shadow);
    this.fx.most = this.fx.detail = steps.detail;
    this.ceiling = 1; // what was too slow before may be fast enough now
    this.setQuality(this.quality);
  }

  /** Lowers the resolution when frames are slow for two seconds and raises it again when there is room. */
  watchSpeed(frame: number): void {
    if (this.idle) return; // without drawing every computer is fast
    this.sinceRaise += frame;
    const bad = frame > 1 / 50;
    this.slow = bad ? this.slow + frame : Math.max(0, this.slow - frame * 2);
    this.smooth = bad ? Math.max(0, this.smooth - frame * 4) : this.smooth + frame;
    if (this.slow > 2 && this.quality > 0.45) {
      // A raise that went wrong right away is not tried again.
      if (this.sinceRaise < 8) this.ceiling = this.quality - 0.1;
      this.setQuality(this.quality - 0.1);
    } else if (this.smooth > 6 && this.quality + 0.1 <= this.ceiling + 1e-6) {
      this.sinceRaise = 0;
      this.setQuality(this.quality + 0.1);
    }
  }

  private setQuality(q: number): void {
    this.quality = q;
    this.slow = this.smooth = 0;
    this.resize();
  }

  /** Puts the players of a new match on screen, without their names. bars: whether one sees the health of the others over their heads. */
  setup(m: Match, me: number, bars = m.players.length === 2): void {
    this.me = this.watch = me;
    this.lens.yaw = m.players[me].yaw; // the first step may already turn the player to where the camera looks
    this.teams = m.players.map((p) => p.team);
    for (const c of this.chars) c.dispose();
    this.dolls.clear();
    this.podium?.mesh.removeFromParent();
    for (const step of this.podium?.mesh.children ?? []) if (step instanceof THREE.Mesh) { (step.geometry as THREE.BufferGeometry).dispose(); (step.material as THREE.Material).dispose(); }
    this.podium = null;
    // In team matches the names carry the health of teammates, and that of opponents stays unknown.
    this.chars = m.players.map((p) => this.character(p.id, bars && p.id !== me));
    this.spots = m.players.map(() => new THREE.Vector3());
    this.offset = m.players.map(() => v3());
    this.build(m.arena);
    this.shots.clear();
    this.dealt = '';
    this.crowd.clear();
    this.lens.paradeT = 0;
    this.lens.finale = null;
  }

  private character(id: number, bar = false): Character {
    return new Character(this.scene, this.color(id), COLORS[this.color(id) === COLORS[0] ? 1 : 0], bar, this.teams.length === 2 ? null : id);
  }

  /** The cards that count for everybody. Worked out only when somebody has other cards, because that takes long with Plagiarism. */
  private cardsOf(m: Match): CardId[][] {
    const dealt = m.players.map((p) => p.cards).join('|');
    if (dealt !== this.dealt) { this.dealt = dealt; this.cards = m.players.map((p) => m.cardsOf(p)); }
    return this.cards;
  }

  /** Puts new cards on the characters. */
  private dress(m: Match, time: number): void {
    for (const p of m.players) {
      const char = this.chars[p.id];
      if (char.wear && (m.phase === 'pick' || m.phase === 'reveal' || m.phase === 'intro')) continue; // new cards are shown in the countdown
      if (char.dress(p, this.cardsOf(m)[p.id], time) && p.id === this.me && !this.fx.calm) this.lens.parade();
    }
  }

  /** Shows everybody side by side with all their cards, the winners in front. Until the next match. */
  showPodium(winner: number): void {
    const mesh = new THREE.Group(), most = this.mostInTeam;
    for (const c of this.chars) c.bar.visible = c.followed = false;
    this.shots.clear();
    this.crowd.clear();
    for (const [i, w, color] of [[0, most * 2.7 + 2, COLORS[winner === this.teams[this.me] ? 0 : 1]], [1, most * 2.7 + 5, '#4a3490']] as const) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(w, 0.5, 2.4), new THREE.MeshStandardMaterial({ color, roughness: 0.6, emissive: color, emissiveIntensity: 0.25 }));
      step.position.set(0, PODIUM_Y - 0.25 + i * 0.9, -i * 2.4);
      step.receiveShadow = true;
      mesh.add(step);
    }
    this.scene.add(mesh);
    this.podium = { mesh, winner };
    this.fx.trauma = 0;
  }

  private get mostInTeam(): number { return Math.max(...[0, 1].map((t) => this.teams.filter((x) => x === t).length)); }

  private renderPodium(m: Match, winner: number, dt: number, time: number): void {
    const { camera } = this, most = this.mostInTeam, top = (p: Player): number => (BODY.height + this.chars[p.id].rise) * p.stats.size, labels = [...$('podium').children] as HTMLElement[];
    const tall = (won: boolean): number => Math.max(...m.players.map((p) => ((p.team === winner) === won ? top(p) : 0))) + (won ? 0.55 : 0.9);
    // Everybody fits between the title and the numbers, also with a tower of hats. The winners have their names under the feet, the others over the head,
    // because under their feet are the faces of the winners. head and foot: how far down the screen that is. line: the height of a name there.
    const head = $('endScore').getBoundingClientRect().bottom / innerHeight + 0.02, line = labels[0].getBoundingClientRect().height / innerHeight, foot = Math.max(head + 0.1 + line, $('awards').getBoundingClientRect().top / innerHeight - 0.05 - line);
    const away = THREE.MathUtils.clamp(Math.max(tall(true) / (foot - head), tall(false) / (foot - head - line)) / 1.53, 3.9 + most * 1.25, 12), low = (foot - 0.5) * 1.53 * away;
    if (camera.fov !== 75) { camera.fov = 75; camera.updateProjectionMatrix(); }
    camera.position.set(Math.sin(time * 0.4) * 1.2, PODIUM_Y + low + 1.2, away);
    camera.lookAt(0, PODIUM_Y + low, 0);
    camera.updateMatrixWorld();
    this.crowd.begin(time);
    for (const p of m.players) {
      const won = p.team === winner, team = m.players.filter((q) => q.team === p.team), place = team.indexOf(p) - (team.length - 1) / 2;
      const hop = won && !this.fx.calm ? Math.abs(Math.sin(time * 5 + p.id * 1.3)) * 0.55 : 0;
      const spot = this.spots[p.id].set(won ? place * 2.6 - 0.65 : (place * 2.6 + 0.85) * (1 + 2.3 / away), PODIUM_Y + (won ? hop : 0.9), won ? 0 : -2.3); // as far apart on the screen in both rows, or the names behind have less room
      const stands: Player = { ...p, alive: true, grounded: hop < 0.05, vel: v3(), blockT: 0, reloadT: 0, fx: noFx() };
      this.chars[p.id].update(stands, spot, Math.PI + Math.atan2(camera.position.x - spot.x, camera.position.z - spot.z) * 0.8, won ? 0.1 : -0.45, dt, time, camera, null, false);
      this.chars[p.id].draw(this.crowd, stands, true);
      const at = this.onScreen(won ? { x: spot.x, y: PODIUM_Y, z: 1.25 } : { x: spot.x, y: spot.y + top(p) + 0.1, z: spot.z })!, { style } = labels[p.id];
      style.left = `${(at.x / innerWidth) * 100}%`;
      style.top = `${Math.min(at.y / innerHeight, won ? foot + 0.035 : 1) * 100}%`; // in a narrow window the front of the step is behind the awards
      style.translate = won ? '-50% 0' : '-50% -100%';
      style.maxWidth = `${(2.5 / (won ? away - 1.25 : away) / 1.53 / camera.aspect) * 100}%`; // or they would lie on those beside them
    }
    this.crowd.end(dt);
  }

  private built = 0; // when an arena was put together
  private build(arena: Arena): void {
    this.built = performance.now();
    this.world.build(arena, this.teams[this.me]);
    this.cat.build(arena);
    this.warm(this.scene);
  }

  /** What arenas need that nobody has seen yet, or they begin with a hitch. In small pieces one after the other, so that no picture waits long, and not while a match starts, which has enough to do. */
  private prepare(): void {
    const { scene, sheets, world } = this, cat = (): void => { const made = this.cat.part(); if (made) this.warm(made); else todo.unshift(cat); };
    const todo = [...[...world.arena.samples().children, sheets.sample(), world.sample()].map((o) => () => this.warm(o)), () => {
      const { fog } = scene;
      scene.fog = null; // three.js draws shadows without it, with another shader
      this.warm(sheets.sample(true));
      scene.fog = fog;
    }, cat, () => {
      // Each finished shader is asked once what it needs, which takes some ms and would otherwise happen in the first picture. three.js may have thrown it away by then.
      const programs = this.renderer.info.programs as (THREE.WebGLProgram & { isReady(): boolean })[];
      todo.push(...programs.map((p) => () => { if (programs.includes(p) && p.isReady()) p.getUniforms(); }));
      asks = true;
    }];
    let asks = false;
    const next = (): void => {
      // The answer waits for the graphics card. When pictures are slow it is busy, until a screen hides them.
      if (performance.now() - this.built > 1000 && (!asks || this.idle || !this.slow)) todo.shift()!();
      if (todo.length) setTimeout(next, 30);
    };
    next();
  }

  /** Lets the graphics driver make all shaders of these things side by side. While drawing, each one is waited for before the next one starts. */
  private warm(things: THREE.Object3D): void {
    this.renderer.setRenderTarget(this.composer.readBuffer); // where the scene is drawn, or three.js makes other shaders
    this.renderer.compile(things, this.camera, this.scene);
    this.renderer.setRenderTarget(null);
  }

  startFight(m: Match): void {
    this.build(m.arena);
    this.shots.clear();
    this.crowd.clear();
    this.watch = this.me;
    this.lens.start(m.players[this.me].yaw);
  }

  /** Own team is orange on every screen, the other team is blue. */
  color(id: number): string { return COLORS[this.teams[id] === this.teams[this.me] ? 0 : 1]; }

  /** Watches the next living teammate, or with -1 the one before. */
  watchNext(m: Match, by: number): void {
    const mates = m.players.filter((p) => p.alive && p.id !== this.me && p.team === this.teams[this.me]);
    if (!mates.length) return;
    const now = mates.findIndex((p) => p.id === this.watch);
    this.watch = mates[now < 0 ? 0 : (now + by + mates.length) % mates.length].id;
  }

  /** After a moment at the place where I went down, the camera follows a teammate. */
  private follow(m: Match, dt: number): void {
    if (m.players[this.me].alive) { this.watch = this.me; this.outT = 0; return; }
    this.outT += dt;
    if (this.outT > 1.2 && !m.players[this.watch].alive) this.watchNext(m, 1);
  }

  /** World point under the crosshair. */
  aimPoint(m: Match): V3 { return this.lens.aimPoint(m, this.me, this.spots); }

  /** alpha: how far the picture is between the last two game steps. dt follows slow motion, realDt does not. */
  render(m: Match, alpha: number, dt: number, realDt: number, time: number, menu: boolean): void {
    if (m.waits) alpha = 1; // no step moves anything on, so between two steps it would go back and forth
    this.bloom.strength = this.fx.dim ? 0 : GLOW;
    if (this.podium) {
      this.renderPodium(m, this.podium.winner, realDt, performance.now() / 1000);
      this.ring.visible = false;
      this.world.update(performance.now() / 1000, this.fx.slow);
      this.fx.update(realDt, realDt);
      this.composer.render(realDt);
      return;
    }
    const mine = m.players[this.me], teams = m.players.length > 2;
    for (const p of m.players) {
      const o = this.offset[p.id];
      this.spots[p.id].set(p.prev.x + (p.pos.x - p.prev.x) * alpha + o.x, p.prev.y + (p.pos.y - p.prev.y) * alpha + o.y, p.prev.z + (p.pos.z - p.prev.z) * alpha + o.z);
    }
    if (teams) this.follow(m, realDt);
    this.dress(m, time);
    this.crowd.calm = this.fx.calm;
    this.crowd.begin(time);
    const { finale } = this.lens;
    if (finale && dt > 0) finale.t += realDt;
    if (menu) this.lens.circle(this.world.arena.radius, time);
    else this.lens.place(m, m.players[this.watch], this.spots[this.watch], { own: this.watch === this.me, rise: this.chars[this.watch].rise, radius: this.world.arena.radius, shake: this.fx.trauma ** 2, calm: this.fx.calm, star: finale ? { spot: this.spots[finale.id], rise: this.chars[finale.id].rise } : undefined }, realDt, time);
    this.camera.updateMatrixWorld();
    const star = !menu && finale?.flies ? finale.id : null, shown = this.spots[star ?? this.watch]; // the winner of the match, while the camera is on its way to them or there
    $('tags').hidden = star !== null;
    this.crowd.sight = star === null ? null : new THREE.Line3(this.camera.position, shown.clone().setY(shown.y + BODY.height * m.players[star].stats.size * 0.5));

    let unseen = false; // whether the camera is in or too close to the one it follows
    for (const p of m.players) {
      const spot = this.spots[p.id], own = p.id === this.me && !menu;
      const hide = !menu && (star !== null ? (p.id === star ? this.camera.position.distanceTo(spot.clone().setY(spot.y + BODY.height * p.stats.size * 0.5)) < 0.15 + p.stats.size : covers(this.camera.position, spot, p.stats.size)) : p.id === this.watch ? (this.lens.air ? covers(this.camera.position, spot, p.stats.size) : this.lens.inside > 0.75 || this.lens.dist < 1.3 * Math.max(1, p.stats.size))
        // A teammate right in front of the camera would cover everything.
        : p.team === mine.team && covers(this.camera.position, spot, p.stats.size));
      if (p.id === this.watch) unseen = hide;
      let foe: THREE.Vector3 | null = null;
      for (const f of m.players) if (f.alive && f.team !== p.team && (!foe || this.spots[f.id].distanceTo(spot) < foe.distanceTo(spot))) foe = this.spots[f.id];
      const char = this.chars[p.id], high = 1.82 + char.rise; // where the helper is drawn
      char.followed = !menu && p.id === this.watch && !this.lens.air && !this.lens.paradeT;
      char.update(p, spot, own ? this.lens.yaw : p.yaw, own ? this.lens.pitch : p.pitch, dt, time, this.camera, foe, p.team !== mine.team, p.stats.moon ? high - moonUp(m, p, high) : 0, own ? [] : m.boxes);
      const posing = !menu && star === null && hidden(m, p, this.me); // the match is over, so everybody may see who won
      char.bar.visible = !posing && star === null;
      char.draw(this.crowd, p, !hide, posing);
      if (p.alive && !hide && !posing && dt > 0) this.decorate(p, char, spot, dt);
    }
    const behind = !menu && (!this.lens.air || star !== null);
    this.dolls.draw(m, this.cardsOf(m), this.crowd, this.spots, menu || star !== null ? null : this.me, behind ? plain(this.camera.position) : null, plain(shown), this.camera, time, dt, (id) => this.character(id));
    this.ring.visible = teams && !menu && star === null && mine.alive && this.lens.inside < 0.5;
    this.ring.position.copy(this.spots[this.me]);
    this.ring.position.y += 0.04;
    this.ring.scale.setScalar(mine.stats.size);
    // Before the fight everything moves already, and comes to its first place just in time.
    const clock = m.phase === 'intro' ? Math.min(0, this.lens.tourT - ROUND.intro) / DT : Math.max(0, m.clock - 1 + alpha);
    this.sheets.calm = this.fx.calm;
    this.sheets.update(m, clock, this.spots, behind ? plain(this.camera.position) : null, plain(shown), time, dt);
    this.tags.update(m, this.me, this.watch, this.spots, this.chars.map((c) => c.rise), this.camera, this.sheets.hides(m), realDt, unseen);
    // Foam flies along with a gust and announces it.
    if (Math.random() < this.sheets.wind * 40 * dt * this.fx.detail) { const r = this.world.arena.radius; this.fx.emit({ x: (Math.random() * 1.6 - 1.1) * r, y: 0.5 + Math.random() * 3.5, z: (Math.random() * 1.6 - 1.1) * r }, { x: 9, y: 0.4, z: 9 }, 1.1, 0.08 + Math.random() * 0.12, '#e8f4ff', 0.9); }
    this.world.arena.follow(clock, m.panes, this.fx.calm, this.fx.dim);
    this.cat.update(clock, shown, (b) => m.players.some(({ alive, pos }) => alive && pos.y < -1 && over(b, pos.x, pos.z)), this.camera.position, time, dt, this.fx.calm);
    for (const p of this.world.arena.kicks) this.fx.clank(p, this.world.hues()[0]);
    if (dt > 0) for (const p of this.world.arena.wakes) this.fx.wake(p, this.world.hues()[0]);
    this.world.setField(m.fieldY, m.overtime >= 0);
    this.drawFpGun(mine, menu, dt, time);
    for (const b of m.bullets) if (b.mode === MODE.hole) this.fx.suck(b.pos, POWER.vacuumReach * 0.8, dt);
    this.shots.update(m, alpha, this.chars, this.me, this.camera.position, time, dt, behind && star === null && this.lens.inside > 0.75);
    this.crowd.end(dt);
    this.world.update(time, this.fx.slow);
    const { detail } = this.fx;
    this.fx.update(dt, realDt);
    if (this.idle) this.fx.detail = detail; // as in watchSpeed
    else this.composer.render(realDt);
  }

  /** What a player with many cards leaves behind while moving. */
  private decorate(p: Player, char: Character, spot: THREE.Vector3, dt: number): void {
    const { colors, pairs, power } = char.style, { fx } = this, often = (perSecond: number): boolean => Math.random() < perSecond * dt * fx.detail * (fx.calm ? 0.35 : 1);
    if (power >= 5) fx.aura(spot, power, colors, p.stats.size, dt);
    const fast = p.grounded && Math.hypot(p.vel.x, p.vel.z) > 5;
    if (power >= 3 && fast && (this.stepT[p.id] = (this.stepT[p.id] ?? 0) - dt) < 0) {
      this.stepT[p.id] = 0.24;
      fx.step(spot, colors[Math.floor(Math.random() * colors.length)], power);
    }
    if (p.fx.slowT > 0 && often(14)) fx.emit({ x: spot.x + Math.random() - 0.5, y: spot.y + Math.random(), z: spot.z + Math.random() - 0.5 }, { x: 0, y: -0.6, z: 0 }, 0.7, 0.05, '#d8f8ff', 1.7);
    if (p.fx.burn > 0 && often(45)) fx.emit({ x: spot.x + (Math.random() - 0.5) * 1.1, y: spot.y + 0.2 + Math.random(), z: spot.z + (Math.random() - 0.5) * 1.1 }, { x: 0, y: 2.8, z: 0 }, 0.45, 0.17 * p.stats.size, Math.random() < 0.5 ? '#ff5a1f' : '#ffc02e', 1.9, -2, 1);
    if (pairs.has('ice') && often(5)) fx.emit({ x: spot.x + (Math.random() - 0.5) * p.stats.size, y: spot.y + 1.5 * p.stats.size, z: spot.z + (Math.random() - 0.5) * p.stats.size }, { x: 0, y: 0, z: 0 }, 0.45, 0.06, '#8fe6ff', 1, 12);
    if (p.fx.early > 0 && fast && often(12)) fx.rain({ x: spot.x, y: spot.y + 1.4, z: spot.z }, 0.4, '#4dabff', 2, 0.09);
    if ((p.fx.lap || pairs.has('ribbon') && fast) && often(22)) fx.rain({ x: spot.x, y: spot.y + 1, z: spot.z }, 0.4, ['#ffd83d', '#ff5dc8', '#4dabff', '#5dff8f'][Math.floor(Math.random() * 4)], 2, 0.08);
    if (p.stats.mood && p.hp < p.stats.maxHp / 2 && often(16)) fx.emit({ x: spot.x + (Math.random() - 0.5) * 1.1, y: spot.y + 1.2 * p.stats.size, z: spot.z + (Math.random() - 0.5) * 1.1 }, { x: 0, y: 2.6, z: 0 }, 0.6, 0.13, '#b8b0cc', 0.6, 0, 1);
    if (p.fx.fly > 0 && p.stats.flyer && often(40)) fx.emit({ x: spot.x + (Math.random() - 0.5) * 0.9, y: spot.y + Math.random(), z: spot.z + (Math.random() - 0.5) * 0.9 }, { x: 0, y: 3, z: 0 }, 0.45, 0.15, this.world.fieldColor(), 1.8);
    if (p.fx.ghost > 0 && often(50)) fx.emit({ x: spot.x, y: spot.y + 0.4 + Math.random() * 0.8, z: spot.z }, { x: 0, y: 0.5, z: 0 }, 0.9, 0.2, pairs.has('burning') ? colors.at(-1)! : '#aab8ff', 1.1);
    if (p.fx.pepT > 0 && often(20)) fx.emit(char.muzzle, { x: 0, y: 1.8, z: 0 }, 0.35, 0.1, '#ff7ab8', 1.9);
  }
  private stepT: number[] = [];

  /** In first person the gun of the own character is drawn in front of the camera. */
  private drawFpGun(p: Player, menu: boolean, dt: number, time: number): void {
    if (menu || !p.alive || this.lens.inside <= 0.75 || this.lens.paradeT > 0 || this.lens.air) return;
    const run = p.grounded ? Math.min(1, Math.hypot(p.vel.x, p.vel.z) / 9) : 0, { fpGun } = this, char = this.chars[p.id], { kick, wear } = char, { gun } = wear, low = p.reloadT > 0 && !(pays(p) && p.fireCd > 0); // with Blank Cheque it shoots meanwhile
    const k = 0.4 / Math.max(1, wear.length / 1.1), shake = gun.position.x - GUN_X;
    fpGun.position.set(0.27 + Math.sin(time * 9) * 0.012 * run + shake * k, -0.23 - Math.abs(Math.cos(time * 9)) * 0.016 * run - (low ? 0.14 : 0), -0.6 + kick * 0.08);
    fpGun.rotation.x += ((low ? -0.6 : 0) + kick * 0.3 - fpGun.rotation.x) * (1 - Math.exp(-20 * dt));
    fpGun.scale.setScalar(k);
    fpGun.updateMatrix();
    gun.matrixWorld.multiplyMatrices(this.camera.matrixWorld, fpGun.matrix);
    for (const part of gun.children) part.updateMatrixWorld(true);
    this.crowd.draw(gun, null);
    char.muzzle.setFromMatrixPosition(wear.tip.matrixWorld);
    gun.updateWorldMatrix(true, true); // back to the body, from where it flies off
  }

  /** Someone is out: everything they wore flies off. by: null when nobody did it. */
  knockOut(m: Match, id: number, by: number | null): void {
    this.outBy[m.players[id].team] = by;
    const p = m.players[id], under = m.boxes.filter((b) => over(b, p.pos.x, p.pos.z) && b.max.y <= p.pos.y + 0.5);
    this.chars[id].burst(this.crowd, Math.max(m.fieldY - 30, ...under.map((b) => b.max.y)) + 0.1, this.fx.heat);
  }

  /** At the end of a match the camera flies to the winner. */
  end(m: Match): void {
    const id = m.winner !== null && m.score[m.winner] >= m.rules.rounds ? starOf(m, this.outBy[1 - m.winner] ?? null) : null;
    this.lens.finale = id === null ? null : new Finale(id);
  }

  /** A line of light from the gun of a player to where a shot arrives. The shot itself starts at the eye: from the gun beside it, the same direction can miss a wall right in front. */
  beamFrom(m: Match, { id, pos, dir }: { id: number; pos: V3; dir: V3 }, color: string, dur: number, wide: number): void {
    const d = scale(dir, 90), { bulletSize, size } = m.players[id].stats, to = add(pos, d, segBoxes(pos, d, m.boxes, thick(bulletSize, size))?.t ?? 1);
    this.shots.beam(this.chars[id].muzzle, new THREE.Vector3(to.x, to.y, to.z), color, dur, wide);
  }

  /** The picture jumps closer for a moment, for the big hits. */
  punch(strength: number): void { if (!this.fx.calm) this.lens.punch(strength); }

  /** Where a place in the world is on the screen, in pixels, or null when it is behind the camera. */
  onScreen(p: V3): { x: number; y: number } | null {
    const at = new THREE.Vector3(p.x, p.y, p.z).project(this.camera);
    return at.z > 1 ? null : { x: ((at.x + 1) * innerWidth) / 2, y: ((1 - at.y) * innerHeight) / 2 };
  }

  /** Where an arrow to a place belongs: at that place, or at the edge of the screen when it is outside. turn: of an arrow that points down, in radians. */
  pointer(p: V3): { x: number; y: number; turn: number } {
    const at = new THREE.Vector3(p.x, p.y, p.z).project(this.camera), behind = at.z > 1, across = 0.92, high = at.y < 0 ? 0.62 : 0.8; // above health and shield
    let { x, y } = at, turn = 0;
    if (behind) { x = x > 0 ? -across : across; y = 0; }
    const out = Math.max(Math.abs(x) / across, Math.abs(y) / high);
    if (behind || out > 1) { turn = Math.atan2(-x * innerWidth, -y * innerHeight); x /= out; y /= out; }
    return { x: ((x + 1) * innerWidth) / 2, y: ((1 - y) * innerHeight) / 2, turn };
  }
}
