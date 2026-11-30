/**
 * [INPUT]: 依赖 @/core/grid 的尺寸，@/core/world 的类型，@/scenario/builder 的 TerrainBuilder/TownBuilder，@/world/world 的 emptyWorld，../sim/levels 的 Level/Decor
 * [OUTPUT]: 对外提供 TownPlan 城镇输入类型、planOf(level) 关卡 → 输入、buildTown(plan) → { world, terrain }、groundY 地面高度
 * [POS]: td/view 的场景生成器，把城镇输入翻译成 Little City 引擎能解析的世界（地形、路、房子、塔、风车）；关卡与战役地图共用；树由 ./trees 单独摆放
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { CELL_H, SIZE_X, SIZE_Z } from '@/core/grid';
import type { Terrain, World } from '@/core/world';
import { TerrainBuilder, TownBuilder } from '@/scenario/builder';
import { emptyWorld } from '@/world/world';
import type { Decor, Level } from '../sim/levels';

/** 平地的高度：所有道路与塔位都在这一层 */
export const GROUND = 1;
export const groundY = (): number => GROUND * CELL_H;

/** 一张城镇的全部输入：地形（小山、水塘）、路面格子、装饰。关卡与战役地图都用它 */
export interface TownPlan {
  name: string;
  seed: number;
  hills: Level['hills'];
  ponds: Level['ponds'];
  decor: Decor;
  /** 路面格子，已去重 */
  road: readonly (readonly [number, number])[];
}

/** 关卡 → 城镇输入：多条路线的路面合并去重，同一格只铺一次 */
export function planOf(level: Level): TownPlan {
  const road = new Map(level.routes.flatMap((r) => r.road).map((c) => [`${c[0]},${c[1]}`, c] as const));
  return { name: level.name, seed: level.seed, hills: level.hills, ponds: level.ponds, decor: level.decor, road: [...road.values()] };
}

/* ──────────────────────────────────────────────────────────────────────────
 *  地形：整张 48×48 全是陆地 —— 没有海，没有台座边，画面铺满屏幕
 * ────────────────────────────────────────────────────────────────────────── */
function terrainOf(plan: TownPlan): Terrain {
  const t = new TerrainBuilder(plan.seed).rect(0, 0, SIZE_X - 1, SIZE_Z - 1, GROUND);
  for (const [x0, z0, x1, z1, h] of plan.hills) t.rect(x0, z0, x1, z1, h);
  for (const [x0, z0, x1, z1] of plan.ponds) t.water(x0, z0, x1, z1);
  return t.build();
}

/** 每一步都过 canApply：放不下的装饰直接跳过，不让一棵树毁掉整张图 */
function tryDo(fn: () => void): void {
  try {
    fn();
  } catch {
    /* 非法位置：跳过 */
  }
}

export function buildTown(plan: TownPlan): { world: World; terrain: Terrain } {
  const terrain = terrainOf(plan);
  const b = new TownBuilder(emptyWorld(plan.seed), terrain, plan.name);
  const inMap = ([x, z]: readonly [number, number]): boolean => x >= 0 && z >= 0 && x < SIZE_X && z < SIZE_Z;

  for (const c of plan.road) if (inMap(c)) tryDo(() => b.path(c[0], c[1]));
  const d = plan.decor;
  for (const [x0, z0, x1, z1] of d.plazas) tryDo(() => b.plaza(x0, z0, x1, z1));
  for (const [x0, z0, x1, z1] of d.fields) tryDo(() => b.floor('field', x0, z0, x1, z1));
  for (const h of d.houses) tryDo(() => b.house(h.x, h.z, { floors: h.floors, w: h.w ?? 1, d: h.d ?? 1, color: h.color }));
  for (const [x, z] of d.towers) tryDo(() => b.tower(x, z, { floors: 3 }));
  for (const [x, z] of d.windmills) tryDo(() => b.stack('windmill', x, z, { floors: 2 }));
  return { world: b.world, terrain };
}
