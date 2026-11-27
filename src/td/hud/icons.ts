/**
 * [INPUT]: 无依赖
 * [OUTPUT]: 对外提供 ICON 字典（内联 SVG 字符串）
 * [POS]: td/hud 的图标库：墨线 + 粉彩填色的手绘小图，菜单与 HUD 共用
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

const svg = (body: string): string =>
  `<svg viewBox="0 0 32 32" fill="none" stroke="#3a2f2a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const ICON = {
  archer: svg('<path d="M9 4c9 4 9 20 0 24" fill="#f3e8d0"/><path d="M9 4v24"/><path d="M6 16h20"/><path d="M22 12l4 4-4 4" fill="#e56b58"/><path d="M6 14l-2 2 2 2"/>'),
  barracks: svg('<path d="M16 4l10 4v8c0 6-5 10-10 12C11 26 6 22 6 16V8z" fill="#aacdee"/><path d="M16 9v14M11 14h10"/>'),
  mage: svg('<path d="M16 3l5 9-5 16-5-16z" fill="#c6b2ff"/><path d="M11 12h10"/><path d="M5 8l2 2M27 8l-2 2M4 18h3M25 18h3"/>'),
  artillery: svg('<circle cx="11" cy="22" r="5" fill="#c99764"/><path d="M12 19l12-9 3 4-12 9z" fill="#8d8f99"/><circle cx="25" cy="25" r="2.5" fill="#4b4a55"/>'),
  upgrade: svg('<path d="M16 5l9 10h-5v11h-8V15H7z" fill="#ffd96e"/>'),
  sell: svg('<circle cx="16" cy="16" r="10" fill="#ffd96e"/><path d="M16 10v12M13 13h5a2 2 0 010 4h-4a2 2 0 000 4h5"/>'),
  rally: svg('<path d="M9 28V5"/><path d="M9 6c6-3 9 3 16 0v10c-7 3-10-3-16 0z" fill="#ffd96e"/>'),
  heart: svg('<path d="M16 27S4 19 4 11a6 6 0 0112-1 6 6 0 0112 1c0 8-12 16-12 16z" fill="#e56b58"/>'),
  coin: svg('<ellipse cx="16" cy="17" rx="11" ry="10" fill="#ffd96e"/><ellipse cx="16" cy="15" rx="11" ry="10" fill="#ffd96e"/><path d="M16 10v10"/>'),
  skull: svg('<path d="M7 15a9 9 0 0118 0v5h-3v5H10v-5H7z" fill="#fdfaf3"/><circle cx="12.5" cy="15.5" r="2.2" fill="#3a2f2a"/><circle cx="19.5" cy="15.5" r="2.2" fill="#3a2f2a"/><path d="M14 25v-3M18 25v-3"/>'),
  meteor: svg('<circle cx="20" cy="20" r="6" fill="#e56b58"/><path d="M15 15L5 5M18 13L11 3M13 18L3 11" stroke="#bb5a4d"/>'),
  reinforce: svg('<path d="M6 26v-5a5 5 0 0110 0v5" fill="#d9e3a4"/><circle cx="11" cy="12" r="4" fill="#f3c59a"/><path d="M16 26v-5a5 5 0 0110 0v5" fill="#d9e3a4"/><circle cx="21" cy="12" r="4" fill="#f3c59a"/>'),
  pause: svg('<path d="M11 7v18M21 7v18" stroke-width="3.5"/>'),
  play: svg('<path d="M10 6l15 10-15 10z" fill="#b0dcc6"/>'),
  fast: svg('<path d="M5 8l10 8-10 8zM16 8l10 8-10 8z" fill="#ffd96e"/>'),
  restart: svg('<path d="M25 16a9 9 0 11-3-6.7"/><path d="M23 4v6h-6"/>'),
  star: svg('<path d="M16 3l4 8.5 9 1.2-6.6 6.2 1.7 9L16 23.5 7.9 28l1.7-9L3 12.7l9-1.2z" fill="#ffd96e"/>'),
} as const;

export type IconName = keyof typeof ICON;
