import { $ } from './hud.ts';

/** Lets all large eyes of the open screen look at this place, in pixels. far: how much they follow, from 0 to 1. */
export function lookAt(x: number, y: number, far: number): void {
  for (const e of document.querySelectorAll<SVGElement>('.screen:not([hidden]) .eyes')) {
    const { left, top, width, height } = e.getBoundingClientRect(), dx = x - left - width / 2, dy = y - top - height * 0.6;
    const pull = far / Math.max(Math.hypot(dx, dy), width);
    e.style.setProperty('--x', (dx * pull).toFixed(2));
    e.style.setProperty('--y', (dy * pull).toFixed(2));
  }
}

/** The eyes follow the mouse, and whatever the keyboard has reached. on: not during a fight, where nobody would see it. */
export function startLooking(on: () => boolean): void {
  const far = (): number => (document.body.classList.contains('calm') ? 0.4 : 1);
  let next: { x: number; y: number } | null = null;
  addEventListener('mousemove', (e) => {
    if (!on()) return;
    if (!next) requestAnimationFrame(() => { if (next) lookAt(next.x, next.y, far()); next = null; });
    next = { x: e.clientX, y: e.clientY };
  });
  addEventListener('focusin', (e) => {
    if (!on() || !(e.target instanceof Element) || !e.target.matches(':focus-visible')) return;
    const r = e.target.getBoundingClientRect();
    lookAt(r.left + r.width / 2, r.top + r.height / 2, far());
  });
}

/** Opens or closes one of the dark panels, for example the settings. button: what has opened it, which gets the focus back. */
let opener: HTMLElement | null = null;
export const openPanel = (): string | null => ['settings', 'controls'].find((id) => !$(id).hidden && !(id === 'settings' && document.body.dataset.mode === 'paused')) ?? null;
export function togglePanel(id: string | null, button: HTMLElement | null = null): void {
  const was = openPanel();
  if (was) { $(was).hidden = true; opener?.setAttribute('aria-expanded', 'false'); }
  if (was === id || !id) { if (was) opener?.focus(); opener = null; return; }
  opener = button;
  button?.setAttribute('aria-expanded', 'true');
  $(id).hidden = false;
  $(id).querySelector<HTMLElement>('input, button')?.focus();
}
