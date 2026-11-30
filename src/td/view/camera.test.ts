/**
 * [INPUT]: 依赖 ./camera 的 fitPose/cornersOnGround，../sim/levels 的 LEVELS，@/core/grid 的 SIZE_X/SIZE_Z
 * [OUTPUT]: 单元测试：每一关在常见屏幕比例下，画面四角都落在岛内，玩家永远看不到岛边
 * [POS]: td/view 的镜头回归网。新关的 frame 过大或偏离岛心会在这里亮红灯
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { describe, expect, it } from 'vitest';
import { SIZE_X, SIZE_Z } from '@/core/grid';
import { LEVELS } from '../sim/levels';
import { cornersOnGround, fitPose } from './camera';

/** 4:3 平板、16:10 笔记本、16:9 显示器（21:9 带鱼屏过于极端，不在保证之列） */
const SCREENS: readonly [number, number][] = [[1024, 768], [1440, 900], [1920, 1080]];
/** 岛边内缩一格：连草地边缘的卷边也不许进画面 */
const EDGE = 1;

describe.each(LEVELS)('level $id camera', (level) => {
  it.each(SCREENS)('never shows the island edge on %ix%i', (w, h) => {
    const corners = cornersOnGround(fitPose(w, h, level.frame), w, h);
    for (const [x, z] of corners) {
      expect(x, `corner x ${x.toFixed(1)}`).toBeGreaterThanOrEqual(EDGE);
      expect(x, `corner x ${x.toFixed(1)}`).toBeLessThanOrEqual(SIZE_X - EDGE);
      expect(z, `corner z ${z.toFixed(1)}`).toBeGreaterThanOrEqual(EDGE);
      expect(z, `corner z ${z.toFixed(1)}`).toBeLessThanOrEqual(SIZE_Z - EDGE);
    }
  });
});
