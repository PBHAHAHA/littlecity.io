/**
 * [INPUT]: 依赖 ./kit 的 route/g/forest/unique，依赖 ../path 的 P2，./types 的 Level/nearestRoad
 * [OUTPUT]: 对外提供 LEVEL_2（落叶谷口：两个虫洞、两条路汇成一条主干、7 个塔位、12 波、秋天）
 * [POS]: td/sim/levels 的第二关：Kingdom Rush 式"双入口汇流"，教玩家把火力押在汇合点；index.ts 收编
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { P2 } from '../path';
import { forest, g, route, unique } from './kit';
import { nearestRoad, type Level } from './types';

/* ──────────────────────────────────────────────────────────────────────────
 *  第二关：落叶谷口
 *  战场 20×20（第一关 14×14）：两个虫洞各在东北、东南，沿外圈绕到西边汇合，
 *  合成一条主干笔直东行，直通镇门。两个 U 形空地各 6 格高，塔位正好夹着主干；
 *  汇合点在西端，主干与两个 U 形口都在塔的射程里 —— 火力押在中间，别分散
 * ────────────────────────────────────────────────────────────────────────── */
const A = 0, B = 1;
const ROUTES = [
  route([[32, 18], [18, 18], [18, 24], [32, 24]]),
  route([[32, 30], [18, 30], [18, 24], [32, 24]]),
];
const GATE: P2 = [33, 24];

const SLOTS: readonly P2[] = [
  [22, 21], [26.5, 21], [30.5, 21],
  [22, 27], [26.5, 27], [30.5, 27],
  [14.5, 24],
];

/** 林子留空：离路 ≥ 2.4、离塔位 ≥ 3、离镇门 ≥ 4.5、离另一个虫洞 ≥ 3.5 */
const crowded = (x: number, z: number): boolean =>
  nearestRoad(ROUTES, x, z).gap < 2.4 ||
  SLOTS.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < 3) ||
  Math.hypot(GATE[0] - x, GATE[1] - z) < 4.5 ||
  ROUTES.some((r) => Math.hypot(r.portal[0] - x, r.portal[1] - z) < 3.5);

export const LEVEL_2: Level = {
  id: 2,
  name: '落叶谷口',
  brief: '这一回，蛮族从东北、东南<b>两个虫洞</b>同时杀来！<br>两路在西边汇合，再一起冲向镇门 —— 把火力押在汇合点。',
  seed: 2231,
  sky: { season: 'autumn', part: 'day' },
  gold: 380,
  lives: 20,
  frame: { x0: 14, z0: 16, x1: 34, z1: 32 },
  routes: ROUTES,
  slots: SLOTS,
  waves: [
    { groups: [g('raider', 5, 1.6, 0, A), g('raider', 5, 1.6, 2, B)] },
    { groups: [g('raider', 7, 1.3, 0, A), g('runner', 6, 0.9, 4, B)] },
    { groups: [g('runner', 8, 0.8, 0, A), g('runner', 8, 0.8, 1, B), g('raider', 6, 1.2, 8, A)] },
    { groups: [g('raider', 8, 1.1, 0, B), g('brute', 2, 3.5, 5, A), g('raider', 6, 1.1, 10, A)] },
    { groups: [g('shaman', 5, 1.5, 0, A), g('shaman', 5, 1.5, 1, B), g('raider', 10, 0.9, 5, A)] },
    { groups: [g('berserker', 6, 2.0, 0, B), g('raider', 12, 0.8, 2, A), g('runner', 10, 0.55, 12, B)] },
    { groups: [g('warden', 3, 4.0, 0, A), g('runner', 16, 0.4, 3, B), g('shaman', 6, 1.3, 8, B), g('berserker', 3, 2.0, 12, A)] },
    { groups: [g('brute', 5, 2.2, 0, A), g('berserker', 5, 1.8, 2, B), g('shaman', 7, 1.1, 8, A), g('raider', 14, 0.6, 12, B)] },
    { groups: [g('warden', 4, 3.2, 0, B), g('raider', 16, 0.5, 2, A), g('runner', 14, 0.45, 8, A), g('shaman', 7, 1.1, 14, B), g('berserker', 4, 1.8, 18, A)] },
    { groups: [g('berserker', 8, 1.4, 0, A), g('berserker', 8, 1.4, 1, B), g('shaman', 10, 0.9, 8, A), g('brute', 5, 2.0, 12, B)] },
    { groups: [g('warden', 4, 3.0, 0, A), g('warden', 4, 3.0, 1, B), g('brute', 8, 1.6, 6, A), g('runner', 24, 0.3, 10, B), g('shaman', 10, 0.9, 16, A)] },
    {
      groups: [
        g('chief', 1, 1, 8, A), g('chief', 1, 1, 10, B),
        g('berserker', 8, 1.2, 0, A), g('berserker', 8, 1.2, 1, B),
        g('warden', 4, 2.8, 6, A), g('warden', 4, 2.8, 7, B),
        g('raider', 16, 0.5, 14, A), g('runner', 16, 0.4, 16, B), g('shaman', 10, 0.9, 22, A), g('shaman', 10, 0.9, 23, B),
      ],
    },
  ],
  hills: [],
  ponds: [[8, 36, 12, 40]],
  decor: {
    houses: [
      { x: 37, z: 20, w: 2, d: 2, floors: 2, color: 1 }, { x: 37, z: 26, w: 2, d: 2, floors: 3, color: 3 },
      { x: 40, z: 23, w: 2, d: 2, floors: 2, color: 5 }, { x: 37, z: 31, w: 2, d: 2, floors: 2, color: 7 },
    ],
    towers: [[34, 22], [34, 26]],
    trees: unique([
      ...ROUTES.flatMap((r) => forest(r.portal, 50, crowded)),
      [11, 16], [9, 20], [10, 27], [12, 32], [16, 36], [22, 36], [29, 36], [34, 35], [12, 12], [20, 11], [27, 11], [33, 11],
    ]),
    fields: [[9, 22, 12, 26]],
    plazas: [[35, 23, 37, 24]],
    windmills: [[14, 33]],
  },
  waveGap: 22,
};
