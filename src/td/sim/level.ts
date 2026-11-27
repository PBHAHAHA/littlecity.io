/**
 * [INPUT]: 依赖 ./path 的 makePath/roadCells，依赖 ./data 的 EnemyKind
 * [OUTPUT]: 对外提供 Level/Wave/Group 类型与 LEVEL_1（道路、塔位、波次、装饰布局）
 * [POS]: td/sim 的关卡数据，sim.ts 读路径与波次，view/town.ts 读装饰与地形
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { EnemyKind } from './data';
import { makePath, roadCells, type P2, type Path } from './path';

/* ──────────────────────────────────────────────────────────────────────────
 *  一个关卡 = 地形 + 一条路 + 若干塔位 + 波次 + 镇子装饰
 *  坐标全部是世界单位（格），x 向东、z 向南；镜头 yaw 45° 从东南望向西北
 * ────────────────────────────────────────────────────────────────────────── */
export interface Group {
  kind: EnemyKind;
  count: number;
  /** 同组两只之间的秒数 */
  gap: number;
  /** 本组在波次开始后多少秒出发 */
  delay: number;
}
export interface Wave {
  groups: readonly Group[];
}

export interface Decor {
  houses: readonly { x: number; z: number; w?: number; d?: number; floors: number; color: number }[];
  towers: readonly P2[];
  trees: readonly P2[];
  fields: readonly (readonly [number, number, number, number])[];
  plazas: readonly (readonly [number, number, number, number])[];
  windmills: readonly P2[];
}

/** 必须完整出现在屏幕里的地面矩形（世界格） */
export interface Frame {
  readonly x0: number;
  readonly z0: number;
  readonly x1: number;
  readonly z1: number;
}

export interface Level {
  name: string;
  seed: number;
  /** 固定镜头要装下的范围：整条路、出怪点、镇门都在里面 */
  frame: Frame;
  waypoints: readonly P2[];
  path: Path;
  road: readonly [number, number][];
  slots: readonly P2[];
  waves: readonly Wave[];
  /** 小山：矩形列 [x0, z0, x1, z1, 高度]，高度 1 是平地 */
  hills: readonly (readonly [number, number, number, number, number])[];
  /** 水塘矩形 */
  ponds: readonly (readonly [number, number, number, number])[];
  decor: Decor;
  /** 第一波前的倒计时之外，后续波次之间的秒数 */
  waveGap: number;
}

const g = (kind: EnemyKind, count: number, gap: number, delay = 0): Group => ({ kind, count, gap, delay });

/* ──────────────────────────────────────────────────────────────────────────
 *  第一关：麦田边的小镇
 *  战场收在地图正中 14×14：16:9 上镜头约 3.1 倍，屏幕四角仍落在草地里
 *  蛮族从东北的林子出来，路折三道弯，进西南的镇门
 * ────────────────────────────────────────────────────────────────────────── */
const WAYPOINTS: readonly P2[] = [
  [28.6, 18.2], [28.6, 20.4], [19.2, 20.4], [19.2, 24.6], [28.6, 24.6], [28.6, 28.6], [19.4, 28.6], [19.4, 30.2],
];

export const LEVEL_1: Level = {
  name: '麦田小镇',
  seed: 1207,
  frame: { x0: 17, z0: 17, x1: 31, z1: 31 },
  waypoints: WAYPOINTS,
  path: makePath(WAYPOINTS),
  road: roadCells(WAYPOINTS, 1),
  slots: [
    [30.8, 19.2], [24.2, 18.4], [21.4, 18.4],
    [22.6, 22.5], [26.2, 22.5],
    [22.2, 26.6], [24.6, 26.6], [30.8, 26.6],
    [23.2, 30.5], [26.6, 30.5],
  ],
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
  ponds: [[14, 15, 18, 18]],
  decor: {
    houses: [
      { x: 17, z: 26, floors: 2, color: 0 }, { x: 17, z: 28, floors: 1, color: 2 },
      { x: 17, z: 30, floors: 2, color: 4 }, { x: 21, z: 31, floors: 1, color: 6 },
    ],
    towers: [[16, 24]],
    trees: [
      [30, 16], [27, 16], [31, 17], [26, 17], [32, 18], [25, 16], [31, 15], [24, 17],
      [15, 16], [16, 20], [15, 24], [14, 28], [22, 16], [32, 22], [32, 25], [15, 31],
    ],
    fields: [[14, 23, 17, 26]],
    plazas: [[16, 30, 18, 32]],
    windmills: [[15, 21]],
  },
  waveGap: 22,
};
