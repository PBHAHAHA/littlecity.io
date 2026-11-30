/**
 * [INPUT]: 依赖 ./kit 的 route/g/forest/unique，依赖 ../path 的 P2，./types 的 Level/nearestRoad，../data 的 START
 * [OUTPUT]: 对外提供 LEVEL_4（黑林要塞：三个虫洞、三路在十字路口汇合、主干西行拐向镇门，6 个塔位，14 波，冬日白天）
 * [POS]: td/sim/levels 的第四关：最终关。三股敌人同时涌来，火力要押在汇合口；index.ts 收编
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { P2 } from '../path';
import { forest, g, route, unique } from './kit';
import { nearestRoad, type Level } from './types';

/* ──────────────────────────────────────────────────────────────────────────
 *  第四关：黑林要塞
 *  战场 20×16、居中（与第二关同尺度，镜头再拉远就会露出岛边）
 *  三个虫洞排在东侧（z = 18 / 24 / 30），三路在十字路口（26, 24）汇合，
 *  再沿主干西行，拐进西南的镇门（16, 29）。十字路口四面都是口袋，塔位围着它摆
 * ────────────────────────────────────────────────────────────────────────── */
const ROUTES = [
  route([[32, 18], [26, 18], [26, 24], [16, 24], [16, 29]]),
  route([[32, 24], [16, 24], [16, 29]]),
  route([[32, 30], [26, 30], [26, 24], [16, 24], [16, 29]]),
];

/** 塔位按真实的离路距离取 3~4 格（转角被切圆）：弓箭 5.2、炮台 5.0、法师 4.6 都要够得着主路 */
const SLOTS: readonly P2[] = [
  [30, 21], [30, 27],
  [18, 21], [21, 21],
  [20, 28], [23, 28],
];

const HOMES: readonly P2[] = [[11, 22], [11, 26], [11, 30]];

/** 林子留空：离路 ≥ 2.4、离塔位 ≥ 3、离房屋 ≥ 3、离虫洞 ≥ 3.5 */
const crowded = (x: number, z: number): boolean =>
  nearestRoad(ROUTES, x, z).gap < 2.4 ||
  SLOTS.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < 3) ||
  HOMES.some(([hx, hz]) => Math.hypot(hx - x, hz - z) < 3) ||
  ROUTES.some((r) => Math.hypot(r.portal[0] - x, r.portal[1] - z) < 3.5);

export const LEVEL_4: Level = {
  id: 4,
  name: '黑林要塞',
  brief: '最后一战：三个虫洞同时吐出蛮族，他们在十字路口汇合，再一起冲向镇门。<br>酋长亲自压阵，守住汇合口就是守住镇子。',
  seed: 4409,
  sky: { season: 'winter', part: 'day' },
  gold: 440,
  lives: 20,
  frame: { x0: 14, z0: 16, x1: 34, z1: 32 },
  routes: ROUTES,
  slots: SLOTS,
  waves: [
    { groups: [g('raider', 6, 1.4, 0, 0), g('raider', 6, 1.4, 2, 2)] },
    { groups: [g('raider', 8, 1.2, 0, 1), g('runner', 6, 0.8, 4, 0)] },
    { groups: [g('runner', 10, 0.6, 0, 2), g('runner', 8, 0.6, 2, 1), g('raider', 6, 1.0, 8, 0)] },
    { groups: [g('shaman', 5, 1.4, 0, 0), g('shaman', 5, 1.4, 1, 2), g('raider', 8, 1.0, 6, 1)] },
    { groups: [g('brute', 3, 3.0, 0, 1), g('berserker', 4, 1.8, 3, 2), g('runner', 12, 0.5, 9, 0)] },
    { groups: [g('berserker', 5, 1.6, 0, 0), g('berserker', 5, 1.6, 1, 2), g('shaman', 6, 1.2, 6, 1)] },
    { groups: [g('warden', 2, 4.5, 0, 1), g('runner', 14, 0.4, 3, 0), g('runner', 14, 0.4, 5, 2), g('shaman', 6, 1.2, 10, 0)] },
    { groups: [g('brute', 4, 2.2, 0, 0), g('brute', 4, 2.2, 2, 2), g('raider', 14, 0.6, 8, 1)] },
    { groups: [g('warden', 3, 3.5, 0, 2), g('berserker', 6, 1.4, 2, 1), g('shaman', 8, 1.0, 8, 0)] },
    { groups: [g('berserker', 6, 1.2, 0, 0), g('berserker', 6, 1.2, 1, 2), g('brute', 4, 2.0, 6, 1), g('runner', 18, 0.35, 12, 0)] },
    { groups: [g('warden', 3, 3.0, 0, 1), g('warden', 3, 3.0, 1, 2), g('brute', 6, 1.8, 6, 0), g('shaman', 8, 1.0, 14, 1)] },
    { groups: [g('chief', 1, 1, 8, 0), g('berserker', 6, 1.3, 0, 2), g('raider', 16, 0.5, 14, 1), g('runner', 16, 0.4, 16, 0)] },
    { groups: [g('warden', 4, 2.8, 0, 0), g('warden', 4, 2.8, 2, 2), g('berserker', 6, 1.2, 8, 1), g('shaman', 10, 0.9, 12, 0)] },
    { groups: [g('chief', 1, 1, 6, 0), g('brute', 6, 1.6, 2, 1), g('runner', 24, 0.3, 10, 2), g('warden', 3, 3, 16, 0)] },
  ],
  hills: [[28, 9, 40, 13, 2]],
  ponds: [[16, 10, 22, 13]],
  decor: {
    houses: [
      { x: 11, z: 22, w: 2, d: 2, floors: 2, color: 2 },
      { x: 11, z: 26, w: 2, d: 2, floors: 3, color: 5 },
      { x: 11, z: 30, w: 2, d: 2, floors: 2, color: 7 },
    ],
    towers: [],
    trees: unique([
      ...ROUTES.flatMap((r) => forest(r.portal, 34, crowded)),
      ...[[12, 14], [24, 13], [14, 35], [30, 35], [37, 35], [38, 14]].filter(([x, z]) => !crowded(x, z)),
    ] as P2[]),
    fields: [[19, 33, 27, 36]],
    plazas: [],
    windmills: [[14, 34]],
  },
  waveGap: 20,
};
