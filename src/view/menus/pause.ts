import { FOE, INK } from '../draw.ts';
import { $ } from '../hud/hud.ts';
import { arm, hand } from './who.ts';

/* While you sleep, your opponent draws on your face. The places are those of the screen, 1536 x 864. */

/** What is drawn: the line, the second in which it begins, and how many it takes. */
const LINES: [line: string, from: number, time: number, solid?: boolean][] = [
  ['M448 380c-84 0-124 40-116 98s70 74 134 62 84-72 62-118-50-42-80-42', 1, 1.2], ['M672 380c84 0 124 40 116 98s-70 74-134 62-84-72-62-118 50-42 80-42', 2.5, 1.2], ['M530 448q30-20 60 0', 3.9, 0.3],
  ['M560 582c-30-34-84-24-98 10-12 26-46 24-58-2 4 46 60 60 104 40 22-10 38-18 52-32 14 14 30 22 52 32 44 20 100 6 104-40-12 26-46 28-58 2-14-34-68-44-98-10z', 8, 2.5, true],
  ['M190 566c-30 4-52 30-38 54s50 18 54-6-26-34-36-18 6 22 14 14', 15, 1.4],
  ['M924 530l-66 26', 22, 0.4], ['M938 588l-72 6', 22.8, 0.4],
];
const REST = [938, 588], REACH = 0.6; // where the pen waits, and the seconds from there to the face
export const DONE = 24; // seconds until it is finished

const smooth = (k: number): number => k * k * (3 - 2 * k);
const part = (x: number): number => Math.min(1, Math.max(0, x));
const between = (a: number[], b: number[], k: number): number[] => [a[0] + (b[0] - a[0]) * smooth(k), a[1] + (b[1] - a[1]) * smooth(k)];

let paths: SVGPathElement[] = [], last = -1;

/** The picture after so many seconds of the pause. It only grows, and stops when it is finished. */
export function scribble(seconds: number): void {
  const now = Math.min(seconds, DONE);
  if (now === last) return;
  last = now;
  if (!paths.length) {
    $('doodles').innerHTML = LINES.map(([d, , , solid]) => `<path d="${d}" pathLength="1"${solid ? ` class="solid" fill="${INK}"` : ''}/>`).join('');
    paths = [...$('doodles').querySelectorAll('path')];
  }
  const at = (i: number, k: number): number[] => { const p = paths[i].getPointAtLength(paths[i].getTotalLength() * k); return [p.x, p.y]; };
  let tip = REST;
  LINES.forEach(([, from, time, solid], i) => {
    const k = part((now - from) / time), next = LINES[i + 1]?.[1] ?? Infinity;
    paths[i].style.visibility = k ? 'visible' : 'hidden'; // a round end can be seen even without a line
    paths[i].style.strokeDashoffset = String(1 - k);
    if (solid) paths[i].style.fillOpacity = String(part(k * 4 - 3));
    if (now > from - REACH && now < from) tip = between(i && from - LINES[i - 1][1] - LINES[i - 1][2] < 1 ? tip : REST, at(i, 0), part(1 - (from - now) / REACH));
    else if (now >= from && now < next) tip = k < 1 || next - from - time < 1 ? at(i, k) : between(at(i, 1), REST, part((now - from - time) / REACH));
  });
  const x = tip[0] - REST[0], y = tip[1] - REST[1], up = smooth(part(-x / 200)), turn = -30 * up, a = (turn * Math.PI) / 180; // over the face it holds the pen from above, so that the arm never goes behind the mouth
  const wrist = [tip[0] + 92 * Math.cos(a) - 24 * Math.sin(a), tip[1] + 92 * Math.sin(a) + 24 * Math.cos(a)];
  $('pen').innerHTML = `${arm(`M1226 588C${1140 + x * 0.25} ${690 - 90 * up + y * 0.2} ${wrist[0] + 30 - x * 0.2} ${wrist[1] + 48 * (1 - up)} ${wrist.join(' ')}`, FOE, 46)}<g transform="translate(${x} ${y}) rotate(${turn} ${REST.join(' ')})"><g transform="translate(980 580) rotate(-10)"><path d="M-44-9h22v18h-22z" fill="${INK}"/><path d="M-24-17H92v34H-24z" fill="#fff"/><path d="M-24-17H-2v34h-22zM74-17h20v34H74z" fill="${INK}"/></g>${hand(1026, 606, FOE, 200, 1.02)}</g>`;
  if (now === DONE) return; // then it looks at you
  const eyes = document.querySelector<SVGElement>('#rascal .eyes')!, [dx, dy] = [tip[0] - 1186, tip[1] - 310], far = Math.hypot(dx, dy);
  eyes.style.setProperty('--x', String(dx / far));
  eyes.style.setProperty('--y', String(dy / far));
}
