import { cardById } from '../sim/cards.ts';
import type { Match, Player } from '../sim/match.ts';

export const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;

const ICONS: Record<string, string> = {
  big: '<circle cx="32" cy="32" r="21" fill="currentColor"/><circle cx="25" cy="25" r="6" fill="#fff8"/>',
  rapid: '<path d="M8 20h30M8 32h40M8 44h30" stroke="currentColor" stroke-width="7" stroke-linecap="round"/><circle cx="48" cy="20" r="5" fill="#fff"/><circle cx="57" cy="32" r="5" fill="#fff"/><circle cx="48" cy="44" r="5" fill="#fff"/>',
  buck: '<path d="M10 32 52 12M10 32h46M10 32l42 20" stroke="currentColor" stroke-width="4"/><circle cx="52" cy="12" r="7" fill="currentColor"/><circle cx="56" cy="32" r="7" fill="currentColor"/><circle cx="52" cy="52" r="7" fill="currentColor"/>',
  bounce: '<path d="M6 14 22 50 38 18 52 46" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/><circle cx="54" cy="48" r="7" fill="#fff"/><path d="M6 57h52" stroke="currentColor" stroke-width="4"/>',
  homing: '<circle cx="32" cy="32" r="20" fill="none" stroke="currentColor" stroke-width="5"/><path d="M32 4v16M32 44v16M4 32h16M44 32h16" stroke="currentColor" stroke-width="5"/><circle cx="32" cy="32" r="5" fill="#fff"/>',
  boom: '<path d="m32 3 7 16 17-7-7 17 13 7-16 6 5 17-15-9-9 13-4-17-17 3 9-14L3 25l17-3z" fill="currentColor"/><circle cx="32" cy="32" r="8" fill="#fff"/>',
  vampire: '<path d="M8 18h48c0 12-6 20-12 20l-5 18-7-16-7 16-5-18C14 38 8 30 8 18z" fill="currentColor"/>',
  tank: '<circle cx="32" cy="34" r="24" fill="currentColor"/><circle cx="24" cy="28" r="5" fill="#fff"/><circle cx="40" cy="28" r="5" fill="#fff"/><path d="M8 40h48" stroke="#0006" stroke-width="5"/>',
  reload: '<path d="M50 20A22 22 0 1 0 54 36" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/><path d="M56 8v18H38z" fill="currentColor"/>',
  guard: '<path d="M32 4 56 13v18c0 15-10 24-24 30C18 55 8 46 8 31V13z" fill="currentColor"/><path d="m21 31 8 9 15-18" fill="none" stroke="#fff" stroke-width="6"/>',
};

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
    const counts = new Map<string, number>();
    for (const c of p.cards) counts.set(c, (counts.get(c) ?? 0) + 1);
    this.set(id, p.cards.join(), [...counts].map(([c, n]) => `<span style="--c:${cardById(c).color}">${cardById(c).name}${n > 1 ? ` x${n}` : ''}</span>`).join(''));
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
      const c = cardById(id), b = document.createElement('button');
      b.className = 'card';
      b.type = 'button';
      b.disabled = !mine;
      b.style.setProperty('--c', c.color);
      b.style.animationDelay = `${i * 0.09}s`;
      b.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true">${ICONS[id]}</svg><strong>${c.name}</strong><em>${c.text}</em>` +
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
