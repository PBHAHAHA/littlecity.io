/**
 * [INPUT]: 依赖 ./kit 的 route/g/forest，依赖 ../path 的 P2，./types 的 Level，../data 的 START
 * [OUTPUT]: 对外提供 LEVEL_1（麦田小镇：单路三道横腿、6 个塔位、10 波）
 * [POS]: td/sim/levels 的第一关：新手关，一条路教会四塔与技能；index.ts 收编
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { START } from '../data';
import { nearestOnPath, type P2 } from '../path';
import { forest, g, route } from './kit';
import type { Level } from './types';

/* ──────────────────────────────────────────────────────────────────────────
 *  第一关：麦田边的小镇
 *  战场收在地图正中 14×14：16:9 上镜头约 3.1 倍，屏幕四角仍落在草地里
 *  蛮族从东北林子深处的虫洞里出来，路折成三道横腿；两个 U 形空地各 6 格高，塔位离路 ≥ 2.6 格
 * ────────────────────────────────────────────────────────────────────────── */
const ROUTE = route([
  [29, 18], [20, 18], [20, 24], [29, 24], [29, 30], [20, 30],
]);

const SLOTS: readonly P2[] = [
  [22.8, 21], [26.2, 21],
  [22.8, 27], [26.2, 27],
  [17.4, 21], [17.4, 27],
];

/** 林子留空：离路 ≥ 2.4、离塔位 ≥ 3 */
const crowded = (x: number, z: number): boolean =>
  nearestOnPath(ROUTE.path, x, z).gap < 2.4 || SLOTS.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < 3);

export const LEVEL_1: Level = {
  id: 1,
  name: '麦田小镇',
  brief: '蛮族从东北的林子里杀来了！<br>在路边的空地上造塔，守住镇子。',
  seed: 1207,
  sky: { season: 'summer', part: 'day' },
  gold: START.gold,
  lives: START.lives,
  frame: { x0: 17, z0: 17, x1: 31, z1: 31 },
  routes: [ROUTE],
  slots: SLOTS,
  waves: [
    { groups: [g('raider', 6, 1.6)] },
    { groups: [g('raider', 8, 1.2), g('runner', 4, 0.8, 8)] },
    { groups: [g('runner', 10, 0.7), g('raider', 6, 1.2, 6)] },
    { groups: [g('raider', 8, 1.0), g('brute', 2, 3.5, 5)] },
    { groups: [g('shaman', 5, 1.6), g('raider', 10, 0.9, 3)] },
    { groups: [g('brute', 4, 2.5), g('runner', 12, 0.5, 6)] },
    { groups: [g('raider', 14, 0.7), g('shaman', 6, 1.4, 4), g('brute', 3, 3, 10)] },
    { groups: [g('runner', 22, 0.35), g('brute', 7, 2, 5), g('shaman', 8, 1.1, 12)] },
    { groups: [g('raider', 18, 0.5), g('brute', 6, 2, 6), g('shaman', 7, 1, 10)] },
    { groups: [g('raider', 14, 0.6), g('chief', 1, 1, 8), g('brute', 7, 2, 12), g('runner', 16, 0.45, 16), g('shaman', 7, 1, 20)] },
  ],
  hills: [],
  ponds: [[12, 12, 16, 15]],
  decor: {
    // 房子是 2×2 的占地（x..x+1, z..z+1），都在路的外侧
    houses: [
      { x: 15, z: 30, w: 2, d: 2, floors: 3, color: 0 }, { x: 13, z: 27, w: 2, d: 2, floors: 2, color: 2 },
      { x: 17, z: 33, w: 2, d: 2, floors: 3, color: 4 }, { x: 13, z: 33, w: 2, d: 2, floors: 2, color: 6 },
    ],
    towers: [[13, 22]],
    trees: [
      ...forest(ROUTE.portal, 70, crowded),
      [11, 17], [10, 21], [11, 25], [9, 29], [26, 34], [28, 33], [32, 22], [32, 27],
    ],
    fields: [[9, 19, 12, 23]],
    plazas: [[21, 33, 23, 35]],
    windmills: [[11, 32]],
  },
  waveGap: 22,
};
