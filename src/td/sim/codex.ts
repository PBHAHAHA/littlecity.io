/**
 * [INPUT]: 依赖 ./data 的 ENEMIES/TOWERS/SPELLS/SOLDIERS/SOLDIER_RESPAWN 数值表
 * [OUTPUT]: 对外提供 CODEX 图鉴条目表（id/阵营/名字/简介/属性行）、CodexEntry 类型
 * [POS]: td/sim 的图鉴数据，纯数据：数值全部从 data.ts 派生，调平衡不用改两处；hud 读文字，view 按 id 画头像
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { ENEMIES, SOLDIER_RESPAWN, SOLDIERS, SPELLS, TOWERS, type EnemyKind } from './data';

export type CodexId = EnemyKind | 'archer' | 'soldier' | 'militia';

export interface CodexEntry {
  id: CodexId;
  side: 'enemy' | 'ally';
  name: string;
  blurb: string;
  stats: readonly (readonly [label: string, value: string])[];
}

const pct = (v: number): string => (v > 0 ? `${Math.round(v * 100)}%` : '无');
const span = (a: number, b: number): string => (a === b ? `${a}` : `${a}–${b}`);
const speedWord = (v: number): string => (v < 0.55 ? '极慢' : v < 0.7 ? '慢' : v < 1 ? '中' : '快');

/* ──────────────────────────────────────────────────────────────────────────
 *  敌人：简介是文案，属性全部读 ENEMIES
 * ────────────────────────────────────────────────────────────────────────── */
const ENEMY_BLURB: Readonly<Record<EnemyKind, string>> = {
  raider: '蛮族的普通战士，成群结队地从林子里涌来。',
  runner: '腿脚飞快，不爱打架，只想一口气冲进镇子。',
  brute: '披着厚甲的斧头壮汉，箭射在身上只是挠痒痒，用魔法收拾他。',
  shaman: '举着火把的巫师，自带魔抗，物理攻击更管用。',
  warden: '从头武装到脚的重甲兵，箭和炮弹几乎打不穿，只有魔法能让他弯腰。',
  berserker: '红了眼的狂战士，冲得快又扛得住，谁拦在路上就砍谁。',
  chief: '蛮族的首领，号称一人顶一个营。放倒他，镇子才真正安全。',
};

const ENEMY_ORDER: readonly EnemyKind[] = ['raider', 'runner', 'brute', 'shaman', 'warden', 'berserker', 'chief'];

function enemy(kind: EnemyKind): CodexEntry {
  const e = ENEMIES[kind];
  return {
    id: kind,
    side: 'enemy',
    name: e.name,
    blurb: ENEMY_BLURB[kind],
    stats: [
      ['生命', `${e.hp}`],
      ['速度', speedWord(e.speed)],
      ['护甲', pct(e.armor)],
      ['魔抗', pct(e.resist)],
      ['攻击', span(...e.dmg)],
      ['赏金', `${e.gold}`],
      ['漏怪扣命', `${e.lives}`],
    ],
  };
}

/* ──────────────────────────────────────────────────────────────────────────
 *  我方：弓箭手（弓箭塔）、士兵（兵营）、民兵（援军技能）
 * ────────────────────────────────────────────────────────────────────────── */
function allies(): CodexEntry[] {
  const A = TOWERS.archer.levels, B = TOWERS.barracks.levels;
  const a0 = A[0]!, a2 = A[A.length - 1]!, b0 = B[0]!, b2 = B[B.length - 1]!;
  const r = SPELLS.reinforce;
  return [
    {
      id: 'archer',
      side: 'ally',
      name: '弓箭手',
      blurb: '守在塔顶的神射手，居高临下，箭又快又准。',
      stats: [
        ['驻守', '弓箭塔'],
        ['伤害', `${span(...a0.dmg)} → ${span(...a2.dmg)}`],
        ['射程', `${a0.range} → ${a2.range}`],
        ['射击间隔', `${a0.rate}s → ${a2.rate}s`],
        ['塔上人数', '1 → 2'],
      ],
    },
    {
      id: 'soldier',
      side: 'ally',
      name: '士兵',
      blurb: '兵营派出的长枪兵，站在路上拦住敌人，倒下后会重新赶来。',
      stats: [
        ['驻守', '兵营'],
        ['生命', `${b0.soldierHp} → ${b2.soldierHp}`],
        ['护甲', `${pct(b0.armor ?? 0)} → ${pct(b2.armor ?? 0)}`],
        ['伤害', `${span(...b0.dmg)} → ${span(...b2.dmg)}`],
        ['每营人数', `${SOLDIERS}`],
        ['复活', `${SOLDIER_RESPAWN} 秒`],
      ],
    },
    {
      id: 'militia',
      side: 'ally',
      name: '民兵',
      blurb: '镇民抄起锤子就上，援军技能召来的两位热心邻居。',
      stats: [
        ['来源', '援军技能'],
        ['生命', `${r.hp}`],
        ['伤害', span(...r.dmg)],
        ['停留', `${r.life} 秒`],
        ['冷却', `${r.cooldown} 秒`],
      ],
    },
  ];
}

export const CODEX: readonly CodexEntry[] = [...ENEMY_ORDER.map(enemy), ...allies()];
