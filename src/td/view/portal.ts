/**
 * [INPUT]: 依赖 @/gen/mesh 的 MeshBuilder/PATTERN，@/core/mat4 的变换，@/life/api 的 LifeStage/InstanceHandle，../sim/levels 的 Level（各路线的 portal 坐标）
 * [OUTPUT]: 对外提供 spawnPortals(stage, level, y0) → { spin(clock), release }，PORTAL_R 门洞半径
 * [POS]: td/view 的出怪口：立在路尽头的石环 + 旋转的紫色漩涡 + 焦土地面，敌人从漩涡背后走出来，像是从虫洞里钻出
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { compose, rotationY, rotationZ, scaling, translation, type Mat4 } from '@/core/mat4';
import { MeshBuilder, PATTERN, type MeshData } from '@/gen/mesh';
import type { InstanceHandle, LifeStage } from '@/life/api';
import type { Level } from '../sim/levels';

/* ──────────────────────────────────────────────────────────────────────────
 *  几何约定
 *  石环与漩涡都先在水平面（法线 +Y）里造好，再 Rz(-90°) 立起来：
 *  局部 +Y → 世界 +X（朝镜头一侧），圆盘立在 YZ 平面，敌人沿 -X 从它背后走出
 *  门洞半径 1.0 = 路宽的一半，刚好把路尽头框住
 * ────────────────────────────────────────────────────────────────────────── */
export const PORTAL_R = 1.0;
const STAND = rotationZ(-Math.PI / 2);
const TAU = Math.PI * 2;

/** 圆环的截面：下 → 外 → 上 → 内 → 下，一圈闭合 */
function tube(R: number, r: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 12; i >= -12; i--) {
    const a = (i / 12) * Math.PI;
    out.push([R + r * Math.sin(a), r * Math.cos(a)]);
  }
  return out;
}

/** 焦土 + 门脚两块石头：平铺在地上，不随漩涡转 */
function baseMesh(): MeshData {
  const b = new MeshBuilder({ ink: 'portal-base' });
  const disc = (r: number, y: number, color: string, ink: string, hole = 0): void => {
    b.with({ color, pattern: PATTERN.plaster, ink }, () => b.lathe([[r, y], [hole, y]], { segments: 24 }));
  };
  disc(1.9, 0.03, '#a89bb5', 'scorch');
  disc(1.5, 0.05, '#8b6fd0', 'rim', 1.36);
  disc(1.36, 0.07, '#5a4688', 'pit');
  b.with({ color: '#cfc8d8', pattern: PATTERN.stone, ink: 'foot' }, () => {
    for (const [z, w, a] of [[1.22, 0.56, 0.4], [-1.22, 0.5, -0.5], [1.55, 0.3, 1.1], [-1.5, 0.3, 0.2]] as const)
      b.at(compose(translation(0, 0, z), rotationY(a)), () => b.boxAt([0, 0, 0], [w, w * 0.9, w]));
  });
  return b.build();
}

/** 石环：十二块拱石 + 内沿一圈发光的紫边 */
function ringMesh(): MeshData {
  const b = new MeshBuilder({ ink: 'portal-ring' });
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const R = PORTAL_R + 0.1 + (i % 2) * 0.04;
    b.with({ color: i % 2 ? '#cfc8d8' : '#bdb4cb', pattern: PATTERN.stone, ink: `arch${i}` }, () =>
      b.at(compose(translation(R * Math.cos(a), 0, R * Math.sin(a)), rotationY(-a - Math.PI / 2)), () => b.boxAt([0, -0.19, 0], [0.54, 0.38, 0.3])),
    );
  }
  b.with({ color: '#c6b2ff', pattern: PATTERN.glow, ink: 'lip' }, () => b.lathe(tube(PORTAL_R - 0.02, 0.07), { segments: 28 }));
  return b.build();
}

/** 漩涡：四圈由外向内渐暗的盘 + 三条螺旋亮臂，整体旋转就是"吸进去"的感觉 */
function vortexMesh(): MeshData {
  const b = new MeshBuilder({ ink: 'portal-vortex' });
  const r = PORTAL_R - 0.05;
  const rings: [number, number, string][] = [[r, 0.72, '#7a55cc'], [0.72, 0.5, '#5a37ab'], [0.5, 0.3, '#35207a'], [0.3, 0, '#150b3a']];
  rings.forEach(([out, inn, color], i) => b.with({ color, pattern: PATTERN.glow, ink: `swirl${i}` }, () => b.lathe([[out, 0], [inn, 0]], { segments: 24 })));
  const N = 14;
  for (let k = 0; k < 3; k++) {
    b.with({ color: k === 1 ? '#6fd8ff' : '#e0d4ff', pattern: PATTERN.glow, ink: `arm${k}` }, () => {
      for (let i = 0; i < N; i++) {
        const at = (t: number, side: number): [number, number, number] => {
          const rad = r - 0.08 - 0.74 * t, th = (k * TAU) / 3 + 3.4 * t, w = 0.07 * (1 - 0.6 * t) * side;
          return [(rad + w) * Math.cos(th), 0.03, (rad + w) * Math.sin(th)];
        };
        const [t0, t1] = [i / N, (i + 1) / N];
        b.quad(at(t0, -1), at(t0, 1), at(t1, 1), at(t1, -1));
        b.quad(at(t1, -1), at(t1, 1), at(t0, 1), at(t0, -1));
      }
    });
  }
  return b.build();
}

export interface Portal {
  /** 每帧：漩涡随时间旋转并轻轻呼吸 */
  spin(clock: number): void;
  release(): void;
}

/** 一条路线一个虫洞 */
export function spawnPortals(stage: LifeStage, level: Level, y0: number): Portal {
  const all = level.routes.map((r) => spawnPortal(stage, r.portal, y0));
  return {
    spin: (clock) => all.forEach((p) => p.spin(clock)),
    release: () => all.forEach((p) => p.release()),
  };
}

function spawnPortal(stage: LifeStage, [x, z]: readonly [number, number], y0: number): Portal {
  const cy = y0 + PORTAL_R + 0.05;
  const hold: Mat4 = compose(translation(x, cy, z), STAND);
  const handles: InstanceHandle[] = [
    stage.spawnMesh(baseMesh(), translation(x, y0, z)),
    stage.spawnMesh(ringMesh(), hold),
  ];
  const vortex = stage.spawnMesh(vortexMesh(), hold);
  return {
    spin(clock) {
      const s = 1 + 0.025 * Math.sin(clock * 2.4);
      vortex.setMatrix(compose(translation(x, cy, z), STAND, rotationY(-clock * 1.1), scaling(s, 1, s)));
    },
    release() {
      for (const h of [...handles, vortex]) h.release();
    },
  };
}
