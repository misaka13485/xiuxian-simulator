/**
 * 角色引擎 —— 衍生数值计算与车卡生成。
 *
 * 对应《基本规则 v1.3》§1–2 与《数值设定 v1.2》§1。
 * 衍生数值：气血 = 境界气血档 + 根骨；法力 = 境界法力档 + 灵根 × 3；
 * 战力 = 境界基准 + 五维均值 + 技能均值 + 装备加成（仅同境界比较）。
 */

import {
  ATTRIBUTE_MAX,
  ATTRIBUTE_NAMES,
  CAR_ATTRIBUTE_ROLL,
  DAMAGE,
  PHYSIQUE_WEIGHTS,
  REALM_TABLE,
  SKILL_MAX,
  SPIRIT_ROOT_QUALITIES,
} from '../shared/constants';
import type {
  Attributes,
  CharacterState,
  Equipment,
  Physique,
  RealmState,
  Skills,
  SpiritRootQuality,
  SpiritRootType,
} from '../shared/types';
import { d, pick, type Rng } from './rng';

/** 衍生数值 */
export interface DerivedStats {
  /** 气血上限 = 境界气血档 + 根骨 */
  maxHp: number;
  /** 法力上限 = 境界法力档 + 灵根 × 3 */
  maxMp: number;
  /** 攻击基准（境界锚点，伤害公式的底数） */
  attack: number;
  /** 防御基准 */
  defense: number;
  /** 基础减伤%（0–0.4，护体 + 装备） */
  damageReduction: number;
  /** 战力（同境界内比较） */
  combatPower: number;
}

/** 属性修正：(属性 − 50) ÷ 2 向下取整，最低 +0（用于伤害加值/先攻/非战斗检定） */
export function attributeModifier(attr: number): number {
  return Math.max(0, Math.floor((attr - 50) / 2));
}

/** 计算角色衍生数值 */
export function computeDerived(
  attrs: Attributes,
  realm: RealmState,
  skills: Skills,
  equipment: Equipment = {},
): DerivedStats {
  const base = REALM_TABLE[realm.stage];
  const maxHp = base.hp + attrs.constitution;
  const maxMp = base.mp + attrs.spiritRoot * 3;

  // 基础减伤：护体技能 ÷10（上限 10%）+ 装备防御 ÷ 防御基准 ×10%，总上限 40%
  const guardReduction = Math.min(skills.guard / DAMAGE.guardSkillDivisor, DAMAGE.guardCap);
  let equipDefense = 0;
  for (const item of Object.values(equipment)) {
    if (item) equipDefense += item.realm ? REALM_TABLE[item.realm].defense : 0;
  }
  const equipReduction = base.defense > 0 ? (equipDefense / base.defense) * DAMAGE.equipmentDefenseFactor : 0;
  const damageReduction = Math.min(guardReduction + equipReduction, DAMAGE.damageReductionCap);

  // 战力 = 境界基准 + 五维均值 + 技能均值 + 装备加成
  const attrMean = Object.values(attrs).reduce((s, v) => s + v, 0) / 5;
  const skillMean = Object.values(skills).reduce((s, v) => s + v, 0) / 6;
  const equipAttack = Object.values(equipment).reduce((s, it) => (it && it.realm ? s + REALM_TABLE[it.realm].attack : s), 0);
  const combatPower = base.attack + attrMean + skillMean + equipAttack;

  return { maxHp, maxMp, attack: base.attack, defense: base.defense, damageReduction, combatPower };
}

/** 初始技能 = min(对应主属性, 99)。见《基本规则》§1。 */
export function initialSkills(attrs: Attributes): Skills {
  return {
    sword: Math.min(attrs.constitution, SKILL_MAX),
    fist: Math.min(attrs.constitution, SKILL_MAX),
    spell: Math.min(attrs.comprehension, SKILL_MAX),
    flying: Math.min(attrs.spiritRoot, SKILL_MAX),
    agility: Math.min(attrs.constitution, SKILL_MAX),
    guard: Math.min(attrs.constitution, SKILL_MAX),
  };
}

/** 车卡：掷 4 项属性（悟性/根骨/神识/气运），各 (2d6+6)×5 → 40–90。灵根另由品质映射。 */
export function rollCarAttributes(rng: Rng = Math.random): Omit<Attributes, 'spiritRoot'> {
  const roll = () =>
    Math.min(ATTRIBUTE_MAX, (d(CAR_ATTRIBUTE_ROLL.count, rng) + d(CAR_ATTRIBUTE_ROLL.count, rng) + CAR_ATTRIBUTE_ROLL.add) * CAR_ATTRIBUTE_ROLL.multiply);
  return {
    comprehension: roll(),
    constitution: roll(),
    perception: roll(),
    fortune: roll(),
  };
}

/** 灵根品质 → 灵根属性值（下品 30 / 中品 50 / 上品 70 / 极品 90） */
export function spiritRootValue(quality: SpiritRootQuality): number {
  return SPIRIT_ROOT_QUALITIES[quality].value;
}

/** 体质掷骰：无 60% / 四体质各 10% */
export function rollPhysique(rng: Rng = Math.random): Physique {
  const entries = Object.entries(PHYSIQUE_WEIGHTS) as [Physique, number][];
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = rng() * total;
  for (const [physique, w] of entries) {
    r -= w;
    if (r < 0) return physique;
  }
  return '无';
}

/** 随机选择灵根种类（五行 + 变异） */
export function rollSpiritRootType(rng: Rng = Math.random): SpiritRootType {
  return pick(['金', '木', '水', '火', '土', '雷', '冰', '风'] as const, rng);
}

/** 组装完整角色初始状态（车卡确认后调用） */
export interface BuildCharacterParams {
  name: string;
  gender: '男' | '女';
  age: number;
  attributes: Attributes;
  realm?: RealmState;
  skills?: Skills;
  spiritRootType: SpiritRootType;
  spiritRootQuality: SpiritRootQuality;
  physique: Physique;
  traits: CharacterState['traits'];
  origin: number;
  lingshi: number;
  romancePrefs: CharacterState['romancePrefs'];
  goals?: CharacterState['goals'];
}

export function buildCharacter(params: BuildCharacterParams): CharacterState {
  const realm: RealmState = params.realm ?? { stage: '练气', layer: '初期' };
  const skills = params.skills ?? initialSkills(params.attributes);
  const derived = computeDerived(params.attributes, realm, skills);

  return {
    name: params.name,
    gender: params.gender,
    age: params.age,
    attributes: params.attributes,
    realm,
    skills,
    hp: derived.maxHp,
    mp: derived.maxMp,
    lifespan: REALM_TABLE[realm.stage].lifespan,
    cultivation: 0,
    mind: 70,
    luckPoints: 0,
    spiritRootType: params.spiritRootType,
    spiritRootQuality: params.spiritRootQuality,
    physique: params.physique,
    traits: params.traits,
    origin: params.origin,
    inventory: [],
    equipment: {},
    lingshi: params.lingshi,
    relations: [],
    romancePrefs: params.romancePrefs,
    goals: params.goals ?? [],
    achievements: [],
    skillCultivateDays: {},
    luckPointDayCount: 0,
  };
}

/** 五维属性中文摘要（供 UI 展示） */
export function attributesSummary(attrs: Attributes): string {
  return (Object.keys(ATTRIBUTE_NAMES) as (keyof typeof ATTRIBUTE_NAMES)[])
    .map((k) => `${ATTRIBUTE_NAMES[k]} ${attrs[k]}`)
    .join('｜');
}
