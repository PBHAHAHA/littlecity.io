/**
 * [INPUT]: 依赖 ./art 的网格工厂、./body 的小人、./portal 的虫洞（每条路线一个）、./town 的 groundY，@/life/fx 的特效池，@/life/motion/pose 的矩阵工具
 * [OUTPUT]: 对外提供 createDrawer(stage, level) → { sync(sim, dt), showRally(x, z | null), dispose }
 * [POS]: td/view 的同步器：每帧把 Sim 的扁平数据对齐成舞台上的实例（塔、小人、弹道、特效、虫洞），按 id 增删；树等景物开局一次摆好
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { Mat4 } from '@/core/mat4';
import type { MeshData } from '@/gen/mesh';
import type { InstanceHandle, LifeStage, SpawnSpec } from '@/life/api';
import { fxOf } from '@/life/fx/fx';
import { fly, place } from '@/life/motion/pose';
import { ARCHER_SCALE, ENEMIES, SOLDIER_SCALE, TOWER_SCALE, type TowerKind } from '../sim/data';
import type { Level } from '../sim/levels';
import { isAlive, type Enemy, type Shot, type ShotKind, type Sim, type Soldier, type Tower } from '../sim/state';
import { arrowMesh, boltMesh, bombMesh, crystalMesh, flagMesh, meteorMesh, padMesh, towerMesh } from './art';
import { archerBody, raiderBody, soldierBody, TABARD, type Body } from './body';
import { spawnPortals } from './portal';
import { groundY } from './town';
import { spawnTrees } from './trees';

const ZERO: Mat4 = new Array<number>(16).fill(0);
const m: Mat4 = new Array<number>(16).fill(0);
/** 小人"一拍两画"：与 Little City 镇民同样的手绘节奏 */
const DRAW_RATE = 15;
const SMOKE: SpawnSpec[] = [0, 1, 2, 3].map((look) => ({ actor: 'puff', variant: 'smoke', params: { look } }));
const DUST: SpawnSpec[] = [0, 1, 2, 3].map((look) => ({ actor: 'puff', variant: 'dust', params: { look } }));
const POP: SpawnSpec[] = [0, 1, 2, 3].map((look) => ({ actor: 'puff', variant: 'pop', params: { look } }));
/** 刚出洞的前 1.6 格：从小长到原大小，像是从远处挤过来 */
const EMERGE = 1.6;
const SPARKLE: SpawnSpec = { actor: 'sparkle', params: { look: 0 } };

/* ──────────────────────────────────────────────────────────────────────────
 *  塔的绘制记录：kind/level 一变就整体重建
 * ────────────────────────────────────────────────────────────────────────── */
interface DrawnTower {
  key: string;
  body: InstanceHandle;
  top: number;
  crystal: InstanceHandle | null;
  archers: Body[];
}

export interface Drawer {
  sync(sim: Sim, dt: number): void;
  showRally(at: readonly [number, number] | null): void;
  dispose(): void;
}

export function createDrawer(stage: LifeStage, level: Level): Drawer {
  const meshes = new Map<string, { mesh: MeshData; top: number }>();
  const meshOf = (kind: TowerKind, lv: number) => {
    const k = `${kind}${lv}`;
    let v = meshes.get(k);
    if (!v) meshes.set(k, (v = towerMesh(kind, lv)));
    return v;
  };
  const y0 = groundY();
  const pad = padMesh();
  const pads = level.slots.map(([x, z]) => stage.spawnMesh(pad, place(x, y0, z, 0.3, TOWER_SCALE, TOWER_SCALE, TOWER_SCALE)));
  const portal = spawnPortals(stage, level, y0);
  const trees = spawnTrees(stage, level);
  const towers = new Map<number, DrawnTower>();
  const enemies = new Map<number, { body: Body; phase: number }>();
  const soldiers = new Map<number, { body: Body; phase: number }>();
  const shotMeshes: Record<ShotKind, MeshData> = { arrow: arrowMesh(), bolt: boltMesh(), bomb: bombMesh(), meteor: meteorMesh() };
  const shots = new Map<number, { kind: ShotKind; h: InstanceHandle }>();
  const idleShots: Record<ShotKind, InstanceHandle[]> = { arrow: [], bolt: [], bomb: [], meteor: [] };
  const rally = stage.spawnMesh(flagMesh(), ZERO);
  rally.setVisible(false);
  let clock = 0, tick = -1;
  const fx = fxOf(stage);

  /* ── 塔 ─────────────────────────────────────────────────────────────── */
  function dropTower(d: DrawnTower): void {
    d.body.release();
    d.crystal?.release();
    for (const a of d.archers) a.release();
  }

  function makeTower(t: Tower): DrawnTower {
    const [x, z] = level.slots[t.slot]!;
    const { mesh, top } = meshOf(t.kind, t.level);
    const archers = t.kind === 'archer' ? Array.from({ length: t.level === 0 ? 1 : 2 }, (_, i) => archerBody(stage, t.slot * 7 + i, ARCHER_SCALE)) : [];
    const crystal = t.kind === 'mage' ? stage.spawnMesh(crystalMesh(t.level), ZERO) : null;
    puffs(DUST, x, y0, z, 1.4, 7);
    return { key: `${t.kind}${t.level}`, body: stage.spawnMesh(mesh, place(x, y0, z, 0.3, TOWER_SCALE, TOWER_SCALE, TOWER_SCALE)), top, crystal, archers };
  }

  function poseTower(t: Tower, d: DrawnTower, sim: Sim): void {
    const [x, z] = level.slots[t.slot]!;
    const kick = Math.exp(-(sim.time - t.firedAt) * 9);
    const s = TOWER_SCALE;
    d.body.setMatrix(place(x, y0, z, 0.3, s * (1 + kick * 0.04), s * (1 - kick * 0.07), s * (1 + kick * 0.04), m));
    d.crystal?.setMatrix(place(x, y0 + d.top * s + Math.sin(clock * 2.2 + t.slot) * 0.06 + kick * 0.1, z, clock * 0.8, s * (1 + kick * 0.3), s * (1 + kick * 0.3), s * (1 + kick * 0.3), m));
    d.archers.forEach((a, i) => {
      const side = (d.archers.length === 1 ? 0 : i === 0 ? -0.22 : 0.22) * s;
      const aim = sim.time - t.firedAt < 1.5 ? t.aim : 0.8;
      a.pose(x + Math.cos(aim) * side, y0 + d.top * s, z - Math.sin(aim) * side, aim, 'stand', clock, (p) => {
        p.armL = 1.5;
        p.armR = kick > 0.3 ? 1.0 : 1.45;
        p.outR = 0.25;
      });
    });
  }

  function syncTowers(sim: Sim, drawBodies: boolean): void {
    sim.towers.forEach((t, slot) => {
      pads[slot]!.setVisible(!t);
      let d = towers.get(slot);
      if (d && (!t || d.key !== `${t.kind}${t.level}`)) {
        dropTower(d);
        towers.delete(slot);
        d = undefined;
      }
      if (!t) return;
      if (!d) towers.set(slot, (d = makeTower(t)));
      if (drawBodies || d.crystal) poseTower(t, d, sim);
    });
  }

  /* ── 小人：敌人与士兵 ────────────────────────────────────────────────── */
  function poseEnemy(e: Enemy, rec: { body: Body; phase: number }, dt: number): void {
    const info = ENEMIES[e.kind];
    if (!isAlive(e)) {
      const sink = Math.max(0, e.dead - 0.6) * 0.5;
      rec.body.pose(e.x, y0 - sink, e.z, e.heading, 'lie', 0);
      return;
    }
    rec.phase += (dt * info.speed) / (0.5 * info.scale);
    const run = e.kind === 'runner';
    const u = Math.min(1, e.dist / EMERGE);
    rec.body.grow = 0.55 + 0.45 * u * u * (3 - 2 * u);
    rec.body.pose(e.x, y0, e.z, e.heading, e.fighting ? 'hammer' : run ? 'run' : 'walk', e.fighting ? clock : rec.phase);
  }

  function poseSoldier(u: Soldier, rec: { body: Body; phase: number }, dt: number): void {
    if (u.respawn > 0) return rec.body.setVisible(false);
    rec.phase += dt * 2.6;
    const name = u.fighting ? 'hammer' : u.moving ? 'walk' : 'stand';
    rec.body.pose(u.x, y0, u.z, u.heading, name, u.fighting ? clock + u.id : rec.phase);
  }

  function drop(recs: Map<number, { body: Body }>, seen: Set<number>): void {
    for (const [id, rec] of recs) {
      if (seen.has(id)) continue;
      rec.body.release();
      recs.delete(id);
    }
  }

  function syncPeople(sim: Sim, dt: number, draw: boolean): void {
    const seenE = new Set<number>();
    for (const e of sim.enemies) {
      seenE.add(e.id);
      let rec = enemies.get(e.id);
      if (!rec) {
        const info = ENEMIES[e.kind];
        enemies.set(e.id, (rec = { body: raiderBody(stage, e.id * 13 + 5, info.costume, info.gear, info.scale), phase: e.id * 0.37 }));
        const [px, pz] = level.routes[e.route]!.portal;
        puffs(POP, px - 0.3, y0, pz, 0.9, 3);
      }
      if (draw) poseEnemy(e, rec, dt);
    }
    drop(enemies, seenE);

    const seenS = new Set<number>();
    for (const u of sim.soldiers) {
      seenS.add(u.id);
      let rec = soldiers.get(u.id);
      if (!rec) soldiers.set(u.id, (rec = { body: soldierBody(stage, u.id * 11 + 3, TABARD, SOLDIER_SCALE, u.slot < 0), phase: 0 }));
      if (draw) poseSoldier(u, rec, dt);
    }
    drop(soldiers, seenS);
  }

  /* ── 弹道：对象池，按 kind 复用 ───────────────────────────────────────── */
  function poseShot(p: Shot, h: InstanceHandle): void {
    if (p.t < 0) return h.setVisible(false);
    h.setVisible(true);
    const u = Math.min(1, p.t / p.dur);
    const at = (k: number): [number, number, number] => {
      const v = Math.min(1, Math.max(0, k));
      return [p.from[0] + (p.to[0] - p.from[0]) * v, p.from[1] + (p.to[1] - p.from[1]) * v + p.arc * 4 * v * (1 - v), p.from[2] + (p.to[2] - p.from[2]) * v];
    };
    const [x, y, z] = at(u), [nx, ny, nz] = at(u + 0.02);
    const yaw = Math.atan2(nx - x, nz - z), pitch = Math.atan2(ny - y, Math.hypot(nx - x, nz - z));
    // 箭不滚转：羽翎让它始终头朝前；炮弹和法球才随时间转
    if (p.kind === 'meteor') h.setMatrix(place(x, y0 + y, z, 0, 1, 1, 1, m));
    else h.setMatrix(fly(x, y0 + y, z, yaw, pitch, p.kind === 'arrow' ? 0 : clock * 6, 1, m));
  }

  function syncShots(sim: Sim): void {
    const seen = new Set<number>();
    for (const p of sim.shots) {
      seen.add(p.id);
      let rec = shots.get(p.id);
      if (!rec) shots.set(p.id, (rec = { kind: p.kind, h: idleShots[p.kind].pop() ?? stage.spawnMesh(shotMeshes[p.kind], ZERO) }));
      poseShot(p, rec.h);
    }
    for (const [id, rec] of shots) {
      if (seen.has(id)) continue;
      rec.h.setVisible(false);
      idleShots[rec.kind].push(rec.h);
      shots.delete(id);
    }
  }

  /* ── 特效：直接复用 Little City 的烟团与闪光 ──────────────────────────── */
  function puffs(specs: SpawnSpec[], x: number, y: number, z: number, size: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + clock, far = size * (0.3 + 0.25 * ((i * 7) % 3));
      const big = size * (0.22 + 0.06 * (i % 3));
      fx.play(specs[i % specs.length]!, 0.7 + 0.1 * (i % 4), (t, out) => {
        const s = big * (t < 0.25 ? 0.4 + 2.4 * t : 1 - (t - 0.25) * 1.2);
        place(x + Math.cos(a) * far * t, y + 0.15 + size * 0.5 * t, z + Math.sin(a) * far * t, a, s, s, s, out);
      }, { smooth: true });
    }
  }

  function playEvents(sim: Sim): void {
    for (const ev of sim.events) {
      if (ev.e === 'hit' && (ev.kind === 'bomb' || ev.kind === 'meteor')) puffs(SMOKE, ev.x, y0, ev.z, ev.splash * 1.1, 9);
      else if (ev.e === 'hit' && ev.kind === 'bolt') fx.play(SPARKLE, 0.5, (t, out) => place(ev.x, y0 + 0.5 + t * 0.3, ev.z, 0, 1.4 - t, 1.4 - t, 1.4 - t, out), { smooth: true });
      else if (ev.e === 'kill') puffs(POP, ev.x, y0, ev.z, 0.6, 4);
      else if (ev.e === 'sell') puffs(DUST, level.slots[ev.slot]![0], y0, level.slots[ev.slot]![1], 1.4, 8);
    }
  }

  return {
    sync(sim, dt) {
      clock += dt;
      const nowTick = Math.floor(clock * DRAW_RATE);
      const draw = nowTick !== tick;
      tick = nowTick;
      portal.spin(clock);
      playEvents(sim);
      syncTowers(sim, draw);
      syncPeople(sim, draw ? 1 / DRAW_RATE : 0, draw);
      syncShots(sim);
    },
    showRally(at) {
      rally.setVisible(at !== null);
      if (at) rally.setMatrix(place(at[0], y0, at[1], 0.4, 1.3, 1.3, 1.3, m));
    },
    dispose() {
      portal.release();
      for (const d of towers.values()) dropTower(d);
      for (const r of [...enemies.values(), ...soldiers.values()]) r.body.release();
      for (const h of [...pads, ...trees, ...[...shots.values()].map((r) => r.h), ...Object.values(idleShots).flat(), rally]) h.release();
    },
  };
}
