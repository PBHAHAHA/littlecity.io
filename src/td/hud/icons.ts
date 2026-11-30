/**
 * [INPUT]: 无依赖
 * [OUTPUT]: 对外提供 ICON 字典（内联 SVG 字符串）
 * [POS]: td/hud 的图标库：墨线 + 粉彩填色的手绘小图，菜单与 HUD 共用；
 *        塔与技能图标用 rod（深墨粗线打底 + 浅色细线压上）画出带轮廓的木头/金属，高光取半边浅色，颜色与场上的塔同源
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

const svg = (body: string): string =>
  `<svg viewBox="0 0 32 32" fill="none" stroke="#3a2f2a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

const INK = '#3a2f2a';
/** 有轮廓的杆件：深墨粗线打底、浅色细线压上，读作"描了边的木头/金属" */
const rod = (d: string, color: string, w = 2): string =>
  `<path d="${d}" stroke="${INK}" stroke-width="${w + 2.4}"/><path d="${d}" stroke="${color}" stroke-width="${w}"/>`;
/** 四角星火花 */
const spark = (x: number, y: number, r: number, fill: string): string =>
  `<path d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z" fill="${fill}" stroke="#a9812b" stroke-width="0.9"/>`;
/** 一个小兵：身子、脸、头盔（圆顶），cx 为中线，top 为头心的 y */
const guy = (cx: number, top: number, w: number, body: string): string =>
  `<path d="M${cx - w} 29V${top + 9}a${w} ${w} 0 0 1 ${2 * w} 0V29Z" fill="${body}"/>` +
  `<circle cx="${cx}" cy="${top}" r="4.3" fill="#f3c59a"/>` +
  `<path d="M${cx - 4.8} ${top - 0.6}A4.8 4.8 0 0 1 ${cx + 4.8} ${top - 0.6}Z" fill="#aab0bd"/>` +
  `<path d="M${cx - 1.6} ${top + 1.2}h0M${cx + 1.6} ${top + 1.2}h0" stroke-width="1.7"/>`;

export const ICON = {
  archer: svg(
    rod('M12 4C26 9 26 23 12 28', '#d9a066', 2.2) +
      '<path d="M12 4L8 16L12 28" stroke-width="1.3"/>' +
      rod('M7 16H25', '#f3e8d0', 1.4) +
      '<path d="M22 11.5L30 16L22 20.5Z" fill="#e56b58"/>' +
      '<path d="M9 16L3.2 11.8L5.6 16L3.2 20.2Z" fill="#e56b58" stroke-width="1.5"/>',
  ),
  barracks: svg(
    '<path d="M16 3.5L27 7.5V16C27 22.5 22 26.5 16 29C10 26.5 5 22.5 5 16V7.5Z" fill="#7fa8dc"/>' +
      '<path d="M16 3.5L5 7.5V16C5 22.5 10 26.5 16 29Z" fill="#a9c9ee" stroke="none"/>' +
      '<path d="M16 3.5L27 7.5V16C27 22.5 22 26.5 16 29C10 26.5 5 22.5 5 16V7.5Z"/>' +
      rod('M16 9V20', '#eef0f5', 2) +
      '<path d="M13.4 9L16 4.6L18.6 9Z" fill="#eef0f5" stroke-width="1.4"/>' +
      rod('M11.5 20.5H20.5', '#ffd96e', 1.8) +
      rod('M16 21.5V25', '#c99764', 1.6),
  ),
  mage: svg(
    '<path d="M16 2.5L25 12L16 29.5L7 12Z" fill="#a98bf0"/>' +
      '<path d="M16 2.5L7 12L16 29.5Z" fill="#cdbbff" stroke="none"/>' +
      '<path d="M7 12H25M16 2.5L11.5 12L16 29.5M16 2.5L20.5 12L16 29.5" stroke-width="1.2"/>' +
      '<path d="M16 2.5L25 12L16 29.5L7 12Z"/>' +
      '<path d="M10.5 9.5L12.5 6.8" stroke="#fff" stroke-width="1.7"/>' +
      spark(4.5, 6.5, 3.2, '#ffd96e') +
      spark(27.5, 6, 2.8, '#fff3b0') +
      spark(27.5, 23, 3, '#ffd96e') +
      spark(5, 23.5, 2.4, '#fff3b0'),
  ),
  artillery: svg(
    '<g transform="rotate(-30 15 17)">' +
      '<circle cx="5.5" cy="17" r="3.2" fill="#6b6c78"/>' +
      '<rect x="6" y="12.5" width="21" height="9" rx="3" fill="#8d8f99"/>' +
      '<path d="M8.5 15H24" stroke="#c4c6d0" stroke-width="1.6"/>' +
      '<path d="M12 12.5V21.5M21 12.5V21.5" stroke-width="1.6"/>' +
      '<rect x="25" y="11.5" width="3.6" height="11" rx="1.6" fill="#6b6c78"/>' +
      '</g>' +
      '<path d="M4.5 29H24L21 22.5H8Z" fill="#c99764"/>' +
      '<circle cx="12" cy="24.5" r="6" fill="#d9a066"/>' +
      '<path d="M12 18.5V30.5M6 24.5H18M7.8 20.3L16.2 28.7M16.2 20.3L7.8 28.7" stroke-width="1.1"/>' +
      '<circle cx="12" cy="24.5" r="1.7" fill="#3a2f2a"/>' +
      spark(28, 6, 3.4, '#ffd96e'),
  ),
  upgrade: svg('<path d="M16 5l9 10h-5v11h-8V15H7z" fill="#ffd96e"/>'),
  sell: svg('<circle cx="16" cy="16" r="10" fill="#ffd96e"/><path d="M16 10v12M13 13h5a2 2 0 010 4h-4a2 2 0 000 4h5"/>'),
  rally: svg('<path d="M9 28V5"/><path d="M9 6c6-3 9 3 16 0v10c-7 3-10-3-16 0z" fill="#ffd96e"/>'),
  heart: svg('<path d="M16 27S4 19 4 11a6 6 0 0112-1 6 6 0 0112 1c0 8-12 16-12 16z" fill="#e56b58"/>'),
  coin: svg('<ellipse cx="16" cy="17" rx="11" ry="10" fill="#ffd96e"/><ellipse cx="16" cy="15" rx="11" ry="10" fill="#ffd96e"/><path d="M16 10v10"/>'),
  skull: svg('<path d="M7 15a9 9 0 0118 0v5h-3v5H10v-5H7z" fill="#fdfaf3"/><circle cx="12.5" cy="15.5" r="2.2" fill="#3a2f2a"/><circle cx="19.5" cy="15.5" r="2.2" fill="#3a2f2a"/><path d="M14 25v-3M18 25v-3"/>'),
  meteor: svg(
    '<path d="M24 13C18 11 14 7 10.5 2C10 6 10.5 9 12 11.5C8.5 9.5 5 6.5 2 2.5C1.5 8 3.5 12.5 8 16C5 15.5 3.5 13.5 2.5 11C3 16 6 19.5 12.5 22.5Z" fill="#f08a4b" stroke-width="1.6"/>' +
      '<path d="M20 15.5C16 13.5 13.5 10.5 11.5 7C11.5 10 12.5 12.5 14.5 14.5C11.5 13 8.5 10.5 6.5 8C6.5 11.5 9 14.5 13.5 17.5Z" fill="#ffd96e" stroke="none"/>' +
      '<circle cx="21" cy="21" r="8" fill="#e56b58"/>' +
      '<path d="M15.2 17.5A7 7 0 0 1 21 14" stroke="#ffb08a" stroke-width="2"/>' +
      '<circle cx="24" cy="19" r="1.7" fill="#b84d44" stroke-width="1.1"/>' +
      '<circle cx="19" cy="24.5" r="2.1" fill="#b84d44" stroke-width="1.1"/>' +
      '<circle cx="25.5" cy="25" r="1.2" fill="#b84d44" stroke-width="1"/>',
  ),
  reinforce: svg(
    rod('M5.5 7V27', '#c99764', 1.2) +
      '<path d="M3.6 7.5L5.5 2.5L7.4 7.5Z" fill="#dfe2ea" stroke-width="1.4"/>' +
      guy(12, 14, 6.5, '#8fc27d') +
      guy(21.5, 11.5, 7.5, '#6d8ccf') +
      '<path d="M21.5 6.3Q25 3.8 26.5 6.8" stroke="#e56b58" stroke-width="2.2"/>',
  ),
  pause: svg('<path d="M11 7v18M21 7v18" stroke-width="3.5"/>'),
  play: svg('<path d="M10 6l15 10-15 10z" fill="#b0dcc6"/>'),
  fast: svg('<path d="M5 8l10 8-10 8zM16 8l10 8-10 8z" fill="#ffd96e"/>'),
  restart: svg('<path d="M25 16a9 9 0 11-3-6.7"/><path d="M23 4v6h-6"/>'),
  book: svg('<path d="M4 7c5-2 9-2 12 1v19c-3-3-7-3-12-1z" fill="#f3e8d0"/><path d="M28 7c-5-2-9-2-12 1v19c3-3 7-3 12-1z" fill="#d9e3a4"/><path d="M8 12c2-.6 4-.6 5 0M19 12c1-.6 3-.6 5 0"/>'),
  map: svg('<path d="M4 8l8-3 8 3 8-3v19l-8 3-8-3-8 3z" fill="#d9e3a4"/><path d="M12 5v19M20 8v19" stroke-width="1.4"/><path d="M21.5 12l3 3M24.5 12l-3 3" stroke="#e56b58" stroke-width="2"/>'),
  star: svg('<path d="M16 3l4 8.5 9 1.2-6.6 6.2 1.7 9L16 23.5 7.9 28l1.7-9L3 12.7l9-1.2z" fill="#ffd96e"/>'),
} as const;

export type IconName = keyof typeof ICON;
