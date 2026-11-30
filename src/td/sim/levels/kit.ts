/**
 * [INPUT]: 依赖 ../path 的 makePath/roadCells/P2，依赖 ../data 的 EnemyKind，./types 的 Group/Route
 * [OUTPUT]: 对外提供 route（折线 → 路线）、g（波次编组）、forest（环虫洞的林子）、unique（去重）
 * [POS]: td/sim/levels 的小工具箱，level1/level2 共用：把"画一条路、排一个波、种一圈树"压成一行
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { EnemyKind } from '../data';
import { makePath, roadCells, type P2 } from '../path';
import type { Group, Route } from './types';

/**
 * 折线 → 路线。虫洞立在路尽头，敌人从它背后（-x 一侧）钻出来，所以比起点偏东半格；
 * 起点那两排路面是虫洞的焦土，不铺路。路必须是向西出发的（门环朝东，朝着镜头）。
 */
export function route(waypoints: readonly P2[]): Route {
  const [sx, sz] = waypoints[0]!;
  return {
    waypoints,
    portal: [sx + 0.5, sz],
    path: makePath(waypoints),
    road: roadCells(waypoints, 1).filter(([x, z]) => !(x >= sx - 1 && Math.abs(z + 0.5 - sz) < 1)),
  };
}

/** 一组敌人：kind × count，间隔 gap 秒，波开始后 delay 秒出发，走第 line 条路 */
export const g = (kind: EnemyKind, count: number, gap: number, delay = 0, line = 0): Group => ({ kind, count, gap, delay, route: line });

/**
 * 环虫洞的向日葵螺旋（均匀又不整齐）。
 * 留空：西侧是路、东南是镜头正对虫洞的一面；crowded 由关卡给（离路、离塔位、离别的虫洞太近）
 */
export function forest([cx, cz]: P2, count: number, crowded: (x: number, z: number) => boolean): P2[] {
  const out: P2[] = [];
  for (let i = 0; i < count; i++) {
    const a = i * 2.399963, r = 3 + 5.5 * Math.sqrt((i + 0.5) / count);
    const x = Math.round((cx + r * Math.cos(a)) * 2) / 2, z = Math.round((cz + r * Math.sin(a)) * 2) / 2;
    const [dx, dz] = [x - cx, z - cz];
    const blocked = (dx < 0 && dz > -3.5) || (dx > 0 && dz > 0 && r < 6);
    if (!blocked && !crowded(x, z)) out.push([x, z]);
  }
  return out;
}

export function unique(points: readonly P2[]): P2[] {
  const seen = new Set<string>();
  return points.filter(([x, z]) => !seen.has(`${x},${z}`) && !!seen.add(`${x},${z}`));
}
