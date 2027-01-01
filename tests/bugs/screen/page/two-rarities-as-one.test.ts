// Bug (2027-01-01): with the same card in two rarities, Tab, the pick and the end screen showed the higher one twice.
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import type { CardId } from '../../../../src/sim/cards/cards.ts';
import { speak } from '../../../../src/words/words.ts';
import '../../../helpers/view.ts'; // Node cannot read the styles without it

/** As much of a page as a scrap of paper needs. */
class Paper { className = ''; title = ''; textContent = ''; innerHTML = ''; inside: Paper[] = []; append(...more: Paper[]): void { this.inside.push(...more); } }
Object.assign(globalThis, { document: { createElement: () => new Paper() } });
afterEach(() => speak('en'));
const file = '../../../../src/view/hud/hud.ts'; // as a value, or the type-check of the tests would want a page
const { miniCards } = await import(file) as { miniCards: (p: { cards: CardId[] }, names?: boolean) => Paper[] };
const heard = (e: Paper): string => e.textContent + e.inside.map(heard).join(' ');
const shown = (cards: CardId[], names = false): string[] => miniCards({ cards }, names).map((e) => `${e.className.replace('mini ', '')}: ${heard(e)}`);

test('each rarity of a card has its own scrap of paper with its own number', () => {
  assert.deepEqual(shown(['big.r', 'rapid', 'big']), ['common: Big Shot, common', 'rare: Big Shot, rare', 'common: Trigger Happy, common']);
  assert.deepEqual(shown(['big', 'big.r', 'big', 'big.e']), ['common: x2 Big Shot, common', 'rare: Big Shot, rare', 'epic: Big Shot, epic']);
});

test('the rarity is heard in both languages, also where the name stands below', () => {
  const names = (): string[] => miniCards({ cards: ['big', 'big.r'] }, true).map(heard);
  assert.deepEqual(names(), ['Big Shot, common', 'Big Shot, rare']);
  speak('tr');
  for (const list of [names(), shown(['big', 'big.r'])]) { assert.match(list[0], /, sıradan$/); assert.match(list[1], /, nadir$/); }
});
