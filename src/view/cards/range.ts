import { CARDS, TIERS } from '../../sim/cards/cards.ts';
import type { CardId } from '../../sim/cards/cards.ts';
import type { Why } from '../../sim/cards/offer.ts';
import type { GameEvent } from '../../sim/match/match.ts';
import type { V3 } from '../../sim/math.ts';
import { RANGE_CARDS } from '../../sim/match/range.ts';
import type { RangePlay } from '../../sim/match/range.ts';
import { cardName, t } from '../../words/words.ts';
import type { Plain } from '../../words/words.ts';
import { whole } from './chips.ts';
import { $, button, draw, fitting, make } from '../hud/hud.ts';
import { cut, fillReceipts, onTicket, reachReceipts, read, receiptAt, unfold } from './pick.ts';
import { picture } from './pictures.ts';
import { TrainingScreen } from './training.ts';
import { symbol } from '../symbols.ts';
import { shared } from '../arenas/surfaces.ts';
import type { Hud } from '../hud/hud.ts';
import type { Sound } from '../../sound/audio.ts';
import './range.css';

/** Milliseconds. Hits on the same dummy that come so close together are one number, or nobody could read them. */
const TOGETHER = 150;
/** The next numbers stand beside each other, and none lower than the first, where the dummy is. In parts of the size of a number. */
const BESIDE = [[0, 0], [-1.6, -0.3], [1.6, -0.3], [0, -1.1], [-1.6, -1.4], [1.6, -1.4]];

/** Why a card is grey. */
const WHY: Record<Why, Plain> = { have: 'You have it already', room: 'One shot has no room for more', little: 'Its main effect would hardly grow', free: 'One downside is at its limit' };

/** The shooting range on screen: damage, receipts, and the drawer with all cards. */
export class RangeScreen {
  play: RangePlay | null = null;
  private pointed: CardId | null = null;
  /** Whether it is an own card, which a click takes off. */
  private own = false;
  /** The last number of each dummy, with and without burns. */
  private numbers = new Map<string, { box: HTMLElement; born: number; sum: number }>();
  private burnt = -1;
  /** When each player was last seen going down. */
  private outAt: number[] = [];
  private shown = 0;
  /** An own card that no match could have given with the others. */
  private odd: RangePlay['misfit'] = null;
  /** The cards on the screen. */
  private dealt = '';
  private signs: TrainingScreen;
  /** Somebody has done the last step of the training. */
  onDone = (): void => {};

  constructor(hud: Hud, sound: Sound) {
    this.signs = new TrainingScreen(hud, sound);
    $('shelf').append(...TIERS.map((tier) => make('div', tier, '', ...RANGE_CARDS.filter((id) => CARDS[id].tier === tier).map((id) => this.card(id, () => this.change(() => this.play!.take(id)))))));
    reachReceipts($('range'));
    $('range').addEventListener('mousemove', (e) => {
      const at = e.target as Element;
      unfold($('range'), receiptAt(e));
      // The gaps between the cards change nothing, so that nothing flickers.
      const card = at.closest<HTMLElement>('[data-card]');
      if (card || !at.closest('#shelf, #rangeOwn')) this.point(card);
    });
    $('range').addEventListener('mouseleave', () => { unfold($('range'), null); this.point(null); });
    $('range').addEventListener('focusin', ({ target }) => this.point(target as HTMLElement));
  }

  get open(): boolean { return !!this.play && !$('shelf').hidden; }
  /** While the training runs, the drawer stays closed. */
  get learning(): boolean { const training = this.play?.training; return !!training && !training.over; }

  /** Call when a match is put on screen. null: it is not the range. */
  setup(play: RangePlay | null): void {
    this.play = play;
    $('range').hidden = !play;
    document.body.classList.toggle('range', !!play);
    $('hits').replaceChildren();
    this.numbers.clear();
    this.signs.reset();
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
    const b = button(`mini ${CARDS[id].tier}`, picture(CARDS[id].family), onClick);
    b.dataset.card = id;
    return b;
  }

  private change(run: () => void): void { run(); this.showCards(); }

  /** The own cards, and in the drawer how many there are of each. */
  private showCards(): void {
    const { cards } = this.play!, own = $('rangeOwn'), focused = own.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.card : undefined;
    const count = (id: CardId): number => cards.filter((c) => c === id).length, badge = (id: CardId): HTMLElement[] => (count(id) > 1 ? [make('b', '', `x${count(id)}`)] : []);
    for (const b of $('shelf').querySelectorAll<HTMLElement>('[data-card]')) {
      const id = b.dataset.card as CardId, n = count(id), why = this.play!.whyNot(id);
      b.querySelector('b')?.remove();
      if (n) b.append(make('b', '', `x${n}`));
      b.classList.toggle('full', !!why);
      b.ariaDisabled = String(!!why);
      b.ariaLabel = [read(id), ...(why === 'have' ? [] : [t('You have {n}', { n })]), ...(why ? [t(WHY[why])] : [])].join('. ');
    }
    this.odd = this.play!.misfit;
    const warning = this.odd ? t('No match could give you these cards') : '';
    if ($('rangeOdd').textContent !== warning) $('rangeOdd').textContent = warning; // a screen reader says it once
    const kinds = [...new Set(cards)], clear = button('round out', symbol('cross'), () => this.change(() => this.play!.drop()), t('Take all off'));
    own.style.setProperty('--size', fitting(kinds.length, this.open ? 100_000 : 48_000, 62));
    own.replaceChildren(...kinds.map((id) => {
      const b = this.card(id, () => this.change(() => this.play!.drop(id)));
      b.append(...badge(id));
      b.classList.toggle('odd', id === this.odd?.id);
      b.ariaLabel = `${t('Take off {name}, {tier}', { name: cardName(id), tier: t(CARDS[id].tier) })}. ${t('You have {n}', { n: count(id) })}${id === this.odd?.id ? `. ${t(WHY[this.odd.why])}` : ''}`;
      return b;
    }), ...(this.open && kinds.length ? [clear] : []));
    if (focused) (own.querySelector<HTMLElement>(`[data-card="${focused}"]`) ?? own.querySelector<HTMLElement>('button') ?? $('shelf').querySelector<HTMLElement>('button'))?.focus();
    if (this.own && !cards.includes(this.pointed!)) this.pointed = null; // the last one is off
    this.dealt = cards.join();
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
    const { pointed: id, play } = this, box = $('rangeLook'), why = !id ? null : !this.own ? play.whyNot(id) : id === this.odd?.id ? this.odd.why : null;
    fillReceipts($('range'), play.match, play.me, id && !this.own && !why ? id : undefined);
    for (const b of $('shelf').querySelectorAll<HTMLElement>('[data-card]')) b.classList.toggle('at', b.dataset.card === id);
    box.replaceChildren();
    const from = id && $('shelf').querySelector(`[data-card="${id}"]`);
    if (!from) return;
    const ticket = draw('div', `ticket on ${CARDS[id].tier}`, onTicket(id));
    if (why) ticket.append(make('span', 'why', t(WHY[why])));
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

  /** Shows the damage of a hit. at: where a place is on the screen. */
  show(e: GameEvent, at: (p: V3) => { x: number; y: number } | null): void {
    if (e.type === 'effect' && e.card === 'spicy') this.burnt = e.id; // the damage of the burn comes right after it
    if (e.type !== 'hit') return;
    const burn = this.burnt === e.id, { me } = this.play!, now = performance.now(), key = `${e.id} ${burn}`, last = this.numbers.get(key);
    this.burnt = -1;
    if (e.by !== me || e.id === me) return;
    if (last && now - last.born < TOGETHER) { last.box.textContent = whole(last.sum += e.damage); return; }
    const spot = at({ ...e.pos, y: e.pos.y + 1.1 });
    if (!spot) return;
    const box = make('b', burn ? 'burn' : '', whole(e.damage)), [x, y] = BESIDE[this.shown++ % BESIDE.length];
    box.style.cssText = `left:${spot.x.toFixed(0)}px;top:${spot.y.toFixed(0)}px;--x:${x}em;--y:${y}em`;
    box.onanimationend = () => box.remove();
    $('hits').append(box);
    this.numbers.set(key, { box, born: now, sum: e.damage });
  }

  /** Call once per picture. */
  update(): void {
    shared.mat.value = Number(!!this.play?.match.onMat);
    const word = t(this.play?.training ? 'end' : 'training'), sign = $('rangeTrain').querySelector('b')!;
    if (sign.textContent !== word) sign.textContent = word;
    const text = this.play ? whole(Math.round(this.play.perSecond)) : '', box = $('dps').querySelector('b')!;
    if (box.textContent !== text) box.textContent = text;
    if (!this.play) return;
    if (this.play.cards.join() !== this.dealt) this.showCards(); // the training takes and gives some
    if (this.signs.update(this.play)) this.onDone();
    $('range').classList.toggle('learning', this.learning);
    $('range').classList.toggle('bare', this.learning && !this.play.cards.length);
  }

  /** Puts the arrow of the training at its goal. to: see View.pointer. */
  lead(to: (p: V3) => { x: number; y: number; turn: number }): void { if (this.play) this.signs.point(this.play, to); }
}
