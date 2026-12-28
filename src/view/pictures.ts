import type { Family } from '../sim/cards.ts';
import { face, FOE, INK, ME } from './draw.ts';
import type { Face } from './draw.ts';

/* The pictures on the cards, 200 by 200: one big face or thing in flat colours. What stands directly on the paper takes the
   colour --line, because the paper of epic cards is dark. */
const LINE = `var(--line, ${INK})`, GOLD = '#ffdd1f', AMBER = '#d99a00', PINK = '#ff5dc8', RED = '#ff4a4a', WINE = '#b3001e', GREEN = '#2fb457';

const put = (x: number, y: number, scale: number, what: string, turn = 0): string => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${scale})">${what}</g>`;
const me = (x: number, y: number, scale: number, f: Face = {}, turn = 0): string => put(x, y, scale, face(f), turn);
const foe = (x: number, y: number, scale: number, f: Face = {}, turn = 0): string => put(x, y, scale, face({ skin: FOE, ...f }), turn);
/** Only eyes and brows, to give a thing a face. */
const eyes = (x: number, y: number, scale: number, brow: string, f: Face = {}): string => put(x, y, scale, face({ skin: ['none', brow], mouth: false, ...f }));
const line = (d: string, width = 12, color = LINE): string => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const fill = (d: string, color = LINE): string => `<path d="${d}" fill="${color}"/>`;
/** A shape with a dark edge, for things in white or yellow. */
const edged = (d: string, color: string, width = 9): string => `<path d="${d}" fill="${color}" stroke="${INK}" stroke-width="${width}" stroke-linejoin="round"/>`;
const ball = (x: number, y: number, r: number, color = ME[0]): string => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
const dots = (d: string, color = LINE): string => `<path d="${d}" fill="none" stroke="${color}" stroke-width="11" stroke-linecap="round" stroke-dasharray=".1 21"/>`;
/** A cartridge that stands up, about 40 by 90. */
const shell = (x: number, y: number, scale = 1, turn = 0): string => put(x, y, scale, `${fill('M-19 34V-12q0-22 19-36 19 14 19 36v46z', GOLD)}${fill('M-19-6v-6q0-22 19-36 19 14 19 36v6z', ME[1])}${fill('M-23 30h46v15h-46z', INK)}`, turn);
const hand = (x: number, y: number, r = 17): string => ball(x, y, r);
const STAR = 'M0-50 12-22 40-38 30-9 56 0 30 11 40 40 12 26 0 54-12 26-40 40-30 11-56 0-30-9-40-38-12-22z';
const star = (x: number, y: number, scale: number, color = GOLD, turn = 0): string => put(x, y, scale, fill(STAR, color), turn);
/** Two legs that run to the right. */
const legs = (x: number, y: number): string => line(`M${x - 18} ${y}l-14 24-22 2M${x + 18} ${y}l22 16-2 20`, 11) + `<ellipse cx="${x - 58}" cy="${y + 24}" rx="9" ry="16" fill="${ME[1]}"/><ellipse cx="${x + 46}" cy="${y + 40}" rx="18" ry="9" fill="${ME[1]}"/>`;
const SHIELD = 'M0-66 56-46v38c0 40-24 60-56 74-32-14-56-34-56-74v-38z';

/** The picture of every card. */
export const PICTURES: Record<Family, string> = {
  // ---------- Gun ----------
  big: line('M12 60h38M0 104h52M14 148h36', 13) + me(122, 104, 0.86, { mood: 'sad', look: [0.9, 0.2] }),
  rapid: me(58, 104, 0.56, { look: [1, 0], mood: 'angry' }) + [50, 104, 158].map((y, i) => line(`M${122 + (i % 2) * 14} ${y}h22`, 10) + ball(170 + (i % 2) * 12, y, 16, RED)).join(''),
  reload: line('M70 96 26 48M66 112H14M72 126 30 166M130 96l44-48M134 112h52M128 126l42 40', 13, ME[1]) + [[26, 46], [14, 112], [30, 168], [174, 46], [186, 112], [170, 168]].map(([x, y]) => hand(x, y)).join('') +
    shell(26, 26, 0.5, -14) + shell(174, 26, 0.5, 14) + me(100, 108, 0.56, { look: [0, 0.8] }),
  mag: shell(42, 58, 0.62, -20) + shell(68, 50, 0.7, -6) + shell(132, 50, 0.7, 6) + shell(158, 58, 0.62, 20) + fill('M34 74h132l16 116h-62l-20-66-20 66H18z', '#3f6fe0') + fill('M34 74h132l2 18H32z', INK) +
    line('M34 118q20 18 40-8M166 118q-20 18-40-8', 8, '#fff') + ball(100, 84, 9, GOLD),
  buck: [[-62, 26], [-34, 52], [0, 60], [34, 52], [62, 26]].map(([x, y]) => line(`M${100 + x * 0.42} ${70 - y * 0.42}L${100 + x * 0.86} ${70 - y * 0.8}`, 9) + ball(100 + x * 1.2, 74 - y * 1.06, 15, RED)).join('') +
    fill('M46 126a54 54 0 0 1 108 0z', WINE) + `<clipPath id="open"><path d="M0 116h200v90H0z"/></clipPath><g clip-path="url(#open)">${me(100, 130, 0.62, { look: [0, -1], mood: 'sad' })}</g>` + fill('M38 110q62-22 124 0v12H38z', ME[1]),
  sniper: put(66, 118, 0.62, face({ mouth: false, look: [1, 0] }) + line('M-20 56h44', 13, INK)) + fill('M86 96h140q6 0 6 6v15q0 6-6 6H86z') + `<rect x="196" y="87" width="27" height="45" rx="7" fill="${ME[1]}"/><rect x="100" y="58" width="70" height="24" rx="12" fill="${ME[1]}"/>` +
    line('M116 80v18M156 80v18', 10) + ball(101, 70, 24, INK) + ball(101, 70, 13, '#fff') + ball(104, 72, 6, INK),
  last: line('M14 172v-50q0-22 18-34 18 12 18 34v50zM150 172v-50q0-22 18-34 18 12 18 34v50z', 9) + shell(100, 104, 1.66) + eyes(100, 112, 0.42, '#b98600', { look: [0, 0.4], mood: 'angry' }) + line('M88 138h24', 7, INK),
  // ---------- Bullets ----------
  bounce: line('M10 184h180', 13) + dots('M14 24 58 160 104 60 128 128') + line('M30 164l-14-12M88 164l14-12', 9) + put(148, 136, 1, `<g transform="scale(.5 .42)">${face({ mood: 'ready', look: [0.6, -0.8] })}</g>`),
  homing: `<circle cx="148" cy="62" r="46" fill="#fff" stroke="${INK}" stroke-width="10"/>` + line('M148 4v20M148 100v20M90 62h20M186 62h12', 10) + foe(148, 62, 0.34, { mood: 'sad', look: [-1, 0.6] }) + dots('M12 186C10 130 26 106 44 102') + me(76, 124, 0.42, { mood: 'angry', look: [1, -0.6] }),
  boom: star(100, 108, 1.75, '#ffb01f', 8) + ball(94, 116, 62, INK) + `<rect x="112" y="40" width="34" height="28" rx="5" fill="${INK}" transform="rotate(32 129 54)"/>` + line('M140 42q14-26 34-18', 9, INK) + star(180, 24, 0.32, RED) +
    eyes(94, 112, 0.6, WINE, { look: [0.6, -0.6] }) + line('M74 146q20 16 40 0', 8, '#fff'),
  pierce: line('M6 100h122', 13) + line('M2 74h34M2 126h34', 9) + [54, 104].map((x) => fill(`M${x} 12h28v64l-9 8 5 8-24-4zM${x} 188h28v-62l-8-8 6-8-26 6z`, '#7a5a48')).join('') + me(160, 100, 0.36, { mood: 'angry', look: [1, 0] }),
  bloom: line('M100 120v72', 13, GREEN) + fill('M100 176q-44 4-54-36 46-4 54 36zM100 176q44 4 54-36-46-4-54 36z', GREEN) + [0, 60, 120, 180, 240, 300].map((a) => `<ellipse cx="100" cy="34" rx="25" ry="32" fill="${PINK}" transform="rotate(${a} 100 76)"/>`).join('') + me(100, 76, 0.4, { look: [0, 0.3] }),
  orbs: fill('M12 176q-8-46 22-52 20 0 24 26h112q22 4 22 26z', '#ffe2b8') + line('M22 126 10 88M42 124l4-38', 9, '#ffe2b8') + ball(10, 84, 13, '#fff') + ball(47, 82, 13, '#fff') + ball(7, 86, 6, INK) + ball(43, 84, 6, INK) + line('M20 158q8 8 16 0', 6, INK) +
    me(122, 96, 0.68, { mood: 'sleep' }),
  back: line('M44 40 98 134 160 48', 54, ME[1]) + line('M44 34 98 128 160 42', 46, ME[0]) + eyes(98, 112, 0.34, ME[1], { look: [0.4, -0.7] }) + line('M176 96a80 80 0 0 1-128 68', 12) + fill('M36 138l-4 46 42-16z'),
  // ---------- On hit ----------
  vampire: put(100, 108, 0.86, fill('M-104 70q-34-150 0-190l54 50h100l54-50q34 40 0 190z', WINE) + face({ mouth: false, look: [0, 0.5] }) + fill('M-46 40h92q-6 32-46 32t-46-32z', INK) + fill('M-32 40h20l-10 28zM12 40h20l-10 28z', '#fff')),
  chill: line('M80 96v44M120 96v44', 15, ME[1]) + me(100, 62, 0.54, { mood: 'sad', look: [0, 0.9] }) + edged('M28 122h144v68H28z', '#a6e6ff') + `<ellipse cx="70" cy="166" rx="28" ry="15" fill="${ME[0]}"/><ellipse cx="130" cy="166" rx="28" ry="15" fill="${ME[0]}"/>` + line('M42 136l-4 18M56 134l-6 14M160 150l-6 26', 7, '#fff') + line('M30 40l-14-6M26 62H8M170 40l14-6M174 62h18', 9),
  knock: line('M2 100h8l7-24 12 48 12-48 12 48 7-24h8', 10) + `<rect x="64" y="62" width="20" height="74" rx="5" fill="#fff" stroke="${INK}" stroke-width="8"/>` + foe(158, 96, 0.46, { mood: 'out' }, 14) + fill('M84 56h26q36 0 36 36v14q0 32-32 32H84z', '#e0284f') + `<ellipse cx="100" cy="60" rx="24" ry="16" fill="#f2557a"/>` + line('M108 98h24', 7, WINE) + line('M140 32l-6-18M168 30l6-18M190 44l10-10', 9),
  mark: ball(88, 96, 78, GOLD) + ball(88, 96, 63, '#fff') + foe(88, 96, 0.54, { mood: 'sad', look: [0.9, 0.7] }) + put(160, 156, 1, `${edged('M-17-34h34v64h-34z', '#7dff5d', 7)}${edged('M-17-34 -9-54H9l8 20z', '#fff', 7)}${fill('M-8-54 8-54 8-70z', GOLD)}`, -42),
  // ---------- Block ----------
  guard: legs(104, 138) + put(104, 82, 0.98, edged(SHIELD, '#a9b9ff', 13)) + eyes(104, 76, 0.42, '#5a6fd0', { look: [0.9, 0] }) + line('M10 50h26M2 84h34M14 118h24', 11),
  snack: me(86, 108, 0.82, { mouth: false, look: [0.9, 0.7] }) + `<ellipse cx="102" cy="146" rx="38" ry="32" fill="${INK}"/><path d="M72 128q30-16 60 0l-4 8H76z" fill="#fff"/><ellipse cx="100" cy="170" rx="22" ry="9" fill="${RED}"/>` + shell(158, 132, 0.9, -76) + line('M150 78l14-12M172 90l16-6', 9),
  brolly: line('M100 26v112', 10) + me(100, 154, 0.44, { look: [0, -0.9] }) + fill('M14 102C20 22 180 22 186 102q-14-16-29 0-14-16-29 0-14-16-28 0-14-16-28 0-15-16-29 0-15-16-29 0z', '#b06aff') + fill('M72 102q4-52 28-60 24 8 28 60-14-16-28 0-14-16-28 0z', '#8038d8') + ball(44, 18, 13, FOE[0]) + ball(160, 14, 13, FOE[0]) + line('M26 34 12 44M178 32l12 12', 8),
  parry: line('M100 38V14M82 12h36', 14) + line('M156 52l12-12', 13) + `<circle cx="100" cy="112" r="74" fill="#ffe9a8" stroke="${INK}" stroke-width="13"/>` + fill('M100 112 60 64a62 62 0 0 1 80 0z', '#7dff9a') + eyes(100, 134, 0.4, '#b9aea4', { look: [0, -1] }) + line('M100 108V62', 9, WINE) + star(100, 54, 0.32, GOLD),
  swap: me(56, 74, 0.5, { look: [1, 0.6] }) + foe(146, 136, 0.5, { mood: 'sad', look: [-1, -0.6] }) + line('M112 38q52-6 58 38M90 172q-52 6-58-38', 13) + fill('M150 66h42l-20 26zM12 146h42l-22-28z'),
  pep: line('M98 128l10 34', 14) + edged('M88 104l74-50v92l-74-20z', GOLD) + `<ellipse cx="164" cy="100" rx="13" ry="48" fill="#fff" stroke="${INK}" stroke-width="9"/>` + me(50, 108, 0.48, { look: [0.9, -0.4] }) + line('M186 58l12-12M192 100h8M186 142l12 12', 10),
  // ---------- Movement ----------
  shoes: line('M4 62h34M0 96h26M6 130h20', 11) + fill('M44 50h56q14 44 58 48 34 4 34 44H44z', PINK) + fill('M44 50h56l6 18H44z', '#c92b92') + edged('M40 140h154v22q0 6-6 6H46q-6 0-6-6z', '#fff', 8) + line('M112 84l18-12M128 98l16-14', 7, '#fff') + eyes(76, 106, 0.3, '#c92b92', { look: [0.9, 0] }) + [62, 102, 142, 180].map((x) => line(`M${x} 180v10`, 9, '#ffb01f')).join(''),
  jump: line('M66 136h68M70 152h60M66 168h68M70 184h60', 10) + fill('M34 60Q2 62 2 32q26 0 42 18zM34 84Q4 96-2 72q20-10 40-4z', '#ffb01f') + ball(100, 80, 56, GOLD) + ball(84, 22, 12, RED) + ball(102, 15, 14, RED) + ball(120, 23, 12, RED) + eyes(112, 74, 0.44, AMBER, { look: [0.7, -0.6] }) + fill('M102 88h30l-15 24z', ME[1]) + fill('M48 82q18 34 44 14-8 28-32 22-14-8-12-36z', '#ffb01f'),
  stomp: star(100, 156, 1.2, '#fff') + fill('M58 4h64v84l52 24q8 4 8 14v20H58z', '#8a4f2c') + fill('M58 4h64v18H58z', '#5e3118') + line('M124 60h16M124 78h20', 7, GOLD) + fill('M54 142h132v20H54z', INK) + line('M36 174 14 188M22 154 2 158M168 176l20 12M104 178v14', 11),
  recoil: line('M22 100V38M178 100V38M46 74V46M154 74V46', 11) + star(100, 160, 0.8, RED) + star(100, 160, 0.46, GOLD) + fill('M86 80h28v54H86z', INK) + `<rect x="76" y="122" width="48" height="18" rx="5" fill="${ME[1]}"/>` + line('M64 78q-6 30 20 28', 12, ME[1]) + hand(88, 106, 13) + me(100, 50, 0.48, { look: [0, 1], mood: 'sad' }),
  flyer: fill('M44 116q-50-6-44-48 26 14 52 12zM156 116q50-6 44-48-26 14-52 12z', '#fff') + line('M44 116q-50-6-44-48 26 14 52 12M156 116q50-6 44-48-26 14-52 12', 8, INK) + me(100, 88, 0.62, { look: [0, 0.9] }) + line('M42 74q58-20 116 0', 12, '#7a4a2a') + `<circle cx="76" cy="82" r="25" fill="none" stroke="#7a4a2a" stroke-width="10"/><circle cx="124" cy="82" r="25" fill="none" stroke="#7a4a2a" stroke-width="10"/>` + line('M6 178q16-18 31 0t31 0 31 0 31 0 31 0 33 0', 12, '#c02fff'),
  // ---------- Body ----------
  tank: line('M58 178v14M142 178v14', 20, ME[1]) + me(100, 98, 0.94, { look: [0, 0.8] }) + fill('M20 144q80 30 160 0l-15 24q-65 24-130 0z', GOLD) + line('M44 154v9M64 160v7M86 163v9M108 163v8M130 161v8M152 155v8', 6, INK),
  small: fill('M52 100 6 62q-4 38 10 38-14 0-10 38zM148 100l46-38q4 38-10 38 14 0 10 38z', PINK) + line('M20 84l22 12M20 116l22-12M180 84l-22 12M180 116l-22-12', 6, '#fff') + ball(100, 100, 62, PINK) + `<circle cx="100" cy="100" r="52" fill="none" stroke="#fff" stroke-width="9" stroke-dasharray="26 28"/>` + me(100, 100, 0.42),
  wrap: me(100, 100, 0.66, { mood: 'sad' }) + [[36, 40], [82, 20], [130, 22], [168, 54], [184, 100], [166, 146], [128, 178], [80, 180], [36, 158], [14, 114], [20, 74]].map(([x, y]) =>
    `<circle cx="${x}" cy="${y}" r="23" fill="#a6e6ff" fill-opacity=".85" stroke="#4fafc9" stroke-width="5"/>` + line(`M${x - 11} ${y - 3}q2-8 9-10`, 5, '#fff')).join(''),
  // ---------- Risk and reward ----------
  mood: me(100, 128, 0.68, { skin: ['#f0392b', '#8e1009'], mood: 'angry' }) + `<g fill="#4c4660"><circle cx="52" cy="46" r="26"/><circle cx="92" cy="32" r="32"/><circle cx="138" cy="42" r="28"/><rect x="34" y="42" width="130" height="30" rx="15"/></g>` + fill('M158 74l-24 42h18l-10 34 38-48h-20l14-28z', GOLD),
  glass: `<circle cx="100" cy="98" r="82" fill="#c9f3ff" stroke="${INK}" stroke-width="9"/>` + eyes(100, 98, 0.8, '#6fc3dd', { mood: 'sad' }) + line('M78 146q22-16 44 0', 9, INK) + line('M150 38l-24 22 16 18-22 14M40 150l24-12-4-18', 7, INK) + line('M36 78q6-26 26-38', 9, '#fff') + edged('M150 176l24-20 14 30z', '#c9f3ff', 7),
  coin: line('M6 70q-8 30 0 60M194 70q8 30 0 60', 10) + ball(100, 100, 84, AMBER) + ball(100, 100, 70, GOLD) + fill('M100 30a70 70 0 0 1 0 140z', '#fff') + line('M100 24v152', 7, AMBER) + `<ellipse cx="68" cy="86" rx="15" ry="20" fill="${INK}"/>` + line('M48 120q18 30 44 26', 10, INK) + line('M120 74l26 26M146 74l-26 26', 11, INK) + line('M112 146q8-20 34-18', 10, INK),
  lap: fill('M46 20h108v52q0 58-54 62-54-4-54-62z', GOLD) + line('M44 38H16q0 44 34 50M156 38h28q0 44-34 50', 12, AMBER) + fill('M88 130h24v28h30v22H58v-22h30z', AMBER) + eyes(100, 72, 0.5, AMBER) + fill('M78 98h44q-4 20-22 20t-22-20z', INK) + [[20, 14, RED], [182, 16, PINK], [36, 118, FOE[0]], [168, 116, '#5fe07c'], [22, 160, GOLD], [180, 162, RED]].map(([x, y, c]) => `<rect x="${Number(x) - 8}" y="${Number(y) - 5}" width="16" height="10" fill="${c}" transform="rotate(${Number(x) * 3} ${x} ${y})"/>`).join(''),
  retreat: line('M144 166V18', 9) + edged('M146 20q24-14 50 2v50q-26-14-50 0z', '#fff', 7) + legs(84, 146) + me(84, 98, 0.58, { mood: 'sad', look: [-1, 0] }) + line('M130 116l14 6', 13, ME[1]) + hand(144, 122, 13) + [[14, 168, 12], [30, 182, 8], [6, 146, 7]].map(([x, y, r]) => ball(x, y, r, '#b9aea4')).join(''),
  box: fill('M28 70 10 40l74-16 16 40zM172 70l18-30-74-16-16 40z', '#d99a5c') + fill('M28 66h144v28H28z', INK) + `<clipPath id="lid"><path d="M28 40h144v54H28z"/></clipPath><g clip-path="url(#lid)">${eyes(100, 88, 0.6, INK, { look: [0, -0.7] })}</g>` + fill('M24 92h152v94H24z', '#b9763a') + line('M84 124q0-17 17-17t17 15q0 11-17 16v6M101 164v1', 12, '#fff'),
  // ---------- Legendary ----------
  sore: fill('M42 188V92C42 44 66 16 100 16s58 28 58 76v96l-20-18-19 18-19-18-19 18-19-18z', '#fff') + line('M44 112q-34 6-36-34M156 112q34 6 36-34', 19, '#fff') + ball(8, 70, 14, '#fff') + ball(192, 70, 14, '#fff') +
    `<ellipse cx="80" cy="82" rx="14" ry="19" fill="${INK}"/><ellipse cx="122" cy="82" rx="14" ry="19" fill="${INK}"/>` + line('M58 50l34 15M144 50l-34 15', 11) + fill('M78 134q24-28 46 0z') + fill('M66 108q-9 14 0 19 9-5 0-19zM136 108q-9 14 0 19 9-5 0-19z', FOE[0]),
  one: star(100, 100, 1.9, ME[0], 6) + star(100, 100, 1.45, '#fff', 14) + fill('M66 62 104 26h26v118h20v30H76v-30h20V72l-18 16z') + eyes(110, 62, 0.24, '#d3122d', { look: [-0.4, 0.4] }),
  angle: fill('M34 118Q-6 96 6 48q26 6 40 40zM166 118q40-22 28-70-26 6-40 40z', '#fff') + line('M34 118Q-6 96 6 48q26 6 40 40M166 118q40-22 28-70-26 6-40 40', 8) + edged('M100 50 174 178H26z', '#a6e6ff', 11) + eyes(100, 134, 0.42, '#4fafc9', { look: [0, -0.4] }) + line('M86 164q14 9 28 0', 8, INK) + `<ellipse cx="100" cy="20" rx="42" ry="13" fill="none" stroke="${ME[0]}" stroke-width="12"/>`,
  rush: line('M130 186v-30', 18) + `<rect x="92" y="10" width="78" height="154" rx="22" fill="${INK}"/>` + ball(131, 46, 27, RED) + ball(131, 98, 18, '#6b5a1c') + ball(131, 138, 18, '#1f5a33') + eyes(131, 48, 0.24, WINE, { look: [-0.9, 0.4], mood: 'angry' }) + foe(48, 62, 0.34, { mood: 'sad', look: [1, 0] }) + foe(34, 132, 0.34, { mood: 'angry', look: [1, -0.4] }) + line('M176 60l16-8M178 84h18', 9),
  moon: line('M58 124q-24 10-20 34M142 124q24 8 22 26', 13) + ball(100, 88, 72, '#dcd3ff') + `<circle cx="100" cy="88" r="72" fill="none" stroke="${INK}" stroke-width="9"/>` + ball(136, 42, 9, '#b9a6e0') + ball(52, 122, 8, '#b9a6e0') + eyes(100, 84, 0.66, '#9d8ccf', { look: [0, 0.8] }) + line('M56 104q12 8 24 0M120 104q12 8 24 0', 5, '#8f7fb8') + line('M86 128h28', 8, INK) +
    fill('M90 150h20l-5 12 9 28-14 10-14-10 9-28z', '#d3122d') + edged('M146 148h36v36h-36z', ME[0], 7) + line('M184 158q12 4 0 16', 6) + line('M158 138q-4-8 2-14M172 138q-4-8 2-14', 5),
  cheque: put(96, 108, 1, `${edged('M-92-54H92V54H-92z', '#fff', 9)}${line('M-72-28h58M-72-6h40', 9, '#b9aea4')}${line('M-72 32q12-26 20 0t20-4 18 2 22-6', 7, FOE[1])}${fill('M52 26C18 2 14-10 14-20c0-24 30-26 38-6 8-20 38-18 38 6 0 10-4 22-38 46z', '#d3122d')}`, -8) + put(150, 44, 1, `${fill('M-10-46h20v72L0 46l-10-20z', INK)}${fill('M-10-46h20v14h-20z', ME[0])}`, 34),
  copy: put(100, 46, 1, edged('M-48-42h96v62h-96z', '#fff', 8) + put(0, -8, 0.26, face({ skin: FOE }))) + edged('M20 76h160q8 0 8 8v52H12V84q0-8 8-8z', '#fff') + fill('M34 88h132v13H34z', '#7dff9a') + ball(164, 118, 7, RED) + ball(142, 118, 7, INK) + fill('M40 128h120v14H40z', INK) + edged('M52 136h96v56H52z', '#fff', 8) + put(100, 164, 0.22, face({ skin: FOE })),
};

/** className: for the size. */
export const picture = (family: Family, className = 'picture'): string => `<svg class="${className}" viewBox="0 0 200 200" aria-hidden="true">${PICTURES[family]}</svg>`;
