import { CARDS, TIERS } from '../sim/cards.ts';
import type { CardId } from '../sim/cards.ts';
import type { Match, Player } from '../sim/match.ts';
import { oddsStep } from '../sim/offer.ts';
import { ICONS } from './icons.ts';
import { wornBy } from './looks.ts';
import './cards.css';

export const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
/** For names and other text that comes from people. It never becomes part of the page's code. */
export function make(tag: string, className = '', text = ''): HTMLElement {
  const e = document.createElement(tag);
  e.className = className;
  e.textContent = text;
  return e;
}
const MOST_DOTS = 7, MOST_BULLETS = 16, MOST_WORDS = 14;

export const cardList = (p: Player): string => [...wornBy(p.cards)].map(([c, { n }]) => `${CARDS[c].name}${n > 1 ? ` x${n}` : ''}`).join(', ');
const picture = (id: CardId): string => `<svg viewBox="0 0 64 64" aria-hidden="true">${ICONS[CARDS[id].family]}</svg>`;

export class Hud {
  /** For people who are sensitive to flashes and motion. The page's code for it is the class calm on the body. */
  calm = false;
  /** How wild the match is, from 0 to 1. The screens get bolder in steps. */
  private heat = 0;
  private last: Record<string, string> = {};
  private toastTimer = 0;
  private names: string[] = [];
  private mates: { id: number; row: HTMLElement; fill: HTMLElement; cards: HTMLElement; dressed: string }[] = [];

  /** Call when a new match is put on screen. names: by the number of the player. */
  setup(m: Match, me: number, names: string[]): void {
    this.names = names;
    const teams = m.players.length > 2, team = m.players[me].team;
    $('mates').replaceChildren();
    $('feed').replaceChildren();
    this.mates = m.players.filter((p) => teams && p.team === team && p.id !== me).map(({ id }) => {
      const row = make('div'), bar = make('i'), fill = make('b'), cards = make('small');
      bar.append(fill);
      row.append(make('span', '', names[id]), bar, cards);
      $('mates').append(row);
      return { id, row, fill, cards, dressed: '' };
    });
    this.last.watching = '';
    // Whoever is in a team sees the other team's cards only in the list of all players.
    $('cards1').hidden = teams;
    $('alive').hidden = !teams;
  }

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
    const p = m.players[watch], s = p.stats, team = m.players[me].team, { rounds, fights } = m.rules;
    [team, 1 - team].forEach((t, side) => {
      const won = m.score[t];
      this.set(`score${side}`, `${won}/${rounds}`, rounds > MOST_DOTS ? String(won) : this.dots(won, rounds));
      this.set(`fights${side}`, `${m.fights[t]}/${fights}`, fights > 1 ? this.dots(m.fights[t], fights) : '');
    });
    this.set('target', String(rounds), `first to ${rounds}`);
    const up = (t: number): number => m.players.filter((q) => q.alive && q.team === t).length;
    if (m.players.length > 2) this.set('alive', `${up(team)}:${up(1 - team)}`, `${up(team)} alive : ${up(1 - team)} alive`);
    for (const mate of this.mates) {
      const q = m.players[mate.id];
      mate.fill.style.transform = `scaleX(${q.hp / q.stats.maxHp})`;
      mate.row.classList.toggle('down', !q.alive);
      if (mate.dressed !== q.cards.join()) mate.cards.textContent = cardList(q);
      mate.dressed = q.cards.join();
    }
    const other = watch !== me;
    $('hud').classList.toggle('watching', other || (m.players.length > 2 && !p.alive));
    if (this.last.watching !== String(other && watch)) $('watching').textContent = other ? `Watching ${this.names[watch]} | click for next` : '';
    this.last.watching = String(other && watch);
    const f = p.hp / s.maxHp;
    $('healthFill').style.transform = $('healthLag').style.transform = `scaleX(${f})`;
    this.set('healthText', `${Math.ceil(p.hp)}/${s.maxHp}`, `${Math.ceil(p.hp)} / ${s.maxHp}`);
    const g = $('guard');
    g.style.setProperty('--p', `${100 * (1 - p.blockCd / s.blockCooldown)}%`);
    g.classList.toggle('ready', p.blockCd <= 0);
    $('cross').style.setProperty('--gap', `${5 + spread}px`);
    const left = p.ammo, coin = s.coin ? (p.fx.coin ? 'lucky' : 'unlucky') : '';
    if (p.reloadT > 0) {
      if (this.last.ammo !== 'reload') this.set('ammo', 'reload', '<div class="bar"><div></div></div>');
      ($('ammo').querySelector('.bar div') as HTMLElement).style.width = `${100 * (1 - p.reloadT / s.reload)}%`;
    } else if (s.cheque && !left) this.set('ammo', 'hearts', '<b class="hearts">&#9829; &#9829; &#9829;</b>');
    else {
      // The next bullet stands on the right. Its colour says what the coin will do, the first one is gold with Last Word.
      const mark = (i: number): string => (i >= left ? 'off' : i === 0 && s.last ? 'last' : i === left - 1 ? coin : '');
      this.set('ammo', `${left}/${s.ammo}${coin}${s.last}`, s.ammo > MOST_BULLETS ? `<i class="${mark(left - 1)}"></i><b>${left}</b>`
        : Array.from({ length: s.ammo }, (_, i) => `<i class="${mark(i)}"></i>`).join(''));
    }
    this.owned('cards0', m.players[me]);
    if (m.players.length === 2) this.owned('cards1', m.players[1 - me]);
  }

  private dots(n: number, of: number): string { return Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'on' : ''}${i === n - 1 ? ' new' : ''}"></i>`).join(''); }

  setHeat(heat: number): void {
    this.heat = heat;
    document.body.dataset.heat = String(heat < 0.25 ? 0 : heat < 0.6 ? 1 : heat < 1 ? 2 : 3);
  }

  /** Before a fight that can end the match: both teams' cards run along the edge. text: '' to take it away. */
  matchPoint(text: string, m: Match): void {
    const box = $('point');
    if (box.hidden === !text) return;
    box.hidden = !text;
    if (!text) return;
    const cards = make('div', 'run'), all = m.players.flatMap((p) => p.cards);
    // Twice the same row, so that it can run on without a gap.
    for (let i = 0; i < 2; i++) for (const id of all.slice(0, 40)) { const c = make('span', '', CARDS[id].name); c.style.setProperty('--c', CARDS[id].color); cards.append(c); }
    box.replaceChildren(make('strong', '', text), cards);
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

  /** The line "Tom > Bolt". by: null when somebody fell or hit themselves. */
  knockOut(by: [string, string] | null, who: [string, string]): void {
    const line = make('div'), part = ([name, color]: [string, string]): HTMLElement => { const e = make('b', '', name); e.style.color = color; return e; };
    if (by) line.append(part(by), ' > ', part(who)); else line.append(part(who), ' is out');
    const feed = $('feed');
    feed.append(line);
    while (feed.children.length > 4) feed.firstElementChild!.remove();
    setTimeout(() => line.remove(), 4000);
    if (this.heat >= 1 && !this.calm) $('scores').animate([{ translate: '-6px 0' }, { translate: '6px 2px' }, { translate: '-3px 0' }, { translate: '0 0' }], { duration: 260 });
  }

  /** All players with their cards, while the key is held. */
  showPlayers(m: Match, me: number, show: boolean): void {
    const box = $('players');
    if (box.hidden === !show) return;
    box.hidden = !show;
    if (!show) return;
    const sides = [m.players[me].team, 1 - m.players[me].team].map((t, side) => {
      const list = make('div', side ? 'bot' : 'you');
      for (const p of m.players) if (p.team === t) list.append(make('b', '', this.names[p.id]), make('span', '', cardList(p) || 'no cards'));
      return list;
    });
    box.replaceChildren(...sides);
  }

  private owned(id: string, p: Player): void {
    this.set(id, p.cards.join(), [...wornBy(p.cards)].map(([c, { n, tier }]) => `<span class="${TIERS[tier]}" style="--c:${CARDS[c].color}">${CARDS[c].name}${n > 1 ? ` x${n}` : ''}</span>`).join(''));
  }

  banner(text: string, small = '', color = ''): void {
    if (this.last.banner === text + small) return;
    this.last.banner = text + small;
    const d = make('div', 'pop'), words = make('span');
    d.style.color = color;
    // Letter by letter, so that they can move one after the other.
    words.append(...[...text].map((c, i) => { const e = make('i', '', c); e.style.setProperty('--i', String(i)); return e; }));
    d.append(words);
    if (small) d.append(make('small', '', small));
    $('banner').replaceChildren(...(text ? [d] : []));
  }

  /**
   * Everyone who lost picks at the same time. The others see who is still choosing, or in a duel the cards.
   * Returns the best tier on the table, 0 common to 3 legendary.
   */
  showPick(m: Match, me: number, onPick: (i: number) => void): number {
    const mine = m.picks.find((p) => p.id === me), only = m.picks.length === 1 ? m.picks[0] : null, shown = mine ?? only;
    const loser = only && !mine ? this.names[only.id] : 'The other team', team = m.players[(mine ?? m.picks[0]).id].team, behind = m.score[1 - team] - m.score[team];
    $('pickTitle').textContent = mine ? (m.opening ? `Pick starting card ${m.players[me].cards.length + 1} of ${m.rules.startCards}` : 'Pick a card') : `${loser} ${only ? 'picks a card' : 'picks cards'}`;
    const why = m.opening ? 'Everybody starts with an upgrade.' : m.rules.cardsForAll ? 'Everybody gets an upgrade.' : 'You lost the round, so you get an upgrade.';
    $('pickHint').textContent = mine ? `${why} Click one or press 1, 2 or 3.` : `${loser} lost the round and gets an upgrade.`;
    if (oddsStep(behind)) $('pickHint').append(make('b', '', `${mine ? 'You are' : only ? `${loser} is` : 'They are'} ${behind} rounds behind: better cards`));
    const box = $('offer'), best = Math.max(0, ...(shown?.offer ?? []).map((id) => TIERS.indexOf(CARDS[id].tier)));
    box.replaceChildren();
    $('pick').className = `overlay best-${TIERS[best]}`;
    shown?.offer.forEach((id, i) => {
      const c = CARDS[id], b = document.createElement('button');
      b.className = `card ${c.tier}`;
      b.type = 'button';
      b.disabled = !mine;
      b.style.setProperty('--c', c.color);
      b.style.setProperty('--i', String(i));
      b.innerHTML = `<small>${c.tier}</small>${picture(id)}<strong>${c.name}</strong><em>${c.text}</em>` +
        c.good.map((t) => `<span class="good">${t}</span>`).join('') + c.bad.map((t) => `<span class="bad">${t}</span>`).join('') +
        (mine ? `<kbd>${i + 1}</kbd>` : '');
      b.onclick = () => onPick(i);
      box.append(b);
    });
    this.last.others = '';
    $('pick').hidden = false;
    return best;
  }

  /** Keeps the pick screen up to date: the time left, and what everyone took. */
  updatePick(m: Match, me: number): void {
    const shown = m.picks.find((p) => p.id === me) ?? (m.picks.length === 1 ? m.picks[0] : null);
    if (shown && shown.chosen !== null) this.reveal(shown.chosen, shown.offer[shown.chosen] === 'box' ? shown.box : []);
    const left = Math.max(0, Math.ceil(m.rules.pickTime - m.phaseT));
    $('pickTime').textContent = m.rules.pickTime && m.phase === 'pick' ? `0:${String(left).padStart(2, '0')}` : '';
    const others = m.picks.filter((p) => p !== shown), key = others.map((p) => p.chosen).join();
    if (this.last.others === `${others.length} ${key}`) return;
    this.last.others = `${others.length} ${key}`;
    $('pickOthers').replaceChildren(...others.map((p) => {
      const line = make('div', '', `${this.names[p.id]}: `), card = p.chosen === null ? null : CARDS[p.offer[p.chosen]];
      const what = make('b', card?.tier ?? '', card ? `took ${card.name}${card.family === 'box' ? ` (${p.box.map((id) => CARDS[id].name).join(', ')})` : ''}` : 'choosing...');
      if (card) what.style.color = card.color;
      line.append(what);
      return line;
    }));
  }

  /** inside: what jumps out of a Mystery Box. */
  reveal(i: number, inside: CardId[] = []): void {
    [...$('offer').children].forEach((c, k) => { c.classList.toggle('chosen', k === i); c.classList.toggle('lost', k !== i); });
    const card = $('offer').children[i];
    if (!inside.length || !card || card.classList.contains('open')) return;
    card.classList.add('open');
    const box = make('div', 'inside');
    box.innerHTML = inside.map((id) => `<div style="--c:${CARDS[id].color}">${picture(id)}<strong>${CARDS[id].name}</strong></div>`).join('');
    card.append(box);
  }

  private box(id: string): HTMLElement {
    const e = $(id) ?? make('div');
    if (!e.id) { e.id = id; document.body.append(e); }
    return e;
  }

  /** A line in the upper part of the screen that goes away by itself: names of pairs, stages, great moments. */
  callout(title: string, small: string, color: string, large = false): void {
    const line = make('div', large ? 'large' : '', title);
    line.style.setProperty('--c', color);
    if (small) line.append(make('small', '', small));
    const box = this.box('callouts');
    box.append(line);
    while (box.children.length > 4) box.firstElementChild!.remove();
    setTimeout(() => line.remove(), large ? 1400 : 2900);
  }

  /** Someone took a legendary card. Everybody gets to know. */
  legend(name: string, id: CardId, color: string): void {
    const box = this.box('legend'), who = make('b', '', name);
    who.style.color = color;
    box.innerHTML = `${picture(id)}<strong></strong><span></span>`;
    box.style.setProperty('--c', CARDS[id].color);
    box.querySelector('strong')!.textContent = CARDS[id].name;
    box.querySelector('span')!.append(who, name === 'You' ? ' have it now' : ' has it now');
    box.classList.remove('on');
    void box.offsetWidth; // starts the animation again
    box.classList.add('on');
  }

  /** A word in the air, like in a comic. at: from View.onScreen. */
  word(text: string, at: { x: number; y: number } | null, color: string): void {
    const box = this.box('words');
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
    if (this.calm) $('vignette').animate([{ opacity: 0 }, { opacity: 0.35, offset: 0.4 }, { opacity: 0 }], { duration: 700, easing: 'ease-in-out' });
    else $('vignette').animate([{ opacity: Math.min(1, 0.35 + damage / 60) }, { opacity: 0 }], { duration: 450, easing: 'ease-out' });
  }

  toast(text: string): void {
    const t = $('toast');
    t.textContent = text;
    t.style.opacity = '1';
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => { t.style.opacity = '0'; }, 1600);
  }
}
