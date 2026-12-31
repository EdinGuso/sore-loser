/* The creature that the whole interface is made of: faces, hats, eyes, mouths and paper, drawn as SVG text. Nothing here comes from people. */

export const INK = '#1b120c';
/** Skin, and the darker colour of the eyelids. */
export type Skin = readonly [string, string];
export const ME: Skin = ['#ff8a2b', '#d9600a'], FOE: Skin = ['#38bdff', '#0c83c9'], OUT: Skin = ['#a59d95', '#6f675f'];
/** The skin of a team, as seen from this screen. */
export const skinOf = (mine: boolean): Skin => (mine ? ME : FOE);

/** What is on the head for each place in a team match, the same eight as in heads.ts, on a ball with radius 100. */
export const HATS = [
  `<path d="M0-92v-46" stroke="${INK}" stroke-width="10" stroke-linecap="round"/><circle cy="-146" r="20" fill="#ffdd1f"/>`,
  '<path d="M-78-66q-26-34-14-78 40 18 56 54zM78-66q26-34 14-78-40 18-56 54z" fill="#b9a6e0"/>',
  '<path d="M-74-66q4-66 74-66t74 66z" fill="#ff5dc8"/><path d="M-86-70h140q36 0 44 16H-86z" fill="#c92b92"/>',
  '<path d="M0-108-52-138v60zM0-108l52-30v60z" fill="#ff5dc8"/><circle cy="-108" r="15" fill="#c92b92"/>',
  '<path d="M18-172-34-112h26l-18 42 58-62H6z" fill="#ffdd1f"/>',
  '<path d="M0-92v-30" stroke="#2fb457" stroke-width="10" stroke-linecap="round"/><path d="M0-120q-22-38-66-30 12 40 66 30zM0-120q22-38 66-30-12 40-66 30z" fill="#49d873"/>',
  '<path d="M-58-76-66-140l34 26L0-152l32 38 34-26-8 64q-58-26-116 0z" fill="#ffdd1f"/>',
  `<path d="M0-92v-36" stroke="${INK}" stroke-width="10" stroke-linecap="round"/><ellipse cy="-132" rx="66" ry="11" fill="#ff5dc8"/><circle cy="-132" r="13" fill="#c92b92"/>`,
];

export type Mood = 'ready' | 'sleep' | 'sad' | 'angry' | 'out';
export interface Face {
  skin?: Skin; mood?: Mood;
  /** Number of the hat, none when left out. */
  hat?: number | null;
  /** Where the eyes look, from -1 to 1. */
  look?: readonly [number, number];
  /** Bots have square eyes. */
  bot?: boolean;
  mouth?: boolean;
}
const FROWN = `<path d="M-24 62q24-24 48 0" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round"/>`;

/** A ball with radius 100 around 0, 0. */
export function face({ skin: [skin, lid] = ME, hat = null, mood = 'ready', look = [0, 0], bot = false, mouth = true }: Face = {}): string {
  const eye = (side: number): string => {
    const x = side * 38, y = -8, px = x + look[0] * 11, py = y + 3 + look[1] * 14;
    if (mood === 'out') return `<path d="M${x - 17} ${y - 17}l34 34m0-34l-34 34" stroke="${INK}" stroke-width="12" stroke-linecap="round"/>`;
    if (mood === 'sleep') return `<path d="M${x - 25} ${y + 4}q25 20 50 0" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round"/>`;
    return bot ? `<rect x="${x - 28}" y="${y - 26}" width="56" height="52" rx="6" fill="#fff"/><rect x="${px - 9}" y="${py - 14}" width="18" height="24" fill="${INK}"/>`
      : `<ellipse cx="${x}" cy="${y}" rx="29" ry="36" fill="#fff"/><ellipse cx="${px}" cy="${py}" rx="13" ry="15" fill="${INK}"/>`;
  };
  const brow = (side: number): string => {
    if (mood === 'out') return '';
    if (bot && mood !== 'sleep') return `<path d="M${side * 38 - 32}-38h64" stroke="${lid}" stroke-width="16"/>`;
    const y = mood === 'sleep' ? -14 : -40, turn = side * (mood === 'sad' ? 16 : mood === 'sleep' ? 0 : mood === 'angry' ? -24 : -15);
    return `<ellipse cx="${side * 36}" cy="${y}" rx="36" ry="17" fill="${lid}" transform="rotate(${turn} ${side * 36} ${y})"/>`;
  };
  const lips = !mouth ? '' : mood === 'sleep' ? `<ellipse cx="4" cy="50" rx="9" ry="11" fill="${INK}"/>` : mood !== 'ready' ? FROWN
    : bot ? `<path d="M-30 46h60v20h-60z" fill="${INK}"/><path d="M-10 46v20M10 46v20" stroke="#fff" stroke-width="5"/>`
      : `<path d="M-36 40h72q-4 34-36 34t-36-34z" fill="${INK}"/><path d="M-26 40h52v9h-52z" fill="#fff"/>`;
  return `<circle r="100" fill="${skin}"/>${hat === null ? '' : HATS[hat % HATS.length]}${[-1, 1].map(eye).join('')}${[-1, 1].map(brow).join('')}${lips}`;
}
/** A face as a picture of its own, with room for a hat. outline: a dark edge, for faces in front of the fight. */
export const headshot = (f: Face, outline = false): string => {
  const hat = f.mood === 'out' ? null : f.hat ?? null;
  const edge = outline ? `<g stroke="${INK}" stroke-width="34" stroke-linejoin="round" stroke-linecap="round"><circle r="100" fill="${INK}"/>${hat === null ? '' : HATS[hat % HATS.length]}</g>` : '';
  return `<svg class="head" viewBox="-124 -178 248 296" aria-hidden="true">${edge}${face({ ...f, hat })}</svg>`;
};

let clips = 0;
/** Large eyes that follow the mouse, see look.ts. The picture is 230 wide and 164 high for eyes of 100. tilt: how angry. */
export function bigEyes(lid: string, tilt = 15, look: readonly [number, number] = [0, 0.4]): string {
  const eye = (side: number): string => {
    const x = side * 56, id = `eye${clips++}`;
    return `<clipPath id="${id}"><ellipse cx="${x}" rx="50" ry="62"/></clipPath><ellipse cx="${x}" rx="50" ry="62" fill="#fff"/>
      <g clip-path="url(#${id})"><ellipse class="pupil" cx="${x}" rx="22" ry="25" fill="${INK}"/></g>
      <ellipse class="lid" cx="${x * 1.04}" cy="-57" rx="62" ry="30" fill="${lid}" style="rotate:${-side * tilt}deg;transform-origin:${x}px -57px"/>`;
  };
  return `<svg class="eyes" viewBox="-122 -98 244 162" aria-hidden="true" style="--x:${look[0]};--y:${look[1]}">${eye(-1)}${eye(1)}</svg>`;
}
/** Large eyes that are shut. */
export const shutEyes = (lid: string): string => `<svg class="eyes" viewBox="-122 -98 244 162" aria-hidden="true">${[-60, 60].map((x) =>
  `<path d="M${x - 46} 8q46 37 92 0" fill="none" stroke="${INK}" stroke-width="13" stroke-linecap="round"/><ellipse cx="${x}" cy="-19" rx="62" ry="25" fill="${lid}"/>`).join('')}</svg>`;

/** An open mouth that shouts a word. */
export function shout(word: string, width: number, height: number, size: number, color: string, tongue = true): string {
  const q = Math.min(height * 0.7, width * 0.42), w = width / 2, id = `mouth${clips++}`, letters = Math.min(size, (1.45 * width) / word.length); // long words get smaller ones
  const d = `M${-w} 40q0-40 40-40h${width - 80}q40 0 40 40v${height - 40 - q}q0 ${q}-${q} ${q}h-${width - 2 * q}q-${q} 0-${q}-${q}z`;
  return `<svg class="shout" viewBox="${-w - 20} -20 ${width + 40} ${height + 40}" width="${width + 40}" height="${height + 40}"><clipPath id="${id}"><path d="${d}"/></clipPath>
    <path d="${d}" fill="${INK}" stroke="${color}" stroke-width="34" stroke-linejoin="round"/><path d="${d}" fill="${INK}"/>
    ${tongue ? `<ellipse clip-path="url(#${id})" cy="${height + 6}" rx="${width * 0.24}" ry="${height * 0.24}" fill="#ff4a4a"/>` : ''}
    <text y="${height * 0.5 + letters * 0.37}" font-size="${letters}" text-anchor="middle" fill="#fff">${word}</text></svg>`;
}

/** Numbers that look random and are always the same, so that a paper keeps its form. */
export const steady = (seed: number) => (): number => { seed = (seed * 16807 + 11) % 2147483647; return seed / 2147483647; };
/** A scrap of paper cut by hand, for the CSS property clip-path. */
export function scrap(seed: number): string {
  const r = steady(seed), at = (from: number, by: number): string => `${(from + r() * by).toFixed(1)}%`;
  return `polygon(${at(0, 2)} ${at(0, 6)}, ${at(98, 2)} ${at(0, 6)}, ${at(98, 2)} ${at(94, 6)}, ${at(0, 2)} ${at(94, 6)})`;
}
