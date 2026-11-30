/**
 * [INPUT]: 依赖 ./state 的实体与工具，./data 的 TOWERS/ENEMIES 数值
 * [OUTPUT]: 对外提供 stepTowers、stepShots、stepSoldiers、stepEnemyFights、damage、splashAt
 * [POS]: td/sim 的战斗规则：塔怎么挑目标、弹道怎么飞、士兵怎么拦人、伤害怎么结算
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { ENEMIES, SOLDIER_RESPAWN, TOWERS, TOWER_SCALE, type DamageType } from './data';
import { pointAt } from './path';
import { enemyById, isAlive, roll, soldierById, soldierUp, type Enemy, type ShotKind, type Sim, type Soldier, type Tower } from './state';

const MUZZLE: Record<string, number> = { archer: 1.5 * TOWER_SCALE, mage: 1.9 * TOWER_SCALE, artillery: 1.05 * TOWER_SCALE };
const SHOT_OF: Record<string, ShotKind> = { archer: 'arrow', mage: 'bolt', artillery: 'bomb' };
const SOLDIER_SPEED = 1.7;
const REACH = 0.42;

/* ──────────────────────────────────────────────────────────────────────────
 *  伤害：唯一入口。护甲减物理，抗性减魔法，击杀给钱
 * ────────────────────────────────────────────────────────────────────────── */
export function damage(s: Sim, e: Enemy, amount: number, type: DamageType): void {
  if (!isAlive(e)) return;
  const info = ENEMIES[e.kind];
  e.hp -= amount * (1 - (type === 'magic' ? info.resist : info.armor));
  if (e.hp > 0) return;
  e.dead = 0;
  s.gold += info.gold;
  s.events.push({ e: 'kill', x: e.x, z: e.z, gold: info.gold });
  const u = soldierById(s, e.blocker);
  if (u && u.target === e.id) u.target = -1;
  e.blocker = -1;
}

export function splashAt(s: Sim, x: number, z: number, radius: number, amount: number, type: DamageType): void {
  for (const e of s.enemies) if (isAlive(e) && Math.hypot(e.x - x, e.z - z) <= radius) damage(s, e, amount, type);
}

/* ──────────────────────────────────────────────────────────────────────────
 *  塔：挑"离镇门最近"的敌人 —— Kingdom Rush 的默认目标
 *  多条路线长度不一，比的是"还剩多远"，而不是"走了多远"
 * ────────────────────────────────────────────────────────────────────────── */
const toGate = (s: Sim, e: Enemy): number => s.level.routes[e.route]!.path.length - e.dist;

function firstInRange(s: Sim, x: number, z: number, range: number): Enemy | null {
  let best: Enemy | null = null;
  for (const e of s.enemies) {
    if (!isAlive(e) || Math.hypot(e.x - x, e.z - z) > range) continue;
    if (!best || toGate(s, e) < toGate(s, best)) best = e;
  }
  return best;
}

function fire(s: Sim, t: Tower, e: Enemy): void {
  const [sx, sz] = s.level.slots[t.slot]!;
  const lv = TOWERS[t.kind].levels[t.level]!;
  const kind = SHOT_OF[t.kind]!;
  const gap = Math.hypot(e.x - sx, e.z - sz);
  const dur = kind === 'bomb' ? 1.1 : kind === 'bolt' ? 0.25 + gap / 9 : 0.2 + gap / 11;
  // 炮弹砸地面：瞄准它飞行时间后会走到的位置
  const lead = kind === 'bomb' && !e.fighting ? ENEMIES[e.kind].speed * dur : 0;
  const ahead = lead > 0 ? leadPoint(s, e, lead) : [e.x, e.z];
  s.shots.push({
    id: s.nextId++, kind, target: kind === 'bomb' ? -1 : e.id,
    from: [sx, MUZZLE[t.kind]!, sz], to: [ahead[0]!, kind === 'bomb' ? 0 : 0.35, ahead[1]!],
    t: 0, dur, arc: kind === 'arrow' ? 0.5 + gap * 0.08 : kind === 'bomb' ? 2.2 : 0.15,
    dmg: roll(s, lv.dmg), type: TOWERS[t.kind].type, splash: lv.splash ?? 0,
  });
  t.aim = Math.atan2(e.x - sx, e.z - sz);
  t.firedAt = s.time;
  s.events.push({ e: 'shot', kind, x: sx, z: sz });
}

function leadPoint(s: Sim, e: Enemy, ahead: number): [number, number] {
  const p = pointAt(s.level.routes[e.route]!.path, e.dist + ahead, e.lane);
  return [p.x, p.z];
}

export function stepTowers(s: Sim, dt: number): void {
  for (const t of s.towers) {
    if (!t || t.kind === 'barracks') continue;
    t.cd -= dt;
    if (t.cd > 0) continue;
    const [x, z] = s.level.slots[t.slot]!;
    const e = firstInRange(s, x, z, TOWERS[t.kind].levels[t.level]!.range);
    if (!e) continue;
    fire(s, t, e);
    t.cd = TOWERS[t.kind].levels[t.level]!.rate;
  }
}

/* ──────────────────────────────────────────────────────────────────────────
 *  弹道：箭与法球追踪目标，炮弹与流星砸固定点
 * ────────────────────────────────────────────────────────────────────────── */
export function stepShots(s: Sim, dt: number): void {
  s.shots = s.shots.filter((p) => {
    p.t += dt;
    const e = p.target >= 0 ? enemyById(s, p.target) : undefined;
    if (e && isAlive(e)) {
      p.to[0] = e.x;
      p.to[2] = e.z;
    }
    if (p.t < p.dur) return true;
    if (p.splash > 0) splashAt(s, p.to[0], p.to[2], p.splash, p.dmg, p.type);
    else if (e) damage(s, e, p.dmg, p.type);
    s.events.push({ e: 'hit', kind: p.kind, x: p.to[0], z: p.to[2], splash: p.splash });
    return false;
  });
}

/* ──────────────────────────────────────────────────────────────────────────
 *  士兵：守家 → 发现自由的敌人 → 冲过去拦住 → 互砍
 * ────────────────────────────────────────────────────────────────────────── */
function engageRange(s: Sim, u: Soldier): number {
  const t = u.slot >= 0 ? s.towers[u.slot] : null;
  return t ? Math.min(2.2, TOWERS.barracks.levels[t.level]!.range * 0.55) : 1.8;
}

function pickTarget(s: Sim, u: Soldier): void {
  let best: Enemy | null = null, bestGap = engageRange(s, u);
  for (const e of s.enemies) {
    if (!isAlive(e) || e.blocker >= 0) continue;
    const gap = Math.hypot(e.x - u.homeX, e.z - u.homeZ);
    if (gap < bestGap) [best, bestGap] = [e, gap];
  }
  if (!best) return;
  best.blocker = u.id;
  u.target = best.id;
}

function walk(u: Soldier, x: number, z: number, dt: number, stop: number): boolean {
  const dx = x - u.x, dz = z - u.z, gap = Math.hypot(dx, dz);
  if (gap <= stop) return true;
  const step = Math.min(gap - stop, SOLDIER_SPEED * dt);
  u.x += (dx / gap) * step;
  u.z += (dz / gap) * step;
  u.heading = Math.atan2(dx, dz);
  return false;
}

function stepSoldier(s: Sim, u: Soldier, dt: number): void {
  const e = u.target >= 0 ? enemyById(s, u.target) : undefined;
  if (!e || !isAlive(e) || Math.hypot(e.x - u.homeX, e.z - u.homeZ) > engageRange(s, u) + 1.2) {
    if (e && e.blocker === u.id) e.blocker = -1;
    u.target = -1;
  }
  if (u.target < 0) pickTarget(s, u);
  const foe = u.target >= 0 ? enemyById(s, u.target) : undefined;
  u.fighting = false;
  if (!foe) {
    u.moving = !walk(u, u.homeX, u.homeZ, dt, 0.03);
    return;
  }
  const arrived = walk(u, foe.x, foe.z, dt, REACH);
  u.moving = !arrived;
  if (!arrived) return;
  u.fighting = true;
  u.heading = Math.atan2(foe.x - u.x, foe.z - u.z);
  u.atk -= dt;
  if (u.atk > 0) return;
  u.atk = 1;
  damage(s, foe, roll(s, u.dmg), 'physical');
  s.events.push({ e: 'clash', x: (u.x + foe.x) / 2, z: (u.z + foe.z) / 2 });
}

function stepDown(s: Sim, u: Soldier, dt: number): void {
  u.respawn -= dt;
  if (u.respawn > 0) return;
  const [x, z] = s.level.slots[u.slot]!;
  Object.assign(u, { hp: u.maxHp, x, z, target: -1, atk: 0 });
}

export function stepSoldiers(s: Sim, dt: number): void {
  for (const u of s.soldiers) {
    if (!soldierUp(u)) stepDown(s, u, dt);
    else stepSoldier(s, u, dt);
    u.life -= dt;
  }
  s.soldiers = s.soldiers.filter((u) => u.life > 0 && (u.slot < 0 ? u.hp > 0 : true));
}

/** 被拦住且士兵贴身的敌人：停步回砍 */
export function stepEnemyFights(s: Sim, dt: number): void {
  for (const e of s.enemies) {
    e.fighting = false;
    if (!isAlive(e) || e.blocker < 0) continue;
    const u = soldierById(s, e.blocker);
    if (!u || !soldierUp(u) || u.target !== e.id) {
      e.blocker = -1;
      continue;
    }
    if (Math.hypot(u.x - e.x, u.z - e.z) > REACH + 0.25) continue;
    e.fighting = true;
    e.heading = Math.atan2(u.x - e.x, u.z - e.z);
    e.atk -= dt;
    if (e.atk > 0) continue;
    e.atk = 1.1;
    hurtSoldier(s, u, roll(s, ENEMIES[e.kind].dmg));
  }
}

function hurtSoldier(s: Sim, u: Soldier, amount: number): void {
  u.hp -= amount * (1 - u.armor);
  if (u.hp > 0) return;
  const e = enemyById(s, u.target);
  if (e && e.blocker === u.id) e.blocker = -1;
  u.target = -1;
  u.respawn = u.slot >= 0 ? SOLDIER_RESPAWN : 0;
  if (u.slot < 0) u.life = 0;
}
