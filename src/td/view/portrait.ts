/**
 * [INPUT]: 依赖 ./body 的小人工厂与 TABARD，./town 的 GROUND/groundY，../sim/data 的 ENEMIES 与画面比例，../sim/codex 的 CODEX，
 *          @/render/api 的 TownView（setCamera/resize/render），@/life/api 的 LifeStage/Signals，@/core/grid 的 CELL_H
 * [OUTPUT]: 对外提供 createPortraits(opts) → (id) => PNG dataURL
 * [POS]: td/view 的图鉴头像烘焙器：用游戏自己的小人在地图南缘的空草地上摆好姿势，借主 view 渲染一帧后裁成方图，
 *        头像与战场同一套网格、同一套墨线；首次取用时一次烘完全部角色，之后只读缓存
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { CELL_H } from '@/core/grid';
import type { LifeStage, Signals } from '@/life/api';
import type { TownView } from '@/render/api';
import { CODEX, type CodexId } from '../sim/codex';
import { ARCHER_SCALE, ENEMIES, SOLDIER_SCALE, type EnemyKind } from '../sim/data';
import { archerBody, raiderBody, soldierBody, TABARD, type Body } from './body';
import { GROUND, groundY } from './town';

/* ──────────────────────────────────────────────────────────────────────────
 *  取景参数
 *  SIDE: 烘焙时主画布临时放大成的方形（CSS 像素）；OUT: 成图边长
 *  摆位在关卡之外的空草地（引擎不画地图之外的实例，所以必须留在 0..48 之内）；背景就是草地；
 *  相机用最大缩放，正交镜头里人只占一小块，所以先把画布放大，再按人的高度裁出方形
 * ────────────────────────────────────────────────────────────────────────── */
const SIDE = 768;
const OUT = 256;
const ZOOM = 14;
const YAW = 45;
/** 近乎平视：从上往下看只见帽顶和头发，看不到脸 */
const PITCH = 16;
const AT: readonly [number, number] = [24, 44];
const WORLD_Z = 48;
/** 小人的正面是局部 +Z，heading h 即朝向 (sin h, cos h)；镜头在 +x +z 方向，所以取 0..π/2 之间的 3/4 正面，让左手（持弓/持盾的一侧）朝镜头 */
const FACE = 1.3;
/** 裁剪方形相对人高的倍数：留出帽角、武器和脚下的空白 */
const FRAME = 1.85;

export interface PortraitOpts {
  view: TownView;
  stage: LifeStage;
  signals: Signals;
  canvas: HTMLCanvasElement;
  /** 烘完后把窗口尺寸与镜头还给游戏 */
  restore(): void;
}

function bodyOf(stage: LifeStage, id: CodexId): Body {
  if (id === 'archer') return archerBody(stage, 7, ARCHER_SCALE);
  if (id === 'soldier') return soldierBody(stage, 3, TABARD, SOLDIER_SCALE);
  if (id === 'militia') return soldierBody(stage, 5, TABARD, SOLDIER_SCALE, true);
  const e = ENEMIES[id as EnemyKind];
  return raiderBody(stage, 5, e.costume, e.gear, e.scale);
}

/** 弓箭手摆塔顶上的开弓姿势，其余站着 */
function pose(body: Body, id: CodexId): void {
  const y = groundY();
  body.pose(AT[0], y, AT[1], FACE, 'stand', 0, id === 'archer' ? (p) => { p.armL = 1.5; p.armR = 1.45; p.outR = 0.25; } : undefined);
}

/** 渲一帧并把以人为中心的方形抠出来 */
function shoot(o: PortraitOpts, body: Body, ctx: CanvasRenderingContext2D): void {
  const h = body.height;
  o.view.setCamera({ yaw: YAW, pitch: PITCH, zoom: ZOOM, target: [AT[0], GROUND + (h * 0.62) / CELL_H, AT[1]] });
  o.view.render(o.signals);
  const c = o.canvas;
  const perUnit = c.height / (WORLD_Z / ZOOM);
  const side = Math.min(c.height, Math.round(h * Math.cos((PITCH * Math.PI) / 180) * perUnit * FRAME));
  ctx.clearRect(0, 0, OUT, OUT);
  ctx.drawImage(c, (c.width - side) / 2, (c.height - side) / 2, side, side, 0, 0, OUT, OUT);
}

export function createPortraits(o: PortraitOpts): (id: CodexId) => string {
  const cache = new Map<CodexId, string>();
  const bake = (): void => {
    const out = document.createElement('canvas');
    out.width = out.height = OUT;
    const ctx = out.getContext('2d')!;
    o.view.resize(SIDE, SIDE);
    for (const { id } of CODEX) {
      const body = bodyOf(o.stage, id);
      pose(body, id);
      shoot(o, body, ctx);
      cache.set(id, out.toDataURL('image/png'));
      body.release();
    }
    o.restore();
  };
  return (id) => {
    if (cache.size === 0) bake();
    return cache.get(id) ?? '';
  };
}
