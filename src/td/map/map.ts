/**
 * [INPUT]: 依赖 @/life/runtime 的 createLife，@/life/season 的 applyCalendar，@/life/signals 的 createSignals，@/render/index 的 createTownView，@/resolve 的解析器，../view/town 的 buildTown/planOf 与 groundY，../view/trees 的 spawnTrees，../view/camera 的 frameCamera，./scene 的 MAP_PLAN/MAP_FRAME/SITES，../hud/dom 的 h，../hud/icons 的 ICON，../progress 的存档，../route 的 toLevel，../sim/levels 的 LEVELS
 * [OUTPUT]: 对外提供 mountMap(root)：用同一套引擎把小岛画在 root 里，旗子与标牌叠在落点上；解锁时放"锁崩开 → 旗子升起 → 横幅"动画
 * [POS]: td/map 的战役地图：画风与关卡同源（同一个引擎、同一套墨线与纸卡片），关卡之间的路就是小岛上真的路；一关一关解锁，已解锁的可重玩
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { createLife } from '@/life/runtime';
import { applyCalendar } from '@/life/season';
import { createSignals } from '@/life/signals';
import { createTownView } from '@/render/index';
import { resolveDressing, resolveShape } from '@/resolve/index';
import { h } from '../hud/dom';
import { ICON } from '../hud/icons';
import { loadSeen, loadStars, saveSeen, topOpen, type Stars } from '../progress';
import { toLevel } from '../route';
import { LEVELS } from '../sim/levels';
import { frameCamera } from '../view/camera';
import { buildTown, groundY } from '../view/town';
import { spawnTrees } from '../view/trees';
import './map.css';
import { MAP_FRAME, MAP_PLAN, SITES } from './scene';

const FAR = LEVELS.length; // 下标 FAR 是"敬请期待"的远方
/** 底部详情面板让出的像素：镜头收在它上方，落点不被盖住 */
const PANEL_RESERVE = 170;
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
type State = 'locked' | 'open' | 'done';

/* ──────────────────────────────────────────────────────────────────────────
 *  旗子与锁：与 hud 同一支笔（墨线 + 粉彩填色），CSS 决定上色与动画
 * ────────────────────────────────────────────────────────────────────────── */
const LOCK = '<svg class="wm-lock" viewBox="-12 -12 24 24"><rect x="-8" y="-2" width="16" height="12" rx="3"/><path d="M-5 -2v-4a5 5 0 0 1 10 0v4" fill="none"/></svg>';
const FLAG = '<svg class="wm-flag" viewBox="0 0 40 44"><path class="pole" d="M6 44V2"/><path class="cloth" d="M6 4l30 10l-30 10z"/></svg>';

function nodeHtml(i: number): string {
  const far = i === FAR;
  const stars = [0, 1, 2].map(() => `<span>${ICON.star}</span>`).join('');
  return `<div class="wm-pin"><b>${far ? '?' : i + 1}</b>${LOCK}${FLAG}</div>` +
    `<span class="wm-name">${far ? '敬请期待' : LEVELS[i]!.name}</span><i class="wm-stars">${stars}</i>`;
}

export function mountMap(root: HTMLElement): void {
  const wm = h('div', 'wm');
  const canvas = h('canvas', 'wm-canvas');
  const layer = h('div', 'wm-nodes');
  const nodes = SITES.map((_, i) => h('div', 'wm-node', nodeHtml(i)));
  layer.append(...nodes);
  const stars: Stars = loadStars();
  const top = topOpen(stars, LEVELS.length);
  let shown = Math.min(loadSeen(), top);
  let picked = shown - 1;

  const title = h('div', 'td-card wm-title', `<h1>战役地图</h1><span>${Math.min(top, LEVELS.length)} / ${LEVELS.length} 关已开放</span>`);
  const panel = h('div', 'td-card wm-panel');
  const banner = h('div', 'td-card wm-banner');
  banner.hidden = true;
  wm.append(canvas, layer, title, panel, banner);
  root.append(wm);

  /* ── 引擎：与关卡同一套启动流程，只是换成地图的城镇输入 ───────────────── */
  const view = createTownView(canvas);
  const signals = createSignals(MAP_PLAN.seed);
  signals.hold('day');
  applyCalendar(signals, 'summer', 'clear', true);
  const life = createLife(view.stage, signals);
  const { world, terrain } = buildTown(MAP_PLAN);
  const shape = resolveShape(world, terrain);
  const dressing = resolveDressing(shape);
  view.setTown(shape, dressing);
  life.sync({ shape, dressing });
  view.drawSeen?.();
  spawnTrees(view.stage, MAP_PLAN);

  /** 旗子钉在落点的地面上：每次改窗口大小都重新投影 */
  function place(): void {
    view.resize(innerWidth, innerHeight);
    frameCamera(view, innerWidth, innerHeight, MAP_FRAME, PANEL_RESERVE);
    SITES.forEach(([x, z], i) => {
      const [px, py] = view.worldToScreen([x, groundY() + 0.6, z]);
      Object.assign(nodes[i]!.style, { left: `${px}px`, top: `${py}px` });
    });
  }
  addEventListener('resize', place);
  place();

  let last = performance.now();
  (function frame(now: number): void {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    life.update(signals.advance(dt));
    view.render(signals);
    requestAnimationFrame(frame);
  })(last);

  /* ── 状态：shown 之前的关卡都是 open/done，之后是 locked ─────────────── */
  const stateOf = (i: number): State => (i > shown - 1 ? 'locked' : (stars[i + 1] ?? 0) > 0 ? 'done' : 'open');

  function paint(): void {
    nodes.forEach((el, i) => {
      const n = i < LEVELS.length ? (stars[i + 1] ?? 0) : 0;
      el.className = `wm-node ${stateOf(i)}${i === picked ? ' sel' : ''}`;
      el.querySelectorAll('.wm-stars span').forEach((s, k) => s.classList.toggle('on', k < n));
    });
    fill();
  }

  /* ── 面板：选中关的名字、简介、星数与出征按钮 ───────────────────────── */
  function fill(): void {
    const lv = LEVELS[picked];
    if (!lv) return void (panel.innerHTML = `<h2>远方</h2><p>更多关卡正在路上，敬请期待。</p>`);
    const mark = stateOf(picked);
    const n = stars[lv.id] ?? 0;
    panel.innerHTML = mark === 'locked'
      ? `<h2>第 ${lv.id} 关 · ${lv.name}</h2><p>通过第 ${lv.id - 1} 关，就能解锁这里。</p>`
      : `<h2>第 ${lv.id} 关 · ${lv.name}<i>${'★'.repeat(n)}${'☆'.repeat(3 - n)}</i></h2><p>${lv.brief}</p>`;
    if (mark === 'locked') return;
    const go = h('button', 'td-btn td-go', mark === 'done' ? '再次出征' : '出征！');
    go.onclick = () => toLevel(lv.id);
    panel.append(go);
  }

  function pick(i: number): void {
    picked = i;
    paint();
    if (stateOf(i) !== 'locked') return;
    nodes[i]!.classList.add('shake');
    setTimeout(() => nodes[i]!.classList.remove('shake'), 500);
  }
  nodes.forEach((el, i) => (el.onclick = () => pick(i)));
  addEventListener('keydown', (ev) => ev.key === 'Enter' && panel.querySelector<HTMLButtonElement>('.td-go')?.click());

  /* ── 解锁动画：锁崩开、火花迸出、旗子升起，横幅报喜 ───────────────── */
  function burst(el: HTMLElement): void {
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2, r = 44 + (k % 3) * 14;
      const s = h('i', 'wm-spark');
      Object.assign(s.style, { '--dx': `${Math.cos(a) * r}px`, '--dy': `${Math.sin(a) * r}px` });
      el.append(s);
      setTimeout(() => s.remove(), 1100);
    }
  }

  async function unlock(i: number): Promise<void> {
    nodes[i]!.classList.add('breaking');
    await sleep(700);
    shown = i + 1;
    picked = i;
    paint();
    const el = nodes[i]!;
    el.classList.add('pop');
    burst(el);
    banner.innerHTML = `${ICON.star}<span>新关卡解锁 · 第 ${i + 1} 关 ${LEVELS[i]!.name}</span>`;
    banner.hidden = false;
    banner.classList.remove('show');
    void banner.offsetWidth;
    banner.classList.add('show');
    saveSeen(i + 1);
    await sleep(1800);
    banner.hidden = true;
    el.classList.remove('pop');
  }

  paint();
  void (async () => {
    await sleep(900);
    for (let i = shown; i < top; i++) await unlock(i);
  })();
}
