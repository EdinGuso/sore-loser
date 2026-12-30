import { CARDS, TIERS } from '../sim/cards.ts';
import type { CardId, Tier } from '../sim/cards.ts';
import type { CardPick, Match } from '../sim/match.ts';
import { oddsStep } from '../sim/offer.ts';
import { chipHtml, chipsOf } from './chips.ts';
import type { Chip } from './chips.ts';
import { bigEyes, FOE, INK, ME, steady } from './draw.ts';
import { $, draw, make, miniCards } from './hud.ts';
import type { Hud } from './hud.ts';
import { lookAt } from './look.ts';
import { picture } from './pictures.ts';
import { symbol } from './symbols.ts';
import { inWords, PARTS, valuesOf } from './values.ts';
import './pick.css';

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

/** The unit stands only once: 100 300%. */
const bare = (now: string, then: string): string => { const [unit] = /( s| m|%)?$/.exec(then)!; return now.endsWith(unit) ? now.slice(0, now.length - unit.length) : now; };
/** Effects as symbols, and the same with words. A number stays in one line with its unit. The style decides which of them is seen. */
const effects = (list: Chip[]): string => `<span class="chips">${list.map(chipHtml).join('')}</span><span class="rows">${list.map((c) => `${chipHtml(c)}<em>${c.words.replace(/(\d) (?=[sm]\b)/g, '$1&nbsp;')}</em>`).join('')}</span>`;
/** For screen readers. */
export const read = (id: CardId): string => `${CARDS[id].name}, ${CARDS[id].tier}. ${chipsOf(CARDS[id]).map((c) => `${c.words} ${c.parts.map(([, n]) => n ?? '').join(' ')}`.trim()).join('. ')}`;
/** What is on the ticket of a card. key: the one that takes it, if any. */
export function onTicket(id: CardId, key = ''): string {
  const card = CARDS[id], chips = chipsOf(card), costs = chips.filter((c) => c.kind === 'bad'), gains = chips.filter((c) => c.kind !== 'bad');
  return `<svg class="back" aria-hidden="true"></svg><span class="body">${key && `<kbd>${key}</kbd>`}${picture(card.family)}<strong class="${card.name.length > 16 ? 'longer' : card.name.length > 12 ? 'long' : ''}">${card.name}</strong><q>${card.text}</q>${effects(gains)}</span>` +
    (costs.length ? `<span class="strip">${effects(costs)}</span>` : '');
}
/** Writes on both receipts what a player has now, and what this card would change. Every value stays in its place, only its number becomes another. MAX stands where the old number was. */
export function fillReceipts(box: HTMLElement, m: Match, me: number, card?: CardId): void {
  const all = valuesOf(m, me, card);
  box.querySelectorAll('.receipt').forEach((receipt, i) => receipt.replaceChildren(...PARTS[i].flatMap((part) => [make('strong', '', part), ...all.filter((v) => v.part === part).map((v) => {
    const e = draw('span', `value${v.better !== undefined ? (v.better ? ' up' : ' down') : v.then === undefined && v.plain ? ' plain' : ''}`, `${symbol(v.sign)}${v.then ? `${v.max ? '' : `<s>${bare(v.now, v.then)}</s>`}<b>${v.then}${v.better === undefined ? '' : '<i></i>'}</b>` : `<b>${v.now}</b>`}${v.max ? '<em>MAX</em>' : ''}<small>${v.words}</small>`);
    e.role = 'img';
    e.ariaLabel = inWords(v);
    return e;
  })])));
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
  box.querySelectorAll<HTMLElement>('.receipt').forEach((e, i) => {
    e.tabIndex = 0;
    e.role = 'group';
    e.ariaLabel = PARTS[i].join(' and ');
    e.onfocus = () => { if (e.matches(':focus-visible')) unfold(box, e); };
    e.onblur = () => unfold(box, null);
  });
}
/** What somebody has taken. What was in the box counts, not the box. */
const cardsOf = (p: CardPick): CardId[] => (p.chosen === null ? [] : p.offer[p.chosen] === 'box' ? p.box : [p.offer[p.chosen]]);
/** Kinds of own cards that fit below the tickets, large and small. */
const LARGE = 12, SMALL = 16;
/** Room below the board. The paper ends lower than its box: torn edge, shadow and tilt take up to 17 of it. */
const BELOW = 60;
/** Milliseconds until the mouth has swallowed the offer and shows who has taken what. */
const GULP = 600;
/** What those say who still think. */
const HMM = ['Hmm...', 'So hard...', 'One moment', 'Wait, wait', 'This one? No', 'Ooh...', 'Almost', 'Do not rush me'];

/** The mouth that spits out the tickets, and swallows those that nobody took. */
export class PickScreen {
  private hud: Hud;
  private names: string[] = [];
  private others = '';
  private taken = -1;
  private takenAt = 0;
  private board = new Map<number, string>(); // what each player on it has taken
  /** The match and the player whose values are on the receipts, while there is something to choose. */
  private own: { m: Match; me: number } | null = null;
  /** The own offered card that is open. */
  private open?: CardId;
  private match: Match | null = null;
  private team = 0;
  /** Whose head or card somebody points at, also while there is no card yet. */
  private looked = -1;
  /** Whether that happened with Tab and not with the mouse. */
  private keys = false;

  constructor(hud: Hud) {
    this.hud = hud;
    reachReceipts($('pickValues'));
    // The large card does not take the mouse, and gaps on the board change nothing. So it cannot flicker.
    $('pick').addEventListener('mousemove', (e) => {
      const at = e.target as Element, who = at.closest<HTMLElement>('.cell, #pickOthers > div');
      // Not with :hover: the mouse often lies where a receipt comes out, and then nobody has asked for it.
      unfold($('pickValues'), this.chosen ? null : receiptAt(e));
      if (who || !at.closest('#board')) this.lookAt(who ? Number(who.dataset.id) : -1);
    });
    $('pick').addEventListener('mouseleave', () => { unfold($('pickValues'), null); this.lookAt(-1); });
  }

  /** Whether the player here has just chosen. */
  get chosen(): boolean { return this.taken >= 0; }

  /**
   * Everyone who picks does so at the same time. The others, and whoever is done, see what was taken. In a duel they see the whole offer first.
   * Returns the best tier on the table, 0 common to 3 legendary.
   */
  show(m: Match, me: number, names: string[], onPick: (i: number) => void): number {
    const mine = m.picks.find((p) => p.id === me), shown = this.shown(m, me), first = mine ?? m.picks[0], { team } = m.players[first.id], own = team === m.players[me].team;
    const behind = m.score[1 - team] - m.score[team], best = Math.max(0, ...(shown?.offer ?? []).map((id) => TIERS.indexOf(CARDS[id].tier)));
    this.names = names;
    this.match = m;
    this.team = m.players[me].team;
    this.others = '';
    this.taken = -1;
    this.open = undefined;
    unfold($('pickValues'), null);
    this.lookAt(-1);
    this.board.clear();
    $('board').replaceChildren();
    $('pick').className = `screen ${own ? 'me' : 'foe'}${mine ? '' : ' watching'}`;
    $('pick').querySelector('.snout')!.innerHTML = bigEyes((own ? ME : FOE)[1], 15, [0, 0.9]);
    // What is special about this pick, as symbols at the side.
    const info: [string, string, string][] = [];
    if (!mine && m.picks.length === 1) info.push([symbol('cards'), names[first.id], 'picks a card']);
    // shortcut: a Mystery Box is two cards, so this is one too high when everybody has taken one. Until the match state has the number of the pick.
    if (mine && m.opening) info.push([symbol('cards'), `${Math.min(m.rules.startCards, ...m.players.map((p) => p.cards.length + 1))} / ${m.rules.startCards}`, 'Starting cards']);
    if (oddsStep(behind) && m.rules.quality) info.push([symbol('star'), 'better cards', `${behind} rounds behind: better cards`]);
    $('pickInfo').replaceChildren(...info.map(([sign, text, title]) => { const e = draw('span', '', sign); e.append(make('b', '', text), make('span', 'hush', title)); e.title = title; return e; }));
    $('rays').replaceChildren();
    this.own = mine ? { m, me } : null;
    this.showValues();
    this.showOwned();
    $('offer').replaceChildren(...(shown?.offer ?? []).map((id, i) => this.ticket(id, i, best, mine ? onPick : null)));
    $('pick').hidden = false;
    this.cutAll();
    return best;
  }

  private shown(m: Match, me: number): CardPick | null { return m.picks.find((p) => p.id === me) ?? (m.picks.length === 1 ? m.picks[0] : null); }

  private showValues(card?: CardId): void {
    $('pickValues').hidden = !this.own;
    if (this.own) fillReceipts($('pickValues'), this.own.m, this.own.me, card);
  }

  /** The own cards. When there are too many, the newest ones, and how many more there are. */
  private showOwned(): void {
    if (!this.own) return;
    const all = miniCards(this.own.m.players[this.own.me]), owned = $('pickValues').querySelector('.owned')!, rest = make('b', 'rest', `+${all.length - SMALL + 1}`);
    owned.classList.toggle('small', all.length > LARGE);
    owned.replaceChildren(...(all.length > SMALL ? [rest, ...all.slice(1 - SMALL)] : all));
    rest.title = all.slice(0, 1 - SMALL).map((e) => e.title).join(', ');
  }

  private ticket(id: CardId, i: number, best: number, onPick: ((i: number) => void) | null): HTMLElement {
    const card = CARDS[id], chips = chipsOf(card), b = make('button', `ticket ${card.tier}`) as HTMLButtonElement, top = TIERS.indexOf(card.tier);
    b.type = 'button';
    b.disabled = !onPick;
    b.classList.toggle('many', chips.length > 3);
    b.setAttribute('aria-label', `${read(id)}${this.own ? `. ${valuesOf(this.own.m, this.own.me, id).filter((v) => v.then).map(inWords).join('. ')}` : ''}`);
    // The best card comes last, and sticks in the mouth for a moment.
    b.style.setProperty('--wait', `${top === best && top > 1 ? 0.55 : i * 0.12}s`);
    b.style.setProperty('--tilt', `${[1.4, -1.6, 1.2][i % 3]}deg`);
    if (top === best && top > 1) b.classList.add('sticks');
    b.innerHTML = onTicket(id, onPick ? String(i + 1) : '');
    if (onPick) {
      // Somebody may still click from the fight, so the mouse waits a second. The keys also click, but with detail 0.
      b.onclick = (e) => { if (!e.detail || this.match!.phaseT > 1) onPick(i); };
      // Only a mouse that moves: it often lies where a ticket comes out.
      b.onmousemove = b.onfocus = () => this.point(b, id);
    }
    return b;
  }

  /** The whole ticket that somebody has taken. */
  private takenTicket(p: CardPick): HTMLElement {
    const id = p.offer[p.chosen!], ticket = this.ticket(id, p.id, -1, null);
    ticket.ariaLabel = cardsOf(p).map(read).join('. ');
    if (id === 'box') {
      ticket.classList.add('opened');
      ticket.querySelector('.body')!.append(draw('span', 'inside', p.box.map((c) => `<span class="part">${picture(CARDS[c].family)}<strong>${CARDS[c].name}</strong>${effects(chipsOf(CARDS[c]))}</span>`).join('')));
    }
    return ticket;
  }

  private lookAt(id: number, keys = false): void {
    if (id === this.looked) return;
    if (id >= 0) unfold($('pickValues'), null);
    this.looked = id;
    this.keys = keys;
    this.showLook();
  }

  /** The card of somebody else with its words: on the board in its place, only larger, and while choosing on a string below the head. */
  private showLook(): void {
    const pick = $('pick'), board = pick.classList.contains('done'), from = $(board ? 'board' : 'pickOthers').querySelector(`[data-id="${this.looked}"]`), p = this.match?.picks.find((x) => x.id === this.looked);
    const box = $('look'), on = from && p && p.chosen !== null && (!board || $('board').matches('.crowd'));
    for (const c of $('board').children) c.classList.toggle('looked', !!on && c === from);
    box.replaceChildren();
    // Beside the card of somebody else, the changes of an own one would look like its effect.
    this.showValues(on ? undefined : this.open);
    if (!on) return;
    const { clientWidth: wide, clientHeight: high } = pick, ui = pick.getBoundingClientRect().width / wide, ticket = this.takenTicket(p), plate = make('div', `plate${from.querySelector('.mine') ? ' mine' : ''}`);
    ticket.classList.add('on');
    plate.append(this.face(p.id), make('b', '', this.names[p.id]));
    box.className = `${board ? 'large' : 'hang'}${this.keys ? ' keys' : ''}${this.match!.players[p.id].team === this.team ? '' : ' foe'}`;
    box.append(...(board ? [] : [make('i', 'string')]), plate, ticket);
    // Always on the screen, and as near to its place as that allows.
    const r = from.getBoundingClientRect(), middle = (r.left + r.width / 2) / ui, { offsetWidth: w, offsetHeight: h } = box;
    const left = Math.max(34, Math.min(wide - w - 34, middle - w / 2)), top = board ? Math.max(6, Math.min(high - h - BELOW, r.top / ui)) : r.bottom / ui;
    box.style.left = `${left}px`;
    box.style.top = `${top}px`;
    box.style.setProperty('--at', `${middle - left}px`);
    box.style.scale = String(Math.min(1, (high - top - 24) / h));
    cut(ticket, CARDS[p.offer[p.chosen!]].tier, p.id * 7 + 12);
  }

  /** A head without the small box of the browser, which would show the name a second time. */
  private face(id: number): HTMLElement { const e = this.hud.head(id); e.title = ''; return e; }

  /** Tab does the same as the mouse. */
  private lookable(e: HTMLElement, p: CardPick): void {
    e.tabIndex = 0;
    e.role = 'img';
    e.ariaLabel = `${this.names[p.id]}: ${cardsOf(p).map(read).join('. ')}`;
    e.onfocus = () => { if (e.matches(':focus-visible')) this.lookAt(p.id, true); };
    e.onblur = () => { if (this.keys) this.lookAt(-1); };
  }

  /** Goes to the next card with the keyboard, and from the last one to the first: the own offer and what others have taken, or the board. */
  next(by: 1 | -1): void {
    const all = [...$('pick').querySelectorAll<HTMLElement>($('pick').classList.contains('done') ? '.cell[tabindex]' : '#offer > *, #pickOthers > [tabindex], .receipt')], at = all.indexOf(document.activeElement as HTMLElement);
    all.at(at < 0 ? Math.min(0, by) : (at + by) % all.length)?.focus();
  }

  /** The ticket comes out further and shows its words. */
  private point(ticket: HTMLElement, id: CardId): void {
    unfold($('pickValues'), null);
    if (this.taken >= 0 || ticket.classList.contains('on')) return;
    for (const t of $('offer').children) t.classList.toggle('on', t === ticket);
    this.open = id;
    this.showValues(id);
    this.cutAll();
    const r = ticket.getBoundingClientRect();
    lookAt(r.left + r.width / 2, r.bottom, 1);
  }

  /** Fits the paper and the light to the tickets. Also after the window has changed. */
  cutAll(): void {
    const all = [...$('offer').children] as HTMLElement[], shown = [...$('board').querySelectorAll<HTMLElement>('.ticket')];
    [...all, ...shown].forEach((t, i) => cut(t, TIERS.find((x) => t.classList.contains(x))!, i * 7 + 12));
    // The light behind legendary cards is a layer of its own, so that it never falls on another ticket.
    const lit = all.filter((t) => t.classList.contains('legendary')), rays = $('rays');
    if (rays.childElementCount !== lit.length) rays.replaceChildren(...lit.map(() => make('i')));
    lit.forEach((t, i) => { (rays.children[i] as HTMLElement).style.left = `${t.offsetLeft + t.offsetWidth / 2}px`; });
    // Everything on the board fits on the screen, whatever was taken.
    const board = $('board'), { clientWidth: wide, clientHeight: high } = $('pick');
    if (board.offsetWidth) board.style.scale = String(Math.min(1, (wide - 110) / board.offsetWidth, (high - board.offsetTop - BELOW) / board.offsetHeight));
  }

  /** Keeps the screen up to date: the time left, and what everyone took. */
  update(m: Match, me: number): void {
    const shown = this.shown(m, me);
    if (shown && shown.chosen !== null) this.reveal(shown.chosen);
    const done = !shown || (shown.chosen !== null && performance.now() - this.takenAt > GULP);
    $('pick').classList.toggle('done', done);
    if (done) this.showBoard(m, me);
    const left = Math.max(0, Math.ceil(m.rules.pickTime - m.phaseT)), timed = m.rules.pickTime > 0 && m.phase === 'pick';
    $('pickTime').textContent = timed ? String(left) : '';
    $('pick').classList.toggle('hurry', timed && left <= 5 && shown?.chosen === null);
    const others = m.picks.filter((p) => shown && p !== shown), key = `${others.length} ${others.map((p) => p.chosen).join()}`;
    if (this.others === key) return;
    this.others = key;
    const { looked, keys } = this, focused = $('pickOthers').contains(document.activeElement) && (document.activeElement as HTMLElement).dataset.id;
    $('pickOthers').className = others.length > 3 ? 'crowd' : '';
    $('pickOthers').replaceChildren(...others.map((p) => {
      const ids = cardsOf(p), box = make('div', ids.length > 1 ? 'two' : '');
      box.dataset.id = String(p.id);
      if (ids.length) this.lookable(box, p);
      box.append(this.face(p.id), make('b', '', this.names[p.id]));
      box.append(...(ids.length ? ids.map((id) => { const e = draw('span', `mini ${CARDS[id].tier}`, picture(CARDS[id].family)); e.append(make('small', '', CARDS[id].name)); return e; }) : [make('span', 'mini wait', '...')]));
      return box;
    }));
    if (done) return;
    if (focused) $('pickOthers').querySelector<HTMLElement>(`[data-id="${focused}"]`)?.focus();
    this.looked = looked; this.keys = keys; // the focus goes and comes back, but nobody has done anything
    this.showLook();
  }

  /** A bot can take the place of somebody in the middle of the pick. */
  rename(names: string[]): void {
    this.names = names;
    this.others = '';
    for (const c of $('board').querySelectorAll<HTMLElement>('.cell')) {
      const p = this.match!.picks.find(({ id }) => id === Number(c.dataset.id));
      c.querySelector('.name b')!.textContent = names[Number(c.dataset.id)];
      if (p && c.role) this.lookable(c, p);
    }
    if (this.looked >= 0) this.showLook();
  }

  /** The mouth swallows the offer, the taken card last. Can be called again and again. */
  reveal(i: number): void {
    if (this.taken === i) return;
    this.taken = i;
    this.takenAt = performance.now();
    unfold($('pickValues'), null);
    this.hud.legendOver();
    [...$('offer').children].forEach((c, k) => { c.classList.toggle('chosen', k === i); c.classList.toggle('lost', k !== i); });
    $('pick').querySelectorAll<SVGElement>('.snout .lid').forEach((lid, k) => { lid.style.rotate = `${k ? 10 : -10}deg`; });
  }

  /** Everybody who picks, with the whole ticket as soon as it is taken. Yours comes first, then your team. */
  private showBoard(m: Match, me: number): void {
    const { team } = m.players[me], rank = ({ id }: CardPick): number => (id === me ? 0 : m.players[id].team === team ? 1 : 2), box = $('board'), n = m.picks.length;
    const news = m.picks.filter((p) => this.board.get(p.id) !== String(p.chosen));
    if (!news.length) return;
    if (!this.board.size) {
      this.lookAt(-1);
      box.className = n > 4 ? 'crowd' : n > 2 ? `words n${n}` : 'few';
      $('pick').classList.toggle('crowded', n > 2);
      box.style.setProperty('--columns', String(n > 4 ? Math.ceil(n / 2) : n));
      box.append(...[...m.picks].sort((a, b) => rank(a) - rank(b)).map(({ id }, i) => {
        const cell = make('div', 'cell'), who = make('div', id === me ? 'name mine' : 'name');
        cell.dataset.id = String(id);
        cell.style.setProperty('--place', String(i));
        who.append(this.face(id), make('b', '', this.names[id]));
        cell.append(who);
        return cell;
      }));
    }
    for (const p of news) {
      this.board.set(p.id, String(p.chosen));
      const cell = box.querySelector<HTMLElement>(`[data-id="${p.id}"]`)!;
      cell.children[1]?.remove();
      if (p.chosen === null) { const wait = make('div', 'thinking', '?'); wait.append(make('em', '', HMM[(p.id + m.fight) % HMM.length])); cell.append(wait); continue; }
      const ticket = this.takenTicket(p);
      // Up to four have room for words. With more, only the one somebody points at.
      if (n > 4) this.lookable(cell, p); else ticket.classList.add('on');
      cell.append(ticket);
      if (p.id === this.looked) this.showLook();
    }
    this.cutAll();
  }
}
