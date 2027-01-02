import { $ } from '../hud/hud.ts';
import { fitting, t } from '../../words/words.ts';

/** The pop-up that asks before something ends for others, and a newcomer about the training. The page behind it cannot be used, and Escape means no. */
const box = $<HTMLDialogElement>('sure'), no = $('sureNo'), yes = $('sureYes');
/** training: what the first button says and does in place of NO. */
export function ask(question: string, answer: string, run: () => void, training?: { words: (string | Node)[]; run: () => void }): void {
  const word = no.firstElementChild as HTMLElement;
  $('sureText').textContent = question;
  yes.firstElementChild!.textContent = answer;
  yes.onclick = () => { stopAsking(); run(); };
  box.classList.toggle('training', !!training);
  word.replaceChildren(...(training?.words ?? [t('NO')]));
  word.style.fontSize = training ? '' : `${fitting('NO')}em`;
  no.onclick = () => { stopAsking(); training?.run(); };
  box.showModal();
}
/** False when nothing was asked. */
export function stopAsking(): boolean {
  const { open } = box;
  box.close();
  return open;
}
box.onkeydown = (e) => {
  if (e.repeat) e.preventDefault(); // a key held since the button that asked presses nothing
  // Otherwise the focus would go on to the buttons of the browser.
  if (e.code === 'Tab') { e.preventDefault(); (document.activeElement === no ? yes : no).focus(); }
};
