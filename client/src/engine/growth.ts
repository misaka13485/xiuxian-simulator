/**
 * 成长引擎 —— 修为、突破、属性成长、心境、心魔战、渡劫、功德转世。
 *
 * 对应《基本规则 v1.3》§5、§8、§10 与《数值设定 v1.2》§5、§13。
 * 全部为确定性计算，叙事由本地 GM 负责。
 */

import {
  ATTRIBUTE_GROWTH,
  ATTRIBUTE_KEYS,
  ATTRIBUTE_MAX,
  BREAKTHROUGH,
  BREAKTHROUGH_BASE_RATE,
  BREAKTHROUGH_FAILURE_TABLE,
  HEART_DEMON,
  LAYERS,
  MERIT,
  MIND,
  REALMS,
  REALM_TABLE,
  TRIBULATION,
  clamp,
  clampRate,
  layerCultivationTarget,
  layerIndex,
  overflowRate,
} from '../shared/constants';
import type { AttributeKey, CharacterState, Realm, RealmState } from '../shared/types';
import { computeDerived } from './character';
import { d, pick, type Rng } from './rng';

/* ============================================================================
 * 修为获取
 * ========================================================================== */

/**
 * 增加修为（按当前小层门槛百分比）。
 * 溢出超门槛 100% 后效率减半（防无限挂机）。
 */
export function addCultivation(character: CharacterState, amount: number): CharacterState {
  let cultivation = character.cultivation + amount;
  const target = layerCultivationTarget(character.realm);
  // 溢出处理：超过门槛 100% 的部分减半
  if (cultivation > target * 2) {
    cultivation = target * 2 + (cultivation - target * 2) * 0.5;
  }
  return { ...character, cultivation };
}

/** 当前修为进度（0–1，超门槛 100% 视为 1） */
export function cultivationProgress(character: CharacterState): number {
  const target = layerCultivationTarget(character.realm);
  return target > 0 ? clamp(character.cultivation / target, 0, 1) : 0;
}

/* ============================================================================
 * 突破
 * ========================================================================== */

export interface BreakthroughModifiers {
  /** 丹药增益（如突破丹 +0.1） */
  pillBonus?: number;
  /** 契机（可选触发后 +10%） */
  opportunity?: boolean;
  /** 心魔战胜后的重试加成 */
  retryBonus?: number;
}

/** 是否已满修为（可尝试突破） */
export function canBreakthrough(character: CharacterState): boolean {
  return character.cultivation >= layerCultivationTarget(character.realm);
}

/**
 * 突破成功率（软上限 95%）：
 * 基础 + 溢出率×50% + 突破增益（悟性/丹药/气运，合计上限 +20%）+ 契机 +10% + 心境修正（≥70 +5% / ≤30 −10%）。
 */
export function breakthroughRate(character: CharacterState, mods: BreakthroughModifiers = {}): number {
  const base = BREAKTHROUGH_BASE_RATE[character.realm.stage];
  const overflow = overflowRate(character.cultivation, layerCultivationTarget(character.realm));

  // 突破增益：悟性 / 气运 / 丹药（合计上限 +20%）
  const comprehensionBonus = Math.max(0, (character.attributes.comprehension - 50) / 4) / 100;
  const fortuneBonus = Math.max(0, (character.attributes.fortune - 50) / 4) / 100;
  const pillBonus = mods.pillBonus ?? 0;
  const gainBonus = clamp(comprehensionBonus + fortuneBonus + pillBonus, 0, BREAKTHROUGH.bonusCap);

  const opportunityBonus = mods.opportunity ? BREAKTHROUGH.opportunityBonus : 0;

  // 心境修正
  let mindBonus = 0;
  if (character.mind >= BREAKTHROUGH.mindHigh) mindBonus = BREAKTHROUGH.mindHighBonus;
  else if (character.mind <= BREAKTHROUGH.mindLow) mindBonus = -BREAKTHROUGH.mindLowPenalty;

  const retryBonus = mods.retryBonus ?? 0;

  const rate = base / 100 + overflow * BREAKTHROUGH.overflowFactor + gainBonus + opportunityBonus + mindBonus + retryBonus;
  return clampRate(Math.min(rate, BREAKTHROUGH.rateCap));
}

/** 突破结果类型 */
export type BreakthroughOutcome =
  | { kind: 'success'; realm: RealmState; isRealmBreakthrough: boolean }
  | { kind: 'failure'; consequence: FailureConsequence }
  | { kind: 'heartDemon' } // 失败后果表掷出心魔反噬
  | { kind: 'tribulation'; targetRealm: Realm }; // 大境突破需渡劫

export interface FailureConsequence {
  kind: string;
  note: string;
  cultivationLoss: number; // 0–1 比例
  attributeGain: boolean;
  insightBuff: boolean;
}

/** 执行一次突破（含后果表、心魔触发判定、渡劫触发判定） */
export function performBreakthrough(
  character: CharacterState,
  mods: BreakthroughModifiers = {},
  rng: Rng = Math.random,
): BreakthroughOutcome {
  const rate = breakthroughRate(character, mods);
  const roll = d(100, rng);

  if (roll > rate * 100) {
    // 失败 → 掷后果表（修正骰：悟性修正加到 D100 上，越高越偏良性）
    const fix = Math.floor((character.attributes.comprehension - 50) / 2);
    const consequenceRoll = d(100, rng) + fix;
    const consequence = rollFailureConsequence(consequenceRoll);
    if (consequence.kind === '心魔反噬') {
      return { kind: 'heartDemon' };
    }
    return { kind: 'failure', consequence };
  }

  // 成功 → 推进小层
  const next = nextLayer(character.realm);
  const isRealmBreakthrough = next.stage !== character.realm.stage;

  // 大境突破（进入金丹及以上）需渡劫
  if (isRealmBreakthrough && realmOrder(next.stage) >= realmOrder('金丹')) {
    return { kind: 'tribulation', targetRealm: next.stage };
  }

  return { kind: 'success', realm: next, isRealmBreakthrough };
}

/** 推进到下一小层（后期 → 下一大境初期） */
export function nextLayer(realm: RealmState): RealmState {
  const layerIdx = LAYERS.indexOf(realm.layer);
  if (layerIdx < LAYERS.length - 1) {
    return { stage: realm.stage, layer: LAYERS[layerIdx + 1] };
  }
  const realmIdx = REALMS.indexOf(realm.stage);
  const nextStage = REALMS[Math.min(realmIdx + 1, REALMS.length - 1)];
  return { stage: nextStage, layer: '初期' };
}

/** 大境序（练气=0…渡劫=8） */
function realmOrder(realm: Realm): number {
  return REALMS.indexOf(realm);
}

/** 突破失败后果表（已含悟性修正的 D100 结果） */
export function rollFailureConsequence(roll: number): FailureConsequence {
  const tier = BREAKTHROUGH_FAILURE_TABLE.find((t) => roll >= t.min && roll <= t.max) ?? BREAKTHROUGH_FAILURE_TABLE[1];
  switch (tier.kind) {
    case '心魔反噬':
      return { kind: tier.kind, note: tier.note, cultivationLoss: 0, attributeGain: false, insightBuff: false };
    case '修为受损':
      return { kind: tier.kind, note: tier.note, cultivationLoss: 0.5, attributeGain: false, insightBuff: false };
    case '惊险渡过':
      return { kind: tier.kind, note: tier.note, cultivationLoss: 0.2, attributeGain: false, insightBuff: true };
    case '塞翁失马':
      return { kind: tier.kind, note: tier.note, cultivationLoss: 0, attributeGain: true, insightBuff: false };
    default:
      return { kind: '修为受损', note: '修为受损', cultivationLoss: 0.5, attributeGain: false, insightBuff: false };
  }
}

/** 应用突破成功：修为清零、保留 50% 溢出、属性成长 */
export function applyBreakthroughSuccess(character: CharacterState, newRealm: RealmState, isRealmBreakthrough: boolean): CharacterState {
  const target = layerCultivationTarget(character.realm);
  const overflow = Math.max(0, character.cultivation - target);
  const kept = Math.floor(overflow * 0.5);

  let attributes = growAttributes(character.attributes, isRealmBreakthrough);
  const c: CharacterState = {
    ...character,
    realm: newRealm,
    cultivation: kept,
    attributes,
  };
  return refreshVitals(c);
}

/** 属性成长：小层全 +1（≥90 不加）；大境 +3（≥90 只 +1、≥95 +0） */
export function growAttributes(attributes: CharacterState['attributes'], isRealm: boolean): CharacterState['attributes'] {
  const out = { ...attributes };
  for (const key of ATTRIBUTE_KEYS) {
    const cur = out[key];
    if (isRealm) {
      if (cur >= ATTRIBUTE_GROWTH.capThreshold) continue; // ≥95 +0
      if (cur >= ATTRIBUTE_GROWTH.highThreshold) out[key] = Math.min(ATTRIBUTE_MAX, cur + ATTRIBUTE_GROWTH.highGain);
      else out[key] = Math.min(ATTRIBUTE_MAX, cur + ATTRIBUTE_GROWTH.realmGain);
    } else {
      if (cur >= ATTRIBUTE_GROWTH.highThreshold) continue; // ≥90 不加
      out[key] = Math.min(ATTRIBUTE_MAX, cur + ATTRIBUTE_GROWTH.layerGain);
    }
  }
  return out;
}

/** 突破后按新境界刷新气血/法力/寿元（本地版简化：突破即满状态） */
function refreshVitals(character: CharacterState): CharacterState {
  const derived = computeDerived(character.attributes, character.realm, character.skills, character.equipment);
  return {
    ...character,
    hp: derived.maxHp,
    mp: derived.maxMp,
    lifespan: REALM_TABLE[character.realm.stage].lifespan,
  };
}

/* ============================================================================
 * 心境
 * ========================================================================== */

/** 心境增减（0–100 夹取） */
export function mindChange(character: CharacterState, delta: number): CharacterState {
  return { ...character, mind: clamp(character.mind + delta, MIND.min, MIND.max) };
}

/* ============================================================================
 * 心魔战
 * ========================================================================== */

export interface HeartDemonResult {
  won: boolean;
  rounds: { selfDegree: number; demonDegree: number; winner: 'self' | 'other' | 'draw' }[];
}

/** 心魔战：三回合悟性对抗（心魔 = 玩家悟性 −10），胜 2 回合者赢 */
export function heartDemonBattle(character: CharacterState, rng: Rng = Math.random): HeartDemonResult {
  const selfComprehension = character.attributes.comprehension;
  const demonComprehension = Math.max(1, selfComprehension - HEART_DEMON.demonAttributePenalty);

  let selfWins = 0;
  let demonWins = 0;
  const rounds: HeartDemonResult['rounds'] = [];

  for (let i = 0; i < HEART_DEMON.rounds; i++) {
    const selfRoll = d(100, rng);
    const demonRoll = d(100, rng);
    const selfDegree = selfRoll <= clamp(selfComprehension, 5, 95) ? clamp(selfComprehension, 5, 95) - selfRoll : -1;
    const demonDegree = demonRoll <= clamp(demonComprehension, 5, 95) ? clamp(demonComprehension, 5, 95) - demonRoll : -1;
    const winner: 'self' | 'other' | 'draw' = selfDegree === demonDegree ? 'draw' : selfDegree > demonDegree ? 'self' : 'other';
    if (winner === 'self') selfWins++;
    else if (winner === 'other') demonWins++;
    rounds.push({ selfDegree, demonDegree, winner });
    if (selfWins >= HEART_DEMON.winRounds || demonWins >= HEART_DEMON.winRounds) break;
  }

  return { won: selfWins >= HEART_DEMON.winRounds, rounds };
}

/** 应用心魔战胜负结果 */
export function applyHeartDemonResult(
  character: CharacterState,
  result: HeartDemonResult,
  hasDaoLvRescue = false,
): CharacterState {
  if (result.won) {
    const attr = randomAttributeUp(character.attributes, 1);
    return mindChange({ ...character, attributes: attr }, HEART_DEMON.winMindGain);
  }
  const attr = randomAttributeDown(character.attributes, HEART_DEMON.loseAttributePenalty);
  const cultivationLoss = hasDaoLvRescue ? HEART_DEMON.loseCultivationLoss / 2 : HEART_DEMON.loseCultivationLoss;
  return {
    ...character,
    attributes: attr,
    cultivation: Math.floor(character.cultivation * (1 - cultivationLoss)),
    mind: HEART_DEMON.loseMindReset,
  };
}

/** 随机属性 +n */
export function randomAttributeUp(attributes: CharacterState['attributes'], n: number): CharacterState['attributes'] {
  const key = pick(ATTRIBUTE_KEYS) as AttributeKey;
  return { ...attributes, [key]: Math.min(ATTRIBUTE_MAX, attributes[key] + n) };
}

/** 随机属性 −n */
export function randomAttributeDown(attributes: CharacterState['attributes'], n: number): CharacterState['attributes'] {
  const key = pick(ATTRIBUTE_KEYS) as AttributeKey;
  return { ...attributes, [key]: Math.max(1, attributes[key] - n) };
}

/* ============================================================================
 * 渡劫
 * ========================================================================== */

export interface TribulationResult {
  passed: boolean;
  bolts: { roll: number; rate: number; success: boolean }[];
  hpLoss: number;
}

/** 渡劫：连续 D100 检定，次数 = 境界阶数，每次失败损失 20% 气血 */
export function tribulation(character: CharacterState, targetRealm: Realm, rng: Rng = Math.random): TribulationResult {
  const count = TRIBULATION.boltCount(REALMS.indexOf(targetRealm));
  const rate = clampRate(Math.min(BREAKTHROUGH_BASE_RATE[targetRealm] / 100 + (character.attributes.comprehension - 50) / 400, 0.5));

  const bolts: TribulationResult['bolts'] = [];
  let failures = 0;
  for (let i = 0; i < count; i++) {
    const roll = d(100, rng);
    const success = roll <= rate * 100;
    bolts.push({ roll, rate: Math.round(rate * 100), success });
    if (!success) failures++;
  }
  const passed = failures === 0;
  const hpLoss = failures * TRIBULATION.failureHpLoss;
  return { passed, bolts, hpLoss };
}

/* ============================================================================
 * 功德与转世
 * ========================================================================== */

/** 功德 = 境界阶数×5 + 成就×3（成就加成上限 +50） */
export function computeMerit(character: CharacterState): number {
  const realmMerit = (REALMS.indexOf(character.realm.stage) + 1) * MERIT.realmFactor;
  const achievementMerit = Math.min(character.achievements.length * MERIT.achievementFactor, MERIT.achievementCap);
  return realmMerit + achievementMerit;
}

/** 转世点数池 = 100 + 功德 */
export function reincarnationPointPool(merit: number): number {
  return MERIT.basePoints + merit;
}

/** 判定是否触发心魔（心境 <30 尝试突破） */
export function heartDemonTrigger(character: CharacterState): boolean {
  return character.mind < HEART_DEMON.triggerMindThreshold;
}

export { layerIndex };
