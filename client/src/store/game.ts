/**
 * 游戏主 store —— 连接引擎与本地 GM，维护运行时状态并推进回合。
 *
 * 分层边界：引擎只算数，GM 只填叙事，store 负责：
 * 1. 组装 GMContext（character / story / game 快照）；
 * 2. 调用 GMProvider.open / turn / onCombatEnd；
 * 3. 应用 GMResponse（apply 角色、推进时间、合并 gamePatch / phase / combat）；
 * 4. 把玩家意图与 GM 叙事追加进 story.history。
 */

import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { LocalGM } from '@/gm/localGM';
import type { GMChoice, GMContext, GMIntent, GMProvider, GMResponse } from '@/gm/types';
import {
  buildCharacter,
  rollCarAttributes,
  rollPhysique,
  rollSpiritRootType,
  spiritRootValue,
} from '@/engine';
import { getOrigin } from '@/world/origins';
import { advanceTime, formatTime } from '@/shared/time';
import { SKILL_NAMES } from '@/shared/constants';
import type {
  Attributes,
  CharacterState,
  DiceLogEntry,
  GameRuntimeState,
  Physique,
  SpiritRootQuality,
  SpiritRootType,
  StoryEntry,
  StoryState,
} from '@/shared/types';

/** 车卡参数（UI 收集后传入 newGame） */
export interface NewGameParams {
  name: string;
  gender: '男' | '女';
  age: number;
  origin: number;
  spiritRootType: SpiritRootType;
  spiritRootQuality: SpiritRootQuality;
  attributes: Omit<Attributes, 'spiritRoot'>;
  physique: Physique;
}

/** 灵根品质随机（下品偏多、极品稀有） */
export function rollQuality(): SpiritRootQuality {
  const r = Math.random();
  if (r < 0.45) return '下品';
  if (r < 0.8) return '中品';
  if (r < 0.95) return '上品';
  return '极品';
}

/** 随机车卡（姓名性别由 UI 提供） */
export function rollDraft(name: string, gender: '男' | '女', origin: number): NewGameParams {
  return {
    name,
    gender,
    age: 16,
    origin,
    spiritRootType: rollSpiritRootType(),
    spiritRootQuality: rollQuality(),
    attributes: rollCarAttributes(),
    physique: rollPhysique(),
  };
}

/** 把玩家意图转成一句行动描述（写入历史） */
function intentText(intent: GMIntent): string {
  switch (intent.type) {
    case 'explore':
      return '外出探索历练';
    case 'combat':
      return '主动寻战';
    case 'cultivate':
      return '打坐修炼';
    case 'breakthrough':
      return '尝试突破';
    case 'market':
      return '前往坊市';
    case 'rest':
      return '休整恢复';
    case 'talk':
      return '找人闲谈';
    case 'status':
      return '审视自身状态';
    case 'map':
      return '查看地图';
    case 'settle':
      return '觅地闭关';
    case 'flee':
      return '试图逃离战斗';
    case 'combatMove':
      return `施展「${SKILL_NAMES[intent.move]}」`;
    case 'custom':
      return intent.text;
  }
}

export const useGameStore = defineStore('game', () => {
  const gm: GMProvider = new LocalGM();

  const character = ref<CharacterState | null>(null);
  const story = ref<StoryState | null>(null);
  const game = ref<GameRuntimeState | null>(null);

  const choices = ref<GMChoice[]>([]);
  const lastDice = ref<DiceLogEntry[]>([]);
  const lastDeltas = ref<string[]>([]);
  const busy = ref(false);

  const started = computed(() => !!character.value && !!story.value && !!game.value);
  const timeText = computed(() => (story.value ? formatTime(story.value.time) : ''));
  const inCombat = computed(() => game.value?.phase === 'combat');
  const history = computed<StoryEntry[]>(() => story.value?.history ?? []);

  function current(): GMContext {
    return {
      character: character.value as CharacterState,
      story: story.value as StoryState,
      game: game.value as GameRuntimeState,
    };
  }

  /** 应用一次 GM 响应：角色 / 时间 / 运行时状态 / 历史 / 选项 */
  function applyResponse(res: GMResponse): void {
    const s = story.value;
    const g = game.value;
    if (!character.value || !s || !g) return;

    character.value = res.apply(character.value);
    if (res.timeAdvance) s.time = advanceTime(s.time, res.timeAdvance);
    if (res.phase) g.phase = res.phase;
    if (res.combat !== undefined) g.combat = res.combat;
    if (res.gamePatch) Object.assign(g, res.gamePatch);

    const turn = s.turn + 1;
    s.turn = turn;
    for (const content of res.narrations) {
      s.history.push({ role: 'gm', content, dice: res.dice, deltas: res.deltas, turn });
    }

    choices.value = res.choices;
    lastDice.value = res.dice;
    lastDeltas.value = res.deltas;
  }

  /** 新建角色并进入开局场景 */
  function newGame(params: NewGameParams): void {
    const origin = getOrigin(params.origin);
    const attributes: Attributes = {
      ...params.attributes,
      spiritRoot: spiritRootValue(params.spiritRootQuality),
    };

    const c = buildCharacter({
      name: params.name,
      gender: params.gender,
      age: params.age,
      attributes,
      spiritRootType: params.spiritRootType,
      spiritRootQuality: params.spiritRootQuality,
      physique: params.physique,
      traits: [
        {
          id: `origin-${origin.id}`,
          name: origin.trait.name,
          desc: origin.trait.desc,
          kind: 'positive',
          effect: origin.trait.effect,
          skillGainBonus: origin.trait.skillGainBonus,
          lingshiBonus: origin.trait.lingshiBonus,
        },
      ],
      origin: params.origin,
      lingshi: origin.lingshi,
      romancePrefs: { gender: params.gender, orientation: '不限', stance: '不限' },
    });

    const s: StoryState = {
      history: [],
      summary: '',
      scene: origin.opening,
      region: '青云镇',
      turn: 0,
      time: { year: 1, month: 1, day: 1, period: 0 },
      flags: {},
    };
    const g: GameRuntimeState = { phase: 'story', eventCooldown: 0, tutorialStep: 0 };

    character.value = c;
    story.value = s;
    game.value = g;

    applyResponse(gm.open(current()));
  }

  /** 处理一次玩家意图（战斗中仅接受 combatMove / flee） */
  function act(intent: GMIntent): void {
    if (!started.value || busy.value) return;
    busy.value = true;
    try {
      const s = story.value as StoryState;
      const turn = s.turn + 1;
      s.history.push({ role: 'player', content: intentText(intent), turn });
      s.turn = turn;
      applyResponse(gm.turn(current(), intent));
    } finally {
      busy.value = false;
    }
  }

  /** 战斗结束（认输 / 外部结束） */
  function combatEnd(victory: boolean): void {
    if (!started.value) return;
    applyResponse(gm.onCombatEnd(current(), victory));
  }

  /** 重置（返回开局） */
  function reset(): void {
    character.value = null;
    story.value = null;
    game.value = null;
    choices.value = [];
    lastDice.value = [];
    lastDeltas.value = [];
    busy.value = false;
  }

  return {
    // 状态
    character,
    story,
    game,
    choices,
    lastDice,
    lastDeltas,
    busy,
    // 派生
    started,
    timeText,
    inCombat,
    history,
    // 动作
    newGame,
    act,
    combatEnd,
    reset,
  };
});
