/**
 * [INPUT]: 依赖 @/parts/people 的 person/pose/hands/extras/barbarian（小人的五段骨骼、姿势、手持物、蛮族装束），@/core/mat4 的变换，@/gen/mesh 的 MeshBuilder，@/style/palette 的颜色，@/life/api 的 LifeStage
 * [OUTPUT]: 对外提供 Body 类（一个可摆姿势的小人，可挂任意骨骼上的附件，height 为站高）、raiderBody/soldierBody/archerBody 工厂、TABARD 士兵战袍色
 * [POS]: td/view 的角色渲染器，敌人、士兵、塔顶弓手都是它；弓手另带弓与箭袋，画法与 Little City 镇民完全同源
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { rotationX, rotationY, scaling, translation } from '@/core/mat4';
import type { InstanceHandle, LifeStage } from '@/life/api';
import { MeshBuilder, PATTERN, type MeshData } from '@/gen/mesh';
import { PALETTE } from '@/style/palette';
import { barbarianLook, barbarianMesh, raiderGear, type Barbarian } from '@/parts/people/barbarian';
import { TOOL_PIECE, toolMesh, type Tool } from '@/parts/people/extras';
import { applyHold } from '@/parts/people/hands';
import { buildPerson, DESIGN_HEIGHT, lookOf, PIECES, rigOf, soldierLook, type Look, type Rig } from '@/parts/people/person';
import { poseOf, rigMatrices, type Pose, type PoseName } from '@/parts/people/pose';

const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
/** 士兵的战袍颜色：战场与图鉴共用 */
export const TABARD = '#6d8ccf';
const local = new Float32Array(80);
const world = new Float32Array(80);
const tools = new Map<string, MeshData>();

function toolOf(tool: Tool, colour?: string): MeshData {
  const k = `${tool}:${colour ?? ''}`;
  let m = tools.get(k);
  if (!m) tools.set(k, (m = toolMesh(tool, colour)));
  return m;
}

/* ──────────────────────────────────────────────────────────────────────────
 *  Body：五段身体 + 可选外套（蛮族的角盔披风）+ 可选手持物
 *  pose() 每帧调用；矩阵 = T(x,y,z) · Ry(heading) · S(scale) · 骨骼
 * ────────────────────────────────────────────────────────────────────────── */
export class Body {
  private pieces: InstanceHandle[];
  private extra: InstanceHandle | null;
  private held: InstanceHandle | null;
  private attached: InstanceHandle | null;
  private readonly attachPiece: number;
  private readonly rig: Rig;
  private shown = true;
  /** 额外缩放，虫洞里钻出来时从小长到 1 */
  grow = 1;

  constructor(
    stage: LifeStage,
    private readonly look: Look,
    ink: string,
    opts: { extra?: MeshData; attach?: { mesh: MeshData; piece: number }; tool?: Tool; toolColour?: string; scale?: number } = {},
    readonly tool: Tool | null = opts.tool ?? null,
    private readonly size: number = opts.scale ?? 1,
  ) {
    this.rig = rigOf(look);
    const meshes = buildPerson(look, ink);
    this.pieces = PIECES.map((p) => stage.spawnMesh(meshes[p], IDENTITY));
    this.extra = opts.extra ? stage.spawnMesh(opts.extra, IDENTITY) : null;
    this.attached = opts.attach ? stage.spawnMesh(opts.attach.mesh, IDENTITY) : null;
    this.attachPiece = opts.attach?.piece ?? 0;
    this.held = this.tool ? stage.spawnMesh(toolOf(this.tool, opts.toolColour), IDENTITY) : null;
  }

  /** 站直时的世界高度（不含帽角），图鉴据此取景 */
  get height(): number {
    return DESIGN_HEIGHT * this.look.scale * this.size;
  }

  pose(x: number, y: number, z: number, heading: number, name: PoseName, phase: number, tweak?: (p: Pose) => void): void {
    this.setVisible(true);
    const p = poseOf(name, phase, 0.3);
    tweak?.(p);
    if (this.tool) applyHold(p, this.rig, { tool: this.tool, load: null, hold: null, anchor: null });
    rigMatrices(this.look, p, local, 0, this.rig);
    const scale = this.look.scale * this.size * this.grow;
    const c = Math.cos(heading) * scale, s = Math.sin(heading) * scale;
    for (let i = 0; i < 5; i++) {
      for (let col = 0; col < 4; col++) {
        const o = i * 16 + col * 4;
        const lx = local[o]!, ly = local[o + 1]!, lz = local[o + 2]!;
        const t = col === 3;
        world[o] = c * lx + s * lz + (t ? x : 0);
        world[o + 1] = scale * ly + (t ? y : 0);
        world[o + 2] = -s * lx + c * lz + (t ? z : 0);
        world[o + 3] = t ? 1 : 0;
      }
    }
    for (let i = 0; i < 5; i++) this.pieces[i]!.setMatrix(world.subarray(i * 16, i * 16 + 16));
    this.extra?.setMatrix(world.subarray(0, 16));
    if (this.attached) {
      const k = this.attachPiece * 16;
      this.attached.setMatrix(world.subarray(k, k + 16));
    }
    if (this.held && this.tool) {
      const k = TOOL_PIECE[this.tool] * 16;
      this.held.setMatrix(world.subarray(k, k + 16));
    }
  }

  setVisible(v: boolean): void {
    if (v === this.shown) return;
    this.shown = v;
    for (const h of this.pieces) h.setVisible(v);
    this.extra?.setVisible(v);
    this.attached?.setVisible(v);
    this.held?.setVisible(v);
  }

  release(): void {
    for (const h of this.pieces) h.release();
    this.extra?.release();
    this.attached?.release();
    this.held?.release();
  }
}

/* ──────────────────────────────────────────────────────────────────────────
 *  工厂：同一套小人，换衣服就是不同角色
 * ────────────────────────────────────────────────────────────────────────── */
export function raiderBody(stage: LifeStage, seed: number, costume: Barbarian, gear: boolean, scale: number): Body {
  const look = barbarianLook(lookOf(seed, false), costume);
  const extra = barbarianMesh(look, rigOf(look), costume, `raider${seed}`);
  return new Body(stage, look, `raider${seed}`, { extra, tool: gear ? raiderGear(costume) : undefined, scale });
}

export function soldierBody(stage: LifeStage, seed: number, tabard: string, scale: number, militia = false): Body {
  const look = militia ? lookOf(seed, false) : soldierLook(seed, tabard);
  return new Body(stage, look, `soldier${seed}`, { tool: militia ? 'hammer' : 'pike', toolColour: tabard, scale });
}

export function archerBody(stage: LifeStage, seed: number, scale: number): Body {
  const look = { ...soldierLook(seed, '#6fab62'), hat: 'cap' as const, hatColor: '#6fab62' };
  const kit = archerKit();
  return new Body(stage, look, `archer${seed}`, { scale, extra: kit.gear, attach: { mesh: kit.bow, piece: ARM_L } });
}

/* ──────────────────────────────────────────────────────────────────────────
 *  弓箭手的装备：所有弓箭手共用一套网格，只构建一次
 *  gear 挂在躯干（PIECES[0]）上：背后的箭袋、腰带、帽子上的羽毛
 *  bow  挂在前伸的左臂（PIECES[3]）上：臂的局部 Z 轴在 archer 姿势下竖直朝上，弓面朝前
 * ────────────────────────────────────────────────────────────────────────── */
const ARM_L = 3;
/** 手心离肩的距离（臂长 0.108 减去手套的一半），弓握要放在这里 */
const HAND_Y = 0.095;
let kit: { gear: MeshData; bow: MeshData } | null = null;

function archerKit(): { gear: MeshData; bow: MeshData } {
  return (kit ??= { gear: archerGear(), bow: archerBow() });
}

function archerGear(): MeshData {
  const b = new MeshBuilder({ ink: 'archer-gear' });
  // 箭袋：斜背在右肩后，顶上三根箭羽
  b.at(translation(0.02, 0.15, -0.045), () =>
    b.at(rotationX(-0.22), () => {
      b.with({ color: PALETTE.trunk, pattern: PATTERN.bark, ink: 'quiver' }, () => b.lathe([[0.022, 0], [0.022, 0.2]], { segments: 8, capTop: true }));
      b.with({ color: PALETTE.white, ink: 'quiver-feather' }, () => {
        for (const a of [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3]) {
          b.at(rotationY(a), () => {
            b.tri([-0.012, 0.2, 0], [0, 0.27, 0], [0.012, 0.2, 0]);
            b.tri([0.012, 0.2, 0], [0, 0.27, 0], [-0.012, 0.2, 0]);
          });
        }
      });
    }),
  );
  // 腰带：躯干的收腰处绕一圈，比躯干略宽
  b.at(scaling(1, 1, 0.8), () =>
    b.with({ color: PALETTE.trunk, ink: 'belt' }, () => b.lathe([[0.082, 0.118], [0.084, 0.128]], { segments: 12 })),
  );
  // 帽羽：帽子后侧一小片红羽，两面都画
  b.with({ color: PALETTE.red, ink: 'cap-feather' }, () => {
    b.tri([0, 0.42, -0.02], [0, 0.44, -0.08], [0, 0.45, -0.02]);
    b.tri([0, 0.42, -0.02], [0, 0.45, -0.02], [0, 0.44, -0.08]);
  });
  return b.build();
}

function archerBow(): MeshData {
  const b = new MeshBuilder({ ink: 'archer-bow' });
  // 臂骨的原点在肩，手在 -Y 方向一臂之长处：整把弓先平移到手心，弓握才落在手里
  b.at(translation(0, -HAND_Y, 0), () => {
    // 弓身：一串短木段沿 Z 排开，中间向 -Y（朝前）鼓起，两端回到 Y=0
    const half = 0.17, n = 8;
    b.with({ color: PALETTE.wood, pattern: PATTERN.bark, ink: 'bow' }, () => {
      for (let k = 0; k <= n; k++) {
        const t = -1 + (2 * k) / n;
        b.boxAt([0, -0.035 * (1 - t * t) - 0.006, t * half], [0.012, 0.012, 0.044]);
      }
      // 弓握：中段一小截缠绳
      b.with({ color: PALETTE.trunk, ink: 'bow-grip' }, () => b.boxAt([0, -0.024, 0], [0.018, 0.02, 0.04]));
    });
    // 弓弦：贴在弓的内侧（+Y 一边），两端系在弓梢
    b.with({ color: PALETTE.white, ink: 'bow-string' }, () => b.boxAt([0, -0.001, 0], [0.004, 0.004, 2 * half]));
  });
  return b.build();
}
