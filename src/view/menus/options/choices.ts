import { FUN_IDS } from '../../../sim/rules.ts';
import type { Rules } from '../../../sim/rules.ts';
import { face, FOE, INK, ME } from '../../draw.ts';
import type { Skin } from '../../draw.ts';
import { who } from '../who.ts';

/* What the options show instead of words: one picture for each choice. */

const picture = (box: string, what: string): string => `<svg class="picture" viewBox="${box}" aria-hidden="true">${what}</svg>`;
const EVIL: Skin = ['#e0344f', '#8f1530'];
const BOTS = [
  `<g transform="rotate(-8)">${face({ skin: FOE, bot: true, mood: 'sleep', mouth: false })}<path d="M-26 46h52v18h-52z" fill="${INK}"/><path d="M14 64q14 26 0 34-15-8 0-34z" fill="#d8f3ff"/></g>`,
  face({ skin: FOE, bot: true, look: [0.2, 0] }),
  `${face({ skin: EVIL, bot: true, look: [0, 0.5] })}<path d="M-74-62 6-24M74-62-6-24" stroke="${EVIL[1]}" stroke-width="24"/><path d="M-60-88-92-132l46 22zM60-88l32-44-46 22z" fill="${INK}"/>`,
];
/** Cards in a hand, by how good they are. */
const [WHITE, BLUE, PURPLE, GOLD] = ['#fff', '#8fd3ff', '#8f5bff', '#ffdd1f'], FANS = [[WHITE, WHITE, WHITE], [WHITE, BLUE, PURPLE], [WHITE, BLUE, PURPLE, GOLD], [BLUE, PURPLE, PURPLE, GOLD], [PURPLE, PURPLE, GOLD, GOLD]];
const fan = (colors: string[]): string => colors.map((c, i) => `<g transform="rotate(${(i - (colors.length - 1) / 2) * 13} 0 40)"><rect x="-19" y="-66" width="38" height="66" fill="${c}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><circle cy="-42" r="9" fill="${INK}"/><path d="M-10-20h20M-7-11h14" stroke="${INK}" stroke-width="3.5"/></g>`).join('');
const card = (x: number): string => `<g transform="translate(${x} 56) rotate(8)"><path d="M-22-28h44v56h-44z" fill="${GOLD}" stroke="${INK}" stroke-width="7"/><circle cy="-6" r="9" fill="${INK}"/></g>`;
const head = (x: number, y: number, size: number, what: string): string => `<g transform="translate(${x} ${y}) scale(${size})">${what}</g>`;

/** The picture of the choice with this number, for the options that have some. on: whether it is chosen. */
export const PICTURES: { [K in keyof Rules]?: (i: number, on: boolean) => string } = {
  bots: (i) => picture('-122 -134 244 236', BOTS[i]),
  fun: (i, on) => who((['none', ...FUN_IDS, 'surprise'] as const)[i], on),
  quality: (i) => picture('-52 -76 104 92', fan(FANS[i])),
  cardsForAll: (i) => picture('-112 -100 224 184', i ? head(-62, 16, 0.54, face({ skin: ME, look: [0, 0.4] })) + head(62, 16, 0.54, face({ skin: FOE, look: [0, 0.4] })) + head(0, -8, 0.54, face({ skin: [GOLD, '#d9a400'], look: [0, 0.4] })) + card(0)
    : head(0, 0, 0.8, face({ skin: FOE, mood: 'sad', look: [0, 0.7] })) + card(56)),
};
