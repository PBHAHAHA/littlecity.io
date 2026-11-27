/**
 * [INPUT]: 依赖 ./dom 的 h，./icons 的 ICON，../sim/codex 的 CODEX/CodexEntry/CodexId
 * [OUTPUT]: 对外提供 createCodex(root, handlers) → { toggle(), close(), isOpen }，CodexHandlers 类型
 * [POS]: td/hud 的图鉴弹窗：上方一排角色头像页签（敌人 / 我方），下方大头像 + 简介 + 属性；
 *        头像由 main 借 view 烘焙后经 portrait 回调给入，弹窗开关通过 toggle 回调交给 main 暂停/恢复战局
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { CODEX, type CodexEntry, type CodexId } from '../sim/codex';
import { h } from './dom';
import { ICON } from './icons';

export interface CodexHandlers {
  /** 角色头像（PNG dataURL）；首次调用会烘焙全部头像 */
  portrait(id: CodexId): string;
  /** 弹窗开/关的通知：main 据此暂停与恢复战局 */
  toggle(open: boolean): void;
}

const SIDES: readonly { side: CodexEntry['side']; label: string }[] = [
  { side: 'enemy', label: '敌人' },
  { side: 'ally', label: '我方' },
];

const entryHtml = (e: CodexEntry, pic: string): string => `
  <div class="td-pic"><img src="${pic}" alt="${e.name}" draggable="false"></div>
  <div class="td-info">
    <h2>${e.name}<em class="${e.side}">${e.side === 'enemy' ? '敌人' : '我方'}</em></h2>
    <p>${e.blurb}</p>
    <dl class="td-stats">${e.stats.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
  </div>`;

export function createCodex(root: HTMLElement, hd: CodexHandlers) {
  const veil = h('div', 'td-veil td-codex');
  veil.hidden = true;
  const card = h('div', 'td-card td-book');
  const head = h('header', 'td-book-head', `<h1>${ICON.book}图鉴</h1>`);
  const close = h('button', 'td-btn td-x', '✕');
  const tabs = h('nav', 'td-tabs');
  const body = h('section', 'td-entry');
  close.title = '关闭 (Esc)';
  head.append(close);
  card.append(head, tabs, body);
  veil.append(card);
  root.append(veil);

  const pics = new Map<CodexId, string>();
  const tabOf = new Map<CodexId, HTMLButtonElement>();

  const select = (id: CodexId): void => {
    const e = CODEX.find((c) => c.id === id)!;
    body.innerHTML = entryHtml(e, pics.get(id) ?? '');
    for (const [k, b] of tabOf) b.classList.toggle('on', k === id);
  };

  /** 头像第一次要用时才烘焙；页签随之一次建好 */
  const build = (): void => {
    for (const { side, label } of SIDES) {
      tabs.append(h('span', 'td-tabs-label', label));
      for (const e of CODEX.filter((c) => c.side === side)) {
        const pic = hd.portrait(e.id);
        pics.set(e.id, pic);
        const b = h('button', 'td-tab', `<img src="${pic}" alt="" draggable="false"><span>${e.name}</span>`);
        b.onclick = () => select(e.id);
        tabs.append(b);
        tabOf.set(e.id, b);
      }
    }
  };

  const set = (open: boolean): void => {
    if (open === !veil.hidden) return;
    if (open && tabOf.size === 0) build();
    if (open && !body.firstChild) select(CODEX[0]!.id);
    veil.hidden = !open;
    hd.toggle(open);
  };

  close.onclick = () => set(false);
  veil.addEventListener('pointerdown', (ev) => {
    ev.stopPropagation();
    if (ev.target === veil) set(false);
  });
  addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && !veil.hidden) set(false);
  });

  return {
    toggle: (): void => set(!!veil.hidden),
    close: (): void => set(false),
    get isOpen(): boolean {
      return !veil.hidden;
    },
  };
}

export type Codex = ReturnType<typeof createCodex>;
