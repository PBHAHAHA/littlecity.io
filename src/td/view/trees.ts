/**
 * [INPUT]: 依赖 @/gen/tree/tree.gen 的 drawTree/mixedSpecies，@/gen/mesh 的 MeshBuilder，@/style/ground 的 TREE，@/life/api 的 LifeStage/InstanceHandle，@/life/motion/pose 的 place，./town 的 TownPlan 与 groundY
 * [OUTPUT]: 对外提供 spawnTrees(stage, plan) → InstanceHandle[]（plan 只需 seed 与 decor，关卡与地图都能传），DECOR_SCALE 装饰放大倍数
 * [POS]: td/view 的景物：树不再是引擎地块上的方块，而是 td 用同一套树的网格、按放大倍数直接摆在地面上，比引擎默认大得多
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { MeshBuilder } from '@/gen/mesh';
import { drawTree, mixedSpecies } from '@/gen/tree/tree.gen';
import type { InstanceHandle, LifeStage } from '@/life/api';
import { place } from '@/life/motion/pose';
import { TREE } from '@/style/ground';
import { groundY, type TownPlan } from './town';

/* ──────────────────────────────────────────────────────────────────────────
 *  放大倍数：相对引擎默认的树（TREE.scale），战场上的人和塔都放大过，树跟上
 * ────────────────────────────────────────────────────────────────────────── */
export const DECOR_SCALE = 2.0;

/** 每棵树一个实例：树种由下标黄金比散布，既混搭又稳定；同一棵树每次进关都一样 */
export function spawnTrees(stage: LifeStage, plan: Pick<TownPlan, 'seed' | 'decor'>): InstanceHandle[] {
  return plan.decor.trees.map(([x, z], i) => {
    const roll = (i * 0.618034) % 1;
    const species = mixedSpecies(roll);
    const plain = species === 'round-tree' || species === 'cypress';
    const b = new MeshBuilder({ ink: `td-tree-${i}` });
    drawTree(b, species, plan.seed + i, plain);
    const s = TREE.scale * DECOR_SCALE;
    return stage.spawnMesh(b.build(), place(x + 0.5, groundY(), z + 0.5, roll * 6.28, s, s, s));
  });
}
