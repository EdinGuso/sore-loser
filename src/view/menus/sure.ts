import { $ } from '../hud/hud.ts';

/** The pop-up that asks before something ends for others. The page behind it cannot be used, and Escape means no. */
const box = $<HTMLDialogElement>('sure'), no = $('sureNo'), yes = $('sureYes');
export function ask(question: string, answer: string, run: () => void): void {
  $('sureText').textContent = question;
  yes.firstElementChild!.textContent = answer;
  yes.onclick = () => { stopAsking(); run(); };
  box.showModal();
}
/** False when nothing was asked. */
export function stopAsking(): boolean {
  const { open } = box;
  box.close();
  return open;
}
no.onclick = stopAsking;
// Otherwise the focus would go on to the buttons of the browser.
box.onkeydown = (e) => { if (e.code === 'Tab') { e.preventDefault(); (document.activeElement === no ? yes : no).focus(); } };
