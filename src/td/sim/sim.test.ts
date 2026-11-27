/**
 * [INPUT]: 依赖 ./sim、./state、./level、./data、./path
 * [OUTPUT]: 单元测试：路径几何、经济命令、关卡可输可赢
 * [POS]: td/sim 的回归网。关卡平衡改动后跑它：空防必输，合理布防必赢
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { describe, expect, it } from 'vitest';
import { TOWERS, towerSpent, type TowerKind } from './data';
import { LEVEL_1 } from './level';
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

describe('path', () => {
  it('measures and walks a polyline', () => {
    const p = makePath([[0, 0], [10, 0]], 0);
    expect(p.length).toBeCloseTo(10);
    expect(pointAt(p, 5).x).toBeCloseTo(5);
    expect(nearestOnPath(p, 4, 2).gap).toBeCloseTo(2);
  });
  it('every slot sits off the road', () => {
    for (const [x, z] of LEVEL_1.slots) expect(nearestOnPath(LEVEL_1.path, x, z).gap, `slot ${x},${z}`).toBeGreaterThan(1.8);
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
});

describe('level 1 balance', () => {
  it('an empty defence loses', () => {
    const s = createSim(LEVEL_1);
    callWave(s);
    run(s, 900);
    expect(s.status).toBe('lost');
  });

  it('a sensible build wins', () => {
    const s = createSim(LEVEL_1);
    const plan: [number, TowerKind][] = [[0, 'barracks'], [1, 'archer'], [2, 'artillery'], [3, 'mage'], [4, 'archer'], [5, 'barracks'], [6, 'mage'], [7, 'artillery'], [8, 'archer'], [9, 'mage']];
    const spend = (x: Sim): void => {
      if (x.gold < 60) return;
      const built = plan.filter(([slot]) => x.towers[slot]).length;
      // 先把已经造好的塔升一级，再铺新塔：跟人手的节奏一样
      if (built >= 4) {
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
    callWave(s);
    run(s, 1200, spend);
    expect(s.status).toBe('won');
    // 不用技能的机器人约剩一半生命：人类靠技能和集结点才能拿三星
    expect(s.lives, 'remaining lives').toBeGreaterThanOrEqual(5);
    expect(s.lives, 'remaining lives').toBeLessThan(18);
  });
});
