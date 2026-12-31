import { fitting, isPlain, language, t } from './words.ts';
import type { Plain } from './words.ts';

/** The texts of index.html, found once before anything else is on the page. */
const texts: { words: Plain; write: (text: string) => void }[] = [];
const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
while (walk.nextNode()) {
  const node = walk.currentNode, text = node instanceof Text ? node.data.trim() : '';
  if (isPlain(text)) texts.push({ words: text, write: (s) => { (node as Text).data = s; const mouth = node.parentElement!.closest<HTMLElement>('.mouth > span'); if (mouth) mouth.style.fontSize = `${fitting(text)}em`; } });
  if (!(node instanceof Element)) continue;
  for (const name of ['aria-label', 'title']) {
    const label = node.getAttribute(name) ?? '';
    if (isPlain(label)) texts.push({ words: label, write: (s) => node.setAttribute(name, s) });
  }
}

/** Writes them in the language that is on. */
export function writePage(): void {
  document.documentElement.lang = language(); // for screen readers, and because the large font joins f and i, but not in Turkish
  for (const { words, write } of texts) write(t(words));
  document.documentElement.classList.remove('untranslated');
}
