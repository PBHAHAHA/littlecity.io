/**
 * [INPUT]: 依赖 ./progress 的存档，./route 的换页，./sim/levels 的关卡表，依赖 @/render/index 的 createTownView，@/life 的 signals/runtime/season，@/resolve 的解析器，./sim、./view（含 portrait 头像烘焙）、./hud 全部
 * [OUTPUT]: 无导出；被 main.ts 在带 ?level=N 时动态载入，启动整局游戏
 * [POS]: td 的一局游戏：URL ?level=N 定关 → 引擎世界 → 每帧 sim.step → drawer.sync → view.render → overlay/hud；
 *        选关不在这里，在 map/ 的战役地图；离开一局 = 整页回到地图
 *        玩家输入在这里被翻译成 sim 命令；交互模式（选塔位/设集结/放技能）也只在这里
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import './hud/td.css';
import { createLife } from '@/life/runtime';
import { applyCalendar } from '@/life/season';
import { createSignals } from '@/life/signals';
import { createTownView } from '@/render/index';
import { resolveDressing, resolveShape } from '@/resolve/index';
import { createHud } from './hud/hud';
import { createMenu, type MenuHover } from './hud/menu';
import { SPELLS, TOWERS, type SpellKind } from './sim/data';
import { saveStars } from './progress';
import { levelOf } from './sim/levels';
import { levelFromUrl, toMap } from './route';
import { build, callWave, canRally, cast, sell, setRally, stars, step, upgrade } from './sim/sim';
import { createSim, type Sim } from './sim/state';
import { bindTap, frameCamera, groundAt } from './view/camera';
import { createDrawer, type Drawer } from './view/draw';
import { createOverlay, type Ring } from './view/overlay';
import { createPortraits } from './view/portrait';
import { buildTown, groundY, planOf } from './view/town';

/* ──────────────────────────────────────────────────────────────────────────
 *  引擎：Little City 的视图 + 生活系统，原样复用
 * ────────────────────────────────────────────────────────────────────────── */
const level = levelOf(levelFromUrl());
const canvas = document.getElementById('town') as HTMLCanvasElement;
const overlayCanvas = document.getElementById('overlay') as HTMLCanvasElement;
const view = createTownView(canvas);
const signals = createSignals(level.seed);
signals.hold(level.sky.part);
applyCalendar(signals, level.sky.season, 'clear', true);
const life = createLife(view.stage, signals);
const { world, terrain } = buildTown(planOf(level));
const shape = resolveShape(world, terrain);
const dressing = resolveDressing(shape);
view.setTown(shape, dressing);
life.sync({ shape, dressing });
view.drawSeen?.();
const overlay = createOverlay(overlayCanvas, view);

/* ──────────────────────────────────────────────────────────────────────────
 *  一局的状态：sim 是唯一真相；mode 是"玩家此刻在做什么"
 * ────────────────────────────────────────────────────────────────────────── */
type Mode = { k: 'idle' } | { k: 'slot'; slot: number } | { k: 'rally'; slot: number } | { k: 'spell'; spell: SpellKind };
let sim: Sim = createSim(level);
let drawer: Drawer = createDrawer(view.stage, level);
let mode: Mode = { k: 'idle' };
let hover: MenuHover = null;
let mouse: [number, number] = [0, 0];
let speed = 1;
let paused = true;
let ended = false;
let started = false;

// 图鉴：开着时战局暂停，关掉时只恢复"被它暂停的"那一次
let codexHeld = false;
const portrait = createPortraits({ view, stage: view.stage, signals, canvas, restore: resize });
const hud = createHud(document.body, {
  callWave: () => callWave(sim),
  spell: (k) => arm(k),
  speed: () => (speed = speed === 1 ? 2 : 1),
  pause: () => (paused = !paused),
  restart,
  toMap,
  leave: openLeave,
  portrait,
  codexToggle: (open) => {
    if (open) [codexHeld, paused] = [!paused, true];
    else if (codexHeld) [codexHeld, paused] = [false, false];
  },
});
const menu = createMenu(document.body, {
  build: (kind) => act(build(sim, slotOf(), kind), '金币不够'),
  upgrade: () => act(upgrade(sim, slotOf()), '金币不够'),
  sell: () => act(sell(sim, slotOf()), ''),
  rally: () => (mode = { k: 'rally', slot: slotOf() }),
  hover: (h) => (hover = h),
});

const slotOf = (): number => (mode.k === 'slot' || mode.k === 'rally' ? mode.slot : -1);

function act(ok: boolean, why: string): void {
  if (!ok && why) hud.toast(why);
  mode = { k: 'idle' };
}

function arm(k: SpellKind): void {
  if (sim.cooldown[k] > 0) return hud.toast(`${SPELLS[k].name} 冷却中`);
  mode = mode.k === 'spell' && mode.spell === k ? { k: 'idle' } : { k: 'spell', spell: k };
}

function brief(): void {
  hud.brief(sim, () => ([started, paused] = [true, false]));
}

/** 回地图的确认卡：打开时暂停，选"继续"回到打开前的样子（开场卡、结算卡、战局） */
function openLeave(): void {
  const was = paused;
  paused = true;
  hud.leave(() => {
    if (ended) hud.end(sim, restart);
    else if (started) paused = was;
    else brief();
  });
}

function restart(): void {
  drawer.dispose();
  sim = createSim(level);
  drawer = createDrawer(view.stage, level);
  mode = { k: 'idle' };
  ended = false;
  paused = false;
}

/* ──────────────────────────────────────────────────────────────────────────
 *  点击：按当前模式分派。地面点 → 塔位 / 集结点 / 技能落点
 * ────────────────────────────────────────────────────────────────────────── */
function slotNear(x: number, z: number): number {
  let best = -1, gap = 1.6;
  level.slots.forEach(([sx, sz], i) => {
    const d = Math.hypot(sx - x, sz - z);
    if (d < gap) [best, gap] = [i, d];
  });
  return best;
}

function tap(px: number, py: number): void {
  const [x, z] = groundAt(view, px, py);
  if (mode.k === 'spell') return act(cast(sim, mode.spell, x, z), '这里不能施放');
  if (mode.k === 'rally') return act(setRally(sim, mode.slot, x, z), '集结点要在路上、射程以内');
  const slot = slotNear(x, z);
  mode = slot >= 0 && !(mode.k === 'slot' && mode.slot === slot) ? { k: 'slot', slot } : { k: 'idle' };
}

bindTap(canvas, tap);
canvas.addEventListener('pointermove', (ev) => (mouse = [ev.clientX, ev.clientY]));
canvas.addEventListener('contextmenu', (ev) => {
  ev.preventDefault();
  mode = { k: 'idle' };
});
addEventListener('keydown', (ev) => {
  if (hud.codex.isOpen) return; // 图鉴开着：只有它自己的 Esc 起作用
  if (ev.key === 'c' || ev.key === 'C') hud.codex.toggle();
  else if (ev.key === 'Escape') mode = { k: 'idle' };
  else if (ev.key === ' ') paused = !paused;
  else if (ev.key === 'f' || ev.key === 'F') speed = speed === 1 ? 2 : 1;
  else if (ev.key === '1') arm('reinforce');
  else if (ev.key === '2') arm('meteor');
  else return;
  ev.preventDefault();
});

/* ──────────────────────────────────────────────────────────────────────────
 *  叠加层的圈：选中塔位的射程、悬停预览、集结点、技能范围
 * ────────────────────────────────────────────────────────────────────────── */
function rings(): Ring[] {
  const out: Ring[] = [];
  const slot = slotOf();
  if (slot >= 0) {
    const [x, z] = level.slots[slot]!;
    const t = sim.towers[slot];
    const show = hover ?? (t ? { kind: t.kind, level: t.level } : null);
    if (show) out.push({ x, z, r: TOWERS[show.kind].levels[show.level]!.range, tone: 'ok' });
  }
  const [mx, mz] = groundAt(view, ...mouse);
  if (mode.k === 'rally') out.push({ x: mx, z: mz, r: 0.6, tone: canRally(sim, mode.slot, mx, mz) ? 'ok' : 'bad' });
  if (mode.k === 'spell') out.push({ x: mx, z: mz, r: mode.spell === 'meteor' ? SPELLS.meteor.splash + 0.6 : 0.8, tone: 'spell' });
  return out;
}

function rallyFlag(): readonly [number, number] | null {
  const t = sim.towers[slotOf()];
  return t && t.kind === 'barracks' ? [t.rallyX, t.rallyZ] : null;
}

function syncMenu(): void {
  if (mode.k !== 'slot' || sim.status !== 'play') return menu.hide();
  const [x, z] = level.slots[mode.slot]!;
  const [px, py] = view.worldToScreen([x, groundY() + 0.6, z]);
  menu.show(sim, mode.slot, px, py);
}

function floatEvents(): void {
  for (const ev of sim.events) {
    if (ev.e === 'kill') overlay.float(ev.x, ev.z, `+${ev.gold}`);
    else if (ev.e === 'leak') hud.toast(`漏了一个！-${ev.lives} 生命`);
    else if (ev.e === 'wave') hud.toast(`第 ${ev.index + 1} 波来袭！`);
  }
}

/* ──────────────────────────────────────────────────────────────────────────
 *  主循环
 * ────────────────────────────────────────────────────────────────────────── */
function resize(): void {
  const w = innerWidth, h = innerHeight;
  view.resize(w, h);
  overlay.resize(w, h, Math.min(2, devicePixelRatio));
  frameCamera(view, w, h, level.frame);
}
addEventListener('resize', resize);
resize();

let last = performance.now();
function frame(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  life.update(signals.advance(dt));
  if (!paused) for (let left = dt * speed; left > 1e-6; left -= 1 / 30) step(sim, Math.min(1 / 30, left));
  drawer.sync(sim, paused ? 0 : dt * speed);
  drawer.showRally(rallyFlag());
  floatEvents();
  sim.events.length = 0;
  view.render(signals);
  overlay.draw(sim, rings(), dt);
  syncMenu();
  hud.update(sim, { speed, paused, armed: mode.k === 'spell' ? mode.spell : null });
  if (sim.status !== 'play' && !ended) {
    ended = true;
    if (sim.status === 'won') saveStars(level.id, stars(sim));
    hud.end(sim, restart);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
brief();

declare global {
  interface Window {
    __td?: { sim: () => Sim; view: typeof view };
  }
}
window.__td = { sim: () => sim, view };
