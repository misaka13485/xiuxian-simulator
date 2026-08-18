/**
 * 灵根种类数据 —— 五行与变异灵根，决定功法适性。
 * 对应《世界观设定 v1.3》§4 与《数值设定 v1.2》§4.4。
 */

import type { SpiritRootType } from '../shared/types';

export interface SpiritRootInfo {
  type: SpiritRootType;
  /** 是否变异灵根 */
  mutated: boolean;
  /** 五行适性描述 */
  desc: string;
  /** 生克 */
  counters: string;
  counteredBy: string;
}

export const SPIRIT_ROOT_INFO: Record<SpiritRootType, SpiritRootInfo> = {
  金: { type: '金', mutated: false, desc: '锐利刚猛，主杀伐', counters: '木', counteredBy: '火' },
  木: { type: '木', mutated: false, desc: '生机勃勃，主疗愈', counters: '土', counteredBy: '金' },
  水: { type: '水', mutated: false, desc: '柔韧绵长，主变化', counters: '火', counteredBy: '土' },
  火: { type: '火', mutated: false, desc: '炽烈暴烈，主焚毁', counters: '金', counteredBy: '水' },
  土: { type: '土', mutated: false, desc: '厚重稳固，主防御', counters: '水', counteredBy: '木' },
  雷: { type: '雷', mutated: true, desc: '天雷轰鸣，主罚与速', counters: '土', counteredBy: '风' },
  冰: { type: '冰', mutated: true, desc: '严寒彻骨，主封禁', counters: '水', counteredBy: '火' },
  风: { type: '风', mutated: true, desc: '迅捷灵动，主遁行', counters: '雷', counteredBy: '土' },
};

/** 灵根种类列表（五行在前，变异在后） */
export const SPIRIT_ROOT_LIST: SpiritRootType[] = ['金', '木', '水', '火', '土', '雷', '冰', '风'];
