/**
 * 全局共享类型定义。
 *
 * 设计说明（对应《技术架构 v1.2》§7.3 存档 schema 与独立评审 D3 修正）：
 * - 五维英文语义键统一为 spiritRoot(灵根) / comprehension(悟性) / constitution(根骨)
 *   / perception(神识) / fortune(气运)。旧键名 wuXing（悟性）语义错误，已废弃不用。
 * - 特殊体质字段命名为 `physique`（避免与根骨 `constitution` 混淆）。
 * - 灵根种类字段命名为 `spiritRootType`（旧键 lingGenType 已废弃）。
 */

/** 十大境界（大境） */
export type Realm =
  | '练气'
  | '筑基'
  | '金丹'
  | '元婴'
  | '化神'
  | '炼虚'
  | '合体'
  | '大乘'
  | '渡劫'
  | '飞升';

/** 大境下的小层级 */
export type Layer = '初期' | '中期' | '后期';

/** 五维属性键（D3 修正后的语义键） */
export type AttributeKey =
  | 'spiritRoot' // 灵根：修炼速度、功法适性
  | 'comprehension' // 悟性：领悟、法术、炼丹制符
  | 'constitution' // 根骨：气血上限、肉身强度
  | 'perception' // 神识：感知、施法命中、副职
  | 'fortune'; // 气运：奇遇、掉落、事件判定、气运点上限

/** 五维属性数值表（1–100） */
export type Attributes = Record<AttributeKey, number>;

/** 战斗/修行技能键 */
export type SkillKey = 'sword' | 'fist' | 'spell' | 'flying' | 'agility' | 'guard';

/** 技能数值表（1–99） */
export type Skills = Record<SkillKey, number>;

/** 灵根种类（五行 + 变异） */
export type SpiritRootType = '金' | '木' | '水' | '火' | '土' | '雷' | '冰' | '风';

/** 灵根品质 */
export type SpiritRootQuality = '下品' | '中品' | '上品' | '极品';

/** 特殊体质（概率掷出，不主动暴露） */
export type Physique = '无' | '先天道体' | '炉鼎体质' | '纯阴之体' | '剑骨天成';

/** 物品品质五级 */
export type Quality = '凡品' | '良品' | '上品' | '极品' | '仙品';

/** 境界状态 */
export interface RealmState {
  stage: Realm;
  layer: Layer;
}

/** 词条（正面/负面/体质类，含数值效果声明） */
export interface Trait {
  id: string;
  name: string;
  desc: string;
  /** positive = 正面词条（花点数）；negative = 负面词条（返点数）；physique = 体质词条 */
  kind: 'positive' | 'negative' | 'physique';
  /** 数值效果：属性增减 / 技能修炼加速 / 灵石获取等，由引擎按 effect 键结算 */
  effect?: Partial<Record<AttributeKey, number>>;
  skillGainBonus?: number; // 技能修炼加速（如 0.1 = +10%）
  lingshiBonus?: number; // 灵石获取加成（如 0.2 = +20%）
}

/** 物品类别 */
export type ItemCategory = '丹药' | '符箓' | '法宝' | '武器' | '防具' | '材料' | '功法' | '灵石';

/** 背包物品 */
export interface InventoryItem {
  id: string;
  name: string;
  category: ItemCategory;
  quality: Quality;
  count: number;
  /** 境界基准（物品数值 = 境界基准攻击/防御 × 品质倍率） */
  realm?: Realm;
  /** 附加数值描述 */
  desc?: string;
  /** 丹药效果：如 { healHpPercent: 30 } / { restoreMpPercent: 30 } / { breakthroughBonus: 10 } */
  effect?: Record<string, number>;
}

/** 装备槽位 */
export type EquipSlot = 'weapon' | 'armor' | 'artifact' | 'accessory';

/** 装备 */
export type Equipment = Partial<Record<EquipSlot, InventoryItem>>;

/** 关系类型 */
export type RelationType = '师徒' | '友人' | '亲人' | '仇敌' | '情缘' | '同门';

/** 关系谱系（L1 数据框架） */
export interface Relation {
  npcId: string;
  name: string;
  type: RelationType;
  /** 亲密度（正）或敌意（负） */
  affinity: number;
  note: string;
}

/** 情缘偏好（仅本地存储） */
export interface RomancePrefs {
  gender: '男' | '女';
  /** 喜欢的对象性别 */
  orientation: '男' | '女' | '不限';
  /** 相处模式 */
  stance: '主动' | '被动' | '不限';
}

/** 本世目标 */
export interface Goal {
  id: string;
  desc: string;
  done: boolean;
}

/** 敌人（战斗实体） */
export interface Enemy {
  id: string;
  name: string;
  type: '野兽' | '人型' | '鬼物' | '头目';
  realm: RealmState;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  attack: number; // 攻击基准（已含区间取值与 Boss 换档）
  defense: number; // 防御基准
  skills: { body?: number; agility?: number; guard?: number; spell?: number };
  /** 当前状态效果与剩余回合 */
  statuses: StatusEffect[];
  /** 蓄势/狂暴等特殊标记 */
  flags: { enraged?: boolean; charged?: boolean; domainUsed?: boolean };
}

/** 状态效果 */
export interface StatusEffect {
  id: 'poison' | 'burn' | 'frozen' | 'stun' | 'breakDefense';
  name: string;
  /** 剩余回合数 */
  turns: number;
}

/** 骰子日志条目 */
export interface DiceLogEntry {
  /** 日志序号 */
  seq: number;
  /** 判定/伤害/掉落 等 */
  kind: 'check' | 'damage' | 'drop' | 'event' | 'initiative';
  /** 报 DC 明细文本 */
  detail: string;
  /** 骰值 */
  roll: number;
  /** 结果分级（如有） */
  tier?: CheckTier;
  /** 时间戳 */
  at: number;
}

/** 六级结果 */
export type CheckTier =
  | 'critSuccess'
  | 'success'
  | 'costlySuccess'
  | 'luckyFailure'
  | 'failure'
  | 'critFailure';

/** 游戏时间（年/月/日/时辰） */
export interface GameTime {
  year: number;
  month: number;
  day: number;
  /** 时辰 0–3 = 早/午/晚/夜 */
  period: number;
}

/** 文字流条目 */
export interface StoryEntry {
  /** gm = GM 叙事 / player = 玩家行动 / system = 系统状态变更 */
  role: 'gm' | 'player' | 'system';
  content: string;
  /** 附带的骰子日志（骰子卡片） */
  dice?: DiceLogEntry[];
  /** 状态变更标签（气血/修为/好感 ±） */
  deltas?: string[];
  turn: number;
}

/** 剧情历史（D8 修正：history 保留最近 N 轮原文，超限压缩进 summary） */
export interface StoryState {
  /** 最近 N 轮原文 */
  history: StoryEntry[];
  /** 超限摘要（增长有上限） */
  summary: string;
  /** 当前场景/位置 */
  scene: string;
  /** 当前所在域 */
  region: string;
  turn: number;
  time: GameTime;
  flags: Record<string, boolean>;
}

/** 成就/前世图鉴 */
export interface PastLife {
  achievements: string[];
  /** 前世情缘留痕（转世后情缘清零但留痕） */
  romance: { name: string; note: string }[];
  biography: string;
}

/** 完整存档 */
export interface SaveData {
  schemaVersion: number;
  slot: number;
  updatedAt: number;
  /** 功德（转世结算用） */
  merit: number;
  character: CharacterState;
  story: StoryState;
  pastLife: PastLife;
  diceLog: DiceLogEntry[];
  /** 游戏进行中的临时状态（非持久化核心） */
  game: GameRuntimeState;
}

/** 角色完整状态 */
export interface CharacterState {
  name: string;
  gender: '男' | '女';
  age: number;
  attributes: Attributes;
  realm: RealmState;
  skills: Skills;
  /** 当前气血 */
  hp: number;
  /** 当前法力 */
  mp: number;
  /** 当前寿元（剩余年） */
  lifespan: number;
  /** 当前修为值 */
  cultivation: number;
  /** 心境 0–100 */
  mind: number;
  /** 气运点 */
  luckPoints: number;
  spiritRootType: SpiritRootType;
  spiritRootQuality: SpiritRootQuality;
  physique: Physique;
  traits: Trait[];
  /** 出身索引（0–4，见 world/origins） */
  origin: number;
  inventory: InventoryItem[];
  equipment: Equipment;
  /** 灵石（下品灵石计） */
  lingshi: number;
  relations: Relation[];
  romancePrefs: RomancePrefs;
  goals: Goal[];
  /** 已解锁成就 */
  achievements: string[];
  /** 技能修炼计时（天数累计，用于「修炼每 10 日 +1」） */
  skillCultivateDays: Partial<Record<SkillKey, number>>;
  /** 本日气运点获取计数 */
  luckPointDayCount: number;
}

/** 游戏运行时状态（战斗、探索等非存档核心，但一并持久化以便续玩） */
export interface GameRuntimeState {
  phase: 'story' | 'combat' | 'breakthrough' | 'heartDemon' | 'tribulation';
  combat?: CombatState;
  /** 探索/历练冷却与大机缘冷却计数 */
  eventCooldown: number;
  /** 引导进度 */
  tutorialStep: number;
}

/** 战斗状态 */
export interface CombatState {
  enemy: Enemy;
  round: number;
  /** 先攻序列 */
  order: ('player' | 'enemy')[];
  /** 当前行动方 */
  active: 'player' | 'enemy';
  /** 战斗纪要（叙事流水） */
  log: string[];
  /** 环境互动元素 */
  environment: string[];
  /** 玩家当前状态效果 */
  playerStatuses: StatusEffect[];
  /** 玩家护体/蓄势等当回合增益 */
  playerGuardBoost: boolean;
  /** 是否逃跑成功 */
  fled?: boolean;
}

/** 情缘开关与浓度 */
export type RomanceLevel = 'off' | 'light' | 'normal' | 'intense';

/** UI 偏好（localStorage，不进存档核心） */
export interface UiPrefs {
  romanceLevel: RomanceLevel;
  theme: 'ink' | 'paper';
  /** 打字机速度（字/秒） */
  typeSpeed: number;
  /** 可选 LLM 提供商配置（本地版默认关闭，仅用于增强叙事） */
  llm?: { endpoint: string; apiKey: string; model: string };
}

/** 报 DC 明细（用于骰子卡片展示） */
export interface CheckDetail {
  skillName: string;
  skillValue: number;
  modifiers: { source: string; name: string; value: number }[];
  /** 最终成功率（封顶 95 / 地板 5） */
  rate: number;
  successLine: number;
  roll: number;
  tier: CheckTier;
  /** 完整报 DC 文本 */
  text: string;
}
