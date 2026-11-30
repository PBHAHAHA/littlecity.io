/**
 * [INPUT]: 依赖 @/render/camera 的 frameOf/project/rayAt，@/render/api 的 TownView/CameraPose，./town 的地面高度，../sim/levels 的 Frame
 * [OUTPUT]: 对外提供 fitPose（纯函数：战场矩形 → 镜头姿态）、frameCamera（套用 fitPose）、cornersOnGround（屏幕四角落在地面的哪里，校验"不露岛边"）、groundAt、bindTap
 * [POS]: td/view 的镜头。画面固定：不平移、不缩放，整条路和出怪点永远在一屏里
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { frameOf, project, rayAt } from '@/render/camera';
import type { CameraPose, TownView } from '@/render/api';
import type { Frame } from '../sim/levels';
import { GROUND, groundY } from './town';

const YAW = 45;
const PITCH = 44;
/** 战场矩形离屏幕边缘的像素：给 HUD 让位，出怪点和镇门不被挡住 */
const PAD = 48;

/**
 * 把 frame 的四个角装进屏幕（留 PAD）。窗口变化时重算，画面不能拖。
 * bottom：底部让出的像素（地图的详情面板盖住的那一段），画面收缩到它之上
 */
export function fitPose(w: number, h: number, frame: Frame, bottom = 0): CameraPose {
  const target = [(frame.x0 + frame.x1) / 2, GROUND, (frame.z0 + frame.z1) / 2] as const;
  const corners: [number, number][] = [
    [frame.x0, frame.z0], [frame.x1, frame.z0], [frame.x0, frame.z1], [frame.x1, frame.z1],
  ];
  const fits = (zoom: number): boolean => {
    const f = frameOf({ yaw: YAW, pitch: PITCH, zoom, target }, w, h);
    return corners.every(([x, z]) => {
      const [px, py] = project(f, [x, groundY(), z], w, h);
      return px >= PAD && px <= w - PAD && py >= PAD && py <= h - PAD - bottom;
    });
  };
  let lo = 0.5, hi = 12;
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) lo = mid;
    else hi = mid;
  }
  return { yaw: YAW, pitch: PITCH, zoom: lo, target: [...target] };
}

export function frameCamera(view: TownView, w: number, h: number, frame: Frame, bottom = 0): void {
  view.setCamera(fitPose(w, h, frame, bottom));
}

/** 屏幕四个角下面的地面点 (x, z)：任何一个出了岛，玩家就会看到岛边 */
export function cornersOnGround(pose: CameraPose, w: number, h: number): [number, number][] {
  const f = frameOf(pose, w, h);
  return ([[0, 0], [w, 0], [0, h], [w, h]] as const).map(([px, py]) => {
    const { origin, dir } = rayAt(f, px, py, w, h);
    const t = (groundY() - origin[1]) / (dir[1] || -1e-6);
    return [origin[0] + dir[0] * t, origin[2] + dir[2] * t] as [number, number];
  });
}

/** 屏幕像素 → 平地上的 (x, z)。射线与 y = 地面 求交 */
export function groundAt(view: TownView, px: number, py: number): [number, number] {
  const { origin, dir } = view.screenToRay(px, py);
  const t = (groundY() - origin[1]) / (dir[1] || -1e-6);
  return [origin[0] + dir[0] * t, origin[2] + dir[2] * t];
}

/** 只接收点击。拖动和滚轮不改变镜头。 */
export function bindTap(el: HTMLElement, onTap: (x: number, y: number) => void): void {
  let down: { x: number; y: number } | null = null;
  el.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0) return;
    down = { x: ev.clientX, y: ev.clientY };
  });
  el.addEventListener('pointerup', (ev) => {
    if (down && Math.hypot(ev.clientX - down.x, ev.clientY - down.y) < 6) onTap(ev.clientX, ev.clientY);
    down = null;
  });
  el.addEventListener('wheel', (ev) => ev.preventDefault(), { passive: false });
}
