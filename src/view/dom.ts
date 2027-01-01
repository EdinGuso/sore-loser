// Small helpers for the page: find an element, make one, draw one, and buttons.
import { t } from '../words/words.ts';
import { symbol } from './symbols.ts';

export const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
/** For names and other text that comes from people. It never becomes part of the page's code. inside: what comes after the text. */
export function make(tag: string, className = '', text = '', ...inside: (Node | string)[]): HTMLElement {
  const e = document.createElement(tag);
  e.className = className;
  e.textContent = text;
  e.append(...inside);
  return e;
}
/** html: only from this program, never from outside. */
export function draw(tag: string, className: string, html: string, ...inside: (Node | string)[]): HTMLElement {
  const e = make(tag, className);
  e.innerHTML = html;
  e.append(...inside);
  return e;
}
/** html: as in draw. name: what a button without words is called. */
export function button(className: string, html: string, run: (() => void) | null, name = ''): HTMLButtonElement {
  const b = draw('button', className, html) as HTMLButtonElement;
  b.type = 'button';
  b.onclick = run;
  if (name) b.ariaLabel = name;
  return b;
}
/** The sign at whose connection stutters. */
export const stutterSign = (): HTMLElement => draw('span', 'stutter', symbol('stutter'), make('span', 'hush', t('Connection stutters')));
