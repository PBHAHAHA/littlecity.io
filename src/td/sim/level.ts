/**
 * [INPUT]: 依赖 ./path 的 makePath/nearestOnPath/roadCells，依赖 ./data 的 EnemyKind
 * [OUTPUT]: 对外提供 Level/Wave/Group 类型与 LEVEL_1（道路、虫洞、塔位、波次、装饰与环虫洞的林子）
 * [POS]: td/sim 的关卡数据，sim.ts 读路径与波次，view/town.ts 读装饰与地形
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { EnemyKind } from './data';
import { makePath, nearestOnPath, roadCells, type P2, type Path } from './path';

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
  /** 虫洞门环的中心（地面坐标），敌人从它的 -x 一侧走出 */
  portal: P2;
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
 *  蛮族从东北林子深处的虫洞里出来，路折成三道横腿；两个 U 形空地各 6 格高，塔位离路 ≥ 2.6 格
 * ────────────────────────────────────────────────────────────────────────── */
const WAYPOINTS: readonly P2[] = [
  [29, 18], [20, 18], [20, 24], [29, 24], [29, 30], [20, 30],
];

const PATH = makePath(WAYPOINTS);
const SLOTS: readonly P2[] = [
  [22.8, 21], [26.2, 21],
  [22.8, 27], [26.2, 27],
  [17.4, 21], [17.4, 27],
];
/** 虫洞立在路尽头：敌人从它背后（-x 一侧）钻出来，所以比起点偏东半格 */
const PORTAL: P2 = [WAYPOINTS[0]![0] + 0.5, WAYPOINTS[0]![1]];

/* ──────────────────────────────────────────────────────────────────────────
 *  林子：绕虫洞的向日葵螺旋（均匀又不整齐）
 *  留空：西侧是路与塔位、东南是镜头正对虫洞的一面；离路 ≥ 2.4、离塔位 ≥ 3
 * ────────────────────────────────────────────────────────────────────────── */
function forest([cx, cz]: P2, count: number): P2[] {
  const out: P2[] = [];
  for (let i = 0; i < count; i++) {
    const a = i * 2.399963, r = 3 + 5.5 * Math.sqrt((i + 0.5) / count);
    const x = Math.round((cx + r * Math.cos(a)) * 2) / 2, z = Math.round((cz + r * Math.sin(a)) * 2) / 2;
    const [dx, dz] = [x - cx, z - cz];
    const blocked = (dx < 0 && dz > -3.5) || (dx > 0 && dz > 0 && r < 6);
    const crowds = nearestOnPath(PATH, x, z).gap < 2.4 || SLOTS.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < 3);
    if (!blocked && !crowds) out.push([x, z]);
  }
  return out;
}

export const LEVEL_1: Level = {
  name: '麦田小镇',
  seed: 1207,
  frame: { x0: 17, z0: 17, x1: 31, z1: 31 },
  waypoints: WAYPOINTS,
  portal: PORTAL,
  path: PATH,
  // 路到 x=28 为止：门口那一段是虫洞的焦土，不铺路、不围树篱
  road: roadCells(WAYPOINTS, 1).filter(([x, z]) => x < 28 || z > 18),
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
      ...forest(PORTAL, 70),
      [11, 17], [10, 21], [11, 25], [9, 29], [26, 34], [28, 33], [32, 22], [32, 27],
    ],
    fields: [[9, 19, 12, 23]],
    plazas: [[21, 33, 23, 35]],
    windmills: [[11, 32]],
  },
  waveGap: 22,
};
