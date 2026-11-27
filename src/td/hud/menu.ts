/**
 * [INPUT]: 依赖 ./icons 的 ICON，../sim 的 TOWERS/TOWER_ORDER/SELL_RATE/towerSpent 与 Sim
 * [OUTPUT]: 对外提供 createMenu(root, handlers) → { show(sim, slot, px, py), hide() }，MenuHover 类型
 * [POS]: td/hud 的径向菜单：空塔位弹出四种塔，已建塔弹出升级/出售/集结。只在内容变化时重绘 DOM
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { SELL_RATE, TOWER_ORDER, TOWERS, towerSpent, type TowerKind } from '../sim/data';
import type { Sim } from '../sim/state';
import { ICON } from './icons';

/** 鼠标悬停的按钮：main 用它画射程预览 */
export type MenuHover = { kind: TowerKind; level: number } | null;

export interface MenuHandlers {
  build(kind: TowerKind): void;
  upgrade(): void;
  sell(): void;
  rally(): void;
  hover(h: MenuHover): void;
}

interface Item {
  icon: string;
  label: string;
  cost?: number;
  enabled: boolean;
  tip: string;
  hover: MenuHover;
  act: () => void;
}

/* ──────────────────────────────────────────────────────────────────────────
 *  按钮沿圆周排开：n 个按钮从正上方顺时针
 * ────────────────────────────────────────────────────────────────────────── */
function itemsFor(sim: Sim, slot: number, h: MenuHandlers): Item[] {
  const t = sim.towers[slot];
  if (!t) {
    return TOWER_ORDER.map((kind) => {
      const info = TOWERS[kind], cost = info.levels[0]!.cost;
      return { icon: ICON[kind], label: info.name, cost, enabled: sim.gold >= cost, tip: `${info.name}：${info.blurb}`, hover: { kind, level: 0 }, act: () => h.build(kind) };
    });
  }
  const info = TOWERS[t.kind], next = info.levels[t.level + 1];
  const items: Item[] = [];
  if (next) items.push({ icon: ICON.upgrade, label: '升级', cost: next.cost, enabled: sim.gold >= next.cost, tip: `升到 ${t.level + 2} 级`, hover: { kind: t.kind, level: t.level + 1 }, act: h.upgrade });
  else items.push({ icon: ICON.star, label: '满级', enabled: false, tip: '已经满级', hover: null, act: () => undefined });
  if (t.kind === 'barracks') items.push({ icon: ICON.rally, label: '集结', enabled: true, tip: '点击路面设置集结点', hover: null, act: h.rally });
  const refund = Math.floor(towerSpent(t.kind, t.level) * SELL_RATE);
  items.push({ icon: ICON.sell, label: `出售 +${refund}`, enabled: true, tip: `退还 ${refund} 金`, hover: null, act: h.sell });
  return items;
}

export function createMenu(root: HTMLElement, h: MenuHandlers) {
  const el = document.createElement('div');
  el.className = 'td-menu';
  el.hidden = true;
  root.append(el);
  let key = '';

  function render(items: Item[]): void {
    el.replaceChildren();
    const n = items.length, R = 62;
    items.forEach((it, i) => {
      const a = -Math.PI / 2 + (i / n) * Math.PI * 2 + (n === 2 ? Math.PI / 2 : 0);
      const b = document.createElement('button');
      b.className = 'td-orb';
      b.disabled = !it.enabled;
      b.style.transform = `translate(${Math.cos(a) * R}px, ${Math.sin(a) * R}px)`;
      b.innerHTML = `${it.icon}${it.cost !== undefined ? `<span class="td-cost">${it.cost}</span>` : ''}`;
      b.title = it.tip;
      b.setAttribute('aria-label', it.label);
      b.addEventListener('pointerdown', (ev) => ev.stopPropagation());
      b.addEventListener('click', (ev) => {
        ev.stopPropagation();
        it.act();
      });
      b.addEventListener('pointerenter', () => h.hover(it.hover));
      b.addEventListener('pointerleave', () => h.hover(null));
      el.append(b);
    });
  }

  return {
    show(sim: Sim, slot: number, px: number, py: number): void {
      const items = itemsFor(sim, slot, h);
      const k = `${slot}|${items.map((i) => `${i.label}${i.enabled}`).join()}`;
      if (k !== key) {
        key = k;
        render(items);
      }
      el.hidden = false;
      el.style.left = `${px}px`;
      el.style.top = `${py}px`;
    },
    hide(): void {
      if (el.hidden) return;
      el.hidden = true;
      key = '';
      h.hover(null);
    },
  };
}

export type Menu = ReturnType<typeof createMenu>;
