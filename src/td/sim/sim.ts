/**
 * [INPUT]: 依赖 ./state、./combat、./path、./data、./levels
 * [OUTPUT]: 对外提供 step（推进一帧）、玩家命令 build/upgrade/sell/setRally/callWave/cast、canRally、earlyBonus、stars
 * [POS]: td/sim 的总调度。外界只通过这些函数改变一局游戏；纯函数式风格，无 DOM 无时钟，可单测可重放
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { stepEnemyFights, stepShots, stepSoldiers, stepTowers } from './combat';
import { ENEMIES, SELL_RATE, SOLDIERS, SPELLS, TOWERS, towerSpent, type SpellKind, type TowerKind } from './data';
import { nearestRoad } from './levels';
import { pointAt } from './path';
import { isAlive, rng, type Sim, type Soldier, type Spawn } from './state';

/* ──────────────────────────────────────────────────────────────────────────
 *  一帧 = 波次 → 敌人行走 → 近战 → 士兵 → 塔 → 弹道 → 结算
 *  顺序固定，dt 由调用者切成 ≤ 1/30 的小步
 * ────────────────────────────────────────────────────────────────────────── */
export function step(s: Sim, dt: number): void {
  if (s.status !== 'play') return;
  s.time += dt;
  for (const k of Object.keys(s.cooldown) as SpellKind[]) s.cooldown[k] = Math.max(0, s.cooldown[k] - dt);
  stepWaves(s, dt);
  stepEnemyFights(s, dt);
  walkEnemies(s, dt);
  stepSoldiers(s, dt);
  stepTowers(s, dt);
  stepShots(s, dt);
  settle(s);
}

function stepWaves(s: Sim, dt: number): void {
  while (s.queue.length > 0 && s.queue[0]!.at <= s.time) spawn(s, s.queue.shift()!);
  if (s.wave >= s.level.waves.length || s.queue.length > 0) return;
  s.waveTimer -= dt;
  if (s.waveTimer <= 0) startWave(s);
}

function startWave(s: Sim): void {
  const at = s.time;
  for (const g of s.level.waves[s.wave]!.groups) {
    for (let i = 0; i < g.count; i++) s.queue.push({ at: at + g.delay + i * g.gap, kind: g.kind, route: g.route });
  }
  s.queue.sort((a, b) => a.at - b.at);
  s.events.push({ e: 'wave', index: s.wave });
  s.wave++;
  s.waveTimer = s.level.waveGap;
}

function spawn(s: Sim, { kind, route }: Spawn): void {
  const info = ENEMIES[kind];
  const lane = kind === 'chief' ? 0 : (rng(s) - 0.5) * 1.1;
  const p = pointAt(s.level.routes[route]!.path, 0, lane);
  s.enemies.push({
    id: s.nextId++, kind, route, hp: info.hp, maxHp: info.hp, dist: 0, lane,
    x: p.x, z: p.z, heading: p.heading, blocker: -1, atk: 0.5, dead: -1, fighting: false,
  });
}

function walkEnemies(s: Sim, dt: number): void {
  for (const e of s.enemies) {
    if (!isAlive(e)) {
      e.dead += dt;
      continue;
    }
    if (e.fighting) continue;
    e.dist += ENEMIES[e.kind].speed * dt;
    const path = s.level.routes[e.route]!.path;
    const p = pointAt(path, e.dist, e.lane);
    [e.x, e.z, e.heading] = [p.x, p.z, p.heading];
    if (e.dist < path.length) continue;
    e.dead = 99;
    s.lives = Math.max(0, s.lives - ENEMIES[e.kind].lives);
    s.events.push({ e: 'leak', lives: ENEMIES[e.kind].lives });
  }
  s.enemies = s.enemies.filter((e) => e.dead < 1.2);
}

function settle(s: Sim): void {
  if (s.lives <= 0) s.status = 'lost';
  else if (s.wave >= s.level.waves.length && s.queue.length === 0 && !s.enemies.some(isAlive)) s.status = 'won';
}

/* ──────────────────────────────────────────────────────────────────────────
 *  玩家命令：返回 false 表示做不了（钱不够、位置不对）
 * ────────────────────────────────────────────────────────────────────────── */
export function build(s: Sim, slot: number, kind: TowerKind): boolean {
  const cost = TOWERS[kind].levels[0]!.cost;
  if (s.towers[slot] || s.gold < cost) return false;
  s.gold -= cost;
  const [x, z] = s.level.slots[slot]!;
  const road = nearestRoad(s.level.routes, x, z);
  const near = pointAt(s.level.routes[road.route]!.path, road.dist);
  s.towers[slot] = { slot, kind, level: 0, cd: 0.4, rallyX: near.x, rallyZ: near.z, aim: 0, firedAt: -9 };
  if (kind === 'barracks') musterSoldiers(s, slot);
  s.events.push({ e: 'build', slot });
  return true;
}

export function upgrade(s: Sim, slot: number): boolean {
  const t = s.towers[slot];
  const next = t ? TOWERS[t.kind].levels[t.level + 1] : undefined;
  if (!t || !next || s.gold < next.cost) return false;
  s.gold -= next.cost;
  t.level++;
  if (t.kind === 'barracks') refitSoldiers(s, slot);
  s.events.push({ e: 'build', slot });
  return true;
}

export function sell(s: Sim, slot: number): boolean {
  const t = s.towers[slot];
  if (!t) return false;
  s.gold += Math.floor(towerSpent(t.kind, t.level) * SELL_RATE);
  for (const u of s.soldiers) if (u.slot === slot) u.life = 0;
  for (const e of s.enemies) if (!s.soldiers.some((u) => u.id === e.blocker && u.life > 0)) e.blocker = -1;
  s.towers[slot] = null;
  s.events.push({ e: 'sell', slot });
  return true;
}

/** 集结点必须在塔的射程内、且贴着路 */
export function canRally(s: Sim, slot: number, x: number, z: number): boolean {
  const t = s.towers[slot];
  if (!t || t.kind !== 'barracks') return false;
  const [sx, sz] = s.level.slots[slot]!;
  return Math.hypot(x - sx, z - sz) <= TOWERS.barracks.levels[t.level]!.range && nearestRoad(s.level.routes, x, z).gap < 1.6;
}

export function setRally(s: Sim, slot: number, x: number, z: number): boolean {
  if (!canRally(s, slot, x, z)) return false;
  const t = s.towers[slot]!;
  [t.rallyX, t.rallyZ] = [x, z];
  s.soldiers.filter((u) => u.slot === slot).forEach((u, i) => placeHome(u, x, z, i, SOLDIERS));
  return true;
}

/** 早开下一波：剩余倒计时折成金币 */
export function earlyBonus(s: Sim): number {
  return Number.isFinite(s.waveTimer) && s.wave > 0 ? Math.ceil(Math.max(0, s.waveTimer) * 1.2) : 0;
}

export function callWave(s: Sim): boolean {
  if (s.status !== 'play' || s.wave >= s.level.waves.length || s.queue.length > 0) return false;
  s.gold += earlyBonus(s);
  startWave(s);
  return true;
}

export function cast(s: Sim, spell: SpellKind, x: number, z: number): boolean {
  if (s.cooldown[spell] > 0 || s.status !== 'play') return false;
  s.cooldown[spell] = SPELLS[spell].cooldown;
  if (spell === 'reinforce') for (let i = 0; i < 2; i++) s.soldiers.push(militia(s, x, z, i));
  else meteors(s, x, z);
  return true;
}

export function stars(s: Sim): number {
  return s.status !== 'won' ? 0 : s.lives >= 18 ? 3 : s.lives >= 10 ? 2 : 1;
}

/* ──────────────────────────────────────────────────────────────────────────
 *  士兵编制
 * ────────────────────────────────────────────────────────────────────────── */
function placeHome(u: Soldier, x: number, z: number, i: number, n: number): void {
  const a = (i / n) * Math.PI * 2 + 0.6;
  u.homeX = x + Math.cos(a) * (n > 2 ? 0.45 : 0.35);
  u.homeZ = z + Math.sin(a) * (n > 2 ? 0.45 : 0.35);
}

function soldier(s: Sim, slot: number, x: number, z: number, hp: number, dmg: readonly [number, number], armor: number, life: number): Soldier {
  return { id: s.nextId++, slot, hp, maxHp: hp, dmg, armor, x, z, homeX: x, homeZ: z, heading: 0, target: -1, atk: 0, respawn: 0, life, moving: false, fighting: false };
}

function musterSoldiers(s: Sim, slot: number): void {
  const t = s.towers[slot]!;
  const lv = TOWERS.barracks.levels[t.level]!;
  const [x, z] = s.level.slots[slot]!;
  for (let i = 0; i < SOLDIERS; i++) {
    const u = soldier(s, slot, x, z, lv.soldierHp!, lv.dmg, lv.armor!, Infinity);
    placeHome(u, t.rallyX, t.rallyZ, i, SOLDIERS);
    s.soldiers.push(u);
  }
}

function refitSoldiers(s: Sim, slot: number): void {
  const lv = TOWERS.barracks.levels[s.towers[slot]!.level]!;
  for (const u of s.soldiers) if (u.slot === slot) Object.assign(u, { maxHp: lv.soldierHp!, hp: lv.soldierHp!, dmg: lv.dmg, armor: lv.armor! });
}

function militia(s: Sim, x: number, z: number, i: number): Soldier {
  const r = SPELLS.reinforce;
  const u = soldier(s, -1, x + (i ? 0.3 : -0.3), z, r.hp, r.dmg, 0, r.life);
  placeHome(u, x, z, i, 2);
  return u;
}

function meteors(s: Sim, x: number, z: number): void {
  const m = SPELLS.meteor;
  for (let i = 0; i < m.count; i++) {
    const a = rng(s) * Math.PI * 2, r = i === 0 ? 0 : 0.6 + rng(s) * 0.6;
    const tx = x + Math.cos(a) * r, tz = z + Math.sin(a) * r;
    s.shots.push({ id: s.nextId++, kind: 'meteor', target: -1, from: [tx - 3, 9, tz - 3], to: [tx, 0, tz], t: -i * 0.35, dur: 0.9, arc: 0, dmg: m.dmg, type: 'physical', splash: m.splash });
  }
}
