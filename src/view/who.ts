import type { FunId } from '../sim/rules.ts';
import { face, INK, ME } from './draw.ts';
import type { Skin } from './draw.ts';

/* The creatures that stand for a mode or a fun modifier. All are the same ball with radius 100, and each wears its own things. */

const FLAMES = '<path d="M-78-62q-22-50 10-84 0 24 20 30-6-40 34-66-4 32 20 48 2-24 26-38-6 30 18 44 6-14 22-18-8 34 0 84-74-46-150 0z" fill="#ffdd1f"/><path d="M-52-74q-10-26 8-44 4 18 18 20 0-26 24-42 0 28 18 34 8-10 18-14-4 24 2 46-44-22-88 0z" fill="#ff8a2b"/>';
const PINK: Skin = ['#ff62c0', '#c01f83'], GREEN: Skin = ['#5fe07c', '#249a48'];

/** under: behind the ball, on: on the skin below the eyes, over: in front of the face. */
export interface Look { skin: Skin; under?: string; on?: string; over?: string; look?: readonly [number, number]; turn?: string; /** Asleep it takes off what is in front of the face. */ bare?: boolean; /** It has its own mouth. */ mouth?: boolean }
export const LOOKS = {
  Classic: { skin: ME },
  Quick: { skin: ['#ffdd1f', '#cf9f00'], over: '<path d="M-96-34Q0-84 96-34v24Q0-58-96-10z" fill="#e0344f"/><path d="M-96-24Q0-72 96-24" fill="none" stroke="#fff" stroke-width="7"/><path d="M-92-26q-46-26-58-2 24 6 32 14-26-2-30 20 38 0 62-12z" fill="#e0344f"/>', look: [0.9, 0] },
  Sniper: { skin: GREEN, over: `<circle cx="38" cy="-8" r="42" fill="none" stroke="${INK}" stroke-width="13"/><path d="M38-62v26M38 20v26M-16-8h26M66-8h26" stroke="${INK}" stroke-width="9"/>`, look: [0, 0.1] },
  Hockey: { skin: ['#aef3ff', '#4fafc9'], over: `<path d="M-101-30Q-104-122 0-126 104-122 101-30q-24-32-101-32t-101 32z" fill="#e0344f"/><path d="M-20-125q20-3 40 0l6 64q-26-3-52 0z" fill="#fff"/><path d="M-100-34q30-28 100-28t100 28l-2 16Q70-44 0-44t-98 26z" fill="#a51f36"/><path d="M-8 40h17v18q-9 5-17 0z" fill="${INK}"/><path d="M52 40l30 14M60 58l16-22" stroke="#fff" stroke-width="13" stroke-linecap="round"/>` },
  Chaos: { skin: PINK, under: FLAMES, over: '<path d="M-14 72q14 40 30 0z" fill="#ff4a4a"/>', bare: true },
  /** Own rules. */
  own: { skin: ['#a77bff', '#6a3fd0'] },
  none: { skin: ME },
  moon: { skin: ['#dcd6f5', '#a297cf'], under: '<path d="M-128-96l6 15 15 6-15 6-6 15-6-15-15-6 15-6zM118-128l5 12 12 5-12 5-5 12-5-12-12-5 12-5z" fill="#ffdd1f"/>', on: '<circle cx="-52" cy="-62" r="20" fill="#c0b7e4"/><circle cx="66" cy="42" r="17" fill="#c0b7e4"/><circle cx="-62" cy="46" r="12" fill="#c0b7e4"/><circle cx="24" cy="-80" r="10" fill="#c0b7e4"/>' },
  ice: { skin: ['#74d6ff', '#2b97cf'], over: '<path d="M-92-58Q-60-112 0-112T92-58q4 26-8 34-12-8-12-30-8 22-18 38-12-16-12-42-10 6-16 26-12-14-14-30-12 8-14 40-16-20-16-38-12 6-16 24-14-6-10-34z" fill="#fff"/>' },
  rubber: { skin: PINK, turn: 'translate(0 4) scale(1.14 .84)', under: `<path d="M-90 116q90 22 180 0M-56 136q56 14 112 0" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round"/>` },
  boom: { skin: ['#4a3b46', '#241a22'], bare: true, mouth: true, under: '<path d="M34-88q20-52 62-46" fill="none" stroke="#b98a55" stroke-width="13" stroke-linecap="round"/><path d="M104-172l9 24 25-7-13 22 22 14-26 3 2 26-19-18-19 18 2-26-26-3 22-14-13-22 25 7z" fill="#ffdd1f"/><circle cx="104" cy="-132" r="12" fill="#ff4a4a"/>', over: '<path d="M-36 42h72q-4 32-36 32t-36-32z" fill="#fff"/><path d="M-12 42v29M12 42v29" stroke="#241a22" stroke-width="6"/>' },
  glass: { skin: ['#eafaff', '#a9cdda'], on: '<path d="M-84 4q-8-50 40-78" fill="none" stroke="#fff" stroke-width="15" stroke-linecap="round"/>', over: '<path d="M30-98 16-66l24 14-10 22M92 24 62 30l-8 24 20 26M-92 34l26 2 8 26" fill="none" stroke="#5b8b9c" stroke-width="7" stroke-linejoin="round"/>' },
  tiny: { skin: GREEN, turn: 'translate(0 54) scale(.46)' },
  vampires: { skin: ['#cbb8f2', '#7a5fc0'], under: '<path d="M-104 100-128-2l44 26h168l44-26-24 102z" fill="#e0344f"/>', over: `<path d="M-97-24Q-100-102 0-102T97-24Q70-70 0-34-70-70-97-24z" fill="${INK}"/><path d="M-26 48h14l-7 26zM12 48h14l-7 26z" fill="#fff"/>` },
} satisfies Record<'Classic' | 'Quick' | 'Sniper' | 'Hockey' | 'Chaos' | 'own' | 'none' | FunId, Look>;
export type Who = keyof typeof LOOKS | 'surprise';

/** A present. Awake, somebody looks out of it. */
const present = (awake: boolean): string => `<path d="M-88-22h176V96H-88z" fill="#ff62c0"/><path d="M-18-22h36V96h-36z" fill="#ffdd1f"/><path d="M-80-22Q-78-74-34-74h68q44 0 46 52z" fill="${INK}"/>${awake ? [-34, 34].map((x) => `<ellipse cx="${x}" cy="-40" rx="20" ry="24" fill="#fff"/><circle cx="${x + 5}" cy="-36" r="9" fill="${INK}"/>`).join('') : ''}
  <g transform="${awake ? 'rotate(-13 -96 -84) translate(0 -26)' : 'translate(0 26)'}"><path d="M-100-88h200v36h-200z" fill="#c01f83"/><path d="M-18-88h36v36h-36z" fill="#d9a400"/><path d="M0-90q-52-46-60-10 10 22 60 10zM0-90q52-46 60-10-10 22-60 10z" fill="#ffdd1f"/></g><path d="M-88 84h176v12H-88z" fill="#c01f83"/>`;

/** The creature of a mode or a fun modifier as a picture of its own. Who is not chosen sleeps. */
export function who(id: Who, awake = true): string {
  if (id === 'surprise') return `<svg class="creature" viewBox="-150 -180 300 330" aria-hidden="true">${present(awake)}</svg>`;
  const l: Look = LOOKS[id], [ball, ...rest] = face({ skin: l.skin, mood: awake ? 'ready' : 'sleep', look: awake ? l.look ?? [0.3, 0.1] : [0, 0], mouth: false }).split(/(?<=\/>)/);
  const lips = awake ? (l.mouth ? '' : `<path d="M-36 40h72q-4 34-36 34t-36-34z" fill="${INK}"/><path d="M-26 40h52v9h-52z" fill="#fff"/>`) : `<ellipse cx="4" cy="50" rx="9" ry="11" fill="${id === 'boom' ? '#fff' : INK}"/>`;
  return `<svg class="creature" viewBox="-150 -180 300 330" aria-hidden="true"><g transform="${l.turn ?? ''}">${l.under ?? ''}${ball}${l.on ?? ''}${rest.join('')}${lips}${!awake && l.bare ? '' : l.over ?? ''}</g></svg>`;
}

/** A noodle arm along a path, and the hand at its end with three fingers to the right. */
export const arm = (d: string, [skin, dark]: Skin, width = 34): string => `<path d="${d}" fill="none" stroke="${dark}" stroke-width="${width}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${skin}" stroke-width="${width * 0.62}" stroke-linecap="round" transform="translate(-3 -3)"/>`;
export const hand = (x: number, y: number, [skin, dark]: Skin, turn = 0, size = 1): string => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})"><circle r="40" fill="${dark}"/><circle cx="-3" cy="-4" r="38" fill="${skin}"/>${[-26, 0, 26].map((v) => `<rect x="8" y="${v - 13}" width="48" height="25" rx="12.5" fill="${skin}" stroke="${dark}" stroke-width="5"/>`).join('')}</g>`;
/** A picture as large as the screen, which stays in the middle. */
export const scene = (name: string, what: string): string => `<svg class="scene ${name}" viewBox="0 0 1536 864" aria-hidden="true">${what}</svg>`;
