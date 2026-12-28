import type { Family } from '../sim/cards.ts';

const line = (d: string, width = 5, color = 'currentColor'): string => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const fill = (d: string, color = 'currentColor'): string => `<path d="${d}" fill="${color}"/>`;
const dot = (x: number, y: number, r: number, color = 'currentColor'): string => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
const ring = (x: number, y: number, r: number, width = 5, color = 'currentColor'): string => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
const W = '#fff', D = '#0007';

/** The picture on every card, 64 by 64. currentColor is the colour of the card. */
export const ICONS: Record<Family, string> = {
  big: dot(32, 32, 22) + dot(25, 25, 6, '#fff8'),
  rapid: line('M8 20h30M8 32h40M8 44h30', 7) + dot(48, 20, 5, W) + dot(57, 32, 5, W) + dot(48, 44, 5, W),
  reload: line('M50 20A22 22 0 1 0 54 36', 7) + fill('M56 8v18H38z'),
  mag: fill('M12 22h40l5 36H7z') + line('M20 22c0-16 24-16 24 0', 5) + [20, 32, 44].map((x) => fill(`M${x - 4} 50V38q4-8 8 0v12z`, W)).join(''),
  buck: line('M10 32 52 12M10 32h46M10 32l42 20', 4) + dot(52, 12, 7) + dot(56, 32, 7) + dot(52, 52, 7),
  sniper: line('M4 60 60 4', 3) + ring(36, 28, 15, 5) + line('M36 8v10M36 38v10M16 28h10M46 28h10', 4) + dot(36, 28, 3, W),
  last: fill('M22 58V28C22 14 28 6 32 4c4 2 10 10 10 24v30z') + fill('M22 46h20v5H22z', D) + line('M8 20l6 5M56 20l-6 5M6 36h7M58 36h-7', 4, W),
  bounce: line('M6 14 22 50 38 18 52 46', 5) + dot(54, 48, 7, W) + line('M6 57h52', 4),
  homing: ring(32, 32, 20) + line('M32 4v16M32 44v16M4 32h16M44 32h16') + dot(32, 32, 5, W),
  boom: fill('m32 3 7 16 17-7-7 17 13 7-16 6 5 17-15-9-9 13-4-17-17 3 9-14L3 25l17-3z') + dot(32, 32, 8, W),
  pierce: fill('M38 14l22 18-22 18z') + line('M4 32h32', 7) + line('M24 6v18M24 40v18', 7, W),
  bloom: [0, 72, 144, 216, 288].map((a) => `<ellipse cx="32" cy="13" rx="8" ry="11" fill="currentColor" transform="rotate(${a} 32 25)"/>`).join('') + dot(32, 25, 7, '#ffe066') + line('M32 40v20M32 54c8 0 12-5 13-10', 4, '#5dff8f'),
  orbs: ring(26, 36, 20, 4) + dot(26, 36, 8, W) + ring(52, 14, 8, 3) + ring(54, 50, 5, 3),
  back: line('M10 54C10 20 26 10 56 10', 10) + line('M50 30a18 18 0 0 1-20 20', 4, W) + fill('M24 50l10-7v14z', W),
  vampire: fill('M8 18h48c0 12-6 20-12 20l-5 18-7-16-7 16-5-18C14 38 8 30 8 18z'),
  chill: line('M32 4v56M8 18l48 28M56 18 8 46', 5) + line('M25 8l7 7 7-7M25 56l7-7 7 7', 4, W),
  knock: fill('M18 14h26q12 0 12 14v8q0 14-14 14H22z') + dot(18, 32, 11) + fill('M22 50h22v9H22z', W) + line('M26 24h20', 4, D),
  mark: fill('M34 6 56 28 30 48 16 34z') + fill('M16 34 30 48 14 54l-4-4z', W) + line('M6 60h44', 5),
  guard: fill('M32 4 56 13v18c0 15-10 24-24 30C18 55 8 46 8 31V13z') + line('m21 31 8 9 15-18', 6, W),
  snack: fill('M6 34C6 14 58 14 58 34z') + fill('M6 38h52v5H6z', '#5dff8f') + fill('M8 46h48c0 10-6 12-12 12H20C14 58 8 56 8 46z') + [20, 32, 44].map((x) => dot(x, 27, 2.5, W)).join(''),
  brolly: fill('M4 34C6 4 58 4 60 34c-6-6-13-6-18 0-6-6-14-6-20 0-5-6-12-6-18 0z') + line('M32 32v20q0 8 8 6', 5, W),
  parry: ring(32, 36, 21, 5) + line('M32 36V22M32 36l9 6', 5, W) + line('M26 6h12M32 6v8', 5),
  swap: line('M10 22h38M54 42H16', 7) + fill('M42 8l18 14-18 14z') + fill('M22 28 4 42l18 14z', W),
  pep: fill('M6 26h14L50 8v48L20 38H6z') + line('M16 40l5 18', 7) + line('M56 24q5 8 0 16', 4, W),
  shoes: fill('M6 20h18q6 14 20 16 14 2 14 12H6z') + fill('M6 50h52v7H6z', W) + line('M26 28l6-5M32 33l5-5', 3, W),
  jump: fill('M10 50q6-34 28-30Q40 6 50 8q10 2 4 14 0 26-22 32-14 3-22-4z') + dot(46, 18, 3.5, D) + fill('M55 18l9 4-9 5z', '#ff8a3c') + line('M22 40q8 6 16-2', 4, W),
  stomp: fill('M20 4h20v26l16 8v10H20z') + line('M6 56h52M12 48l-6-6M4 36l6 1', 5, W),
  recoil: fill('M26 20h30v14H26z') + fill('M30 34h10l-3 16h-9z') + line('M18 27H4M18 18 8 12M18 36 8 42', 5, W),
  flyer: dot(18, 32, 13) + dot(46, 32, 13) + dot(18, 32, 7, '#dff4ff') + dot(46, 32, 7, '#dff4ff') + line('M28 30q4-4 8 0M4 28 0 24M60 28l4-4', 5),
  tank: dot(32, 34, 24) + dot(24, 28, 5, W) + dot(40, 28, 5, W) + line('M8 40h48', 5, D),
  small: dot(32, 46, 12) + dot(28, 43, 3.4, W) + dot(37, 43, 3.4, W) + line('M8 6v18h18M56 6v18H38', 5) + line('M8 6l16 16M56 6 40 22', 4),
  wrap: [16, 32, 48].flatMap((x) => [16, 32, 48].map((y) => ring(x, y, 6.5, 3) + dot(x - 2, y - 2, 2, W))).join(''),
  mood: dot(32, 34, 24) + line('M16 24l12 6M48 24l-12 6', 5, W) + line('M20 48q12-10 24 0', 5, W),
  glass: fill('M12 8h40L42 34q-10 8-20 0z') + line('M32 38v18M20 58h24', 5) + line('M34 8l-6 10 8 6-5 9', 3, D),
  coin: dot(32, 32, 24) + ring(32, 32, 17, 3, D) + fill('m32 19 4 9 9 1-7 6 2 10-8-5-8 5 2-10-7-6 9-1z', W),
  lap: fill('M16 6h32v14c0 12-6 20-16 20S16 32 16 20z') + line('M16 12H6c0 12 4 16 12 17M48 12h10c0 12-4 16-12 17', 4) + fill('M28 38h8v10h8v8H20v-8h8z', W),
  retreat: line('M14 60V6', 5, W) + fill('M17 8c14-8 20 8 42 0v28c-22 8-28-8-42 0z'),
  box: fill('M8 22h48v36H8z') + fill('M4 12h56v12H4z', D) + line('M25 38q0-8 7-8t7 7q0 5-7 7M32 52v1', 5, W),
  sore: fill('M12 58V28C12 12 22 4 32 4s20 8 20 24v30l-7-7-6 7-7-7-7 7-6-7z') + dot(25, 26, 5, D) + dot(39, 26, 5, D) + line('M24 40q8-7 16 0', 4, D),
  one: line('M22 14 36 6v46M20 54h32', 9),
  angle: fill('M32 8 58 54H6z') + fill('M32 26 43 46H21z', D) + line('M32 0v3M4 26l4 3M60 26l-4 3', 4, W) + line('M12 60h40', 3, W),
  rush: ring(32, 34, 23, 6) + line('M32 34V18M32 34l12 8', 5, W) + line('M4 12l10-6M60 12 50 6', 5),
  moon: fill('M40 4a28 28 0 1 0 20 38A24 24 0 0 1 40 4z') + line('M14 34q6 5 12 0', 4, D) + dot(52, 14, 3, W) + dot(58, 26, 2, W),
  cheque: fill('M4 16h56v32H4z') + line('M12 40q5-8 9 0t9 0', 3, D) + line('M12 26h24', 4, D) + line('M50 20v20M55 24q-10-4-10 2t10 4-10 5', 3, W),
  copy: `<rect x="6" y="6" width="34" height="42" rx="5" fill="currentColor"/><rect x="24" y="16" width="34" height="42" rx="5" fill="#fff" stroke="currentColor" stroke-width="4"/>` + dot(35, 32, 4, D) + dot(47, 32, 4, D) + line('M33 44q8 6 16 0', 4, D),
};
