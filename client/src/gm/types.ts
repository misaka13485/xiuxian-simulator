/**
 * GM 层类型定义。
 *
 * 本地运行版（无后端）中，「AI-GM」由本地脚本 GM 承担：引擎掷骰、GM 填内容。
 * 通过 GMProvider 接口保持可插拔性，未来可接入真实 LLM 提供商增强叙事。
 *
 * GM 上下文（GMContext）汇总 GM 产出叙事所需的全部状态：
 * - character：角色状态（引擎结算的目标）
 * - story：剧情历史与时间（GM 追加叙事、推进时间）
 * - game：运行时状态（探索冷却、阶段等）
 */

import type {
  CharacterState,
  CombatState,
  DiceLogEntry,
  GameRuntimeState,
  SkillKey,
  StoryState,
} from '../shared/types';

/** 玩家意图（选项或自由输入经分类后得到） */
export type GMIntent =
  | { type: 'explore' } // 探索/历练
  | { type: 'combat' } // 主动寻战
  | { type: 'cultivate' } // 打坐修炼
  | { type: 'breakthrough' } // 尝试突破
  | { type: 'market' } // 坊市
  | { type: 'rest' } // 休整恢复
  | { type: 'talk' } // 闲谈/访友
  | { type: 'status' } // 查看状态
  | { type: 'map' } // 查看地图
  | { type: 'settle' } // 安顿/闭关
  | { type: 'combatMove'; move: SkillKey } // 战斗中出招
  | { type: 'flee' } // 战斗中逃跑
  | { type: 'custom'; text: string }; // 自由输入

/** GM 提供的选项 */
export interface GMChoice {
  id: string;
  label: string;
  intent: GMIntent;
  /** 是否危险/推荐标记（UI 提示用） */
  hint?: 'danger' | 'safe' | 'recommend';
}

/** GM 上下文（一次 GM 调用所需的状态快照） */
export interface GMContext {
  character: CharacterState;
  story: StoryState;
  game: GameRuntimeState;
}

/** GM 回合响应 */
export interface GMResponse {
  /** GM 叙事（可能多段） */
  narrations: string[];
  /** 2–6 个下一步选项 */
  choices: GMChoice[];
  /** 骰子日志（骰子卡片） */
  dice: DiceLogEntry[];
  /** 状态变更标签（气血/修为/好感 ±） */
  deltas: string[];
  /** 角色状态增量（由引擎结算，store 应用） */
  apply: (character: CharacterState) => CharacterState;
  /** 推进的时辰数（4 时辰 = 1 日），store 负责推进 story.time */
  timeAdvance?: number;
  /** 运行时状态增量（探索冷却等），store 合并进 game */
  gamePatch?: Partial<GameRuntimeState>;
  /** 运行阶段切换 */
  phase?: 'story' | 'combat' | 'breakthrough' | 'heartDemon' | 'tribulation';
  /** 战斗状态（进入战斗时提供） */
  combat?: CombatState;
}

/** GM 提供商接口（可插拔） */
export interface GMProvider {
  readonly id: string;
  readonly name: string;
  /** 开局场景 */
  open(ctx: GMContext): GMResponse;
  /** 处理一次玩家意图 */
  turn(ctx: GMContext, intent: GMIntent): GMResponse;
  /** 战斗结束结算叙事 */
  onCombatEnd(ctx: GMContext, victory: boolean): GMResponse;
}
