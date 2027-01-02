// Everything on the screen during a fight.
import { CARDS, TIERS } from '../../sim/cards/cards.ts';
import type { CardId } from '../../sim/cards/cards.ts';
import type { Match, Player } from '../../sim/match/match.ts';
import { beforeVacuum, fried, pays } from '../../sim/cards/powers.ts';
import { cardName, t } from '../../words/words.ts';
import { bigEyes, FOE, headshot, INK, ME, OUT, shout, skinOf } from '../draw.ts';
import type { Face } from '../draw.ts';
import { picture } from '../cards/pictures.ts';
import { symbol, SYMBOLS } from '../symbols.ts';
import './hud.css';
import { draw, make, $, stutterSign } from '../dom.ts';
export { $, make, draw, button, stutterSign } from '../dom.ts';

const MOST_BALLS = 7, MOST_BULLETS = 16, MOST_WORDS = 14, MOST_CALLOUTS = 2;
const LOW = 25; // health from which the whole mouth turns red
const GOLD = '#ffdd1f', RED = '#ff2d3f', GREY = '#8b8179';
/** Stands on the shield until somebody has blocked for the first time: a mouse, and its right button is the one to press. */
const RIGHT_MOUSE = `<g class="hint"><g transform="translate(9 -84) rotate(10) scale(.88)" stroke="${INK}" stroke-width="9" stroke-linejoin="round"><path d="M0-62c24 0 36 15 36 37v28c0 22-12 37-36 37s-36-15-36-37v-28c0-22 12-37 36-37z" fill="#fff"/><path d="M0-62c24 0 36 15 36 37v9H0z" fill="${RED}"/><path d="M-36-16H0"/></g></g>`;

/** The shield that loads only after a landing, see `fried`: in two parts, and an arrow down to the ground. */
const BROKEN = `<g fill="#a99e94" stroke="${INK}" stroke-width="14" stroke-linejoin="round"><path d="M0-50-42-35v29c0 30 18 45 42 56l-9-27 14-17-16-16 13-18z" transform="translate(-15 2) rotate(-11)"/><path d="M0-50 42-35v29c0 30-18 45-42 56l-9-27 14-17-16-16 13-18z" transform="translate(15 2) rotate(11)"/></g>${[[INK, 24], ['#fff', 11]].map(([color, width]) => `<path d="M0-30V9M-16-6 0 11 16-6M-25 31H25" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}`;

/** The cards of a player as small scraps of paper with a picture. Each tier of a card has its own one, beside the others of its family. names: with the name below. */
export function miniCards({ cards }: Pick<Player, 'cards'>, names = false): HTMLElement[] {
  const families = [...new Set(cards.map((id) => CARDS[id].family))], place = (id: CardId): number => families.indexOf(CARDS[id].family) * TIERS.length + TIERS.indexOf(CARDS[id].tier);
  return [...new Set(cards)].sort((a, b) => place(a) - place(b)).map((id) => {
    const { family, tier } = CARDS[id], e = draw('span', `mini ${tier}`, picture(family)), n = cards.filter((c) => c === id).length, name = cardName(id), called = `${name}, ${t(tier)}`;
    e.title = called;
    if (n > 1) e.append(make('b', '', `x${n}`));
    if (names) e.append(make('small', '', name, make('span', 'hush', `, ${t(tier)}`))); else e.append(make('span', 'hush', called));
    return e;
  });
}

/** Long matches: the more different cards, the smaller they are. room: in pixels, most: the largest size. */
export const fitting = (cards: number, room: number, most: number): string => `${Math.min(most, Math.sqrt(room / Math.max(1, cards))).toFixed(0)}px`;

/** What the screen says in large letters. */
export interface Banner {
  word: string;
  /** Whose mouth it is. */
  who: 'me' | 'foe' | 'both';
  size: 'count' | 'go' | 'fight' | 'round';
  /** Lines below the mouth: arena, fun modifier. */
  lines?: string[];
  /** A golden line right below the mouth. */
  gold?: string;
}
const SIZES = { count: [300, 236, 220], go: [760, 236, 190], fight: [520, 180, 150], round: [700, 230, 195] } as const;
/** A tooth is worth 10 health. The second row lies on top of itself: gold up to 200, then blue, then purple up to 400. */
const TOOTH = 41, ROWS = [GOLD, '#8fd3ff', '#a77bff'];

export class Hud {
  /** For people who are sensitive to flashes and motion. The page's code for it is the class calm on the body. */
  calm = false;
  /** The third step, together with calm: as good as nothing flashes. */
  dim = false;
  private edgeAt = -1e4; // when the red edge began
  /** How wild the match is, from 0 to 1. */
  heat = 0;
  /** See Settings.hasBlocked. */
  hasBlocked = false;
  private last: Record<string, string> = {};
  private toastTimer = 0;
  private names: string[] = [];
  private me = 0;
  private faces: Face[] = []; // by the number of the player
  private heads: { id: number; box: HTMLElement; bar: HTMLElement | null; alive: boolean }[] = [];
  private stutters: number[] = []; // whose connection does
  private watched = -1;
  private hp = 0;

  /** Call when a new match is put on screen. names, bots: by the number of the player. */
  setup(m: Match, me: number, names: string[], bots: boolean[]): void {
    this.me = me;
    const duel = m.players.length === 2, { team } = m.players[me];
    this.names = names;
    this.faces = m.players.map((p) => ({ skin: skinOf(p.team === team), hat: duel ? null : p.id, bot: bots[p.id] }));
    $('feed').replaceChildren();
    // Nobody needs a list of two.
    this.heads = duel ? [] : m.players.filter((p) => p.id !== me).map(({ id, team: t }) => {
      const box = this.head(id), bar = t === team ? make('i') : null;
      if (bar) box.append(make('span', 'bar', '', bar));
      return { id, box, bar, alive: true };
    });
    $('us').replaceChildren(...this.heads.filter((h) => h.bar).map((h) => h.box));
    $('them').replaceChildren(...this.heads.filter((h) => !h.bar).map((h) => h.box));
    this.stutters = [];
    this.last = { banner: this.last.banner ?? '' }; // a word that is still there has to go later
    this.watched = -1;
  }

  skin(id: number): Face['skin'] { return this.faces[id].skin; }
  /** The drawn face of a player. */
  head(id: number, mood: Face['mood'] = 'ready'): HTMLElement {
    const f = this.faces[id], e = draw('div', 'who', headshot({ ...f, mood, skin: mood === 'out' ? OUT : f.skin, mouth: false, look: [f.skin === ME ? 0.5 : -0.5, 0] }, true));
    e.title = this.names[id];
    return e;
  }

  /** Whose connection stutters now. Who has no head at the top gets one for that time: oneself, and in a duel the other one. */
  setStutters(ids: number[]): void {
    if (ids.join() === this.stutters.join()) return;
    this.stutters = ids;
    for (const e of document.querySelectorAll('.heads .stutter, .heads .extra')) e.remove();
    this.heads = this.heads.filter((h) => !h.box.classList.contains('extra'));
    for (const id of ids) {
      let box = this.heads.find((h) => h.id === id)?.box;
      if (!box) { box = this.head(id); box.classList.add('extra'); $(this.skin(id) === ME ? 'us' : 'them').append(box); this.heads.push({ id, box, bar: null, alive: true }); }
      box.append(stutterSign());
    }
    $('players').hidden = true; // while the key is held, the next picture shows it again with the signs
  }

  /** Draws something again only when its key has changed. */
  private set(id: string, key: string, html: string): boolean {
    if (this.last[id] === key) return false;
    this.last[id] = key;
    $(id).innerHTML = html;
    return true;
  }

  /**
   * me: which player is sitting at this screen. Their side is always on the left.
   * watch: the player the camera follows, whose health is shown.
   */
  update(m: Match, me: number, watch: number, spread: number): void {
    const p = m.players[watch], other = watch !== me;
    this.showScore(m, me);
    for (const h of this.heads) {
      const { alive, hp, stats } = m.players[h.id];
      if (h.bar) h.bar.style.width = `${Math.ceil((100 * hp) / stats.maxHp)}%`;
      if (alive !== h.alive) { h.alive = alive; h.box.firstElementChild!.replaceWith(this.head(h.id, alive ? 'ready' : 'out').firstElementChild!); h.box.classList.toggle('down', !alive); }
    }
    $('hud').classList.toggle('watching', other || (m.players.length > 2 && !p.alive));
    if (this.last.watching !== String(other && watch)) {
      this.last.watching = String(other && watch);
      $('watching').replaceChildren(...(other ? [draw('span', '', symbol('see')), make('b', '', this.names[watch]), draw('span', '', symbol('mouse'))] : []));
      $('watching').title = other ? t('Click for the next teammate') : '';
    }
    this.showHealth(p);
    this.showShield(p);
    const gap = `${(7 + spread).toFixed(2)}px`; // finer than anybody can see, and written only when it changes: the browser lays out the page again each time
    if (this.last.gap !== gap) $('cross').style.setProperty('--gap', this.last.gap = gap);
    this.showAmmo(p);
  }

  // ---------- Score ----------
  /** One ball for each round. The next one fills up and opens an eye with the fights that are won in the running round. */
  showScore(m: Match, me: number): void {
    const team = m.players[me].team, { rounds, fights } = m.rules;
    // Smaller where it would reach the faces or the buttons at the sides.
    $('scores').classList.toggle('many', rounds > 5 || m.players.length > 2);
    // Too many rounds for one ball each, so the number to reach stands in the middle.
    this.set('goal', String(rounds), rounds > MOST_BALLS ? `${symbol('cup')}${rounds}` : '');
    [team, 1 - team].forEach((whose, side) => {
      const won = m.score[whose], part = m.fights[whose] / fights, dir = side ? -1 : 1, [skin] = side ? FOE : ME;
      if (this.last[`score${side}`] === `${won} ${part} ${rounds}`) return;
      const grown = this.last[`score${side}`] !== undefined && !this.last[`score${side}`].startsWith(`${won} `);
      const eye = (x: number): string => `<ellipse cx="${x + dir * 2}" cy="-2" rx="6" ry="8" fill="#fff"/><circle cx="${x + dir * 5}" r="3.2" fill="${INK}"/>`;
      const ball = (what: string, cls = ''): string => `<svg class="${cls}" viewBox="-26 -26 52 52">${what}</svg>`;
      const full = (cls = ''): string => ball(`<circle r="24" fill="${INK}"/><circle r="19" fill="${skin}"/>${eye(-7)}${eye(7)}`, cls);
      const next = part ? ball(`<circle r="24" fill="${INK}"/><clipPath id="part${side}"><rect x="-20" y="${19 - 38 * part}" width="40" height="40"/></clipPath><circle r="19" fill="${GREY}"/><circle r="19" fill="${skin}" clip-path="url(#part${side})"/>${eye(-7)}<path d="M2 0q6 5 11 0" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`)
        : ball(`<circle r="10" fill="#fff" stroke="${INK}" stroke-width="6"/>`, 'open');
      this.set(`score${side}`, `${won} ${part} ${rounds}`, rounds > MOST_BALLS ? `${full(grown ? 'new' : '')}<b>${won}</b>${won < rounds ? next : ''}`
        : Array.from({ length: rounds }, (_, i) => (i < won ? full(grown && i === won - 1 ? 'new' : '') : i === won ? next : ball(`<circle r="10" fill="#fff" stroke="${INK}" stroke-width="6"/>`, 'open'))).join(''));
      $('scores').setAttribute('aria-label', t('Rounds {own} to {other}, first to {all}', { own: m.score[team], other: m.score[1 - team], all: rounds }));
    });
  }
  /** Larger for a moment after a fight, and on the end screen. */
  largeScore(on: boolean): void { $('scores').classList.toggle('large', on); }

  // ---------- Health, shield, bullets ----------
  private showHealth({ id, hp, stats: { maxHp }, alive }: Player): void {
    const now = Math.ceil(hp), key = `${id} ${now} ${maxHp}`;
    if (this.last.teeth === key) return;
    const fresh = this.watched !== id || !this.last.teeth?.endsWith(` ${maxHp}`), was = fresh ? now : this.hp;
    this.last.teeth = key;
    this.watched = id;
    this.hp = now;
    const n = Math.min(10, Math.ceil(maxHp / 10)), two = maxHp > 100, w = n * TOOTH + 28, h = two ? 112 : 88, low = alive && now <= LOW && now < maxHp;
    const place = (k: number, up: boolean): { d: string; x: number } => {
      const x = 16 + k * TOOTH, long = up ? 58 : 34, y = up ? 6 : h - 34;
      return { x: x + (TOOTH - 5) / 2, d: up ? `M${x} ${y}h36v${long - 12}q0 12-12 12h-12q-12 0-12-12z` : `M${x} ${y + 34}h36v-22q0-12-12-12h-12q-12 0-12 12z` };
    };
    // One tooth of the second row has 10 health in each of its three layers, or more when somebody has over 400.
    const more = Math.max(10, (maxHp - 100) / 30), full = (health: number, from: number, all = 10): number => Math.max(0, Math.min(1, (health - from) / all));
    let teeth = '';
    for (let k = 0; k < n; k++) {
      const part = full(now, k * 10), x = 16 + k * TOOTH, tall = Math.max(13, 58 * part);
      if (part > 0) teeth += `<path d="M${x} 6h36v${tall - 12}q0 12-12 12h-12q-12 0-12-12z" fill="#fff"/>`;
      // The top layer of the second row is the last one that this tooth has reached.
      const layer = two ? [2, 1, 0].find((i) => full(now, 100 + (i * 10 + k) * more, more) > 0) : undefined;
      if (layer !== undefined) teeth += `<path d="${place(k, false).d}" fill="${ROWS[layer]}"/>`;
    }
    $('toothRow').innerHTML = teeth;
    if (fresh || this.last.jaw !== `${w} ${h}`) {
      this.last.jaw = `${w} ${h}`;
      $('teeth').setAttribute('width', String(w + 24));
      $('teeth').setAttribute('height', String(h + 24));
      $('teeth').setAttribute('viewBox', `-8 -8 ${w + 24} ${h + 24}`);
      $('jaw').setAttribute('d', `M0 0h${w}v${h - 48}q0 48-48 48H48q-48 0-48-48z`);
      $('lostTeeth').replaceChildren();
    }
    $('healthText').textContent = String(now);
    $('vitals').classList.toggle('low', low);
    // What is lost turns red and falls out.
    for (let k = 0; k < n; k++) {
      for (const up of [true, false]) {
        if ((up ? full(was, k * 10) <= 0 || full(now, k * 10) > 0 : !two || full(was, 100 + k * more, more) <= 0 || full(now, 100 + k * more, more) > 0) || $('lostTeeth').childElementCount > 20) continue;
        const e = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        e.setAttribute('d', place(k, up).d);
        e.style.setProperty('--turn', `${(k % 2 ? 1 : -1) * (10 + ((k * 7) % 20))}deg`);
        e.style.transformOrigin = `${place(k, up).x}px 40px`;
        e.addEventListener('animationend', () => e.remove());
        $('lostTeeth').append(e);
      }
    }
  }

  private showShield(p: Player): void {
    const { blockT, blockCd, stats } = p, state = blockT > 0 ? 'active' : blockCd <= 0 ? 'ready' : fried(p) ? 'fried' : 'charging', hint = state === 'ready' && !this.hasBlocked, d = 'M0-50 42-35v29c0 30-18 45-42 56-24-11-42-26-42-56v-29z';
    const rays = (width: number, color: string): string => Array.from({ length: 12 }, (_, i) => `<path d="M0-64v-16" transform="rotate(${i * 30})" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`).join('');
    const drawn = this.set('shield', state + hint, state === 'active' ? `${rays(20, INK)}${rays(10, GOLD)}<path d="${d}" fill="${GOLD}" stroke="${INK}" stroke-width="12" stroke-linejoin="round"/>`
      : state === 'ready' ? `<path d="${d}" fill="#fff" stroke="${INK}" stroke-width="14" stroke-linejoin="round"/>${hint ? RIGHT_MOUSE : ''}` : state === 'fried' ? BROKEN
        : `<clipPath id="shieldForm"><path d="${d}"/></clipPath><path d="${d}" fill="${INK}" stroke="${INK}" stroke-width="14" stroke-linejoin="round"/><g clip-path="url(#shieldForm)"><rect x="-50" y="52" width="100" height="104" fill="#a99e94"/></g><text y="24" font-size="70" text-anchor="middle" fill="#fff" stroke="${INK}" stroke-width="13" paint-order="stroke"></text>`);
    if (drawn) {
      $('shield').setAttribute('class', state);
      $('shield').ariaHidden = String(!hint);
      $('shield').ariaLabel = hint ? `${t('Right mouse, E')}: ${t('Block bullets and falls')}` : null;
    }
    if (state !== 'charging') return;
    // In steps, so that it is not drawn again for every picture.
    const step = Math.round(40 * (1 - blockCd / stats.blockCooldown)), seconds = String(Math.ceil(blockCd));
    if (this.last.charge === `${step} ${seconds}` && !drawn) return;
    this.last.charge = `${step} ${seconds}`;
    $('shield').querySelector('rect')!.setAttribute('y', String(52 - step * 2.6));
    $('shield').querySelector('text')!.textContent = seconds;
  }

  /** Vacuum Cleaner, below the arc: how many shots come before the next one, or a large purple one when it is next. */
  private vacuumSign(before: number): string {
    const sign = (scale: number, color: string): string => `<g transform="translate(${-16 * scale} ${-16 * scale}) scale(${scale})" color="${color}">${SYMBOLS.vacuum}</g>`;
    return `<g transform="translate(94 66)">${before ? `<circle r="17" fill="${INK}"/>${sign(0.75, '#fff')}<text x="21" y="10" font-size="28" fill="#fff" stroke="${INK}" stroke-width="8" paint-order="stroke">${before}</text>`
      : `<circle r="27" fill="#7a5cff" stroke="${INK}" stroke-width="6"/>${sign(1.15, '#fff')}`}</g>`;
  }

  /** An arc of dots to the right of the crosshair. The lowest one is the next bullet, its colour says what the coin will do. */
  private showAmmo(p: Player): void {
    const { stats: s, ammo: left } = p, coin = s.coin ? (p.fx.coin ? 'lucky' : 'unlucky') : '';
    const before = s.vacuum ? beforeVacuum(p) : '', sign = before === '' ? '' : this.vacuumSign(before), dots = `${left}/${s.ammo}${coin}${s.last} ${before}`;
    const at = (deg: number): string => `${(74 * Math.cos((deg * Math.PI) / 180)).toFixed(1)} ${(74 * Math.sin((deg * Math.PI) / 180)).toFixed(1)}`;
    if (p.reloadT > 0) {
      const arc = `M${at(42)}A74 74 0 0 0 ${at(-42)}`;
      const heart = pays(p) ? `<g transform="translate(84 -20) scale(1.25)" color="${RED}" stroke="${INK}" stroke-width="6" paint-order="stroke">${SYMBOLS.health}</g>` : ''; // the next shot costs health
      this.set('ammo', `reload${heart && 1} ${before}`, `<path d="${arc}" stroke="${INK}" stroke-width="20"/><path class="fill" pathLength="100" d="${arc}" stroke="#fff" stroke-width="9"/>${heart}${sign}`);
      $('ammo').querySelector<SVGElement>('.fill')!.style.strokeDasharray = `${Math.round(100 * (1 - p.reloadT / s.reload))} 200`;
      return;
    }
    if (this.last.ammo === dots) return;
    const many = s.ammo > MOST_BULLETS, n = many ? 1 : Math.max(s.ammo, left), step = Math.min(14, 150 / Math.max(1, n - 1)), size = Math.min(7.5, step * 0.62);
    const look = (i: number): [string, number] => (i >= left ? [INK, 1] : s.last && (i === 0 || s.ammo === 1) ? [GOLD, 1.25] : i === left - 1 && coin === 'lucky' ? [GOLD, 1.45] : i === left - 1 && coin ? [GREY, 1] : ['#fff', 1]);
    this.set('ammo', dots, Array.from({ length: n }, (_, k) => {
      const i = many ? left - 1 : k, [color, grow] = look(i), deg = (n - 1) * step * 0.5 - k * step, [x, y] = at(deg).split(' ');
      return `<circle cx="${x}" cy="${y}" r="${(many ? 9 : size) * grow}" fill="${color}" stroke="${INK}" stroke-width="4"/>`;
    }).join('') + (many ? `<text x="92" y="13" font-size="38" fill="#fff" stroke="${INK}" stroke-width="9" paint-order="stroke">${left}</text>` : '') + sign);
  }

  // ---------- Words on the screen ----------
  /** null: nothing to say. */
  banner(b: Banner | null): void {
    const key = b ? `${b.word} ${b.size} ${b.gold ?? ''} ${b.lines ?? ''}` : '';
    if ((this.last.banner ?? '') === key) return;
    this.last.banner = key;
    $('hud').classList.toggle('counting', b?.size === 'count');
    if (!b) { $('banner').replaceChildren(); return; }
    const [w, h, size] = SIZES[b.size], skin = b.who === 'me' ? ME : FOE;
    const box = draw('div', `say-${b.size}`, (b.size === 'round' ? bigEyes(b.who === 'both' ? '#b9aea4' : skin[1], b.who === 'both' ? 0 : -12, [0, b.who === 'foe' ? 0.5 : 0]) : '') +
      shout(b.word, w, h, size, b.gold ? GOLD : b.who === 'both' ? '#fff0d9' : skin[0], b.size !== 'count'));
    if (b.gold) box.append(make('strong', '', b.gold));
    box.append(...(b.lines ?? []).map((t) => make('p', '', t)));
    $('banner').replaceChildren(box);
  }

  /** Coloured paper, more of it the wilder the match is. */
  confetti(colors: string[]): void {
    if (this.calm || this.heat < 0.25) return;
    for (let i = 0; i < 30 + 70 * this.heat; i++) {
      const e = make('i'), x = Math.random() * 100, dx = (Math.random() - 0.5) * 30, turn = Math.random() * 1400 - 700;
      e.style.background = colors[i % colors.length];
      e.style.left = `${x}vw`;
      $('confetti').append(e);
      e.animate([{ transform: 'translateY(-8vh)' }, { transform: `translate(${dx}vw, 108vh) rotate(${turn}deg) rotateX(${turn * 2}deg)` }], { duration: 1600 + Math.random() * 1600, delay: Math.random() * 500, easing: 'cubic-bezier(.2,.4,.7,1)', fill: 'backwards' })
        .onfinish = () => e.remove();
    }
  }

  /** Who has knocked out whom. by: null when somebody fell or hit themselves. */
  knockOut(by: number | null, who: number): void {
    const name = (id: number): HTMLElement => make('b', `${this.skin(id) === ME ? 'me' : 'foe'}${id === this.me ? ' own' : ''}`, this.names[id]), feed = $('feed');
    const line = make('div', '', '', ...(by === null ? [] : [name(by)]), draw('span', '', symbol(by === null ? 'fall' : 'damage')), make('span', 'hush', t(by === null ? 'Out:' : 'knocks out')), name(who));
    feed.append(line);
    while (feed.children.length > 3) feed.firstElementChild!.remove();
    setTimeout(() => line.remove(), 4000);
  }

  /** All players with their cards, while the key is held. */
  showPlayers(m: Match, me: number, show: boolean): void {
    const box = $('players');
    if (box.hidden === !show) return;
    box.hidden = !show;
    if (!show) return;
    const duel = m.players.length === 2;
    box.replaceChildren(...[m.players[me].team, 1 - m.players[me].team].map((t, side) => {
      const list = make('div', side ? 'foe' : 'me');
      for (const p of m.players) {
        if (p.team !== t) continue;
        const head = this.head(p.id, p.alive ? 'ready' : 'out');
        if (this.stutters.includes(p.id)) head.append(stutterSign());
        list.append(make('section', '', '', head, make('b', p.id === me ? 'own' : '', this.names[p.id]), make('div', 'cards', '', ...miniCards(p, duel))));
      }
      return list;
    }));
    // Long matches: the more cards, the smaller they are, until all fit on the screen.
    for (let size = duel ? 104 : 62; size > 20; size *= 0.94) {
      box.style.setProperty('--size', `${size.toFixed(1)}px`);
      if (box.getBoundingClientRect().bottom < innerHeight * 0.98) break;
    }
  }

  /** A line in the upper part of the screen that goes away by itself: names of pairs, stages, great moments. */
  callout(title: string, small: string, color: string, large = false): void {
    const line = make('div', large ? 'large' : '', title);
    line.style.setProperty('--c', color);
    if (small) line.append(make('small', '', small));
    const box = $('callouts');
    box.append(line);
    while (box.children.length > MOST_CALLOUTS) box.firstElementChild!.remove();
    setTimeout(() => line.remove(), large ? 1400 : 2900);
  }

  /** Someone else took a legendary card, while you still choose. Afterwards the ticket itself is there. */
  legend(name: string, id: CardId, color: string): void {
    if (!document.querySelector('.ticket:enabled:not(.chosen, .lost)')) return; // a guest has chosen, but the host does not know yet
    const box = $('legend'), who = make('b', '', name);
    who.style.background = color;
    box.replaceChildren(draw('div', '', picture(CARDS[id].family)), make('strong', '', cardName(id)), who);
    box.classList.remove('on');
    void box.offsetWidth; // starts the animation again
    box.classList.add('on');
    box.onanimationend = () => this.legendOver(); // so that nothing can play it a second time
  }
  legendOver(): void { $('legend').classList.remove('on'); }

  /** A word in the air, like in a comic. at: from View.onScreen. */
  word(text: string, at: { x: number; y: number } | null, color: string): void {
    const box = $('words');
    if (!at || this.calm || box.children.length >= MOST_WORDS) return;
    const e = make('b', '', text);
    e.style.cssText = `left:${at.x.toFixed(0)}px;top:${at.y.toFixed(0)}px;--c:${color};--r:${(Math.random() * 30 - 15).toFixed(0)}deg`;
    box.append(e);
    setTimeout(() => e.remove(), 750);
  }

  hitMark(kill: boolean): void {
    $('cross').querySelector('u')!.animate([{ opacity: 1, scale: kill ? 1.9 : 1.2 }, { opacity: 0, scale: 0.9 }], { duration: kill ? 500 : 220 });
  }

  hurt(damage: number): void {
    if (this.dim) { // once for many hits: each one that begins anew would be a flash
      if (performance.now() - this.edgeAt < 1500) return;
      this.edgeAt = performance.now();
      $('vignette').animate([{ opacity: 0 }, { opacity: 0.2, offset: 0.3 }, { opacity: 0.2, offset: 0.7 }, { opacity: 0 }], { duration: 1500, easing: 'ease-in-out' });
    } else if (this.calm) $('vignette').animate([{ opacity: 0 }, { opacity: 0.35, offset: 0.4 }, { opacity: 0 }], { duration: 700, easing: 'ease-in-out' });
    else {
      $('vignette').animate([{ opacity: Math.min(1, 0.35 + damage / 60) }, { opacity: 0 }], { duration: 450, easing: 'ease-out' });
      $('shield').querySelector('.hint')?.animate([0, -16, 13, -8, 0].map((r) => ({ transform: `rotate(${r}deg)` })), 450);
    }
  }

  toast(text: string): void {
    const t = $('toast');
    t.textContent = text;
    t.classList.add('on');
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => { t.classList.remove('on'); }, Math.min(6000, Math.max(2000, text.length * 60))); // long ones take longer to read
  }
}
