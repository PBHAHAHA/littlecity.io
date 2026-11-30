/**
 * [INPUT]: 依赖 ./kit 的 route/g/forest/unique，依赖 ../path 的 P2，./types 的 Level
 * [OUTPUT]: 对外提供 LEVEL_3（断桥峡谷：单虫洞、向内收拢的螺旋山道、镇门在场地正中、6 个塔位、14 波、夏日黄昏）
 * [POS]: td/sim/levels 的第三关：Kingdom Rush 式"回旋山道"，路绕外圈再折向中心，塔守在圈内口袋里一座照顾多段路；index.ts 收编
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { START } from '../data';
import type { P2 } from '../path';
import { forest, g, route, unique } from './kit';
import { nearestRoad, type Level } from './types';

/* ──────────────────────────────────────────────────────────────────────────
 *  第三关：断桥峡谷
 *  战场 20×16、居中（与第二关同尺度）：镜头拉到岛边就会露馅，所以场地必须收在岛心
 *  虫洞在东北角，路沿北、西、南绕外圈一周，再折回东侧向西插进场地正中的镇门 —— 螺旋收拢
 *  转角被 Chaikin 切圆（腿越长切得越深），塔位按真实的离路距离取 3~4 格：上沿、左侧、下方口袋各两座
 * ────────────────────────────────────────────────────────────────────────── */
const ROUTE = route([[32, 17], [16, 17], [16, 31], [32, 31], [32, 23], [23, 23]]);

const SLOTS: readonly P2[] = [
  [25, 20], [29, 20],
  [20, 23], [20, 26],
  [24, 27], [28, 27],
];

/** 林子留空：离路 ≥ 2.4、离塔位 ≥ 3、离房屋 ≥ 3 */
const HOMES: readonly P2[] = [[12, 18], [12, 26], [34, 26]];
const crowded = (x: number, z: number): boolean =>
  nearestRoad([ROUTE], x, z).gap < 2.4 ||
  SLOTS.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < 3) ||
  HOMES.some(([hx, hz]) => Math.hypot(hx - x, hz - z) < 3);

export const LEVEL_3: Level = {
  id: 3,
  name: '断桥峡谷',
  brief: '蛮族沿着峡谷的山道绕了一整圈，最后才扑向镇门。<br>把塔立在圈内的口袋里，一座塔同时照顾两三段路。',
  seed: 3307,
  sky: { season: 'summer', part: 'dusk' },
  gold: 400,
  lives: START.lives,
  frame: { x0: 14, z0: 16, x1: 34, z1: 32 },
  routes: [ROUTE],
  slots: SLOTS,
  waves: [
    { groups: [g('raider', 8, 1.3)] },
    { groups: [g('raider', 8, 1.1), g('runner', 5, 0.8, 6)] },
    { groups: [g('runner', 10, 0.6), g('raider', 8, 1.0, 5)] },
    { groups: [g('shaman', 6, 1.5), g('raider', 12, 0.9, 4)] },
    { groups: [g('brute', 4, 3.0), g('runner', 14, 0.5, 6)] },
    { groups: [g('berserker', 6, 2.0), g('raider', 19, 0.7, 3)] },
    { groups: [g('warden', 3, 4.5), g('runner', 22, 0.4, 4), g('shaman', 8, 1.4, 10)] },
    { groups: [g('brute', 9, 2.0), g('berserker', 9, 1.8, 2), g('raider', 25, 0.6, 10)] },
    { groups: [g('warden', 5, 3.5), g('runner', 29, 0.4), g('shaman', 11, 1.2, 8)] },
    { groups: [g('berserker', 16, 1.4), g('brute', 10, 2.0, 10), g('shaman', 16, 1.0, 4)] },
    { groups: [g('warden', 9, 3.0), g('brute', 13, 1.8, 6), g('runner', 44, 0.3, 12)] },
    { groups: [g('chief', 1, 1, 8), g('berserker', 13, 1.4), g('raider', 31, 0.5, 14)] },
    { groups: [g('warden', 10, 2.8), g('berserker', 19, 1.2), g('shaman', 24, 0.9, 8)] },
    { groups: [g('chief', 2, 14, 8), g('brute', 16, 1.6, 2), g('runner', 62, 0.3, 12), g('warden', 8, 3, 6)] },
  ],
  hills: [[29, 9, 40, 13, 2]],
  ponds: [[16, 10, 22, 13]],
  decor: {
    houses: [
      { x: 12, z: 18, w: 2, d: 2, floors: 2, color: 0 },
      { x: 12, z: 26, w: 2, d: 2, floors: 3, color: 4 },
      { x: 34, z: 26, w: 2, d: 2, floors: 2, color: 6 },
    ],
    towers: [[36, 21]],
    trees: unique([
      ...forest(ROUTE.portal, 50, crowded),
      ...[[12, 12], [10, 22], [10, 32], [20, 35], [28, 35], [37, 33]].filter(([x, z]) => !crowded(x, z)),
    ] as P2[]),
    fields: [[19, 33, 27, 36]],
    plazas: [],
    windmills: [[30, 35]],
  },
  waveGap: 22,
};
