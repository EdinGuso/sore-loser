import { CARDS, TIERS } from '../sim/cards.ts';
import type { CardId } from '../sim/cards.ts';
import type { GameEvent } from '../sim/match.ts';
import type { V3 } from '../sim/math.ts';
import { RANGE_CARDS } from '../sim/range.ts';
import type { RangePlay } from '../sim/range.ts';
import { $, draw, fitting, make } from './hud.ts';
import { cut, fillReceipts, onTicket, reachReceipts, read, unfold } from './pick.ts';
import { picture } from './pictures.ts';
import { symbol } from './symbols.ts';
import { whole } from './values.ts';
import './range.css';

/** Numbers on the screen at once. The oldest makes room. */
const MOST_NUMBERS = 40;
/** The next numbers of quick hits stand beside each other. In parts of the size of a number. */
const BESIDE = [[0, 0], [-1.3, -0.5], [1.3, -0.5], [0, -1], [-1.4, 0.55], [1.4, 0.55], [-1.2, -1.5], [1.2, -1.5]];

/** The shooting range on screen: damage, receipts, and the drawer with all cards. */
export class RangeScreen {
  play: RangePlay | null = null;
  private pointed: CardId | null = null;
  /** Whether it is an own card, which a click takes off. */
  private own = false;
  private hits = new Map<string, { text: string; burn: boolean; spot: { x: number; y: number }; n: number }>();
  private burnt = -1;
  /** When each player was last seen going down. */
  private outAt: number[] = [];
  private shown = 0;

  constructor() {
    $('shelf').append(...TIERS.map((tier) => {
      const block = make('div', tier);
      block.append(...RANGE_CARDS.filter((id) => CARDS[id].tier === tier).map((id) => this.card(id, () => this.change(() => this.play!.take(id)))));
      return block;
    }));
    reachReceipts($('range'));
    $('range').addEventListener('mousemove', ({ target }) => {
      const at = target as Element;
      unfold($('range'), at.closest('.receipt'));
      // The gaps between the cards change nothing, so that nothing flickers.
      const card = at.closest<HTMLElement>('[data-card]');
      if (card || !at.closest('#shelf, #rangeOwn')) this.point(card);
    });
    $('range').addEventListener('mouseleave', () => { unfold($('range'), null); this.point(null); });
    $('range').addEventListener('focusin', ({ target }) => this.point(target as HTMLElement));
  }

  get open(): boolean { return !!this.play && !$('shelf').hidden; }

  /** Call when a match is put on screen. null: it is not the range. */
  setup(play: RangePlay | null): void {
    this.play = play;
    $('range').hidden = !play;
    document.body.classList.toggle('range', !!play);
    $('hits').replaceChildren();
    this.hits.clear();
    this.toggle(false);
    if (play) this.showCards();
  }

  /** Opens or closes the drawer. */
  toggle(on: boolean): void {
    $('shelf').hidden = !on;
    $('range').classList.toggle('choosing', on);
    if (this.play) this.play.quiet = on;
    if (!on) { if ($('range').contains(document.activeElement)) (document.activeElement as HTMLElement).blur(); unfold($('range'), null); this.point(null); }
    if (this.play) this.showCards();
  }

  private card(id: CardId, onClick: () => void): HTMLElement {
    const b = draw('button', `mini ${CARDS[id].tier}`, picture(CARDS[id].family)) as HTMLButtonElement;
    b.type = 'button';
    b.dataset.card = id;
    b.onclick = onClick;
    return b;
  }

  private change(run: () => void): void { run(); this.showCards(); }

  /** The own cards, and in the drawer how many there are of each. */
  private showCards(): void {
    const { cards } = this.play!, own = $('rangeOwn'), focused = own.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.card : undefined;
    const count = (id: CardId): number => cards.filter((c) => c === id).length, badge = (id: CardId): HTMLElement[] => (count(id) > 1 ? [make('b', '', `x${count(id)}`)] : []);
    for (const b of $('shelf').querySelectorAll<HTMLElement>('[data-card]')) {
      const id = b.dataset.card as CardId, n = count(id), full = !this.play!.fits(id);
      b.querySelector('b')?.remove();
      if (n) b.append(make('b', '', `x${n}`));
      b.classList.toggle('full', full);
      b.ariaDisabled = String(full);
      b.ariaLabel = `${read(id)}. You have ${n}${full ? ', no more' : ''}`;
    }
    const kinds = [...new Set(cards)], clear = draw('button', 'round out', symbol('cross')) as HTMLButtonElement;
    clear.type = 'button';
    clear.ariaLabel = 'Take all off';
    clear.onclick = () => this.change(() => this.play!.drop());
    own.style.setProperty('--size', fitting(kinds.length, this.open ? 100_000 : 48_000, 62));
    own.replaceChildren(...kinds.map((id) => {
      const b = this.card(id, () => this.change(() => this.play!.drop(id)));
      b.append(...badge(id));
      b.ariaLabel = `Take off ${CARDS[id].name}, ${CARDS[id].tier}. You have ${count(id)}`;
      return b;
    }), ...(this.open && kinds.length ? [clear] : []));
    if (focused) (own.querySelector<HTMLElement>(`[data-card="${focused}"]`) ?? own.querySelector<HTMLElement>('button') ?? $('shelf').querySelector<HTMLElement>('button'))?.focus();
    if (this.own && !cards.includes(this.pointed!)) this.pointed = null; // the last one is off
    this.showPointed();
  }

  private point(card: HTMLElement | null): void {
    const id = card?.dataset.card as CardId ?? null, own = !!card?.closest('#rangeOwn');
    if (id === this.pointed && own === this.own) return;
    this.pointed = id;
    this.own = own;
    this.showPointed();
  }

  /** The card with its words above the drawer, and what one more of it would change. */
  private showPointed(): void {
    if (!this.play) return;
    const { pointed: id, play } = this, box = $('rangeLook');
    fillReceipts($('range'), play.match, play.me, id && !this.own && play.fits(id) ? id : undefined);
    for (const b of $('shelf').querySelectorAll<HTMLElement>('[data-card]')) b.classList.toggle('at', b.dataset.card === id);
    box.replaceChildren();
    const from = id && $('shelf').querySelector(`[data-card="${id}"]`);
    if (!from) return;
    const ticket = draw('div', `ticket on ${CARDS[id].tier}`, onTicket(id));
    box.append(ticket);
    // Above the own cards, as near to its place as the receipts allow.
    const { clientWidth: wide } = $('range'), ui = $('range').getBoundingClientRect().width / wide, r = from.getBoundingClientRect(), { offsetWidth: w, offsetHeight: h } = box, bottom = $('rangeOwn').getBoundingClientRect().top / ui - 22;
    box.style.left = `${Math.max(232, Math.min(wide - 232 - w, (r.left + r.width / 2) / ui - w / 2))}px`;
    box.style.top = `${bottom - h}px`;
    box.style.scale = String(Math.min(1, (bottom - 10) / h));
    cut(ticket, CARDS[id].tier, 12);
  }

  /** Goes to the nearest card or receipt in this direction. */
  go(key: string): boolean {
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[key];
    if (!way) return false;
    const all = [...$('range').querySelectorAll<HTMLElement>('#shelf button, #rangeOwn button, .receipt')], now = document.activeElement as HTMLElement;
    const middle = (e: HTMLElement): number[] => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    if (!all.includes(now)) { $('shelf').querySelector('button')!.focus(); return true; }
    const [x, y] = middle(now), far = (e: HTMLElement): number => {
      const [a, b] = middle(e), ahead = (a - x) * way[0] + (b - y) * way[1], aside = Math.abs((a - x) * way[1]) + Math.abs((b - y) * way[0]);
      return ahead > 2 && (way[1] || aside < 10) ? ahead + aside * 3 : Infinity;
    };
    const next = all.reduce((a, b) => (far(b) < far(a) ? b : a));
    if (far(next) < Infinity) next.focus();
    return true;
  }

  /** Strong builds knock a dummy out with every shot. Shown each time, nobody could see anything behind it. */
  hides(e: GameEvent): boolean {
    if (!this.play || e.type !== 'death') return false;
    const now = performance.now(), soon = now - (this.outAt[e.id] ?? -Infinity) < 600;
    if (!soon) this.outAt[e.id] = now;
    return soon;
  }

  /** Remembers a hit of the player until the next picture. at: where a place is on the screen. */
  show(e: GameEvent, at: (p: V3) => { x: number; y: number } | null): void {
    if (e.type === 'effect' && e.card === 'spicy') this.burnt = e.id; // the damage of the burn comes right after it
    if (e.type !== 'hit') return;
    const burn = this.burnt === e.id, { me } = this.play!, text = whole(e.damage), key = `${e.id} ${burn} ${text}`;
    this.burnt = -1;
    const spot = e.by === me && e.id !== me && at({ ...e.pos, y: e.pos.y + 1.1 });
    if (!spot) return;
    const same = this.hits.get(key);
    if (same) same.n++; else this.hits.set(key, { text, burn, spot, n: 1 });
  }

  /** Call once per picture. Many equal hits at once, as with Scatterbrain, are one number: 8 x9. */
  update(): void {
    if (!this.play) return;
    const text = whole(Math.round(this.play.perSecond)), sum = $('dps').querySelector('b')!, box = $('hits');
    if (sum.textContent !== text) sum.textContent = text;
    for (const { text, burn, spot, n } of this.hits.values()) for (let i = 0; i < (n > 3 ? 1 : n); i++) {
      const b = make('b', burn ? 'burn' : '', text), [x, y] = BESIDE[this.shown++ % BESIDE.length];
      if (n > 3) b.append(make('small', '', ` x${n}`));
      b.style.cssText = `left:${spot.x.toFixed(0)}px;top:${spot.y.toFixed(0)}px;--x:${x}em;--y:${y}em`;
      b.onanimationend = () => b.remove();
      box.append(b);
    }
    this.hits.clear();
    while (box.children.length > MOST_NUMBERS) box.firstElementChild!.remove();
  }
}
