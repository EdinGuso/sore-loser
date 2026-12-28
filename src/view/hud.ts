import { CARDS } from '../sim/cards.ts';
import type { Match, Player } from '../sim/match.ts';
import { CARD_VIEW, countCards } from './cards.ts';

export const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;

export class Hud {
  private last: Record<string, string> = {};
  private toastTimer = 0;

  private set(id: string, key: string, html: string): boolean {
    if (this.last[id] === key) return false;
    this.last[id] = key;
    $(id).innerHTML = html;
    return true;
  }

  /** me: which player is sitting at this screen. Their values are always shown on the left. */
  update(m: Match, me: 0 | 1, spread: number): void {
    const p = m.players[me], s = p.stats;
    this.set('score0', String(m.score[me]), String(m.score[me]));
    this.set('score1', String(m.score[1 - me]), String(m.score[1 - me]));
    this.set('target', String(m.target), `first to ${m.target}`);
    const f = p.hp / s.maxHp;
    $('healthFill').style.transform = $('healthLag').style.transform = `scaleX(${f})`;
    this.set('healthText', `${Math.ceil(p.hp)}/${s.maxHp}`, `${Math.ceil(p.hp)} / ${s.maxHp}`);
    const g = $('guard');
    g.style.setProperty('--p', `${100 * (1 - p.blockCd / s.blockCooldown)}%`);
    g.classList.toggle('ready', p.blockCd <= 0);
    $('cross').style.setProperty('--gap', `${5 + spread}px`);
    if (p.reloadT > 0) {
      if (this.last.ammo !== 'reload') this.set('ammo', 'reload', '<div class="bar"><div></div></div>');
      ($('ammo').querySelector('.bar div') as HTMLElement).style.width = `${100 * (1 - p.reloadT / s.reload)}%`;
    } else {
      this.set('ammo', `${p.ammo}/${s.ammo}`, Array.from({ length: s.ammo }, (_, i) => `<i class="${i < p.ammo ? '' : 'off'}"></i>`).join(''));
    }
    this.owned('cards0', p);
    this.owned('cards1', m.players[1 - me]);
  }

  private owned(id: string, p: Player): void {
    this.set(id, p.cards.join(), [...countCards(p.cards)].map(([c, n]) => `<span style="--c:${CARDS[c].color}">${CARDS[c].name}${n > 1 ? ` x${n}` : ''}</span>`).join(''));
  }

  banner(text: string, small = '', color = ''): void {
    if (!this.set('banner', text + small, text ? `<div>${text}${small ? `<small>${small}</small>` : ''}</div>` : '')) return;
    const d = $('banner').firstElementChild as HTMLElement | null;
    if (d) { d.className = 'pop'; d.style.color = color; }
  }

  showPick(m: Match, me: 0 | 1, foe: string, onPick: (i: number) => void): void {
    const mine = m.picker === me;
    $('pickTitle').textContent = mine ? 'Pick a card' : `${foe} picks a card`;
    $('pickHint').textContent = mine ? 'You lost the round, so you get an upgrade. Click one or press 1, 2 or 3.' : `${foe} lost the round and gets an upgrade.`;
    const box = $('offer');
    box.innerHTML = '';
    m.offer.forEach((id, i) => {
      const c = CARDS[id], b = document.createElement('button');
      b.className = 'card';
      b.type = 'button';
      b.disabled = !mine;
      b.style.setProperty('--c', c.color);
      b.style.animationDelay = `${i * 0.09}s`;
      b.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true">${CARD_VIEW[id].icon}</svg><strong>${c.name}</strong><em>${c.text}</em>` +
        c.good.map((t) => `<span class="good">${t}</span>`).join('') + c.bad.map((t) => `<span class="bad">${t}</span>`).join('') +
        (mine ? `<kbd>${i + 1}</kbd>` : '');
      b.onclick = () => onPick(i);
      box.append(b);
    });
    $('pick').hidden = false;
  }

  reveal(i: number): void {
    [...$('offer').children].forEach((c, k) => c.classList.add(k === i ? 'chosen' : 'lost'));
  }

  hitMark(kill: boolean): void {
    $('cross').querySelector('u')!.animate([{ opacity: 1, scale: kill ? 1.9 : 1.2 }, { opacity: 0, scale: 0.9 }], { duration: kill ? 500 : 220 });
  }

  hurt(damage: number): void {
    $('vignette').animate([{ opacity: Math.min(1, 0.35 + damage / 60) }, { opacity: 0 }], { duration: 450, easing: 'ease-out' });
  }

  toast(text: string): void {
    const t = $('toast');
    t.textContent = text;
    t.style.opacity = '1';
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => { t.style.opacity = '0'; }, 1600);
  }
}
