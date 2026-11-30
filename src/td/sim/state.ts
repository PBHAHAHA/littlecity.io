/**
 * [INPUT]: 依赖 ./data 的类型，依赖 ./levels 的 Level
 * [OUTPUT]: 对外提供 Sim/Enemy/Soldier/Tower/Shot/SimEvent 类型、createSim、rng、alive 工具
 * [POS]: td/sim 的状态定义。整局游戏 = 一个 Sim 对象；view 只读它，sim.ts/combat.ts 只写它
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { type DamageType, type EnemyKind, type SpellKind, type TowerKind } from './data';
import type { Level } from './levels';

/* ──────────────────────────────────────────────────────────────────────────
 *  实体：全部是扁平数据，id 自增永不复用 —— view 用 id 对齐自己的实例
 *  坐标 (x, z) 在地面平面；y 只给飞行物用，0 是地面
 * ────────────────────────────────────────────────────────────────────────── */
export interface Enemy {
  id: number;
  kind: EnemyKind;
  /** 走的路线（Level.routes 的下标） */
  route: number;
  hp: number;
  maxHp: number;
  dist: number;
  lane: number;
  x: number;
  z: number;
  heading: number;
  /** 拦住它的士兵 id，-1 为自由行走 */
  blocker: number;
  atk: number;
  /** 死亡后经过的秒数；-1 为活着 */
  dead: number;
  /** 被拦且士兵到位：正在近战 */
  fighting: boolean;
}

export interface Soldier {
  id: number;
  /** 所属塔位；-1 为技能召唤的民兵 */
  slot: number;
  hp: number;
  maxHp: number;
  dmg: readonly [number, number];
  armor: number;
  x: number;
  z: number;
  homeX: number;
  homeZ: number;
  heading: number;
  target: number;
  atk: number;
  /** >0：阵亡中，倒数复活 */
  respawn: number;
  /** 民兵的剩余寿命；塔兵为 Infinity */
  life: number;
  moving: boolean;
  fighting: boolean;
}

export interface Tower {
  slot: number;
  kind: TowerKind;
  level: number;
  cd: number;
  rallyX: number;
  rallyZ: number;
  /** 最近一次开火的朝向与时刻：view 用来转弓手、做后坐 */
  aim: number;
  firedAt: number;
}

export type ShotKind = 'arrow' | 'bolt' | 'bomb' | 'meteor';
export interface Shot {
  id: number;
  kind: ShotKind;
  from: [number, number, number];
  to: [number, number, number];
  target: number;
  t: number;
  dur: number;
  arc: number;
  dmg: number;
  type: DamageType;
  splash: number;
}

export type SimEvent =
  | { e: 'shot'; kind: ShotKind; x: number; z: number }
  | { e: 'hit'; kind: ShotKind; x: number; z: number; splash: number }
  | { e: 'kill'; x: number; z: number; gold: number }
  | { e: 'leak'; lives: number }
  | { e: 'build'; slot: number }
  | { e: 'sell'; slot: number }
  | { e: 'wave'; index: number }
  | { e: 'clash'; x: number; z: number };

export interface Spawn {
  at: number;
  kind: EnemyKind;
  route: number;
}

export interface Sim {
  level: Level;
  time: number;
  gold: number;
  lives: number;
  /** 下一波的序号；== waves.length 表示全部放出 */
  wave: number;
  /** 下一波倒计时；Infinity 表示等玩家点"开战" */
  waveTimer: number;
  queue: Spawn[];
  enemies: Enemy[];
  soldiers: Soldier[];
  towers: (Tower | null)[];
  shots: Shot[];
  cooldown: Record<SpellKind, number>;
  events: SimEvent[];
  status: 'play' | 'won' | 'lost';
  nextId: number;
  seed: number;
}

export function createSim(level: Level): Sim {
  return {
    level,
    time: 0,
    gold: level.gold,
    lives: level.lives,
    wave: 0,
    waveTimer: Infinity,
    queue: [],
    enemies: [],
    soldiers: [],
    towers: level.slots.map(() => null),
    shots: [],
    cooldown: { reinforce: 0, meteor: 0 },
    events: [],
    status: 'play',
    nextId: 1,
    seed: level.seed >>> 0 || 1,
  };
}

/** mulberry32：状态存在 Sim 里，整局可重放 */
export function rng(s: Sim): number {
  let t = (s.seed = (s.seed + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const roll = (s: Sim, [lo, hi]: readonly [number, number]): number => lo + (hi - lo) * rng(s);
export const isAlive = (e: Enemy): boolean => e.dead < 0;
export const soldierUp = (u: Soldier): boolean => u.respawn <= 0;
export const enemyById = (s: Sim, id: number): Enemy | undefined => s.enemies.find((e) => e.id === id);
export const soldierById = (s: Sim, id: number): Soldier | undefined => s.soldiers.find((u) => u.id === id);
