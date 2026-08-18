/**
 * 数值常量表 —— 规则引擎的单一数据源。
 *
 * 本文件是《数值设定 v1.2》的代码化落地，所有调优参数集中于此，
 * 便于平衡性调整，避免魔法数字散落各处。
 *
 * 对应文档章节：
 * - §3 境界体系（基准表 / 修为门槛 / 突破成功率）
 * - §4 五维属性与衍生数值
 * - §5 战斗系统（招式系数 / 状态效果 / 境界压制 / 敌人模板）
 * - §6 成长系统（修为 / 突破 / 属性成长 / 心境 / 心魔 / 渡劫 / 转世）
 * - §7 探索与奇遇（奇遇触发表 / 掉落表 / 修为奖励档）
 * - §8 副职业与物品（品质 / 制作 / 倍率）
 * - §9 出身（五档出身 / 灵石消费）
 * - §14 调优参数总表
 */

import type {
  AttributeKey,
  Layer,
  Quality,
  Realm,
  RealmState,
  SkillKey,
  SpiritRootQuality,
  SpiritRootType,
} from './types';

/* ============================================================================
 * §3 境界体系
 * ========================================================================== */

/** 可修炼的大境（飞升为通关态，不参与常规战斗） */
export const REALMS: Realm[] = [
  '练气',
  '筑基',
  '金丹',
  '元婴',
  '化神',
  '炼虚',
  '合体',
  '大乘',
  '渡劫',
  '飞升',
];

/** 小层级 */
export const LAYERS: Layer[] = ['初期', '中期', '后期'];

/** 单境境界基准：攻击基准 / 气血档 / 法力档 / 防御基准 / 灵石掉落区间 / 寿元 */
export interface RealmBase {
  attack: number;
  hp: number;
  mp: number;
  defense: number;
  lingshi: [number, number];
  lifespan: number;
}

/**
 * 境界基准表（《数值设定》§3.1）。
 * 气血档 = 攻 × 4；法力档 = 攻 × 3；防御基准 = 攻 × 0.6。
 */
export const REALM_TABLE: Record<Realm, RealmBase> = {
  练气: { attack: 10, hp: 40, mp: 30, defense: 6, lingshi: [5, 20], lifespan: 100 },
  筑基: { attack: 30, hp: 120, mp: 90, defense: 18, lingshi: [30, 100], lifespan: 200 },
  金丹: { attack: 80, hp: 320, mp: 240, defense: 48, lingshi: [200, 600], lifespan: 500 },
  元婴: { attack: 200, hp: 800, mp: 600, defense: 120, lingshi: [1500, 4000], lifespan: 1000 },
  化神: { attack: 500, hp: 2000, mp: 1500, defense: 300, lingshi: [10000, 30000], lifespan: 2000 },
  炼虚: { attack: 1200, hp: 4800, mp: 3600, defense: 720, lingshi: [80000, 200000], lifespan: 5000 },
  合体: { attack: 3000, hp: 12000, mp: 9000, defense: 1800, lingshi: [500000, 1200000], lifespan: 10000 },
  大乘: { attack: 8000, hp: 32000, mp: 24000, defense: 4800, lingshi: [3000000, 8000000], lifespan: 20000 },
  渡劫: { attack: 20000, hp: 80000, mp: 60000, defense: 12000, lingshi: [20000000, 50000000], lifespan: 50000 },
  飞升: { attack: 0, hp: 0, mp: 0, defense: 0, lingshi: [0, 0], lifespan: Number.POSITIVE_INFINITY },
};

/** 境界序（用于境界阶数、先攻、功德等），练气=1 … 渡劫=9 */
export function realmIndex(realm: Realm): number {
  return REALMS.indexOf(realm);
}

/**
 * 小层级序：练气初=1、练气中=2、练气后=3、筑基初=4 … 渡劫后=27。
 * 用于境界压制与先攻加成。
 */
export function layerIndex(state: RealmState): number {
  return realmIndex(state.stage) * 3 + LAYERS.indexOf(state.layer) + 1;
}

/** 修为门槛（初/中/后），《数值设定》§3.2 */
export const CULTIVATION_THRESHOLDS: Record<Realm, [number, number, number]> = {
  练气: [100, 150, 200],
  筑基: [500, 700, 1000],
  金丹: [2000, 2800, 4000],
  元婴: [8000, 11000, 16000],
  化神: [30000, 42000, 60000],
  炼虚: [100000, 140000, 200000],
  合体: [400000, 560000, 800000],
  大乘: [1500000, 2100000, 3000000],
  渡劫: [5000000, 7000000, 10000000],
  飞升: [0, 0, 0],
};

/** 当前小层突破到下一层所需修为（满值即 100%） */
export function layerCultivationTarget(state: RealmState): number {
  return CULTIVATION_THRESHOLDS[state.stage][LAYERS.indexOf(state.layer)];
}

/** 突破基础成功率（%），《数值设定》§6.2：练气 50% 起每境 −5% */
export const BREAKTHROUGH_BASE_RATE: Record<Realm, number> = {
  练气: 50,
  筑基: 45,
  金丹: 40,
  元婴: 35,
  化神: 30,
  炼虚: 25,
  合体: 20,
  大乘: 15,
  渡劫: 10,
  飞升: 0,
};

/* ============================================================================
 * §4 五维属性
 * ========================================================================== */

/** 五维属性键（顺序即 UI 展示顺序） */
export const ATTRIBUTE_KEYS: AttributeKey[] = [
  'spiritRoot',
  'comprehension',
  'constitution',
  'perception',
  'fortune',
];

/** 五维属性中文名 */
export const ATTRIBUTE_NAMES: Record<AttributeKey, string> = {
  spiritRoot: '灵根',
  comprehension: '悟性',
  constitution: '根骨',
  perception: '神识',
  fortune: '气运',
};

/** 五维属性数值上下限 */
export const ATTRIBUTE_MIN = 1;
export const ATTRIBUTE_MAX = 100;

/**
 * 车卡属性掷骰：4 项属性（悟性/根骨/神识/气运）各以 (2d6+6)×5 掷出（40–90）。
 * 灵根不掷骰，由品质映射（§4.4）。见《基本规则 v1.3》§2。
 */
export const CAR_ATTRIBUTE_ROLL = { count: 2, sides: 6, add: 6, multiply: 5 };

/** 车卡点数池：首世 100 点，转世 = 100 + 功德（同池共用） */
export const CAR_POINT_POOL = 100;

/** 灵根品质点数（负数 = 返还点数）：下品返 5 / 中品 5 / 上品 10 / 极品 20 */
export const SPIRIT_ROOT_QUALITY_POINTS: Record<SpiritRootQuality, number> = {
  下品: -5,
  中品: 5,
  上品: 10,
  极品: 20,
};

/** 车卡负面词条双上限：≤3 条 且 返还合计 ≤20 点 */
export const CAR_NEGATIVE_TRAIT = { maxCount: 3, maxRefund: 20 };

/** 体质概率：无 60% / 四体质各 10% */
export const PHYSIQUE_WEIGHTS: Record<string, number> = {
  无: 60,
  先天道体: 10,
  炉鼎体质: 10,
  纯阴之体: 10,
  剑骨天成: 10,
};

/** 非战斗检定（无技能行动）：成功率 = 相关属性 − 20 + 情境修正 */
export const NON_COMBAT_CHECK = {
  baseOffset: -20,
  situation: { 常规: 20, 有利: 30, 不利: 0 },
} as const;

/** 突破时「溢修率」计算：当前修为 / 门槛 */
export function overflowRate(cultivation: number, target: number): number {
  if (target <= 0) return 1;
  return Math.min(1, cultivation / target);
}

/* ============================================================================
 * §4.4 灵根
 * ========================================================================== */

/** 灵根种类（五行 + 变异），用于功法适性/五行生克 */
export const SPIRIT_ROOT_TYPES: SpiritRootType[] = ['金', '木', '水', '火', '土', '雷', '冰', '风'];

/** 灵根品质与对应数值档位（品质影响修炼速度与功法威力） */
export const SPIRIT_ROOT_QUALITIES: Record<SpiritRootQuality, { value: number; desc: string }> = {
  下品: { value: 30, desc: '资质平平，然勤能补拙' },
  中品: { value: 50, desc: '中人之姿，可堪造就' },
  上品: { value: 70, desc: '上佳根骨，宗门争抢' },
  极品: { value: 90, desc: '百年一遇，天骄之资' },
};

/** 五行生克（金克木、木克土、土克水、水克火、火克金） */
export const FIVE_ELEMENT_COUNTER: Record<string, string> = {
  金: '木',
  木: '土',
  土: '水',
  水: '火',
  火: '金',
};

/* ============================================================================
 * §5 战斗系统
 * ========================================================================== */

/** 技能中文名与驱动属性 */
export const SKILL_KEYS: SkillKey[] = ['sword', 'fist', 'spell', 'flying', 'agility', 'guard'];

export const SKILL_NAMES: Record<SkillKey, string> = {
  sword: '剑法',
  fist: '拳掌',
  spell: '法术',
  flying: '御剑术',
  agility: '身法',
  guard: '护体',
};

/**
 * 技能对应主属性（用于初始技能值 = min(主属性, 99)）。
 * 见《基本规则 v1.3》§1：御剑术=灵根、法术=悟性、剑法/拳掌/身法/护体=根骨。
 */
export const SKILL_ATTRIBUTE: Record<SkillKey, AttributeKey> = {
  sword: 'constitution',
  fist: 'constitution',
  spell: 'comprehension',
  flying: 'spiritRoot',
  agility: 'constitution',
  guard: 'constitution',
};

/** 技能上限 */
export const SKILL_MAX = 99;

/**
 * 招式系数（《数值设定》§5.3）。
 * - cost：发动消耗（法力值，按攻击基准的倍数）
 * - accuracy：命中修正
 * - 特殊效果由引擎按招式键结算
 */
export interface MoveSpec {
  name: string;
  coefficient: number;
  attribute: AttributeKey;
  mpCost: number;
  accuracy: number;
  note: string;
}

export const MOVES: Record<SkillKey, MoveSpec> = {
  sword: { name: '剑法', coefficient: 1.0, attribute: 'constitution', mpCost: 0, accuracy: 0, note: '稳定普攻' },
  fist: { name: '拳掌', coefficient: 0.85, attribute: 'constitution', mpCost: 0, accuracy: 5, note: '命中 +5' },
  spell: { name: '法术', coefficient: 1.15, attribute: 'comprehension', mpCost: 1.0, accuracy: 0, note: '耗法力 = 攻 ×1.0' },
  flying: { name: '御剑术', coefficient: 1.1, attribute: 'spiritRoot', mpCost: 0.5, accuracy: 0, note: '耗法力 = 攻 ×0.5' },
  agility: { name: '身法', coefficient: 0, attribute: 'constitution', mpCost: 0, accuracy: 0, note: '闪避，敌方命中 −20，可脱离' },
  guard: { name: '护体', coefficient: 0, attribute: 'constitution', mpCost: 0, accuracy: 0, note: '当回合减伤翻倍，回气（法力+攻×0.2）' },
};

/** 伤害公式相关（《数值设定》§5.4） */
export const DAMAGE = {
  /** 属性修正 = (属性 − 50) ÷ 2 向下取整，最低 +0 */
  attributeOffset: (attr: number) => Math.max(0, Math.floor((attr - 50) / 2)),
  /** 装备攻击折算系数 */
  equipmentAttackFactor: 0.3,
  /** 伤害骰波动 = 2d6 ÷ 7 */
  diceCount: 2,
  diceSides: 6,
  diceDivisor: 7,
  /** 减伤：护体技能 ÷ 10（上限 10%） */
  guardSkillDivisor: 10,
  guardCap: 0.1,
  /** 装备防御 ÷ 防御基准 × 10% */
  equipmentDefenseFactor: 0.1,
  /** 总减伤上限 */
  damageReductionCap: 0.4,
};

/** 状态效果（《数值设定》§5.7） */
export interface StatusSpec {
  name: string;
  /** 触发条件（骰值 ≥ 该值，或固定触发） */
  triggerNote: string;
  duration: number;
}

export const STATUS_EFFECTS = {
  poison: { name: '中毒', duration: 3, note: '每回合损失攻 ×0.2，检定 11+' },
  burn: { name: '灼烧', duration: 2, note: '每回合损失攻 ×0.3，火属性 11+' },
  frozen: { name: '冰冻', duration: 2, note: '闪避 −10、先攻 −20，冰属性 11+' },
  stun: { name: '眩晕', duration: 1, note: '跳过下回合，雷属性/头目 16+' },
  breakDefense: { name: '破防', duration: 2, note: '减伤减半，重击 11+' },
} as const;

/** 境界压制（《数值设定》§5.6） */
export const REALM_SUPPRESSION = {
  /** 伤害 × (1 + 0.25 × 层级差)，封顶 ×4，地板 ×0.25 */
  perLayer: 0.25,
  max: 4,
  min: 0.25,
};

/** 敌人模板（《数值设定》§5.8） */
export const ENEMY_TEMPLATE = {
  /** 敌气血 = (气血档 + 50) × 波动 */
  hpBaseAdd: 50,
  hpVariance: [0.8, 1.5],
  attackVariance: [0.8, 1.2],
  defenseVariance: [0.8, 1.2],
  bossHpVariance: [1.3, 1.6],
  bossStatVariance: [1.1, 1.3],
  /** 先攻 = D100 + 身法修正 + 境界阶数 ×2 */
  initiativeLayerFactor: 2,
};

/** 战斗掉落表（《数值设定》§7.3，D100 区间） */
export const DROP_TABLE = [
  { min: 1, max: 40, kind: '无', note: '一无所获' },
  { min: 41, max: 75, kind: '小额', note: '少量灵石' },
  { min: 76, max: 92, kind: '中额', note: '中等灵石/材料' },
  { min: 93, max: 98, kind: '大额', note: '大额灵石/法宝' },
  { min: 99, max: 100, kind: '稀有', note: '稀有掉落' },
] as const;

/* ============================================================================
 * §6 成长系统
 * ========================================================================== */

/** 突破成功率修正（《数值设定》§6.2） */
export const BREAKTHROUGH = {
  /** 溢修率换算成功率：溢修率 × 50% */
  overflowFactor: 0.5,
  /** 增益修正（悟性/丹药/气运合计）上限 */
  bonusCap: 0.2,
  /** 契机加成 */
  opportunityBonus: 0.1,
  /** 心境修正：≥70 +5%，≤30 −10% */
  mindHigh: 70,
  mindHighBonus: 0.05,
  mindLow: 30,
  mindLowPenalty: 0.1,
  /** 成功率软上限 */
  rateCap: 0.95,
  /** 成功率地板 */
  rateFloor: 0.05,
};

/** 突破失败后果表（《数值设定》§6.3，D100） */
export const BREAKTHROUGH_FAILURE_TABLE = [
  { min: 1, max: 20, kind: '心魔反噬', note: '触发心魔战' },
  { min: 21, max: 60, kind: '修为受损', note: '损失 50% 修为（丹药可部分弥补）' },
  { min: 61, max: 90, kind: '惊险渡过', note: '损失 20% 修为，感悟 +10%' },
  { min: 91, max: 100, kind: '塞翁失马', note: '随机属性 +1' },
] as const;

/** 属性成长（《数值设定》§6.5） */
export const ATTRIBUTE_GROWTH = {
  /** 小层突破：全属性 +1 */
  layerGain: 1,
  /** 大境突破：+3 */
  realmGain: 3,
  /** 属性 ≥90：大境只 +1 */
  highThreshold: 90,
  highGain: 1,
  /** 属性 ≥95：大境 +0 */
  capThreshold: 95,
};

/** 心境（《数值设定》§6.7） */
export const MIND = {
  initial: 70,
  max: 100,
  min: 0,
};

/** 心魔战（《数值设定》§6.8） */
export const HEART_DEMON = {
  /** 触发条件：心境 <30 突破 / 失败表 ≤20 / 剧情 */
  triggerMindThreshold: 30,
  /** 心魔悟性 = 玩家悟性 − 10 */
  demonAttributePenalty: 10,
  /** 三回合对抗，胜 2 回合即胜 */
  rounds: 3,
  winRounds: 2,
  /** 胜：心境 +15、随机属性 +1、重试 +10% */
  winMindGain: 15,
  winRetryBonus: 0.1,
  /** 败：随机属性 −2、修为 −20%、心境归 30 */
  loseAttributePenalty: 2,
  loseCultivationLoss: 0.2,
  loseMindReset: 30,
};

/** 渡劫（《基本规则》§5）：连续 D100 检定，次数 = 境界阶数（金丹 3 次、渡劫 9 次），每次失败损失 20% 气血 */
export const TRIBULATION = {
  /** 每次渡劫检定失败的损失（气血百分比） */
  failureHpLoss: 0.2,
  /** 渡劫检定次数 = 目标境界阶数（境界序 + 1） */
  boltCount: (targetRealmIndex: number) => targetRealmIndex + 1,
};

/** 技能成长（《数值设定》§6.6） */
export const SKILL_GROWTH = {
  /** 修炼每 10 日 +1（拜师 7 日） */
  daysPerPoint: 10,
  daysPerPointWithMaster: 7,
  /** 成功/代价检定 10% 概率 +0.5 */
  practiceChance: 0.1,
  practiceGain: 0.5,
  /** 大成功 +1 */
  critGain: 1,
};

/** 功德与转世（《数值设定》§6.10） */
export const MERIT = {
  /** 功德 = 境界阶数 ×5 + 成就 ×3（成就上限 +50） */
  realmFactor: 5,
  achievementFactor: 3,
  achievementCap: 50,
  /** 下一世点数池 = 100 + 功德 */
  basePoints: 100,
};

/* ============================================================================
 * §7 探索与奇遇
 * ========================================================================== */

/** 奇遇触发表（《数值设定》§7.2，D100 + 气运修正） */
export const ENCOUNTER_TABLE = [
  { min: 1, max: 30, kind: '无事', note: '风平浪静' },
  { min: 31, max: 70, kind: '小事件', note: '修为 +1–3%' },
  { min: 71, max: 90, kind: '机缘', note: '修为 +3–8%' },
  { min: 91, max: 97, kind: '奇遇', note: '修为 +8–15%' },
  { min: 98, max: 100, kind: '大机缘', note: '修为 +15–25% + 稀有奖励' },
] as const;

/** 大机缘冷却（次数） */
export const GREAT_OPPORTUNITY_COOLDOWN = 10;

/** 修为奖励幅度档（《数值设定》§7.4） */
export const CULTIVATION_REWARD_TIERS = {
  微: [0.01, 0.03],
  小: [0.03, 0.08],
  中: [0.08, 0.15],
  大: [0.15, 0.25],
  巨: [0.25, 0.5],
} as const;

/** 气运修正 = (气运 − 50) ÷ 4（向下取整） */
export function fortuneModifier(fortune: number): number {
  return Math.floor((fortune - 50) / 4);
}

/* ============================================================================
 * §7.5 打坐与恢复
 * ========================================================================== */

export const MEDITATION = {
  /** 修为 = 灵根 × 0.1 / 时辰（溢出 100% 减半） */
  cultivationPerHour: 0.1,
  /** 气血 = 根骨 × 0.5 / 时辰 */
  hpPerHour: 0.5,
  /** 法力 = 灵根 × 0.3 / 时辰 */
  mpPerHour: 0.3,
  /** 溢出修为减半 */
  overflowHalve: true,
};

/* ============================================================================
 * §8 副职业与物品
 * ========================================================================== */

/** 物品品质倍率（《数值设定》§8.3） */
export const QUALITY_MULTIPLIER: Record<Quality, number> = {
  凡品: 1.0,
  良品: 1.5,
  上品: 2.0,
  极品: 3.0,
  仙品: 5.0,
};

/** 品质名称顺序 */
export const QUALITIES: Quality[] = ['凡品', '良品', '上品', '极品', '仙品'];

/** 制作品质区间（D100） */
export const CRAFT_QUALITY_TABLE = [
  { min: 1, max: 50, quality: '凡品' as Quality },
  { min: 51, max: 75, quality: '良品' as Quality },
  { min: 76, max: 90, quality: '上品' as Quality },
  { min: 91, max: 98, quality: '极品' as Quality },
  { min: 99, max: 100, quality: '仙品' as Quality },
] as const;

/** 副职制作：成功率 = 主属性 + 熟练度（每 10 点 +1%，上限 40%） */
export const CRAFT = {
  proficiencyDivisor: 10,
  proficiencyCap: 0.4,
};

/* ============================================================================
 * §9 出身与消费
 * ========================================================================== */

/** 灵石消费倍率（《数值设定》§9.4） */
export const LINGSHI_CONSUMPTION = {
  丹药: 0.5,
  材料: 0.2,
  凡品装备: 2,
  功法玉简: 5,
  鬼市奇珍: 15,
  上品装备: 30,
};

/* ============================================================================
 * §11 好感度分阶
 * ========================================================================== */

export const AFFINITY_TIERS = [
  { min: 0, max: 19, name: '初识' },
  { min: 20, max: 39, name: '相识' },
  { min: 40, max: 59, name: '知己' },
  { min: 60, max: 79, name: '心动' },
  { min: 80, max: 94, name: '结缘' },
  { min: 95, max: 100, name: '道侣' },
] as const;

/** 好感度分阶名 */
export function affinityTierName(affinity: number): string {
  const a = Math.max(-100, Math.min(100, affinity));
  if (a < 0) return '交恶';
  return AFFINITY_TIERS.find((t) => a >= t.min && a <= t.max)?.name ?? '初识';
}

/* ============================================================================
 * §14 调优参数总表（杂项集中）
 * ========================================================================== */

export const TUNING = {
  /** 报 DC 成功率软上限 / 地板 */
  successCap: 95,
  successFloor: 5,
  /** 大成功 / 大失败阈值（六级结果切法三） */
  critSuccessLine: 5,
  critFailureLine: 96,
  /** 成功代价带宽：成功线 = 成功率 × 0.8 */
  successLineFactor: 0.8,
  /** 失败转机带宽：成功率 +10 */
  luckyFailureBand: 10,
  /** 气运点上限 = 气运 ÷ 10 */
  luckPointDivisor: 10,
  /** 战败续命消耗气运点 */
  reviveLuckPointCost: 2,
  /** 战斗逃跑成功判定基准 */
  fleeBaseRate: 50,
  /** 情缘事件冷却（轮） */
  romanceCooldown: 5,
  /** 情缘浓度 → 事件触发概率修正（light/normal/intense） */
  romanceLevelBonus: { off: 0, light: 0.03, normal: 0.08, intense: 0.15 } as Record<string, number>,
  /** 杀意判定真死线（D100 ≤ 该值则真死） */
  killLine: 40,
  /** 普通战目标回合数 */
  normalCombatRounds: [5, 8] as [number, number],
} as const;

/* ============================================================================
 * 通用工具
 * ========================================================================== */

/** 数值夹取 */
export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/** 百分比值（0–1）夹取到 0–1 */
export function clampRate(v: number): number {
  return clamp(v, 0, 1);
}

/** 区间随机整数 [min, max]（含端点） */
export function randInt(min: number, max: number, rng: () => number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

/** 区间随机实数 */
export function randFloat(min: number, max: number, rng: () => number): number {
  return min + rng() * (max - min);
}
