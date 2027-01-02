/* The small symbols that stand for words, 32 by 32. currentColor is the ink, var(--k) the colour under it (holes and highlights). */
const l = (d: string, w = 3.4): string => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const k = (d: string, w = 2.4): string => `<path d="${d}" fill="none" stroke="var(--k)" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const f = (d: string): string => `<path d="${d}" fill="currentColor"/>`;
const h = (d: string): string => `<path d="${d}" fill="var(--k)"/>`;
const o = (x: number, y: number, r: number): string => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor"/>`;
const e = (x: number, y: number, r: number): string => `<circle cx="${x}" cy="${y}" r="${r}" fill="var(--k)"/>`;
const g = (x: number, y: number, r: number, w = 3): string => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="currentColor" stroke-width="${w}"/>`;
const at = (x: number, y: number, s: number, what: string): string => `<g transform="translate(${x} ${y}) scale(${s})">${what}</g>`;
/** Dots along a line. */
const trail = (d: string, gap = 5): string => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-dasharray=".1 ${gap}"/>`;
/** The creature: a ball with two big eyes. */
const head = (x: number, y: number, r: number): string => o(x, y, r) + [-0.4, 0.4].map((s) => `<ellipse cx="${x + r * s}" cy="${y - r * 0.12}" rx="${r * 0.33}" ry="${r * 0.42}" fill="var(--k)"/>` + o(x + r * s * 0.8, y - r * 0.02, r * 0.17)).join('');
/** The whole one, with arms and feet. */
const guy = (x: number, y: number, r: number): string => head(x, y, r) + l(`M${x - r * 0.85} ${y + r * 0.2}q-${r * 0.75} ${r * 0.1}-${r * 0.7}-${r * 0.8}M${x + r * 0.85} ${y + r * 0.2}q${r * 0.75} ${r * 0.1} ${r * 0.7}-${r * 0.8}`, r * 0.32)
  + [-0.55, 0.55].map((s) => `<ellipse cx="${x + r * s}" cy="${y + r * 1.22}" rx="${r * 0.42}" ry="${r * 0.24}" fill="currentColor"/>`).join('');
/** A cartridge that stands up, and a bullet that flies to the right. */
const shell = (x: number, y: number, s = 1): string => f(`M${x - 3.4 * s} ${y + 8 * s}V${y - 2 * s}q0-5 ${3.4 * s}-${8 * s} q${3.4 * s} ${3 * s} ${3.4 * s} ${8 * s}V${y + 8 * s}z`);
const shot = (x: number, y: number, s = 1): string => f(`M${x - 7 * s} ${y - 3.6 * s}h${6 * s}q${6 * s} 0 ${8 * s} ${3.6 * s}q-${2 * s} ${3.6 * s}-${8 * s} ${3.6 * s}h-${6 * s}z`);
const SHIELD = 'M16 2.5 27.5 6.5v9c0 7-5 11.5-11.5 14C9.5 27 4.5 22.5 4.5 15.5v-9z';
const HEART = 'M16 28C6 20.5 2.5 16 2.5 10.8 2.5 6.5 5.8 3.8 9.4 3.8c2.8 0 5.2 1.6 6.6 4.2 1.4-2.6 3.8-4.2 6.6-4.2 3.6 0 6.9 2.7 6.9 7C29.5 16 26 20.5 16 28z';
const HALF = `<path d="${HEART}" fill="none" stroke="currentColor" stroke-width="2.6"/>` + f('M16 28C6 20.5 2.5 16 2.5 10.8 2.5 6.5 5.8 3.8 9.4 3.8c2.8 0 5.2 1.6 6.6 4.2l-3 5 5 4-3.5 5z');
const POW = 'M16 1l3.2 7.2L26 3.8l-1.8 7.7 7.3 1.3-6.2 4.5 5.2 6-7.9-.5.6 8-6.3-5-4.5 5.9-1.9-7.7-7.9 2.6 3.8-7L.7 17.1l7-2.9L3.2 7.5l7.7 1.4z';
const pow = (x: number, y: number, s: number): string => at(x - 16 * s, y - 16 * s, s, f(POW));
const TURN = l('M26.5 9A12.5 12.5 0 1 0 28.5 17') + f('M29.5 2.5v9.5h-9.5z');
const EMPTY = 'M3 27V17q0-5 3-8 3 3 3 8v10zM12.5 27V17q0-5 3-8 3 3 3 8v10z';

export const SYMBOLS = {
  // ---------- What changes ----------
  damage: f(POW) + e(16, 16.3, 4.6),
  bulletSpeed: shot(20.5, 16, 1.35) + l('M2 9.5h7M2 22.5h7M2 16h4'),
  bulletSize: o(5, 25, 3) + o(19.5, 13.5, 11) + e(15.5, 9.5, 2.6),
  rate: shot(23, 7, 0.95) + shot(16, 16, 0.95) + shot(9, 25, 0.95) + l('M4 7h7M25 16h3M18 25h7', 2.4),
  ammo: shell(7, 18, 1.2) + shell(16, 18, 1.2) + shell(25, 18, 1.2),
  reload: TURN + shell(16, 17, 0.82),
  pellets: l('M4 16 22 6M4 16h19M4 16l18 10', 2.4) + o(25, 5, 4) + o(27, 16, 4) + o(25, 27, 4),
  spread: o(16, 16, 2.8) + l('M16 2v5M16 25v5M2 16h5M25 16h5', 3.4) + l('M9 9 5 5M23 9l4-4M9 23l-4 4M23 23l4 4', 2.2),
  bounces: l('M2.5 5 9.5 23.5 17 9l6.5 12', 2.8) + o(25.5, 20, 4.5) + l('M2 29h28', 3),
  blast: o(14, 19, 10.5) + f('M17 4.5h6.5V11H17z') + l('M22 6q3-4 6-2', 2.4) + k('M8.5 17q1-4.5 5-5', 2.4) + l('M28.5 9.5l1 2M25.5 1l-.5-.3', 2.2),
  health: f(HEART),
  size: guy(16, 14.5, 7.8) + l('M2.5 9V2.5H9M23 2.5h6.5V9M2.5 23v6.5H9M23 29.5h6.5V23', 2.8),
  small: head(16, 16, 5) + l('M3 3l6.5 6.5M29 3l-6.5 6.5M3 29l6.5-6.5M29 29l-6.5-6.5', 2.8) + l('M9.5 4.5v5h-5M22.5 4.5v5h5M9.5 27.5v-5h-5M22.5 27.5v-5h5', 2.4),
  cooldown: TURN + at(9, 9.5, 0.44, f(SHIELD)),
  blockTime: f(SHIELD) + e(16, 15.5, 7.2) + l('M16 11v4.8l3.2 2', 2.4),
  reach: at(6.2, 6.2, 0.61, f(SHIELD)) + l('M5 6.5a15 15 0 0 0 0 19M27 6.5a15 15 0 0 1 0 19', 3),
  straight: l('M2.5 10h19', 3.6) + f('M20 3.5 30 10l-10 6.5z') + trail('M3 17q14 0 21 11'),
  speed: f('M3 9h9q3.5 7 10.5 8 7 1 7 6.5H3z') + f('M3 25.5h26.5V29H3z') + k('M13.5 14l3-2.6M17 16.5l2.6-2.6', 1.8) + l('M17 5h9M21 10h6', 2.4),
  jump: guy(16, 10.5, 6) + l('M7 29h18', 3) + l('M16 25.5v-4M9 24.5v-3M23 24.5v-3', 2.6),
  airJump: head(16, 17, 6.8) + f('M8.5 16C3 16 .5 11 1 5c4 .5 8 3 9.5 7zM23.5 16c5.5 0 8-5 7.5-11-4 .5-8 3-9.5 7z') + l('M11 29l5-4 5 4', 2.8),
  push: head(24, 17, 6.6) + at(-3.5, 4.5, 0.36, f('M18 14h26q12 0 12 14v8q0 14-14 14H22z') + o(18, 32, 11) + f('M22 52h22v9H22z')) + l('M22 5.5l1.5-3M28 6l2-2.5', 2.4),
  fall: head(16, 8, 6) + l('M16 16.5v4', 3) + f('M10.5 18.5h11L16 24.5z') + l('M1.5 28.5q3.6-4 7.2 0t7.2 0 7.2 0 7.2 0', 2.8),
  // Only on the receipts, where what makes it happen has to be in the symbol itself.
  blockHeal: f(SHIELD) + at(7.4, 7.2, 0.54, h(HEART)),
  ammoBack: shell(8.5, 18, 1.6) + pow(24, 8, 0.48) + l('M24 18.5v11M18.5 24h11', 3.6),
  // ---------- When it happens ----------
  onBlock: f(SHIELD) + shot(16, 15, 1.05).replaceAll('currentColor', 'var(--k)'),
  onPerfect: f(SHIELD) + h('m16 7.5 2.3 5 5.4.7-4 3.7 1 5.4-4.7-2.7-4.7 2.7 1-5.4-4-3.7 5.4-.7z'),
  onHit: head(12, 18.5, 9.5) + pow(24, 8, 0.5),
  onMiss: shot(23, 9, 1) + trail('M3 9h10') + head(14, 23, 6.5),
  onKnockOut: o(16, 16, 12.5) + k('M8 10.5l5 5M13 10.5l-5 5M19 10.5l5 5M24 10.5l-5 5', 2.6) + k('M12 23q4-3 8 0', 2.4),
  onDown: o(16, 14, 9.5) + k('M9.5 10.5l4.5 4.5M14 10.5l-4.5 4.5M18 10.5l4.5 4.5M22.5 10.5 18 15', 2.2) + l('M2.5 28.5h27', 3.2) + l('M4.5 19.5l-2-2M27.5 19.5l2-2', 2.4),
  cup: f('M8.5 3h15v7c0 6-3 9.5-7.5 9.5S8.5 16 8.5 10z') + l('M8.5 6H3.5c0 5 2 7.5 5.5 8M23.5 6h5c0 5-2 7.5-5.5 8', 2.4) + f('M14.3 19h3.4v5h4.3v5H10v-5h4.3z'),
  halfHealth: HALF,
  // Somebody else has less than half.
  foeHalf: head(10, 21, 8.8) + at(14.5, -0.5, 0.56, HALF),
  lastBullet: l(EMPTY, 2) + shell(25.5, 18, 1.35),
  noBullets: l(`${EMPTY}M22 27V17q0-5 3-8 3 3 3 8v10z`, 2.2) + l('M2 5 30 30', 2.6),
  // ---------- Special effects ----------
  homing: l('M2.5 28C3 14 9 10.5 15 10.5', 3) + f('M13 5.5l7.5 5-7.5 5z') + g(24, 10.5, 6, 2.4) + o(24, 10.5, 2.2),
  pierce: f('M12.5 1.5h7v9h-7zM12.5 21.5h7v9h-7z') + l('M2 16h20', 3.6) + f('M20.5 9.5 31 16l-10.5 6.5z'),
  grow: o(4, 26, 2.4) + o(11.5, 20.5, 4.2) + o(22.5, 11, 8.5) + e(19.5, 8, 2),
  comeBack: l('M5 7h15a7.5 7.5 0 0 1 0 15h-7', 3.8) + f('M15 14.5v15L4 22z') + o(5, 7, 3.4),
  slow: g(20, 13.5, 8, 3.2) + l('M20 13.5a3 3 0 1 1-3-3', 2.6) + f('M2 27q0-3 3-3h22q3 0 3 3z') + l('M6 25V15M6 15l-2.5-3M6 15l2-3', 2.4),
  mark: head(16, 20.5, 5.6) + g(16, 20.5, 9.8, 2.8) + f('M7.5 0h17L16 11z'),
  see: f('M1.5 16Q8 6 16 6t14.5 10Q24 26 16 26T1.5 16z') + e(16, 16, 6.5) + o(16, 16, 3.4),
  sendBack: l('M27 7H13a7.5 7.5 0 0 0 0 15h6', 3.6) + f('M18 14.5v15L29.5 22z'),
  swap: head(7.5, 9.5, 5.8) + g(24.5, 22.5, 5, 2.6) + l('M17 8h9v4.5', 3) + f('M21 11.5h10L26 17.5z') + l('M15 24H6v-4.5', 3) + f('M11 20.5H1L6 14.9z'),
  team: head(7.5, 18.5, 5.5) + head(24.5, 18.5, 5.5) + e(16, 13, 8.4) + head(16, 13, 7) + l('M5 29h22', 2.8),
  stomp: f('M10 1.5h10V15l8 3.5V24H10z') + l('M2 29h28', 3) + l('M6.5 24.5 3 21M4.5 18H1.5', 2.6),
  // The gun fires to the right and throws the creature to the left.
  recoil: head(9.5, 12, 6.6) + f('M16 9h8v5.5h-3V18h-3.5v-3.5H16z') + pow(27.5, 11.5, 0.3) + l('M23 26H9', 3.6) + f('M11 19.5v13L1.5 26z'),
  // The own blast lifts the creature.
  blastJump: head(16, 9, 7) + pow(16, 25.5, 0.44) + l('M4.5 20V9M27.5 20V9', 2.8) + f('M.5 11 4.5 4.5 8.5 11zM23.5 11l4-6.5 4 6.5z'),
  bubble: g(16, 16, 13.5, 2.6) + guy(16, 15.5, 5.6) + l('M7.5 11q1.5-3.5 5-5', 2),
  coin: o(16, 16, 9) + k('M13.3 13.4q0-3 2.9-3t2.8 2.7q0 1.7-1.6 2.5-1.2.7-1.2 2M16.1 20.9v.1', 2.5) + l('M4.5 21.5a12.8 12.8 0 0 1 7-17.2M27.5 10.5a12.8 12.8 0 0 1-7 17.2', 2.6) + f('M11-.5l6 4.5-6.5 4.5zM21 32.5l-6-4.5 6.5-4.5z'),
  ghost: f('M5 29V14C5 6 10 2.5 16 2.5S27 6 27 14v15l-3.7-3.5L19.7 29 16 25.5 12.3 29l-3.6-3.5z') + e(12, 13, 2.6) + e(20, 13, 2.6) + k('M12.5 20q3.5-3 7 0', 2.2),
  autoBlock: at(4, 7.5, 0.75, f(SHIELD)) + '<ellipse cx="16" cy="4.5" rx="8.5" ry="2.8" fill="none" stroke="currentColor" stroke-width="2.6"/>',
  near: guy(9, 16, 5.2) + trail('M17.5 3.5a15 15 0 0 1 0 25', 4.8) + f('M31 12.5h-4q-4 0-5.5 3.5 1.5 3.5 5.5 3.5h4z'),
  helper: head(9, 21, 7.5) + head(23.5, 8.5, 5) + l('M23.5 17v6M20.5 20h6', 2.6),
  copyCard: f('M3 3h15v5h-5q-3 0-3 3v11H3z') + f('M13 10.5h16v19H13z') + e(18, 17.5, 1.9) + e(24, 17.5, 1.9) + k('M17.5 23.5q3.5 2.5 7 0', 2),
  cards: `<g transform="rotate(-10 10 17)">${f('M3 6h13v20H3z')}</g><g transform="rotate(9 22 17)"><path d="M15 6h14v21H15z" fill="currentColor" stroke="var(--k)" stroke-width="2"/></g>` + k('M20 13q0-3 3-2.6 3 .8 1 3.6-1.8 1.4-1.8 3M21.6 21.5v.1', 2.2),
  ownHit: head(12, 19, 9) + l('M29 7h-6q-4 0-5 4', 2.8) + f('M12.5 9l10 1.5-6.5 6z'),
  float: f('M2.5 12.5a13.5 11 0 0 1 27 0q-3.4-2.6-6.7 0-3.4-2.6-6.8 0-3.4-2.6-6.8 0-3.3-2.6-6.7 0z') + l('M4 13l8.5 8M28 13l-8.5 8M16 13v5', 2.2) + head(16, 24.5, 6.2),
  fire: f('M17 .5c1 6.5 10 10 10 19a11 11 0 0 1-22 0c0-4.5 2-7 3.5-10 1 2.5 2 3.5 3.5 4C11 9 13 4 17 .5z') + h('M16.5 16c1 3.5 5 4.5 5 8.5a5.3 5.3 0 0 1-10.6 0c0-3.5 3.6-4 5.6-8.5z'),
  sleep: l('M15 3.5h13L15 18.5h13.5', 4.4) + l('M3.5 17h8L3.5 27.5h8.5', 3.6),
  kids: head(9, 16, 8.4) + head(26, 5.5, 5) + head(27, 16.5, 4.6) + head(25.5, 27, 4.6) + l('M18.5 11l2-2M19.5 16.5h1.5M18.5 22l2 2', 2.2),
  cling: f('M0 1h8v30H0z') + head(14.5, 16, 7.6) + l('M9 9.5 7 7M9 22.5 7 25', 3) + l('M25.5 9.5q3.5 6.5 0 13M29.5 6q4 10 0 20', 2.4),
  echo: shot(20.5, 9.5, 1.4) + trail('M2 9.5h8') + '<g transform="translate(20 24) scale(1.25)"><path d="M-7-3.6h6q6 0 8 3.6-2 3.6-8 3.6h-6z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></g>' + trail('M2 24h6', 4),
  ram: head(11.5, 17.5, 8) + l('M6 10Q3 7 5.5 2M17 10q3-3 .5-8', 3.2) + pow(26, 17, 0.42) + l('M1 25.5h3M0 14h2', 2.6),
  vacuum: l('M16 16.5a2.6 2.6 0 1 1 2.6-2.8 6 6 0 1 1-6.5-5.6A10.5 10.5 0 1 1 6.5 20', 3.2) + f('M1.5 18.5l9-1.5-3.5 9z') + o(28, 27, 2.6) + o(3, 4, 2.4),
  piano: f('M2 4h28v22H2z') + f('M4 25h5v6H4zM23 25h5v6h-5z') + h('M4.5 13h23v10h-23z') + f('M8.5 13h2.6v6H8.5zM14.7 13h2.6v6h-2.6zM20.9 13h2.6v6h-2.6z') + k('M7 8.5h18', 2),
  allWays: o(16, 16, 5) + l('M16 7.5V2M16 24.5V30M7.5 16H2M24.5 16H30M10 10 6 6M22 10l4-4M10 22l-4 4M22 22l4 4', 3.6),
  // ---------- What an arena can do ----------
  pad: f('M3 25h26v5H3z') + l('M16 21V5M8.5 11.5 16 4l7.5 7.5', 4),
  belt: l('M7 15h18a5.5 5.5 0 0 1 0 11H7a5.5 5.5 0 0 1 0-11z', 3) + o(8, 20.5, 2.2) + o(16, 20.5, 2.2) + o(24, 20.5, 2.2) + l('M4 7h18', 3.4) + f('M20.5 1.5l9 5.5-9 5.5z'),
  ice: [0, 60, 120].map((r) => `<g transform="rotate(${r} 16 16)">${l('M16 2v28M11.5 4.5 16 9l4.5-4.5M11.5 27.5 16 23l4.5 4.5', 2.8)}</g>`).join(''),
  pane: l('M5 3h22v26H5z', 3) + l('M20 3l-6 8 6 4-7 6 3 8M14 11 5 14M20 15l7-3', 2),
  lift: f('M2 13.5h28v5H2z') + l('M16 9.5V2.5M11.5 6 16 1.8 20.5 6M16 22.5v7M11.5 26l4.5 4.2 4.5-4.2', 2.8),
  // ---------- Awards ----------
  peace: g(16, 16, 13, 3.6) + l('M16 3.5v25M16 16l-9 9M16 16l9 9', 3.6),
  sulk: head(16, 16, 14) + k('M5.5 6.5 14 10M26.5 6.5 18 10', 2.8) + k('M10.5 26q5.5-5 11 0', 2.6),
  // ---------- Buttons and options ----------
  sound: f('M3 11.5h6l8-7v23l-8-7H3z') + l('M21.5 11q4 5 0 10M25.5 7q7 9 0 18', 2.8),
  mute: f('M3 11.5h6l8-7v23l-8-7H3z') + l('M22 12l8 8M30 12l-8 8', 3),
  bang: f(POW),
  note: o(8, 25.5, 5) + o(24, 22.5, 5) + l('M11.5 25V8L27.5 5v17', 3) + f('M10 7.5 29 4v6.5L10 14z'),
  gear: Array.from({ length: 8 }, (_, i) => `<path d="M13.5 1.5h5l1 5h-7z" fill="currentColor" transform="rotate(${i * 45} 16 16)"/>`).join('') + o(16, 16, 10.5) + e(16, 16, 4.6),
  // A controller, for the page with the keys.
  help: f('M8.5 6.5q2-1.5 4 .5h7q2-2 4-.5c4 .8 6 4.5 7.2 11.5.8 5-.8 8.5-3.6 8.5-2.5 0-3.7-2.6-5.6-5h-11c-1.9 2.4-3.1 5-5.6 5-2.8 0-4.4-3.5-3.6-8.5C2.5 11 4.5 7.3 8.5 6.5z') + k('M9.8 10.5v6.4M6.6 13.7H13', 2.8) + e(20.6, 15.8, 2) + e(24.6, 11.8, 2),
  back: l('M28 16H7', 4.6) + f('M14 5v22L1.5 16z'),
  copyLink: '<rect x="3" y="3" width="17" height="20" rx="1.5" fill="none" stroke="currentColor" stroke-width="3"/><rect x="11" y="9" width="18" height="21" rx="1.5" fill="currentColor"/>',
  sliders: l('M3 8h26M3 16h26M3 24h26', 3) + o(21, 8, 4.5) + o(9, 16, 4.5) + o(18, 24, 4.5),
  plus: l('M16 5v22M5 16h22', 5.5),
  cross: l('M7 7l18 18M25 7 7 25', 5),
  tick: l('M4.5 17l7.5 8L27.5 6.5', 5.5),
  shuffle: l('M2.5 9h6l13 14h4M2.5 23h6l3-3.5M17 13l4.5-4h4', 3.2) + f('M24 4l7 5-7 5zM24 18l7 5-7 5z'),
  language: f('M2 4h28v18H17l-9 8v-8H2z') + k('M8 10.5h16M8 15.5h10', 2.6),
  camera: f('M2 9h6l2.5-4h11L24 9h6v18H2z') + e(16, 17.5, 6.6) + o(16, 17.5, 3.6),
  angle: l('M16 28 3.5 8M16 28 28.5 8', 3.6) + l('M7.5 7.5Q16 2 24.5 7.5', 3) + o(16, 26.5, 4),
  picture: f('M2 4.5h28v23H2z') + h('M5 24.5l7-10 5 6 3.5-4 6.5 8z') + e(22, 11, 2.8),
  full: l('M3.5 11V3.5H11M21 3.5h7.5V11M28.5 21v7.5H21M11 28.5H3.5V21', 4),
  pencil: f('M20 4l8 8L12 28l-9 1 1-9z') + k('M17 8l7 7', 2),
  flash: f('M18.5 1 5 18.5h8.5L11 31l15-18.5h-9z'),
  clock: g(16, 16, 13, 3.4) + l('M16 8v8.5l5.5 3.5', 3.2),
  arena: f('M2 13 16 6l14 7-14 7z') + f('M2 17.5 16 24.5l14-7v4L16 28.5 2 21.5z') + h('M12 9.5l4-2 4 2v4l-4 2-4-2z'),
  gravity: head(16, 8.5, 6.5) + l('M16 17v7', 4) + f('M7.5 21h17L16 30z'),
  robot: f('M4 9h24v19H4z') + '<rect x="7.5" y="13" width="7" height="6.5" fill="var(--k)"/><rect x="17.5" y="13" width="7" height="6.5" fill="var(--k)"/>' + k('M10 24h12', 2.4) + l('M16 9V4', 2.6) + o(16, 3.5, 2.4),
  mouse: f('M16 2.5c6 0 9.5 4 9.5 10v7c0 6-3.5 10-9.5 10s-9.5-4-9.5-10v-7c0-6 3.5-10 9.5-10z') + k('M16 3v10M7 13.5h18', 2.4),
  // The arcs of a wireless connection, torn apart by an exclamation mark.
  stutter: l('M2 11.5Q5 8.2 9.5 6.4M30 11.5Q27 8.2 22.5 6.4M7 19.5q1.4-1.6 3.4-2.6M25 19.5q-1.4-1.6-3.4-2.6', 3.8) + l('M16 4v13.5', 5.4) + o(16, 26.5, 3.8),
  star: f('m16 1.5 4.4 9.2 10.1 1.3-7.4 7 1.9 10L16 24.1 7 29l1.9-10-7.4-7 10.1-1.3z'),
  dice: f('M4 4h24v24H4z') + [[10, 10], [22, 10], [16, 16], [10, 22], [22, 22]].map(([x, y]) => e(x, y, 2.6)).join(''),
  table: l('M3 7h26M3 16h26M3 25h26', 3.6) + l('M12 3v26', 3),
  door: f('M5 2h15v28H5z') + e(16, 16.5, 2) + l('M23 16h6', 3.4) + f('M25 10.5l7 5.5-7 5.5z'),
};
export type SymbolId = keyof typeof SYMBOLS;
export const symbol = (id: SymbolId): string => `<svg class="sym" viewBox="0 0 32 32" aria-hidden="true">${SYMBOLS[id]}</svg>`;
