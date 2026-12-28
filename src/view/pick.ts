import { CARDS, TIERS } from '../sim/cards.ts';
import type { CardId, Tier } from '../sim/cards.ts';
import type { CardPick, Match } from '../sim/match.ts';
import { oddsStep } from '../sim/offer.ts';
import { chipHtml, chipsOf } from './chips.ts';
import { bigEyes, FOE, INK, ME, steady } from './draw.ts';
import { $, draw, make, miniCards } from './hud.ts';
import type { Hud } from './hud.ts';
import { lookAt } from './look.ts';
import { picture } from './pictures.ts';
import { symbol } from './symbols.ts';
import { inWords, PARTS, valuesOf } from './values.ts';
import './pick.css';

/** The paper of each tier: length and depth of the teeth at its sides. */
const EDGE: Record<Tier, [number, number]> = { common: [0, 0], rare: [24, 6], epic: [26, 11], legendary: [54, 24] };

/** The paper behind a ticket, cut to the size of what is on it. */
function cut(ticket: HTMLElement, tier: Tier, seed: number): void {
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
/** Kinds of own cards that fit below the tickets, large and small. */
const LARGE = 12, SMALL = 16;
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

  constructor(hud: Hud) { this.hud = hud; }

  /**
   * Everyone who picks does so at the same time. The others, and whoever is done, see what was taken. In a duel they see the whole offer first.
   * Returns the best tier on the table, 0 common to 3 legendary.
   */
  show(m: Match, me: number, names: string[], onPick: (i: number) => void): number {
    const mine = m.picks.find((p) => p.id === me), shown = this.shown(m, me), first = mine ?? m.picks[0], { team } = m.players[first.id], own = team === m.players[me].team;
    const behind = m.score[1 - team] - m.score[team], best = Math.max(0, ...(shown?.offer ?? []).map((id) => TIERS.indexOf(CARDS[id].tier)));
    this.names = names;
    this.others = '';
    this.taken = -1;
    this.board.clear();
    $('board').replaceChildren();
    $('pick').className = `screen ${own ? 'me' : 'foe'}${mine ? '' : ' watching'}`;
    $('pick').querySelector('.snout')!.innerHTML = bigEyes((own ? ME : FOE)[1], 15, [0, 0.9]);
    // What is special about this pick, as symbols at the side.
    const info: [string, string, string][] = [];
    if (!mine && m.picks.length === 1) info.push([symbol('cards'), names[first.id], 'picks a card']);
    if (mine && m.opening) info.push([symbol('cards'), `${m.players[me].cards.length + 1} / ${m.rules.startCards}`, 'Starting cards']);
    if (oddsStep(behind)) info.push([symbol('star'), 'better cards', `${behind} rounds behind: better cards`]);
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

  /** What the player has now, and what this card would change. Every value stays in its place, only its number becomes another. MAX stands where the old number was. */
  private showValues(card?: CardId): void {
    $('pickValues').hidden = !this.own;
    if (!this.own) return;
    const all = valuesOf(this.own.m, this.own.me, card);
    $('pickValues').querySelectorAll('.receipt').forEach((receipt, i) => receipt.replaceChildren(...PARTS[i].flatMap((part) => [make('strong', '', part), ...all.filter((v) => v.part === part).map((v) => {
      const e = draw('span', `value${v.then ? (v.better ? ' up' : ' down') : v.plain ? ' plain' : ''}`, `${symbol(v.sign)}${v.then ? `${v.max ? '' : `<s>${bare(v.now, v.then)}</s>`}<b>${v.then}<i></i></b>` : `<b>${v.now}</b>`}${v.max ? '<em>MAX</em>' : ''}`);
      e.role = 'img';
      e.ariaLabel = e.title = inWords(v);
      return e;
    })])));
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
    const costs = chips.filter((c) => c.kind === 'bad'), gains = chips.filter((c) => c.kind !== 'bad');
    const side = (list: typeof chips): string => `<span class="chips">${list.map(chipHtml).join('')}</span><span class="rows">${list.map((c) => `${chipHtml(c)}<em>${c.words}</em>`).join('')}</span>`;
    b.type = 'button';
    b.disabled = !onPick;
    b.classList.toggle('many', chips.length > 3);
    b.setAttribute('aria-label', `${card.name}, ${card.tier}. ${chips.map((c) => `${c.words} ${c.parts.map(([, n]) => n ?? '').join(' ')}`.trim()).join('. ')}${this.own ? `. ${valuesOf(this.own.m, this.own.me, id).filter((v) => v.then).map(inWords).join('. ')}` : ''}`);
    // The best card comes last, and sticks in the mouth for a moment.
    b.style.setProperty('--wait', `${top === best && top > 1 ? 0.55 : i * 0.12}s`);
    b.style.setProperty('--tilt', `${[1.4, -1.6, 1.2][i % 3]}deg`);
    if (top === best && top > 1) b.classList.add('sticks');
    b.innerHTML = `<svg class="back" aria-hidden="true"></svg><span class="body">${onPick ? `<kbd>${i + 1}</kbd>` : ''}${picture(card.family)}<strong class="${card.name.length > 16 ? 'longer' : card.name.length > 12 ? 'long' : ''}">${card.name}</strong><q>${card.text}</q>${side(gains)}</span>` +
      (costs.length ? `<span class="strip">${side(costs)}</span>` : '');
    if (onPick) {
      b.onclick = () => onPick(i);
      // Only a mouse that moves: it often lies where a ticket comes out.
      b.onmousemove = b.onfocus = () => this.point(b, id);
    }
    return b;
  }

  /** Goes to the next ticket with the keyboard, and from the last one to the first. */
  next(by: 1 | -1): void {
    const all = [...$('offer').children] as HTMLElement[], at = all.indexOf(document.activeElement as HTMLElement);
    all.at(at < 0 ? Math.min(0, by) : (at + by) % all.length)?.focus();
  }

  /** The ticket comes out further and shows its words. */
  private point(ticket: HTMLElement, id: CardId): void {
    if (this.taken >= 0 || ticket.classList.contains('on')) return;
    for (const t of $('offer').children) t.classList.toggle('on', t === ticket);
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
    if (board.offsetWidth) board.style.scale = String(Math.min(1, (wide - 110) / board.offsetWidth, (high - board.offsetTop - 26) / board.offsetHeight));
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
    $('pickOthers').className = others.length > 3 ? 'crowd' : '';
    $('pickOthers').replaceChildren(...others.map((p) => {
      const box = make('div'), ids = p.chosen === null ? [] : p.offer[p.chosen] === 'box' ? p.box : [p.offer[p.chosen]];
      box.append(this.hud.head(p.id), make('b', '', this.names[p.id]));
      box.append(...(ids.length ? ids.map((id) => { const e = draw('span', `mini ${CARDS[id].tier}`, picture(CARDS[id].family)); e.append(make('small', '', CARDS[id].name)); return e; }) : [make('span', 'mini wait', '...')]));
      return box;
    }));
  }

  /** A bot can take the place of somebody in the middle of the pick. */
  rename(names: string[]): void {
    this.names = names;
    this.others = '';
    for (const c of $('board').querySelectorAll<HTMLElement>('.cell')) c.querySelector('.name b')!.textContent = names[Number(c.dataset.id)];
  }

  /** The mouth swallows the offer, the taken card last. Can be called again and again. */
  reveal(i: number): void {
    if (this.taken === i) return;
    this.taken = i;
    this.takenAt = performance.now();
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
      box.className = n > 4 ? 'crowd' : n < 3 ? 'few' : '';
      $('pick').classList.toggle('crowded', n > 4);
      box.style.setProperty('--columns', String(n > 4 ? Math.ceil(n / 2) : n));
      box.append(...[...m.picks].sort((a, b) => rank(a) - rank(b)).map(({ id }) => {
        const cell = make('div', 'cell'), who = make('div', id === me ? 'name mine' : 'name');
        cell.dataset.id = String(id);
        who.append(this.hud.head(id), make('b', '', this.names[id]));
        cell.append(who);
        return cell;
      }));
    }
    for (const p of news) {
      this.board.set(p.id, String(p.chosen));
      const cell = box.querySelector(`[data-id="${p.id}"]`)!;
      cell.children[1]?.remove();
      if (p.chosen === null) { const wait = make('div', 'thinking', '?'); wait.append(make('em', '', HMM[(p.id + m.fight) % HMM.length])); cell.append(wait); continue; }
      const id = p.offer[p.chosen], ticket = this.ticket(id, p.id, -1, null);
      if (n < 3) ticket.classList.add('on');
      // What was in the box counts, not the box.
      if (id === 'box') {
        ticket.classList.add('opened');
        ticket.querySelector('.chips, .rows')!.parentElement!.append(draw('span', 'inside', p.box.map((c) => `<span class="part">${picture(CARDS[c].family)}<strong>${CARDS[c].name}</strong><span class="chips">${chipsOf(CARDS[c]).map(chipHtml).join('')}</span></span>`).join('')));
        ticket.ariaLabel = `Mystery Box: ${p.box.map((c) => `${CARDS[c].name}. ${chipsOf(CARDS[c]).map((x) => `${x.words} ${x.parts.map(([, v]) => v ?? '').join(' ')}`).join('. ')}`).join('. ')}`;
      }
      cell.append(ticket);
    }
    this.cutAll();
  }
}
