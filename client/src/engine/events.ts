/**
 * 探索与奇遇引擎 —— 奇遇触发表、修为奖励档、大机缘冷却。
 *
 * 对应《基本规则 v1.3》§11 与《数值设定 v1.2》§7。
 * 引擎掷 D100（气运加权 (气运−50)÷4）决定「是否触发 + 稀有度档位 + 奖励幅度」，
 * 具体内容由本地 GM 填充叙事。
 */

import {
  CULTIVATION_REWARD_TIERS,
  ENCOUNTER_TABLE,
  GREAT_OPPORTUNITY_COOLDOWN,
  fortuneModifier,
  layerCultivationTarget,
  randFloat,
} from '../shared/constants';
import type { CharacterState } from '../shared/types';
import { d, type Rng } from './rng';

/** 奇遇结果 */
export interface EncounterResult {
  kind: '无事' | '小事件' | '机缘' | '奇遇' | '大机缘';
  /** 原始掷骰（含气运修正前） */
  rawRoll: number;
  /** 气运修正后的骰值 */
  adjustedRoll: number;
  fortuneMod: number;
  /** 修为奖励幅度（当前小层门槛的百分比，0–1） */
  cultivationPercent: number;
  /** 修为奖励绝对值 */
  cultivationGain: number;
  detail: string;
}

/**
 * 掷一次奇遇表（探索/历练节点）。
 * @param character 角色（取气运修正）
 * @param eventCooldown 大机缘冷却剩余次数
 * @returns 结果与更新后的冷却值
 */
export function rollEncounter(
  character: CharacterState,
  eventCooldown: number,
  rng: Rng = Math.random,
): { result: EncounterResult; nextCooldown: number } {
  const fortuneMod = fortuneModifier(character.attributes.fortune);
  const rawRoll = d(100, rng);
  let adjustedRoll = rawRoll + fortuneMod;

  // 大机缘冷却：冷却期内不再出 98+（压回奇遇档）
  let nextCooldown = Math.max(0, eventCooldown - 1);
  if (eventCooldown > 0 && adjustedRoll >= 98) {
    adjustedRoll = 97;
  }

  const tier = ENCOUNTER_TABLE.find((t) => adjustedRoll >= t.min && adjustedRoll <= t.max) ?? ENCOUNTER_TABLE[0];

  // 修为奖励幅度（当前小层门槛百分比）
  let cultivationPercent = 0;
  switch (tier.kind) {
    case '小事件':
      cultivationPercent = randFloat(CULTIVATION_REWARD_TIERS.微[0], CULTIVATION_REWARD_TIERS.微[1], rng);
      break;
    case '机缘':
      cultivationPercent = randFloat(CULTIVATION_REWARD_TIERS.小[0], CULTIVATION_REWARD_TIERS.小[1], rng);
      break;
    case '奇遇':
      cultivationPercent = randFloat(CULTIVATION_REWARD_TIERS.中[0], CULTIVATION_REWARD_TIERS.中[1], rng);
      break;
    case '大机缘':
      cultivationPercent = randFloat(CULTIVATION_REWARD_TIERS.大[0], CULTIVATION_REWARD_TIERS.大[1], rng);
      nextCooldown = GREAT_OPPORTUNITY_COOLDOWN; // 触发后进入冷却
      break;
    default:
      cultivationPercent = 0;
  }

  const target = layerCultivationTarget(character.realm);
  const cultivationGain = Math.round(target * cultivationPercent);

  return {
    result: {
      kind: tier.kind,
      rawRoll,
      adjustedRoll,
      fortuneMod,
      cultivationPercent,
      cultivationGain,
      detail: `探索判定 D100=${rawRoll}${fortuneMod >= 0 ? '+' : ''}${fortuneMod} → ${adjustedRoll}（${tier.kind}）`,
    },
    nextCooldown,
  };
}

/** 按档位直接结算修为奖励（用于任务/Boss/本世目标等固定档位来源） */
export function cultivationRewardByTier(
  character: CharacterState,
  tier: keyof typeof CULTIVATION_REWARD_TIERS,
  rng: Rng = Math.random,
): number {
  const [lo, hi] = CULTIVATION_REWARD_TIERS[tier];
  const pct = randFloat(lo, hi, rng);
  return Math.round(layerCultivationTarget(character.realm) * pct);
}

/** 战斗击杀同境敌的固定修为奖励（中档的固定 5–10%） */
export function killCultivationReward(character: CharacterState, rng: Rng = Math.random): number {
  const pct = randFloat(0.05, 0.1, rng);
  return Math.round(layerCultivationTarget(character.realm) * pct);
}

/** 打坐：修为 = 灵根 × 0.1 / 时辰（超门槛 100% 减半） */
export function meditateCultivation(character: CharacterState, hours: number): number {
  const raw = character.attributes.spiritRoot * 0.1 * hours;
  const target = layerCultivationTarget(character.realm);
  const over = Math.max(0, character.cultivation + raw - target * 2);
  return Math.round(raw - over * 0.5);
}

/** 打坐恢复：气血 = 根骨 × 0.5 / 时、法力 = 灵根 × 0.3 / 时 */
export function meditateRecovery(character: CharacterState, hours: number): { hp: number; mp: number } {
  return {
    hp: Math.round(character.attributes.constitution * 0.5 * hours),
    mp: Math.round(character.attributes.spiritRoot * 0.3 * hours),
  };
}
