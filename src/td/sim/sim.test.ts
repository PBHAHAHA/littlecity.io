/**
 * [INPUT]: 依赖 ./sim、./state、./levels、./data、./path、./codex
 * [OUTPUT]: 单元测试：路径几何、各关布局合法、经济命令、每一关可输可赢、图鉴覆盖全部角色
 * [POS]: td/sim 的回归网。关卡平衡改动后跑它：空防必输，合理布防必赢
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { describe, expect, it } from 'vitest';
import { CODEX } from './codex';
import { ENEMIES, TOWERS, towerSpent, type TowerKind } from './data';
import { LEVEL_1, LEVEL_2, LEVELS, nearestRoad, type Level } from './levels';
import { makePath, nearestOnPath, pointAt } from './path';
import { build, callWave, sell, step, upgrade } from './sim';
import { createSim, type Sim } from './state';

function run(s: Sim, seconds: number, each?: (s: Sim) => void): void {
  for (let t = 0; t < seconds && s.status === 'play'; t += 1 / 30) {
    step(s, 1 / 30);
    each?.(s);
    s.events.length = 0;
  }
}

/** 机器人：按 plan 的顺序铺塔，铺完（或造到一半）把已有的塔逐级升上去，跟人手的节奏一样 */
function bot(plan: readonly [number, TowerKind][], upgradeFrom = 4): (s: Sim) => void {
  return (x) => {
    if (x.gold < 60) return;
    const built = plan.filter(([slot]) => x.towers[slot]).length;
    if (built >= upgradeFrom) {
      for (const [slot] of plan) {
        const t = x.towers[slot];
        if (t && t.level < 1 && upgrade(x, slot)) return;
      }
    }
    const next = plan.find(([slot]) => !x.towers[slot]);
    if (next && build(x, next[0], next[1])) return;
    for (const [slot] of plan) {
      const t = x.towers[slot];
      if (t && TOWERS[t.kind].levels[t.level + 1] && upgrade(x, slot)) return;
    }
  };
}

describe('path', () => {
  it('measures and walks a polyline', () => {
    const p = makePath([[0, 0], [10, 0]], 0);
    expect(p.length).toBeCloseTo(10);
    expect(pointAt(p, 5).x).toBeCloseTo(5);
    expect(nearestOnPath(p, 4, 2).gap).toBeCloseTo(2);
  });
});

describe.each(LEVELS)('level $id layout', (level: Level) => {
  it('every slot sits off every road', () => {
    // 圆盘半径约 1.07 + 路半宽 1，再留草地：塔位离路中心至少 2.6 格
    for (const [x, z] of level.slots) expect(nearestRoad(level.routes, x, z).gap, `slot ${x},${z}`).toBeGreaterThanOrEqual(2.6);
  });
  it('every slot can reach a road with the shortest-ranged tower (mage)', () => {
    // 塔位离路太远等于摆设：法师射程最短，所有塔位至少要让法师够得着一段路
    const reach = TOWERS.mage.levels[0]!.range;
    for (const [x, z] of level.slots) expect(nearestRoad(level.routes, x, z).gap, `slot ${x},${z}`).toBeLessThanOrEqual(reach);
  });
  it('trees, houses (by footprint centre), towers and windmills keep off the road', () => {
    // 中心离路至少 1.8 格（路半宽 1 + 装饰半径）
    const d = level.decor;
    const spots = [
      ...d.trees,
      ...d.houses.map((h) => [h.x + (h.w ?? 1) / 2, h.z + (h.d ?? 1) / 2] as const),
      ...d.towers,
      ...d.windmills,
    ];
    for (const [x, z] of spots) expect(nearestRoad(level.routes, x, z).gap, `decor ${x},${z}`).toBeGreaterThanOrEqual(1.8);
  });
  it('the forest leaves every portal mouth open', () => {
    for (const { portal: [px, pz] } of level.routes) {
      const near = level.decor.trees.filter(([x, z]) => Math.hypot(x - px, z - pz) < 9);
      expect(near.length).toBeGreaterThan(15);
      for (const [x, z] of near) expect(Math.hypot(x - px, z - pz), `tree ${x},${z}`).toBeGreaterThanOrEqual(3);
    }
  });
  it('every wave sends enemies down a route that exists', () => {
    for (const w of level.waves) for (const g of w.groups) expect(level.routes[g.route], `route ${g.route}`).toBeDefined();
  });
  it('every route starts heading west and ends at the same gate', () => {
    const end = level.routes[0]!.waypoints.at(-1)!;
    for (const r of level.routes) {
      expect(r.waypoints[0]![0]).toBeGreaterThan(r.waypoints[1]![0]);
      expect(r.waypoints.at(-1)).toEqual(end);
    }
  });
});

describe('economy', () => {
  it('builds, upgrades and sells with refunds', () => {
    const s = createSim(LEVEL_1);
    const g0 = s.gold;
    expect(build(s, 0, 'archer')).toBe(true);
    expect(upgrade(s, 0)).toBe(true);
    expect(s.gold).toBe(g0 - towerSpent('archer', 1));
    expect(sell(s, 0)).toBe(true);
    expect(s.towers[0]).toBeNull();
    expect(build(s, 1, 'artillery')).toBe(true);
    expect(build(s, 1, 'archer')).toBe(false);
  });
  it('barracks muster three soldiers', () => {
    const s = createSim(LEVEL_1);
    build(s, 3, 'barracks');
    expect(s.soldiers.length).toBe(3);
  });
  it('each level starts with its own purse', () => {
    expect(createSim(LEVEL_2).gold).toBe(LEVEL_2.gold);
  });
});

/** 机器人布防图：下标是塔位 */
const PLANS: Record<number, [number, TowerKind][]> = {
  1: [[0, 'barracks'], [1, 'archer'], [2, 'artillery'], [3, 'mage'], [4, 'archer'], [5, 'mage']],
  // 第二关：兵营守住主干，两侧 U 形口各一座炮台/法师，汇合点三面交叉火力
  2: [[4, 'barracks'], [1, 'archer'], [0, 'artillery'], [3, 'mage'], [2, 'mage'], [5, 'archer'], [6, 'mage']],
  3: [[0, 'archer'], [2, 'mage'], [1, 'artillery'], [3, 'mage'], [5, 'barracks'], [4, 'archer']],
  4: [[2, 'archer'], [4, 'archer'], [3, 'mage'], [5, 'mage'], [0, 'artillery'], [1, 'artillery']],
};

describe.each(LEVELS)('level $id balance', (level: Level) => {
  it('an empty defence loses', () => {
    const s = createSim(level);
    callWave(s);
    run(s, 900);
    expect(s.status).toBe('lost');
  });

  it('a sensible build wins', () => {
    const s = createSim(level);
    callWave(s);
    run(s, 1500, bot(PLANS[level.id]!));
    expect(s.status).toBe('won');
    // 不用技能的机器人约剩一半生命：人类靠技能和集结点才能拿三星
    expect(s.lives, 'remaining lives').toBeGreaterThanOrEqual(3);
    expect(s.lives, 'remaining lives').toBeLessThan(18);
  });
});

describe('codex', () => {
  it('lists every enemy once, plus the three friendly units, each with stats', () => {
    const ids = CODEX.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const kind of Object.keys(ENEMIES)) expect(ids, `enemy ${kind}`).toContain(kind);
    for (const id of ['archer', 'soldier', 'militia']) expect(ids, `ally ${id}`).toContain(id);
    for (const c of CODEX) expect(c.stats.length, c.id).toBeGreaterThan(2);
  });
});
