/**
 * [INPUT]: 依赖 ../path 的 Path/P2/nearestOnPath，依赖 ../data 的 EnemyKind
 * [OUTPUT]: 对外提供 Level/Route/Wave/Group/Decor/Frame/Sky 类型、nearestRoad（全部路线里最近的一点）
 * [POS]: td/sim/levels 的类型骨架：一个关卡 = 地形 + 若干条路线 + 塔位 + 波次 + 镇子装饰；sim 读路线与波次，view 读装饰与地形
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { EnemyKind } from '../data';
import { nearestOnPath, type P2, type Path } from '../path';

/* ──────────────────────────────────────────────────────────────────────────
 *  坐标全部是世界单位（格），x 向东、z 向南；镜头 yaw 45° 从东南望向西北
 * ────────────────────────────────────────────────────────────────────────── */
export interface Group {
  kind: EnemyKind;
  count: number;
  /** 同组两只之间的秒数 */
  gap: number;
  /** 本组在波次开始后多少秒出发 */
  delay: number;
  /** 走哪条路线（Level.routes 的下标） */
  route: number;
}
export interface Wave {
  groups: readonly Group[];
}

/** 一条出怪路线：从虫洞到镇门。多条路线可以在中途重合（汇流） */
export interface Route {
  waypoints: readonly P2[];
  /** 虫洞门环的中心（地面坐标），敌人从它的 -x 一侧走出 */
  portal: P2;
  path: Path;
  /** 路面格子；门口那一段是虫洞的焦土，不铺路 */
  road: readonly [number, number][];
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

/** 天色：季节 + 一天中的哪一段（交给 life/signals 定住） */
export interface Sky {
  season: 'spring' | 'summer' | 'autumn' | 'winter';
  part: 'dawn' | 'day' | 'dusk' | 'night';
}

export interface Level {
  /** 第几关，从 1 起；URL ?level=N 与进度存档都用它 */
  id: number;
  name: string;
  /** 开场卡片上的一句话 */
  brief: string;
  seed: number;
  sky: Sky;
  gold: number;
  lives: number;
  /** 固定镜头要装下的范围：所有路线、出怪点、镇门都在里面 */
  frame: Frame;
  routes: readonly Route[];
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

/** 全部路线里离 (x, z) 最近的一点：哪条路、弧长、距离 */
export function nearestRoad(routes: readonly Route[], x: number, z: number): { route: number; dist: number; gap: number } {
  let best = { route: 0, dist: 0, gap: Infinity };
  routes.forEach((r, route) => {
    const n = nearestOnPath(r.path, x, z);
    if (n.gap < best.gap) best = { route, ...n };
  });
  return best;
}
