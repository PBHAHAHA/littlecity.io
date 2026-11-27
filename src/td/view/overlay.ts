/**
 * [INPUT]: 依赖 @/render/api 的 TownView.worldToScreen，../sim 的 Sim 与 ENEMIES，./town 的 groundY
 * [OUTPUT]: 对外提供 createOverlay(canvas, view) → { resize, draw, float }，Ring 类型
 * [POS]: td/view 的 2D 叠加层：血条、射程圈、技能落点、飘字。铅笔虚线 + 墨色描边，与纸面画风一致
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { TownView } from '@/render/api';
import { ENEMIES, UNIT_SCALE } from '../sim/data';
import { isAlive, type Sim } from '../sim/state';
import { groundY } from './town';

const INK = '#3a2f2a';
const PERSON_H = 0.46;

export interface Ring {
  x: number;
  z: number;
  r: number;
  /** ok：可放；bad：不可放；spell：技能 */
  tone: 'ok' | 'bad' | 'spell';
}

interface Floater {
  x: number;
  z: number;
  text: string;
  color: string;
  age: number;
}

export function createOverlay(canvas: HTMLCanvasElement, view: TownView) {
  const g = canvas.getContext('2d')!;
  const floaters: Floater[] = [];
  let dpr = 1;
  const y0 = groundY();
  const at = (x: number, y: number, z: number): [number, number] => view.worldToScreen([x, y, z]);

  /* ── 射程圈：地面上的圆投影到屏幕，逐点取样，任何镜头都准确 ─────────── */
  function ring({ x, z, r, tone }: Ring): void {
    g.beginPath();
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      const [px, py] = at(x + Math.cos(a) * r, y0 + 0.03, z + Math.sin(a) * r);
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.fillStyle = tone === 'bad' ? 'rgba(229,107,88,0.14)' : tone === 'spell' ? 'rgba(255,170,90,0.18)' : 'rgba(255,217,110,0.16)';
    g.fill();
    g.setLineDash([7, 5]);
    g.lineWidth = 1.8;
    g.strokeStyle = tone === 'bad' ? '#bb5a4d' : INK;
    g.stroke();
    g.setLineDash([]);
  }

  /* ── 血条：墨线框 + 绿/红填充 ─────────────────────────────────────────── */
  function bar(px: number, py: number, w: number, frac: number): void {
    g.fillStyle = '#fdfaf3';
    g.fillRect(px - w / 2, py, w, 5);
    g.fillStyle = frac > 0.5 ? '#7cbf6b' : frac > 0.25 ? '#ffd96e' : '#e56b58';
    g.fillRect(px - w / 2, py, w * Math.max(0, frac), 5);
    g.lineWidth = 1.2;
    g.strokeStyle = INK;
    g.strokeRect(px - w / 2, py, w, 5);
  }

  function bars(sim: Sim): void {
    for (const e of sim.enemies) {
      if (!isAlive(e)) continue;
      const info = ENEMIES[e.kind];
      const [px, py] = at(e.x, y0 + PERSON_H * info.scale * 1.12, e.z);
      bar(px, py - 8, e.kind === 'chief' ? 44 : 18 + info.scale * 4, e.hp / e.maxHp);
    }
    for (const u of sim.soldiers) {
      if (u.respawn > 0 || u.hp >= u.maxHp) continue;
      const [px, py] = at(u.x, y0 + PERSON_H * 1.45 * UNIT_SCALE * 1.12, u.z);
      bar(px, py - 8, 16, u.hp / u.maxHp);
    }
  }

  function texts(dt: number): void {
    g.textAlign = 'center';
    g.font = '700 15px ui-rounded, "SF Pro Rounded", "PingFang SC", system-ui, sans-serif';
    for (let i = floaters.length - 1; i >= 0; i--) {
      const f = floaters[i]!;
      f.age += dt;
      if (f.age > 1.1) {
        floaters.splice(i, 1);
        continue;
      }
      const [px, py] = at(f.x, y0 + 0.9 + f.age * 0.8, f.z);
      g.globalAlpha = Math.min(1, 2.2 - f.age * 2);
      g.lineWidth = 3.5;
      g.strokeStyle = '#fdfaf3';
      g.strokeText(f.text, px, py);
      g.fillStyle = f.color;
      g.fillText(f.text, px, py);
      g.globalAlpha = 1;
    }
  }

  return {
    resize(w: number, h: number, ratio: number): void {
      dpr = ratio;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    },
    draw(sim: Sim, rings: readonly Ring[], dt: number): void {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (const r of rings) ring(r);
      bars(sim);
      texts(dt);
    },
    float(x: number, z: number, text: string, color = '#bb8a1e'): void {
      floaters.push({ x, z, text, color, age: 0 });
    },
  };
}

export type Overlay = ReturnType<typeof createOverlay>;
