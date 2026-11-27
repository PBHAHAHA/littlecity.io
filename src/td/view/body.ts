/**
 * [INPUT]: 依赖 @/parts/people 的 person/pose/hands/extras/barbarian（小人的五段骨骼、姿势、手持物、蛮族装束），@/life/api 的 LifeStage
 * [OUTPUT]: 对外提供 Body 类（一个可摆姿势的小人）、raiderBody/soldierBody/archerBody 工厂
 * [POS]: td/view 的角色渲染器，敌人、士兵、塔顶弓手都是它；画法与 Little City 镇民完全同源
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { InstanceHandle, LifeStage } from '@/life/api';
import type { MeshData } from '@/gen/mesh';
import { barbarianLook, barbarianMesh, raiderGear, type Barbarian } from '@/parts/people/barbarian';
import { TOOL_PIECE, toolMesh, type Tool } from '@/parts/people/extras';
import { applyHold } from '@/parts/people/hands';
import { buildPerson, lookOf, PIECES, rigOf, soldierLook, type Look, type Rig } from '@/parts/people/person';
import { poseOf, rigMatrices, type Pose, type PoseName } from '@/parts/people/pose';

const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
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
  private readonly rig: Rig;
  private shown = true;

  constructor(
    stage: LifeStage,
    private readonly look: Look,
    ink: string,
    opts: { extra?: MeshData; tool?: Tool; toolColour?: string; scale?: number } = {},
    readonly tool: Tool | null = opts.tool ?? null,
    private readonly size: number = opts.scale ?? 1,
  ) {
    this.rig = rigOf(look);
    const meshes = buildPerson(look, ink);
    this.pieces = PIECES.map((p) => stage.spawnMesh(meshes[p], IDENTITY));
    this.extra = opts.extra ? stage.spawnMesh(opts.extra, IDENTITY) : null;
    this.held = this.tool ? stage.spawnMesh(toolOf(this.tool, opts.toolColour), IDENTITY) : null;
  }

  pose(x: number, y: number, z: number, heading: number, name: PoseName, phase: number, tweak?: (p: Pose) => void): void {
    this.setVisible(true);
    const p = poseOf(name, phase, 0.3);
    tweak?.(p);
    if (this.tool) applyHold(p, this.rig, { tool: this.tool, load: null, hold: null, anchor: null });
    rigMatrices(this.look, p, local, 0, this.rig);
    const scale = this.look.scale * this.size;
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
    this.held?.setVisible(v);
  }

  release(): void {
    for (const h of this.pieces) h.release();
    this.extra?.release();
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
  return new Body(stage, look, `archer${seed}`, { scale });
}
