/**
 * [INPUT]: 无依赖（只用 DOM）
 * [OUTPUT]: 对外提供 h(tag, cls, html) 建元素小工具
 * [POS]: td/hud 的 DOM 工具，hud.ts 与 codex.ts 共用，避免互相引用
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

export const h = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, html = ''): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  e.className = cls;
  e.innerHTML = html;
  return e;
};
