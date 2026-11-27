/**
 * [INPUT]: 依赖 @/gen/mesh 的 MeshBuilder/PATTERN，@/style/palette 的 PALETTE/RAMPS，@/core/mat4 的变换
 * [OUTPUT]: 对外提供 towerMesh(kind, level) → { mesh, top }、padMesh、flagMesh、campMesh、crystalMesh、arrowMesh、boltMesh、bombMesh、meteorMesh
 * [POS]: td/view 的美术工厂。只发三角形 + 颜色 + 图案 + 墨线组，描边/排线/纸纹全交给 Little City 的着色器
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { compose, rotationX, rotationY, rotationZ, translation } from '@/core/mat4';
import { MeshBuilder, PATTERN, type MeshData } from '@/gen/mesh';
import { PALETTE, RAMPS } from '@/style/palette';
import type { TowerKind } from '../sim/data';

/* ──────────────────────────────────────────────────────────────────────────
 *  通用小件
 *  规矩来自 docs/swarm/ART.md：一个物体一个墨线组，浮雕 ≥ 0.03，不烘焙阴影
 * ────────────────────────────────────────────────────────────────────────── */

/** 圆柱身：石砌，顶边标斜角线 */
function drum(b: MeshBuilder, r: number, y0: number, y1: number, ink: string, color: string = RAMPS.stone[0]!, pattern: number = PATTERN.stone): void {
  b.with({ color, pattern, ink }, () => b.lathe([[r, y0], [r * 0.97, y1]], { segments: 14, capTop: true }));
}

/** 城垛：一圈齿 */
function crenels(b: MeshBuilder, r: number, y: number, n: number, ink: string, color: string = RAMPS.stone[1]!): void {
  b.with({ color, pattern: PATTERN.stone, ink }, () => {
    b.lathe([[r + 0.05, y - 0.08], [r + 0.05, y]], { segments: 14, capTop: true });
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      b.at(compose(rotationY(a), translation(r - 0.02, y, 0)), () => b.boxAt([0, 0, 0], [0.13, 0.13, 0.15]));
    }
  });
}

/** 旗杆与三角旗，旗面随风 */
function pennant(b: MeshBuilder, y: number, h: number, color: string, ink: string): void {
  b.with({ color: PALETTE.metal, pattern: PATTERN.metal, ink: `${ink}-pole` }, () => b.lathe([[0.025, y], [0.02, y + h]], { segments: 5, capTop: true }));
  b.with({ color, pattern: PATTERN.cloth, ink: `${ink}-cloth` }, () => {
    b.setSway((x) => Math.min(1, x * 2.5));
    b.tri([0, y + h - 0.02, 0], [0, y + h - 0.26, 0], [0.38, y + h - 0.13, 0]);
    b.tri([0, y + h - 0.26, 0], [0, y + h - 0.02, 0], [0.38, y + h - 0.13, 0]);
    b.setSway(0);
  });
}

/** 木平台 + 护栏：弓箭手站在上面 */
function deck(b: MeshBuilder, half: number, y: number, ink: string): void {
  b.with({ color: PALETTE.wood, pattern: PATTERN.planks, ink: `${ink}-deck` }, () => b.boxAt([0, y, 0], [half * 2, 0.1, half * 2]));
  b.with({ color: RAMPS.wood[2]!, pattern: PATTERN.planks, ink: `${ink}-rail` }, () => {
    for (let k = 0; k < 4; k++) {
      b.at(compose(rotationY((k * Math.PI) / 2), translation(0, y + 0.1, half - 0.03)), () => b.boxAt([0, 0, 0], [half * 2, 0.22, 0.06]));
    }
  });
}

/** 山墙小屋：墙 + 双坡屋顶 + 门。兵营的身体 */
function cottage(b: MeshBuilder, w: number, d: number, h: number, wall: string, roof: string, ink: string): void {
  b.with({ color: PALETTE.stoneShade, pattern: PATTERN.stone, ink: `${ink}-plinth` }, () => b.boxAt([0, 0, 0], [w + 0.06, 0.07, d + 0.06], { skip: ['bottom'] }));
  b.with({ color: wall, pattern: PATTERN.plaster, ink: `${ink}-walls` }, () => {
    b.boxAt([0, 0.07, 0], [w, h - 0.07, d], { skip: ['bottom', 'top'] });
    // 山墙三角
    const rise = Math.min(0.5, d * 0.45);
    for (const sx of [-1, 1]) {
      const x = (sx * w) / 2;
      if (sx > 0) b.tri([x, h, d / 2], [x, h, -d / 2], [x, h + rise, 0]);
      else b.tri([x, h, -d / 2], [x, h, d / 2], [x, h + rise, 0]);
    }
  });
  const rise = Math.min(0.5, d * 0.45), e = 0.12, hw = w / 2 + e, hd = d / 2 + e;
  b.with({ color: roof, pattern: PATTERN.shingles, ink: `${ink}-roof` }, () => {
    const y0 = h - e * (rise / (d / 2));
    b.quad([-hw, y0, hd], [hw, y0, hd], [hw, h + rise, 0], [-hw, h + rise, 0]);
    b.quad([hw, y0, -hd], [-hw, y0, -hd], [-hw, h + rise, 0], [hw, h + rise, 0]);
    b.quad([hw, y0, hd], [-hw, y0, hd], [-hw, y0 - 0.04, hd], [hw, y0 - 0.04, hd]);
    b.quad([-hw, y0, -hd], [hw, y0, -hd], [hw, y0 - 0.04, -hd], [-hw, y0 - 0.04, -hd]);
  });
  b.with({ color: PALETTE.white, ink: `${ink}-door-frame` }, () => b.boxAt([0, 0.07, d / 2 + 0.015], [0.32, 0.48, 0.03]));
  b.with({ color: PALETTE.redDark, pattern: PATTERN.planks, ink: `${ink}-door` }, () => b.boxAt([0, 0.07, d / 2 + 0.03], [0.22, 0.42, 0.03]));
  for (const sx of [-1, 1]) {
    b.with({ color: PALETTE.white, ink: `${ink}-win${sx}` }, () => b.boxAt([sx * w * 0.3, h * 0.42, d / 2 + 0.015], [0.22, 0.3, 0.03]));
    b.with({ color: PALETTE.glass, pattern: PATTERN.glass, ink: `${ink}-win${sx}` }, () => b.boxAt([sx * w * 0.3, h * 0.42 + 0.03, d / 2 + 0.03], [0.15, 0.23, 0.02]));
  }
}

/* ──────────────────────────────────────────────────────────────────────────
 *  四种塔 × 三级。返回 top：塔顶站人/发射点的高度
 * ────────────────────────────────────────────────────────────────────────── */
type Built = { mesh: MeshData; top: number };

function archer(level: number): Built {
  const b = new MeshBuilder({ ink: `archer${level}` });
  if (level === 0) {
    b.with({ color: PALETTE.wood, pattern: PATTERN.bark, ink: 'posts' }, () => {
      for (const [x, z] of [[-0.42, -0.42], [0.42, -0.42], [-0.42, 0.42], [0.42, 0.42]] as const) b.boxAt([x, 0, z], [0.12, 1.0, 0.12]);
    });
    b.with({ color: RAMPS.wood[3]!, pattern: PATTERN.planks, ink: 'brace' }, () => {
      b.at(compose(translation(0, 0.5, 0.42), rotationZ(0.9)), () => b.boxAt([0, -0.55, 0], [0.06, 1.1, 0.05]));
      b.at(compose(rotationY(Math.PI / 2), translation(0, 0.5, 0.42), rotationZ(-0.9)), () => b.boxAt([0, -0.55, 0], [0.06, 1.1, 0.05]));
    });
    deck(b, 0.58, 1.0, 'top');
    return { mesh: b.build(), top: 1.1 };
  }
  const h = level === 1 ? 0.95 : 1.3;
  drum(b, 0.58, 0, h, 'body');
  b.with({ color: PALETTE.white, ink: 'slit' }, () => b.boxAt([0, h * 0.45, 0.57], [0.1, 0.26, 0.04]));
  if (level === 1) {
    deck(b, 0.62, h, 'top');
    return { mesh: b.build(), top: h + 0.1 };
  }
  crenels(b, 0.6, h + 0.08, 9, 'crown');
  b.at(translation(-0.4, 0, -0.4), () => pennant(b, h, 0.9, PALETTE.red, 'flag'));
  return { mesh: b.build(), top: h };
}

function barracks(level: number): Built {
  const b = new MeshBuilder({ ink: `barracks${level}` });
  const wall = level === 2 ? RAMPS.stone[3]! : RAMPS.wall[0]!;
  const h = level === 0 ? 0.62 : 0.85;
  cottage(b, 1.35, 0.95, h, wall, RAMPS.roof[0]!, 'house');
  if (level >= 1) {
    b.with({ color: PALETTE.wood, pattern: PATTERN.planks, ink: 'fence' }, () => {
      for (let i = -2; i <= 2; i++) b.boxAt([i * 0.17, 0, 0.78], [0.06, 0.3, 0.05]);
      b.boxAt([0, 0.18, 0.78], [0.78, 0.05, 0.04]);
    });
  }
  if (level === 2) {
    b.at(translation(-0.62, 0, -0.42), () => {
      drum(b, 0.28, 0, 1.25, 'turret');
      crenels(b, 0.28, 1.33, 6, 'turret-crown');
    });
    b.at(translation(-0.62, 0, -0.42), () => pennant(b, 1.3, 0.7, PALETTE.red, 'flag'));
  } else {
    b.at(translation(0.55, 0, 0.35), () => pennant(b, 0, 1.1, PALETTE.red, 'flag'));
  }
  return { mesh: b.build(), top: h + 0.4 };
}

function mage(level: number): Built {
  const b = new MeshBuilder({ ink: `mage${level}` });
  const h = [1.0, 1.3, 1.6][level]!;
  const body = level === 2 ? PALETTE.marble : RAMPS.stone[4]!;
  b.with({ color: PALETTE.stoneShade, pattern: PATTERN.stone, ink: 'base' }, () => b.lathe([[0.62, 0], [0.62, 0.14]], { segments: 8, smooth: false, capTop: true }));
  b.with({ color: body, pattern: level === 2 ? PATTERN.marble : PATTERN.stone, ink: 'body' }, () =>
    b.lathe([[0.5, 0.14], [0.42, h]], { segments: 8, smooth: false, capTop: true }),
  );
  b.with({ color: PALETTE.magic, ink: 'band' }, () => b.lathe([[0.47, h * 0.62], [0.46, h * 0.62 + 0.07]], { segments: 8, smooth: false, capTop: true }));
  b.with({ color: PALETTE.white, ink: 'window' }, () => b.boxAt([0, h * 0.35, 0.46], [0.16, 0.3, 0.04]));
  b.with({ color: PALETTE.glass, pattern: PATTERN.glow, ink: 'window' }, () => b.boxAt([0, h * 0.35 + 0.03, 0.48], [0.1, 0.22, 0.02]));
  // 顶上的托架：水晶悬浮在它上方（水晶是独立实例，会上下浮动）
  b.with({ color: PALETTE.stoneShade, pattern: PATTERN.stone, ink: 'cup' }, () => b.lathe([[0.5, h], [0.56, h + 0.12], [0.3, h + 0.16]], { segments: 8, smooth: false, capTop: true }));
  if (level >= 1) {
    b.with({ color: PALETTE.yellow, ink: 'spikes' }, () => {
      for (let i = 0; i < 4; i++) b.at(compose(rotationY((i * Math.PI) / 2 + Math.PI / 4), translation(0.45, h + 0.12, 0)), () => b.lathe([[0.05, 0], [0, 0.2]], { segments: 4, smooth: false, capBottom: true }));
    });
  }
  return { mesh: b.build(), top: h + 0.55 };
}

function artillery(level: number): Built {
  const b = new MeshBuilder({ ink: `artillery${level}` });
  const r = [0.66, 0.72, 0.78][level]!;
  const h = [0.45, 0.55, 0.65][level]!;
  drum(b, r, 0, h, 'bastion', RAMPS.stone[6]!);
  if (level === 2) crenels(b, r, h + 0.08, 10, 'crown');
  else b.with({ color: PALETTE.wood, pattern: PATTERN.planks, ink: 'floor' }, () => b.lathe([[r + 0.03, h], [r + 0.03, h + 0.06]], { segments: 14, capTop: true }));
  // 炮架 + 臼炮
  b.with({ color: PALETTE.wood, pattern: PATTERN.planks, ink: 'carriage' }, () => {
    b.boxAt([-0.16, h + 0.04, 0], [0.07, 0.2, 0.42]);
    b.boxAt([0.16, h + 0.04, 0], [0.07, 0.2, 0.42]);
  });
  const cal = [0.15, 0.18, 0.21][level]!;
  b.with({ color: PALETTE.metal, pattern: PATTERN.metal, ink: 'barrel' }, () =>
    b.at(compose(translation(0, h + 0.22, 0), rotationX(0.75)), () =>
      b.lathe([[cal * 0.9, -0.18], [cal, 0.05], [cal * 0.8, 0.3], [cal * 1.05, 0.36], [cal * 0.75, 0.36]], { segments: 12, capBottom: true }),
    ),
  );
  b.with({ color: PALETTE.metal, pattern: PATTERN.metal, ink: 'balls' }, () => {
    for (const [x, y, z] of [[0.42, 0.07, 0.2], [0.42, 0.07, 0.36], [0.42, 0.19, 0.28]] as const) b.at(translation(x * r * 1.3, h + 0.06 + y, z), () => b.lathe(sphere(0.07), { segments: 8 }));
  });
  if (level >= 1) b.at(translation(r * 0.7, 0, -r * 0.5), () => pennant(b, h, 0.75, PALETTE.yellow, 'flag'));
  return { mesh: b.build(), top: h + 0.45 };
}

export function towerMesh(kind: TowerKind, level: number): Built {
  if (kind === 'archer') return archer(level);
  if (kind === 'barracks') return barracks(level);
  if (kind === 'mage') return mage(level);
  return artillery(level);
}

/* ──────────────────────────────────────────────────────────────────────────
 *  空塔位、集结旗、法师水晶、投射物
 * ────────────────────────────────────────────────────────────────────────── */
function sphere(r: number, cy = 0): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 8; i >= 0; i--) {
    const a = (i / 8) * Math.PI;
    out.push([Math.max(0, r * Math.sin(a)), cy + r * Math.cos(a)]);
  }
  return out;
}

export function padMesh(): MeshData {
  const b = new MeshBuilder({ ink: 'pad' });
  b.with({ color: PALETTE.dirt, pattern: PATTERN.cobbles, ink: 'ground' }, () => b.lathe([[0.82, 0], [0.78, 0.05]], { segments: 18, capTop: true }));
  b.with({ color: PALETTE.trunk, pattern: PATTERN.bark, ink: 'post' }, () => b.boxAt([0.45, 0, 0.45], [0.06, 0.42, 0.06]));
  b.with({ color: PALETTE.wood, pattern: PATTERN.planks, ink: 'sign' }, () => b.at(translation(0.45, 0.3, 0.45), () => b.at(rotationY(Math.PI / 4), () => b.boxAt([0, 0, 0.04], [0.32, 0.17, 0.03]))));
  return b.build();
}

export function flagMesh(): MeshData {
  const b = new MeshBuilder({ ink: 'rally' });
  pennant(b, 0, 0.6, PALETTE.yellow, 'rally');
  return b.build();
}

export function crystalMesh(level: number): MeshData {
  const b = new MeshBuilder({ ink: `crystal${level}` });
  const s = [0.16, 0.2, 0.24][level]!;
  b.with({ color: PALETTE.magic, pattern: PATTERN.glow, ink: 'gem' }, () => b.lathe([[0, -s * 1.3], [s, 0], [0, s * 1.3]], { segments: 6, smooth: false }));
  return b.build();
}

/** 箭：沿 +z，原点在箭身中点 */
/* ──────────────────────────────────────────────────────────────────────────
 *  箭：沿 +Z 指向飞行方向（fly 的 yaw/pitch 已对准轨迹切线，飞行中不滚转）
 *  杆是车床件（Y 轴截面转到 +Z），箭头四面金属锥，尾部三根羽翎 + 箭尾
 * ────────────────────────────────────────────────────────────────────────── */
export function arrowMesh(): MeshData {
  const b = new MeshBuilder({ ink: 'arrow' });
  b.at(rotationX(Math.PI / 2), () =>
    b.with({ color: PALETTE.wood, pattern: PATTERN.bark, ink: 'shaft' }, () => b.lathe([[0.022, -0.26], [0.022, 0.2]], { segments: 6, capTop: true })),
  );
  // 箭头：四面锥，每个面的绕序朝外
  const h = 0.035, zb = 0.2, zt = 0.34;
  const ring: [number, number, number][] = [[h, 0, zb], [0, h, zb], [-h, 0, zb], [0, -h, zb]];
  b.with({ color: PALETTE.metal, pattern: PATTERN.metal, ink: 'head' }, () => {
    for (let i = 0; i < 4; i++) b.tri(ring[i]!, ring[(i + 1) % 4]!, [0, 0, zt]);
  });
  // 羽翎：三片三角形，贴着杆，两面都画，绕杆 120° 分布
  for (let k = 0; k < 3; k++) {
    const a = (k * 2 * Math.PI) / 3 + Math.PI / 2;
    const [cx, cy] = [Math.cos(a), Math.sin(a)];
    const A: [number, number, number] = [cx * 0.02, cy * 0.02, -0.17];
    const B: [number, number, number] = [cx * 0.02, cy * 0.02, -0.31];
    const C: [number, number, number] = [cx * 0.085, cy * 0.085, -0.31];
    b.with({ color: PALETTE.white, ink: 'fletch' }, () => {
      b.tri(A, B, C);
      b.tri(A, C, B);
    });
  }
  b.with({ color: PALETTE.trunk, ink: 'nock' }, () => b.boxAt([0, -0.025, -0.33], [0.04, 0.05, 0.03]));
  return b.build();
}

export function boltMesh(): MeshData {
  const b = new MeshBuilder({ ink: 'bolt' });
  b.with({ color: PALETTE.magic, pattern: PATTERN.glow, ink: 'orb' }, () => b.lathe(sphere(0.13), { segments: 10 }));
  return b.build();
}

export function bombMesh(): MeshData {
  const b = new MeshBuilder({ ink: 'bomb' });
  b.with({ color: PALETTE.metal, pattern: PATTERN.metal, ink: 'ball' }, () => b.lathe(sphere(0.13), { segments: 10 }));
  b.with({ color: PALETTE.trunk, ink: 'fuse' }, () => b.boxAt([0, 0.11, 0], [0.04, 0.08, 0.04]));
  return b.build();
}

/** 出怪口的营地：两顶帐篷加一面旗，标出蛮族从林子里钻出来的地方 */
export function campMesh(): MeshData {
  const b = new MeshBuilder({ ink: 'camp' });
  const tent = (x: number, color: string): void => {
    const y = 0.46, w = 0.34, d = 0.28;
    b.with({ color, pattern: PATTERN.cloth, ink: `tent${x}` }, () => {
      b.tri([x - w, 0, d], [x + w, 0, d], [x, y, d]);
      b.tri([x + w, 0, -d], [x - w, 0, -d], [x, y, -d]);
      b.quad([x - w, 0, -d], [x - w, 0, d], [x, y, d], [x, y, -d]);
      b.quad([x + w, 0, d], [x + w, 0, -d], [x, y, -d], [x, y, d]);
    });
    b.with({ color: PALETTE.wood, pattern: PATTERN.planks, ink: `tent${x}-door` }, () => b.tri([x - 0.1, 0, d + 0.02], [x + 0.1, 0, d + 0.02], [x, 0.24, d + 0.02]));
  };
  tent(-0.42, PALETTE.red);
  tent(0.46, PALETTE.yellow);
  b.at(translation(0.05, 0, -0.55), () => pennant(b, 0, 0.85, PALETTE.redDark, 'camp'));
  return b.build();
}

export function meteorMesh(): MeshData {
  const b = new MeshBuilder({ ink: 'meteor' });
  b.with({ color: PALETTE.red, pattern: PATTERN.glow, ink: 'rock' }, () => b.lathe(sphere(0.32), { segments: 10 }));
  b.with({ color: PALETTE.yellow, pattern: PATTERN.glow, ink: 'tail' }, () => b.lathe([[0.26, 0.1], [0, 1.1]], { segments: 8, capBottom: true }));
  return b.build();
}
