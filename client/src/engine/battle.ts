/**
 * 战斗引擎 —— 回合制战斗的全部确定性计算。
 *
 * 对应《基本规则 v1.3》§4 与《数值设定 v1.2》§3。
 * 引擎只算数、不叙事（红线②AI 不做算术）；本地 GM 消费本模块结果产出文字。
 */

import {
  DAMAGE,
  DROP_TABLE,
  ENEMY_TEMPLATE,
  LAYERS,
  MOVES,
  REALM_SUPPRESSION,
  REALM_TABLE,
  STATUS_EFFECTS,
  TUNING,
  clamp,
  layerIndex,
  randFloat,
  randInt,
} from '../shared/constants';
import type { CharacterState, CombatState, Enemy, RealmState, SkillKey, StatusEffect } from '../shared/types';
import { attributeModifier, type DerivedStats } from './character';
import { d, dx, type Rng } from './rng';

/* ============================================================================
 * 敌人生成
 * ========================================================================== */

/** 敌人类型 */
export type EnemyType = '野兽' | '人型' | '鬼物' | '头目';

/** 生成敌人（按境界套用模板，区间内由引擎掷值）。头目 = Boss 换档。 */
export function generateEnemy(
  realm: RealmState,
  type: EnemyType,
  rng: Rng = Math.random,
): Enemy {
  const base = REALM_TABLE[realm.stage];
  const isBoss = type === '头目';

  const hpVariance = isBoss ? ENEMY_TEMPLATE.bossHpVariance : ENEMY_TEMPLATE.hpVariance;
  const statVariance = isBoss ? ENEMY_TEMPLATE.bossStatVariance : ENEMY_TEMPLATE.attackVariance;

  const maxHp = Math.round((base.hp + ENEMY_TEMPLATE.hpBaseAdd) * randFloat(hpVariance[0], hpVariance[1], rng));
  const attack = Math.round(base.attack * randFloat(statVariance[0], statVariance[1], rng));
  const defense = Math.round(base.defense * randFloat(statVariance[0], statVariance[1], rng));

  return {
    id: `enemy-${Date.now()}-${Math.floor(rng() * 10000)}`,
    name: type === '头目' ? '妖王' : type === '鬼物' ? '厉鬼' : type === '人型' ? '散修' : '妖狼',
    type,
    realm,
    hp: maxHp,
    maxHp,
    mp: base.mp,
    maxMp: base.mp,
    attack,
    defense,
    skills: { body: Math.round(base.attack * 0.8), agility: 50, guard: 30, spell: 50 },
    statuses: [],
    flags: {},
  };
}

/* ============================================================================
 * 先攻
 * ========================================================================== */

/** 先攻 = D100 + 身法修正 ((身法−50)÷2) + 境界阶数×2 */
export function rollInitiative(
  agilitySkill: number,
  realm: RealmState,
  rng: Rng = Math.random,
): { roll: number; total: number } {
  const roll = d(100, rng);
  const total = roll + Math.floor((agilitySkill - 50) / 2) + layerIndex(realm) * ENEMY_TEMPLATE.initiativeLayerFactor;
  return { roll, total };
}

/* ============================================================================
 * 境界压制
 * ========================================================================== */

/** 小层级压制系数：伤害 ×(1 + 0.25 ×(我方 − 敌方))，封顶 ×4、地板 ×0.25 */
export function suppressionFactor(self: RealmState, foe: RealmState): number {
  const diff = layerIndex(self) - layerIndex(foe);
  return clamp(1 + REALM_SUPPRESSION.perLayer * diff, REALM_SUPPRESSION.min, REALM_SUPPRESSION.max);
}

/* ============================================================================
 * 伤害计算
 * ========================================================================== */

export interface DamageOutcome {
  /** 基础伤害（波动后） */
  base: number;
  /** 压制系数 */
  suppression: number;
  /** 压制后 */
  afterSuppression: number;
  /** 减伤率 */
  reductionRate: number;
  /** 最终伤害（向下取整，最低 1） */
  final: number;
  /** 波动骰 2d6 与系数 */
  waveRoll: number;
  wave: number;
  /** 明细文本 */
  detail: string;
}

/**
 * 计算一次攻击伤害（攻方视角）。
 * @param attackBase 攻击基准（境界锚点，敌人用 enemy.attack，玩家用 derived.attack）
 * @param coefficient 招式系数
 * @param attrBonus 属性修正（已算好的加值）
 * @param equipAttack 装备攻击加成（玩家有，敌人 0）
 * @param attackerRealm 攻方境界（压制用）
 * @param defenderRealm 守方境界
 * @param defenderReduction 守方基础减伤率
 * @param defenderGuardBoost 守方护体动作翻倍（当回合）
 * @param defenderBroken 守方破防状态（减伤减半）
 * @param ignoreGuard 鬼物「无视护体」
 */
export function computeDamage(params: {
  attackBase: number;
  coefficient: number;
  attrBonus: number;
  equipAttack: number;
  attackerRealm: RealmState;
  defenderRealm: RealmState;
  defenderReduction: number;
  defenderGuardBoost?: boolean;
  defenderBroken?: boolean;
  ignoreGuard?: boolean;
  rng?: Rng;
}): DamageOutcome {
  const { rng = Math.random } = params;
  const waveRoll = dx(DAMAGE.diceCount, DAMAGE.diceSides, rng);
  const wave = waveRoll / DAMAGE.diceDivisor;

  const base = (params.attackBase * params.coefficient + params.attrBonus + params.equipAttack * DAMAGE.equipmentAttackFactor) * wave;

  const suppression = suppressionFactor(params.attackerRealm, params.defenderRealm);
  const afterSuppression = base * suppression;

  // 减伤率（总上限 40%）
  let reductionRate = params.defenderReduction;
  if (params.defenderGuardBoost) reductionRate *= 2; // 护体动作当回合翻倍
  if (params.defenderBroken) reductionRate *= 0.5; // 破防减半
  if (params.ignoreGuard) reductionRate = 0; // 鬼物无视护体
  reductionRate = clamp(reductionRate, 0, DAMAGE.damageReductionCap);

  const final = Math.max(1, Math.floor(afterSuppression * (1 - reductionRate)));

  return {
    base: Math.round(base),
    suppression: Math.round(suppression * 100) / 100,
    afterSuppression: Math.round(afterSuppression),
    reductionRate: Math.round(reductionRate * 100),
    final,
    waveRoll,
    wave: Math.round(wave * 100) / 100,
    detail: `攻击 ${params.attackBase}×${params.coefficient} + 属性 ${params.attrBonus} + 装备 ${Math.round(params.equipAttack * DAMAGE.equipmentAttackFactor)} = ${Math.round(base)}；波动 2d6=${waveRoll}（×${Math.round(wave * 100) / 100}）；压制 ×${Math.round(suppression * 100) / 100}；减伤 ${Math.round(reductionRate * 100)}% → 实伤 ${final}`,
  };
}

/* ============================================================================
 * 玩家招式 / 状态施加
 * ========================================================================== */

/** 玩家可用的战斗动作（招式 + 特殊动作） */
export type PlayerAction = SkillKey | 'flee' | 'item' | 'environment' | 'meditate';

/** 是否进攻招式 */
export function isAttackMove(action: PlayerAction): action is SkillKey {
  return action === 'sword' || action === 'fist' || action === 'spell' || action === 'flying';
}

/** 法术命中后状态骰：11+ 施加状态（火→灼烧 / 冰→冰冻 / 雷→眩晕 / 金木土水→中毒） */
export function spellStatusRoll(spiritRootType: string, rng: Rng = Math.random): StatusEffect | null {
  const roll = d(100, rng);
  if (roll < 11) return null;
  let id: StatusEffect['id'] = 'poison';
  if (spiritRootType === '火') id = 'burn';
  else if (spiritRootType === '冰') id = 'frozen';
  else if (spiritRootType === '雷') id = 'stun';
  const duration = STATUS_EFFECTS[id].duration;
  return { id, name: STATUS_EFFECTS[id].name, turns: duration };
}

/** 状态回合结算：中毒/灼烧造成持续伤害；回合数递减；返回{持续伤害, 剩余状态} */
export function tickStatuses(
  statuses: StatusEffect[],
  attackBase: number,
): { dotDamage: number; remaining: StatusEffect[]; removed: string[] } {
  let dotDamage = 0;
  const removed: string[] = [];
  const remaining: StatusEffect[] = [];
  for (const s of statuses) {
    if (s.id === 'poison') dotDamage += Math.floor(attackBase * 0.2);
    else if (s.id === 'burn') dotDamage += Math.floor(attackBase * 0.3);
    const turns = s.turns - 1;
    if (turns > 0) remaining.push({ ...s, turns });
    else removed.push(s.name);
  }
  return { dotDamage, remaining, removed };
}

/* ============================================================================
 * 敌人行动决策（白名单）
 * ========================================================================== */

export interface EnemyAction {
  name: string;
  coefficient: number;
  /** 命中修正 */
  accuracy: number;
  /** 特殊效果标记 */
  special?: 'charge' | 'guard' | 'manaDrain' | 'ignoreGuard' | 'domain' | 'enrage' | 'control';
  note: string;
}

/** 依敌人类型与状态，从白名单中选择本回合行动 */
export function chooseEnemyAction(enemy: Enemy, rng: Rng = Math.random): EnemyAction {
  const { type } = enemy;
  const hpRatio = enemy.hp / enemy.maxHp;

  // 头目：血 <30% 狂暴（系数 +0.3）；领域技全场 1 次
  if (type === '头目') {
    if (hpRatio < 0.3 && !enemy.flags.enraged) {
      enemy.flags.enraged = true;
      return { name: '狂暴', coefficient: 1.3, accuracy: 0, special: 'enrage', note: '血 <30% 狂暴，系数 +0.3' };
    }
    if (!enemy.flags.domainUsed) {
      enemy.flags.domainUsed = true;
      return { name: '领域技', coefficient: 1.5, accuracy: 0, special: 'domain', note: '全场威压，1 次' };
    }
  }

  switch (type) {
    case '野兽': {
      const r = rng();
      if (r < 0.5) return { name: '撕咬', coefficient: 1.0, accuracy: 0, note: '普通撕咬' };
      if (r < 0.75) return { name: '重扑', coefficient: 1.4, accuracy: -10, note: '重扑，命中 −10' };
      return { name: '蓄势', coefficient: 0, accuracy: 0, special: 'charge', note: '下回合伤害 +30%' };
    }
    case '人型': {
      const r = rng();
      if (r < 0.4) return { name: '攻招', coefficient: randFloat(0.9, 1.1, rng), accuracy: 0, note: '功法攻招' };
      if (r < 0.65) return { name: '法术', coefficient: 1.15, accuracy: 0, note: '法术（可附状态）' };
      if (r < 0.8) return { name: '护体', coefficient: 0, accuracy: 0, special: 'guard', note: '防御' };
      return { name: '嗑丹', coefficient: 0, accuracy: 0, note: '恢复' };
    }
    case '鬼物': {
      const r = rng();
      if (r < 0.45) return { name: '阴袭', coefficient: 1.0, accuracy: 0, special: 'ignoreGuard', note: '阴袭，附冰冻倾向' };
      if (r < 0.7) return { name: '缠身', coefficient: 0, accuracy: 0, special: 'control', note: '控制' };
      return { name: '噬灵', coefficient: 1.0, accuracy: 0, special: 'manaDrain', note: '噬灵（法力伤害）' };
    }
    default: {
      return { name: '攻击', coefficient: 1.0, accuracy: 0, note: '普通攻击' };
    }
  }
}

/* ============================================================================
 * 逃跑
 * ========================================================================== */

/** 逃跑：对身法技能检定，失败受追击伤害（敌人普通攻击伤害骰的一半） */
export function fleeCheck(
  agilitySkill: number,
  enemy: Enemy,
  rng: Rng = Math.random,
): { success: boolean; roll: number; pursuitDamage: number } {
  const roll = d(100, rng);
  const success = roll <= clamp(agilitySkill, 5, 95);
  const pursuitDamage = success ? 0 : Math.max(1, Math.floor((enemy.attack * 0.5) / 2));
  return { success, roll, pursuitDamage };
}

/* ============================================================================
 * 战败情境分级
 * ========================================================================== */

export interface DefeatResult {
  /** 重伤 / 杀意判定 / 真死 */
  kind: '重伤苏醒' | '掠夺放逐' | '真死' | '命悬一线';
  /** 损失描述 */
  lossText: string;
  /** 是否可花气运点续命 */
  canRevive: boolean;
  killRoll?: number;
}

/**
 * 战败分级（《基本规则》§4）：
 * - 无冤仇遭袭 → 重伤苏醒（失 30% 灵石与 1 件随机物品、心境 −10）；
 * - 仇敌/魔修追杀 → 杀意判定（D100 ≤ 40 真死；>40 掠夺放逐），真死前可花 2 气运点续命；
 * - 心魔/渡劫 → 真死。
 */
export function gradeDefeat(context: { hostile: boolean; fatal: boolean }, rng: Rng = Math.random): DefeatResult {
  if (context.fatal) {
    return { kind: '真死', lossText: '心魔/天劫之下，再无生机。', canRevive: false };
  }
  if (!context.hostile) {
    return { kind: '重伤苏醒', lossText: '你重伤昏迷，醒来时发现少了三成灵石与一件随身之物。', canRevive: false };
  }
  const killRoll = d(100, rng);
  if (killRoll <= TUNING.killLine) {
    return { kind: '真死', lossText: '仇敌手起刀落……', canRevive: true, killRoll };
  }
  return { kind: '掠夺放逐', lossText: '你被洗劫一空，丢在荒野。', canRevive: false, killRoll };
}

/* ============================================================================
 * 战斗掉落
 * ========================================================================== */

export interface DropResult {
  kind: '无' | '小额' | '中额' | '大额' | '稀有';
  lingshi: number;
  detail: string;
}

/** 战斗胜利掉落（D100 + 气运修正）。Boss 必掉至少中额。 */
export function rollDrop(
  character: CharacterState,
  enemy: Enemy,
  rng: Rng = Math.random,
): DropResult {
  const fortuneMod = Math.floor((character.attributes.fortune - 50) / 4);
  let roll = d(100, rng) + fortuneMod;
  if (enemy.type === '头目') roll = Math.max(roll, 76); // Boss 必掉至少中额

  const tier = DROP_TABLE.find((t) => roll >= t.min && roll <= t.max) ?? DROP_TABLE[0];
  const base = REALM_TABLE[enemy.realm.stage];
  const [lo, hi] = base.lingshi;

  let lingshi = 0;
  switch (tier.kind) {
    case '无':
      lingshi = 0;
      break;
    case '小额':
      lingshi = randInt(lo, Math.max(lo, Math.floor(hi * 0.3)), rng);
      break;
    case '中额':
      lingshi = randInt(Math.floor(hi * 0.4), hi, rng);
      break;
    case '大额':
      lingshi = randInt(hi, hi * 2, rng);
      break;
    case '稀有':
      lingshi = randInt(hi * 2, hi * 4, rng);
      break;
  }

  return { kind: tier.kind, lingshi, detail: `掉落判定 ${roll}（气运修正 ${fortuneMod >= 0 ? '+' : ''}${fortuneMod}）→ ${tier.kind}` };
}

/* ============================================================================
 * 战斗状态推进（供 GM 循环使用）
 * ========================================================================== */

/** 计算玩家某招式对敌人的伤害（含状态骰） */
export function playerAttack(
  character: CharacterState,
  derived: DerivedStats,
  move: SkillKey,
  enemy: Enemy,
  rng: Rng = Math.random,
): { damage: DamageOutcome; status?: StatusEffect } {
  const spec = MOVES[move];
  const attrBonus = attributeModifier(character.attributes[spec.attribute]);
  const equipAttack = Object.values(character.equipment).reduce(
    (s, it) => (it && it.realm ? s + REALM_TABLE[it.realm].attack : s),
    0,
  );
  const damage = computeDamage({
    attackBase: derived.attack,
    coefficient: spec.coefficient,
    attrBonus,
    equipAttack,
    attackerRealm: character.realm,
    defenderRealm: enemy.realm,
    defenderReduction: 0.1, // 敌人基础减伤（模板简化值）
    defenderBroken: enemy.statuses.some((s) => s.id === 'breakDefense'),
    rng,
  });
  let status: StatusEffect | undefined;
  if (move === 'spell') {
    status = spellStatusRoll(character.spiritRootType, rng) ?? undefined;
  }
  return { damage, status };
}

/** 计算敌人本回合对玩家的伤害 */
export function enemyAttack(
  enemy: Enemy,
  action: EnemyAction,
  character: CharacterState,
  derived: DerivedStats,
  opts: { playerBroken?: boolean; playerGuardBoost?: boolean; rng?: Rng } = {},
): { damage: DamageOutcome; manaDamage: number; status?: StatusEffect } {
  const rng = opts.rng ?? Math.random;
  const attrBonus = action.special === 'manaDrain' ? 0 : Math.floor((enemy.skills.body! - 50) / 2);
  const damage = computeDamage({
    attackBase: enemy.attack,
    coefficient: action.coefficient,
    attrBonus: Math.max(0, attrBonus),
    equipAttack: 0,
    attackerRealm: enemy.realm,
    defenderRealm: character.realm,
    defenderReduction: derived.damageReduction,
    defenderBroken: opts.playerBroken ?? false,
    defenderGuardBoost: opts.playerGuardBoost ?? false,
    ignoreGuard: action.special === 'ignoreGuard',
    rng,
  });
  let manaDamage = 0;
  if (action.special === 'manaDrain') {
    manaDamage = Math.max(1, Math.floor(enemy.attack * 0.3));
  }
  let status: StatusEffect | undefined;
  if (action.name === '阴袭') status = { id: 'frozen', name: STATUS_EFFECTS.frozen.name, turns: 2 };
  return { damage, manaDamage, status };
}

/** 构造初始战斗状态 */
export function initCombat(character: CharacterState, enemy: Enemy, rng: Rng = Math.random): CombatState {
  const playerInit = rollInitiative(character.skills.agility, character.realm, rng);
  const enemyInit = rollInitiative(enemy.skills.agility ?? 50, enemy.realm, rng);
  const order: ('player' | 'enemy')[] = playerInit.total >= enemyInit.total ? ['player', 'enemy'] : ['enemy', 'player'];
  return {
    enemy,
    round: 1,
    order,
    active: order[0],
    log: [],
    environment: ['乱石堆', '枯木'],
    playerStatuses: [],
    playerGuardBoost: false,
  };
}

/** 重新导出 LAYERS 供展示 */
export { LAYERS };
