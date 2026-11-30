/**
 * [INPUT]: 依赖 ../sim/levels 的 Frame/LEVELS，../sim/levels/kit 的 forest/unique，../sim/path 的 roadCells/P2，../view/town 的 TownPlan
 * [OUTPUT]: 对外提供 MAP_PLAN（战役地图的城镇输入）、SITES（各关落点，世界格坐标，末位是远方，共 LEVELS.length + 1 个）、MAP_FRAME（镜头范围）
 * [POS]: td/map 的世界：一座手绘小岛，五处落点（四关 + 远方）由一条环路串起，西南麦田、中部村子、东南河滩、东北黑林、北方远方；map.ts 把落点投影成屏幕上的旗子
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { Frame } from '../sim/levels';
import { forest, unique } from '../sim/levels/kit';
import { roadCells, type P2 } from '../sim/path';
import type { TownPlan } from '../view/town';

/* ──────────────────────────────────────────────────────────────────────────
 *  落点：前 N 个对应关卡，最后一个是远方。与 LEVELS 下标一一对应（末位多出的那个是"敬请期待"）
 * ────────────────────────────────────────────────────────────────────────── */
export const SITES: readonly P2[] = [[18, 30], [26, 25], [38, 30], [38, 15], [25, 12]];

/** 相邻落点用路相连，链式不闭合：西南麦田 → 中部村子 → 东南河滩 → 东北黑林 → 北方远方 */
const ROADS: readonly (readonly P2[])[] = SITES.slice(0, -1).map((p, i) => [p, SITES[i + 1]!]);
const road = unique(ROADS.flatMap((pts) => roadCells(pts, 1)));

const nearRoad = (x: number, z: number, r: number): boolean => road.some(([cx, cz]) => Math.hypot(cx + 0.5 - x, cz + 0.5 - z) < r);
const crowded = (x: number, z: number): boolean => SITES.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < 3) || nearRoad(x, z, 2.2);

export const MAP_PLAN: TownPlan = {
  name: '小城地图',
  seed: 3141,
  hills: [[34, 4, 46, 9, 2]],
  ponds: [[18, 35, 22, 39]],
  decor: {
    houses: [
      { x: 20, z: 21, w: 2, d: 2, floors: 2, color: 1 },
      { x: 22, z: 18, w: 2, d: 2, floors: 3, color: 3 },
      { x: 17, z: 22, w: 2, d: 2, floors: 2, color: 5 },
    ],
    towers: [],
    trees: unique([
      ...forest(SITES[3]!, 46, crowded),
      ...forest(SITES[4]!, 22, crowded),
      ...forest(SITES[2]!, 14, crowded),
      ...forest(SITES[0]!, 10, crowded),
      [6, 20], [9, 38], [25, 38], [42, 22], [44, 36], [30, 8],
    ]),
    fields: [[9, 26, 13, 30]],
    plazas: [[13, 33, 17, 35]],
    windmills: [[11, 35]],
  },
  road,
};

/** 镜头范围：整座岛的主体在一屏里，四角仍是草地 */
export const MAP_FRAME: Frame = { x0: 9, z0: 7, x1: 45, z1: 40 };
