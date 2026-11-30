/**
 * [INPUT]: 无依赖，纯数据
 * [OUTPUT]: 对外提供 TowerKind/EnemyKind 类型、TOWERS/ENEMIES/SPELLS 数值表、TOWER_SCALE/UNIT_SCALE/SOLDIER_SCALE/ARCHER_SCALE 画面比例、towerSpent 投入计算
 * [POS]: td/sim 的平衡表，sim.ts 与 hud 只读这里的数字，调平衡只改此文件
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

export type TowerKind = 'archer' | 'barracks' | 'mage' | 'artillery';
export type EnemyKind = 'raider' | 'runner' | 'brute' | 'shaman' | 'warden' | 'berserker' | 'chief';
export type DamageType = 'physical' | 'magic';

/* ──────────────────────────────────────────────────────────────────────────
 *  塔：每级一行。射手 / 兵营 / 法师 / 炮台 —— Kingdom Rush 的四件套
 *  dmg 为 [min, max]；rate 为攻击间隔秒；range 为世界单位（格）
 * ────────────────────────────────────────────────────────────────────────── */
export interface TowerLevel {
  cost: number;
  range: number;
  rate: number;
  dmg: readonly [number, number];
  /** 炮台的爆炸半径 */
  splash?: number;
  /** 兵营：士兵血量、护甲、复活秒数 */
  soldierHp?: number;
  armor?: number;
}

export interface TowerInfo {
  name: string;
  blurb: string;
  type: DamageType;
  levels: readonly TowerLevel[];
}

export const TOWERS: Readonly<Record<TowerKind, TowerInfo>> = {
  archer: {
    name: '弓箭塔',
    blurb: '射速快，单体物理伤害',
    type: 'physical',
    levels: [
      { cost: 70, range: 5.2, rate: 0.7, dmg: [5, 8] },
      { cost: 110, range: 5.8, rate: 0.6, dmg: [7, 11] },
      { cost: 160, range: 6.4, rate: 0.5, dmg: [10, 16] },
    ],
  },
  barracks: {
    name: '兵营',
    blurb: '派出士兵拦截敌人',
    type: 'physical',
    levels: [
      { cost: 70, range: 3.6, rate: 1.0, dmg: [1, 3], soldierHp: 50, armor: 0 },
      { cost: 110, range: 3.8, rate: 1.0, dmg: [3, 5], soldierHp: 90, armor: 0.15 },
      { cost: 150, range: 4.0, rate: 1.0, dmg: [6, 10], soldierHp: 140, armor: 0.3 },
    ],
  },
  mage: {
    name: '法师塔',
    blurb: '魔法伤害，无视护甲',
    type: 'magic',
    levels: [
      { cost: 100, range: 4.6, rate: 1.5, dmg: [12, 20] },
      { cost: 160, range: 5.0, rate: 1.5, dmg: [23, 43] },
      { cost: 240, range: 5.4, rate: 1.5, dmg: [40, 74] },
    ],
  },
  artillery: {
    name: '炮台',
    blurb: '范围爆炸，克制成群敌人',
    type: 'physical',
    levels: [
      { cost: 125, range: 5.0, rate: 2.8, dmg: [10, 18], splash: 1.3 },
      { cost: 220, range: 5.4, rate: 3.0, dmg: [20, 40], splash: 1.4 },
      { cost: 320, range: 5.8, rate: 3.0, dmg: [30, 60], splash: 1.6 },
    ],
  },
};

/** 塔的模型放大倍数：镜头拉近之后再加大一圈，让塔比周围的房子显眼 */
export const TOWER_SCALE = 1.3;
/** 敌人和士兵相对镇民的额外放大 */
export const UNIT_SCALE = 1.2;
/** 兵营士兵与塔顶弓手的模型倍数（图鉴头像与战场共用，保证同一个人） */
export const SOLDIER_SCALE = 1.45 * UNIT_SCALE;
export const ARCHER_SCALE = 1.25 * UNIT_SCALE;

export const TOWER_ORDER: readonly TowerKind[] = ['archer', 'barracks', 'mage', 'artillery'];
export const SELL_RATE = 0.6;
export const SOLDIERS = 3;
export const SOLDIER_RESPAWN = 10;

export function towerSpent(kind: TowerKind, level: number): number {
  return TOWERS[kind].levels.slice(0, level + 1).reduce((s, l) => s + l.cost, 0);
}

/* ──────────────────────────────────────────────────────────────────────────
 *  敌人：蛮族突袭者。armor 减物理，resist 减魔法；lives 为漏怪扣的命
 * ────────────────────────────────────────────────────────────────────────── */
export interface EnemyInfo {
  name: string;
  hp: number;
  speed: number;
  armor: number;
  resist: number;
  gold: number;
  lives: number;
  dmg: readonly [number, number];
  /** 画多大：1 是镇民的身高 */
  scale: number;
  costume: 'raider-0' | 'raider-1' | 'raider-2' | 'raider-4' | 'raider-5' | 'raider-7' | 'chief';
  gear: boolean;
}

export const ENEMIES: Readonly<Record<EnemyKind, EnemyInfo>> = {
  raider: { name: '突袭者', hp: 40, speed: 0.77, armor: 0, resist: 0, gold: 9, lives: 1, dmg: [1, 4], scale: 1.8, costume: 'raider-1', gear: true },
  runner: { name: '飞毛腿', hp: 26, speed: 1.3, armor: 0, resist: 0, gold: 7, lives: 1, dmg: [1, 3], scale: 1.62, costume: 'raider-5', gear: false },
  brute: { name: '重斧蛮兵', hp: 170, speed: 0.5, armor: 0.55, resist: 0, gold: 22, lives: 2, dmg: [6, 10], scale: 2.28, costume: 'raider-4', gear: true },
  shaman: { name: '火把萨满', hp: 85, speed: 0.66, armor: 0, resist: 0.6, gold: 16, lives: 1, dmg: [3, 6], scale: 1.86, costume: 'raider-0', gear: true },
  warden: { name: '铁甲卫士', hp: 230, speed: 0.45, armor: 0.8, resist: 0, gold: 30, lives: 2, dmg: [8, 12], scale: 2.4, costume: 'raider-2', gear: true },
  berserker: { name: '狂战士', hp: 110, speed: 1.0, armor: 0.15, resist: 0.15, gold: 15, lives: 2, dmg: [5, 9], scale: 2.04, costume: 'raider-7', gear: true },
  chief: { name: '蛮族酋长', hp: 1300, speed: 0.4, armor: 0.3, resist: 0.3, gold: 160, lives: 10, dmg: [18, 28], scale: 3.12, costume: 'chief', gear: true },
};

/* ──────────────────────────────────────────────────────────────────────────
 *  技能：援军与火雨
 * ────────────────────────────────────────────────────────────────────────── */
export const SPELLS = {
  reinforce: { name: '援军', blurb: '召唤两名民兵拦路 20 秒', cooldown: 18, life: 20, hp: 45, dmg: [2, 4] as const },
  meteor: { name: '火雨', blurb: '在指定区域降下三颗流星', cooldown: 45, dmg: 45, splash: 1.5, count: 3 },
} as const;
export type SpellKind = keyof typeof SPELLS;

export const START = { gold: 320, lives: 20 } as const;
