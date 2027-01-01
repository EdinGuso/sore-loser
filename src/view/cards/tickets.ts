// What the tickets of the cards are made of: their paper, their numbers, and the receipts beside them.
import { CARDS } from '../../sim/cards/cards.ts';
import type { CardId, Tier } from '../../sim/cards/cards.ts';
import type { Match } from '../../sim/match/match.ts';
import { cardName, cardText, t } from '../../words/words.ts';
import { chipHtml, chipsOf, PARTS } from './chips.ts';
import type { Chip } from './chips.ts';
import { INK, steady } from '../draw.ts';
import { draw, make } from '../hud/hud.ts';
import { picture } from './pictures.ts';
import { symbol } from '../symbols.ts';
import { inWords, valuesOf } from './values.ts';

/** The paper of each tier: length and depth of the teeth at its sides. */
const EDGE: Record<Tier, [number, number]> = { common: [0, 0], rare: [24, 6], epic: [26, 11], legendary: [54, 20] };

/** The paper behind a ticket, cut to the size of what is on it. */
export function cut(ticket: HTMLElement, tier: Tier, seed: number): void {
  const w = ticket.offsetWidth, h = ticket.offsetHeight, strip = ticket.querySelector<HTMLElement>('.strip'), r = steady(seed), [long, deep] = EDGE[tier];
  if (!h) return; // not on the screen now
  const side = (x: number, out: number): number[][] => {
    const n = long ? Math.round(h / long) : 1;
    return Array.from({ length: n + 1 }, (_, i) => [[x + (long ? 0 : (r() - 0.5) * 8), (h * i) / n], ...(long && i < n ? [[x + out * deep, (h * (i + 0.5)) / n]] : [])]).flat();
  };
  const tear: number[][] = [];
  for (let x = w - 12; x > 12; x -= 9 + r() * 15) tear.push([x, h + (r() - 0.5) * 13]);
  const d = `M${[...side(w, 1), ...tear, ...side(0, -1).reverse()].map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L')}z`, back = ticket.querySelector('.back')!;
  back.setAttribute('width', String(w));
  back.setAttribute('height', String(h));
  back.innerHTML = `<path class="shade" d="${d}" transform="translate(9 11)" fill="${INK}"/><path class="paper" d="${d}"/>` +
    (strip ? `<path class="holes" d="M22 ${strip.offsetTop}h${w - 40}"/>` : '');
}

/** The unit stands only once: 100 300%, or 2.8 5.8Mx. */
const bare = (now: string, then: string): string => { const [unit] = /^%|\D+$/.exec(then) ?? ['']; return now.startsWith(unit) || now.endsWith(unit) ? now.replace(unit, '') : now; };
/** Effects as symbols, and the same with words. A number stays in one line with its unit. The style decides which of them is seen. */
export const effects = (list: Chip[]): string => `<span class="chips">${list.map(chipHtml).join('')}</span><span class="rows">${list.map((c) => `${chipHtml(c)}<em>${c.words.replace(/(\d) (?=(s|sn|m)\b)/g, '$1&nbsp;')}</em>`).join('')}</span>`;
/** For screen readers. */
export const read = (id: CardId): string => `${cardName(id)}, ${t(CARDS[id].tier)}. ${chipsOf(CARDS[id]).map((c) => `${c.words} ${c.parts.map(([, n]) => n ?? '').join(' ')}`.trim()).join('. ')}`;
/** What is on the ticket of a card. key: the one that takes it, if any. */
export function onTicket(id: CardId, key = ''): string {
  const card = CARDS[id], name = cardName(id), chips = chipsOf(card), costs = chips.filter((c) => c.kind === 'bad'), gains = chips.filter((c) => c.kind !== 'bad');
  return `<svg class="back" aria-hidden="true"></svg><span class="body">${key && `<kbd>${key}</kbd>`}${picture(card.family)}<strong class="${name.length > 16 ? 'longer' : name.length > 12 ? 'long' : ''}">${name}</strong><q>${cardText(id)}</q>${effects(gains)}</span>` +
    (costs.length ? `<span class="strip">${effects(costs)}</span>` : '');
}
/** Writes on both receipts what a player has now, and what this card would change. Every value stays in its place, only its number becomes another. MAX stands where the old number was, but a change that is neither better nor worse shows both numbers. */
export function fillReceipts(box: HTMLElement, m: Match, me: number, card?: CardId): void {
  const all = valuesOf(m, me, card);
  box.querySelectorAll('.receipt').forEach((receipt, i) => {
    receipt.ariaLabel = t('{a} and {b}', { a: t(PARTS[i][0]), b: t(PARTS[i][1]) });
    receipt.replaceChildren(...PARTS[i].flatMap((part) => [make('strong', '', t(part)), ...all.filter((v) => v.part === part).map((v) => {
    const max = v.max && !(v.then && v.better === undefined);
    const e = draw('span', `value${v.then ? (v.up ? ' up' : ' down') : v.plain ? ' plain' : ''}${v.better === undefined ? '' : v.better ? ' good' : ' bad'}`, `${symbol(v.sign)}${v.then ? `${max ? '' : `<s>${bare(v.now, v.then)}</s>`}<b>${v.then}<i></i></b>` : `<b>${v.now}</b>`}${max ? `<em>${t('MAX')}</em>` : ''}<small>${v.words}</small>`);
    e.role = 'img';
    e.ariaLabel = inWords(v);
    return e;
  })]));
  });
}
/** Opens this receipt with the words of its values, and closes the other one. */
export function unfold(box: HTMLElement, receipt: Element | null): void { for (const e of box.querySelectorAll('.receipt')) e.classList.toggle('open', e === receipt); }
/** Width of a closed receipt, as in pick.css. */
const NUMBERS = 192;
/** The receipt whose numbers the mouse is at. Only they hold it open: the words lie over other cards, and a click there would be lost. */
export function receiptAt({ target, clientX }: MouseEvent): Element | null {
  const paper = (target as Element).closest<HTMLElement>('.receipt'), r = paper?.getBoundingClientRect();
  return paper && r && (paper.matches('.receipt + .receipt') ? r.right - clientX : clientX - r.left) <= (NUMBERS * r.width) / paper.offsetWidth ? paper : null;
}
/** The keyboard opens the receipts too. */
export function reachReceipts(box: HTMLElement): void {
  box.querySelectorAll<HTMLElement>('.receipt').forEach((e) => {
    e.tabIndex = 0;
    e.role = 'group';
    e.onfocus = () => { if (e.matches(':focus-visible')) unfold(box, e); };
    e.onblur = () => unfold(box, null);
  });
}
