/**
 * [INPUT]: 依赖 ./level1、./level2、./level3、./level4、./types
 * [OUTPUT]: 对外提供 LEVELS（关卡表，下标 = id - 1）、levelOf(id)、类型再导出、nearestRoad
 * [POS]: td/sim/levels 的出入口：game、map、hud、测试只从这里取关卡，加一关只改这里与新文件
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { LEVEL_1 } from './level1';
import { LEVEL_2 } from './level2';
import { LEVEL_3 } from './level3';
import { LEVEL_4 } from './level4';
import type { Level } from './types';

export type { Decor, Frame, Group, Level, Route, Sky, Wave } from './types';
export { nearestRoad } from './types';
export { LEVEL_1, LEVEL_2, LEVEL_3, LEVEL_4 };

export const LEVELS: readonly Level[] = [LEVEL_1, LEVEL_2, LEVEL_3, LEVEL_4];

/** 按序号取关；越界回到第一关 */
export const levelOf = (id: number): Level => LEVELS[id - 1] ?? LEVEL_1;
