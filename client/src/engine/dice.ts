/**
 * 骰子引擎 —— 判定（技能/属性）的核心。
 *
 * 实现《基本规则设定 v1.3》§3「判定与骰子」的「切法三（CoC 式六级结果）」：
 *   大成功 ≤5 | 成功 ≤ 成功率×0.8 | 成功代价 (0.8×成功, 成功] |
 *   失败转机 (成功, 成功+10] | 失败 (成功+10, 95] | 大失败 ≥96
 *
 * 以及「报 DC」格式（先掷骰后叙事、明示成功率与修正来源）。
 */

import { clamp, clampRate } from '../shared/constants';
import type { CheckDetail, CheckTier } from '../shared/types';
import { d100, type Rng } from './rng';

/** 六级结果的中文名与情绪基调（供叙事引擎使用） */
export const TIER_META: Record<CheckTier, { name: string; tone: 'good' | 'bad' | 'neutral' }> = {
  critSuccess: { name: '大成功', tone: 'good' },
  success: { name: '成功', tone: 'good' },
  costlySuccess: { name: '成功但有代价', tone: 'neutral' },
  luckyFailure: { name: '失败但有转机', tone: 'neutral' },
  failure: { name: '失败', tone: 'bad' },
  critFailure: { name: '大失败', tone: 'bad' },
};

/** 判定修正项 */
export interface CheckModifier {
  /** 修正来源（如「冰冻」「气运加成」「道具」） */
  source: string;
  /** 展示名 */
  name: string;
  /** 修正值（百分比，正为加成负为减成） */
  value: number;
}

/**
 * 执行一次 D100 判定。
 *
 * @param skillName 技能/属性中文名（如「御剑术」「悟性」）
 * @param baseValue 基础数值（技能值或属性值，即基础成功率）
 * @param modifiers 修正项列表（状态/情境/道具）
 * @param rng 随机源
 * @returns 完整判定明细（含报 DC 文本）
 */
export function rollCheck(
  skillName: string,
  baseValue: number,
  modifiers: CheckModifier[] = [],
  rng: Rng = Math.random,
): CheckDetail {
  const totalModifier = modifiers.reduce((s, m) => s + m.value, 0);
  const rawRate = baseValue + totalModifier;
  const rate = clamp(rawRate, 5, 95);
  const successLine = Math.floor(rate * 0.8);
  const roll = d100(rng);

  const tier = classifyTier(roll, rate, successLine);

  // 报 DC 文本：先掷骰后叙事
  const modText =
    modifiers.length > 0
      ? modifiers.map((m) => `${m.name} ${m.value >= 0 ? '+' : ''}${m.value}`).join('、')
      : '';
  const text =
    `【${skillName} ${baseValue}${modText ? ' ' + modText : ''} → ${rate}%｜成功线 ${successLine}｜掷出 ${roll} → ${TIER_META[tier].name}】`;

  return {
    skillName,
    skillValue: baseValue,
    modifiers,
    rate,
    successLine,
    roll,
    tier,
    text,
  };
}

/** 依六级切法三分类骰值（注意先判大失败再判大成功，避免高成功率区间重叠） */
export function classifyTier(roll: number, rate: number, successLine: number): CheckTier {
  if (roll >= 96) return 'critFailure';
  if (roll <= 5) return 'critSuccess';
  if (roll <= successLine) return 'success';
  if (roll <= rate) return 'costlySuccess';
  if (roll <= rate + 10) return 'luckyFailure';
  return 'failure';
}

/** 判定是否「成功类」结果（大成功/成功/成功代价） */
export function isSuccess(tier: CheckTier): boolean {
  return tier === 'critSuccess' || tier === 'success' || tier === 'costlySuccess';
}

/** 判定是否「大成功」 */
export function isCritSuccess(tier: CheckTier): boolean {
  return tier === 'critSuccess';
}

/** 判定是否「失败类」但可转机 */
export function isLuckyFailure(tier: CheckTier): boolean {
  return tier === 'luckyFailure';
}

/**
 * 对抗判定（《基本规则 v1.3》§3）：双方各掷 D100，
 * 成功度 = 成功率 − 骰值（仅成功时有效），高者胜；同成功度高技能值者胜。
 * 用于心魔战、切磋、识破等场景。
 */
export function opposedCheck(
  selfName: string,
  selfValue: number,
  otherName: string,
  otherValue: number,
  rng: Rng = Math.random,
): {
  selfRoll: number;
  otherRoll: number;
  selfDegree: number;
  otherDegree: number;
  winner: 'self' | 'other' | 'draw';
} {
  const selfRoll = d100(rng);
  const otherRoll = d100(rng);
  const selfRate = clamp(selfValue, 5, 95);
  const otherRate = clamp(otherValue, 5, 95);
  const selfDegree = selfRoll <= selfRate ? selfRate - selfRoll : -1;
  const otherDegree = otherRoll <= otherRate ? otherRate - otherRoll : -1;

  let winner: 'self' | 'other' | 'draw';
  if (selfDegree === otherDegree) {
    winner = selfDegree < 0 ? 'draw' : selfValue > otherValue ? 'self' : selfValue < otherValue ? 'other' : 'draw';
  } else {
    winner = selfDegree > otherDegree ? 'self' : 'other';
  }
  void selfName;
  void otherName;
  return { selfRoll, otherRoll, selfDegree, otherDegree, winner };
}

/**
 * 气运点管理（《基本规则》§3.5）。
 * - 气运点上限 = 气运 ÷ 10；
 * - 战败续命消耗 2 点。
 */
export function luckPointCap(fortune: number): number {
  return Math.floor(fortune / 10);
}

/** 消耗气运点（不足返回 false） */
export function spendLuckPoints(current: number, cost: number): { ok: boolean; left: number } {
  if (current < cost) return { ok: false, left: current };
  return { ok: true, left: current - cost };
}

/** 生成一条骰子日志文本（供骰子卡片展示） */
export function diceLogText(detail: CheckDetail): string {
  return detail.text;
}

export { clampRate };
