/**
 * [INPUT]: 依赖 ./icons 的 ICON，./dom 的 h，./codex 的 createCodex，../sim 的 Sim/SPELLS/earlyBonus/stars/CodexId
 * [OUTPUT]: 对外提供 createHud(root, handlers) → { codex, update(sim, ui), toast(text), brief(sim, onStart), leave(onClose), end(sim, onAgain) }，HudState 类型
 * [POS]: td/hud 的常驻界面：左上资源条、右上回地图/图鉴/速度/暂停/重开、左下技能、右下"开战"按钮、开场/回地图确认/结算卡片、最上层的图鉴弹窗
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { CodexId } from '../sim/codex';
import { SPELLS, type SpellKind } from '../sim/data';
import { earlyBonus, stars } from '../sim/sim';
import type { Sim } from '../sim/state';
import { createCodex } from './codex';
import { h } from './dom';
import { ICON } from './icons';

export interface HudHandlers {
  callWave(): void;
  spell(kind: SpellKind): void;
  speed(): void;
  pause(): void;
  restart(): void;
  /** 回战役地图（整页重载） */
  toMap(): void;
  /** 地图按钮：打开"回地图？"确认卡 */
  leave(): void;
  /** 图鉴头像（PNG dataURL） */
  portrait(id: CodexId): string;
  /** 图鉴开/关：main 据此暂停与恢复战局 */
  codexToggle(open: boolean): void;
}

export interface HudState {
  speed: number;
  paused: boolean;
  armed: SpellKind | null;
}

/* ──────────────────────────────────────────────────────────────────────────
 *  每个控件 = 建一次 DOM + update 里只改文字与属性
 * ────────────────────────────────────────────────────────────────────────── */
function topBar(root: HTMLElement) {
  const bar = h('div', 'td-card td-top');
  const lives = h('span', 'td-stat', `${ICON.heart}<b></b>`);
  const gold = h('span', 'td-stat', `${ICON.coin}<b></b>`);
  const wave = h('span', 'td-stat', `${ICON.skull}<b></b>`);
  bar.append(lives, gold, wave);
  root.append(bar);
  const set = (el: HTMLElement, v: string): void => {
    const b = el.querySelector('b')!;
    if (b.textContent !== v) b.textContent = v;
  };
  return (s: Sim): void => {
    set(lives, String(s.lives));
    set(gold, String(Math.floor(s.gold)));
    set(wave, `第 ${Math.min(s.wave, s.level.waves.length)} / ${s.level.waves.length} 波`);
  };
}

function controls(root: HTMLElement, hd: HudHandlers, openCodex: () => void) {
  const box = h('div', 'td-card td-controls');
  const speed = h('button', 'td-btn', `${ICON.fast}<span>1×</span>`);
  const pause = h('button', 'td-btn', ICON.pause);
  const again = h('button', 'td-btn', ICON.restart);
  const map = h('button', 'td-btn', ICON.map);
  const book = h('button', 'td-btn', ICON.book);
  speed.title = '加速 (F)';
  pause.title = '暂停 (空格)';
  again.title = '重新开始';
  map.title = '战役地图';
  book.title = '图鉴 (C)';
  speed.onclick = hd.speed;
  pause.onclick = hd.pause;
  again.onclick = hd.restart;
  map.onclick = hd.leave;
  book.onclick = openCodex;
  box.append(map, book, speed, pause, again);
  root.append(box);
  return (ui: HudState): void => {
    speed.querySelector('span')!.textContent = `${ui.speed}×`;
    pause.innerHTML = ui.paused ? ICON.play : ICON.pause;
  };
}

function spells(root: HTMLElement, hd: HudHandlers) {
  const box = h('div', 'td-spells');
  const kinds: SpellKind[] = ['reinforce', 'meteor'];
  const btns = kinds.map((k, i) => {
    const b = h('button', 'td-card td-spell', `${ICON[k]}<i class="td-cd"></i><span>${SPELLS[k].name}<kbd>${i + 1}</kbd></span>`);
    b.title = SPELLS[k].blurb;
    b.onclick = () => hd.spell(k);
    box.append(b);
    return b;
  });
  root.append(box);
  return (s: Sim, ui: HudState): void => {
    kinds.forEach((k, i) => {
      const b = btns[i]!, left = s.cooldown[k] / SPELLS[k].cooldown;
      b.classList.toggle('armed', ui.armed === k);
      b.classList.toggle('cooling', left > 0);
      (b.querySelector('.td-cd') as HTMLElement).style.setProperty('--left', String(left));
    });
  };
}

/** 开战按钮钉在右下角，永远不压在战场上；只在可以开下一波时出现 */
function gateButton(root: HTMLElement, hd: HudHandlers) {
  const b = h('button', 'td-gate', `${ICON.skull}<span></span>`);
  b.onclick = (ev) => {
    ev.stopPropagation();
    hd.callWave();
  };
  b.addEventListener('pointerdown', (ev) => ev.stopPropagation());
  root.append(b);
  return (s: Sim): void => {
    const ready = s.status === 'play' && s.wave < s.level.waves.length && s.queue.length === 0;
    b.hidden = !ready;
    if (b.hidden) return;
    const bonus = earlyBonus(s);
    const text = s.wave === 0 ? '开战！' : `下一波 ${Math.ceil(s.waveTimer)}s · +${bonus}`;
    const span = b.querySelector('span')!;
    if (span.textContent !== text) span.textContent = text;
  };
}

interface Action {
  label: string;
  run: () => void;
  /** 次要按钮：不抢主按钮的黄 */
  plain?: boolean;
}

function cardLayer(root: HTMLElement) {
  const veil = h('div', 'td-veil');
  veil.hidden = true;
  root.append(veil);
  return (html: string, actions: readonly Action[], extra?: HTMLElement): void => {
    veil.replaceChildren();
    const card = h('div', 'td-card td-dialog', html);
    if (extra) card.append(extra);
    const row = h('div', 'td-actions');
    for (const a of actions) {
      const b = h('button', `td-btn td-go${a.plain ? ' td-plain' : ''}`, a.label);
      b.onclick = () => {
        veil.hidden = true;
        a.run();
      };
      row.append(b);
    }
    card.append(row);
    veil.append(card);
    veil.hidden = false;
  };
}

export function createHud(root: HTMLElement, hd: HudHandlers) {
  const ui = h('div', 'td-ui');
  root.append(ui);
  const top = topBar(ui), ctl = controls(ui, hd, () => codex.toggle()), sp = spells(ui, hd), gate = gateButton(ui, hd), card = cardLayer(ui);
  const codex = createCodex(ui, { portrait: hd.portrait, toggle: hd.codexToggle }); // 最后挂载：盖住一切
  const toastEl = h('div', 'td-card td-toast');
  toastEl.hidden = true;
  ui.append(toastEl);
  let toastTimer = 0;

  return {
    codex,
    update(s: Sim, state: HudState): void {
      top(s);
      ctl(state);
      sp(s, state);
      gate(s);
    },
    toast(text: string): void {
      toastEl.textContent = text;
      toastEl.hidden = false;
      clearTimeout(toastTimer);
      toastTimer = window.setTimeout(() => (toastEl.hidden = true), 1800);
    },
    brief(s: Sim, onStart: () => void): void {
      card(
        `<h1>小城守卫战</h1><h2>第 ${s.level.id} 关 · ${s.level.name}</h2><p>${s.level.brief}</p>
         <ul><li>点空地：建造弓箭塔 / 兵营 / 法师塔 / 炮台</li><li>点塔：升级、出售、设置集结点</li><li>画面固定，整条路都在屏幕里 · 空格暂停 · F 加速 · 1/2 技能</li></ul>`,
        [{ label: '开始防守', run: onStart }, { label: '回到地图', run: hd.toMap, plain: true }],
      );
    },
    leave(onClose: () => void): void {
      card(`<h1>回到地图？</h1><p>这一局的进度不会保留。</p>`, [{ label: '继续战斗', run: onClose }, { label: '回到地图', run: hd.toMap, plain: true }]);
    },
    end(s: Sim, onAgain: () => void): void {
      const n = stars(s);
      const starRow = [0, 1, 2].map((i) => `<span class="td-star${i < n ? ' on' : ''}">${ICON.star}</span>`).join('');
      const map: Action = { label: '回到地图', run: hd.toMap };
      if (s.status !== 'won') return card(`<h1>镇子失守</h1><p>蛮族冲进了镇子……再试一次？</p>`, [{ label: '再来一局', run: onAgain }, { ...map, plain: true }]);
      card(`<h1>胜利！</h1><div class="td-stars">${starRow}</div><p>剩余生命 ${s.lives}，镇子保住了。</p>`, [map, { label: '再来一局', run: onAgain, plain: true }]);
    },
  };
}

export type Hud = ReturnType<typeof createHud>;
