/**
 * [INPUT]: 依赖 @/render/camera 的 frameOf/project，@/render/api 的 TownView，./town 的地面高度，../sim/level 的 Frame
 * [OUTPUT]: 对外提供 frameCamera（把战场矩形正好装进屏幕）、groundAt（屏幕点 → 地面坐标）、bindTap（只接收点击）
 * [POS]: td/view 的镜头。画面固定：不平移、不缩放，整条路和出怪点永远在一屏里
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { frameOf, project } from '@/render/camera';
import type { TownView } from '@/render/api';
import type { Frame } from '../sim/level';
import { GROUND, groundY } from './town';

const YAW = 45;
const PITCH = 44;
/** 战场矩形离屏幕边缘的像素：给 HUD 让位，出怪点和镇门不被挡住 */
const PAD = 48;

/** 把 frame 的四个角装进屏幕（留 PAD）。窗口变化时重算，画面不能拖。 */
export function frameCamera(view: TownView, w: number, h: number, frame: Frame): void {
  const target = [(frame.x0 + frame.x1) / 2, GROUND, (frame.z0 + frame.z1) / 2] as const;
  const corners: [number, number][] = [
    [frame.x0, frame.z0], [frame.x1, frame.z0], [frame.x0, frame.z1], [frame.x1, frame.z1],
  ];
  const fits = (zoom: number): boolean => {
    const f = frameOf({ yaw: YAW, pitch: PITCH, zoom, target }, w, h);
    return corners.every(([x, z]) => {
      const [px, py] = project(f, [x, groundY(), z], w, h);
      return px >= PAD && px <= w - PAD && py >= PAD && py <= h - PAD;
    });
  };
  let lo = 0.5, hi = 12;
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) lo = mid;
    else hi = mid;
  }
  view.setCamera({ yaw: YAW, pitch: PITCH, zoom: lo, target: [...target] });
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
