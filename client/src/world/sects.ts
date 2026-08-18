/**
 * 宗门数据 —— 正道五宗与魔道三派。
 * 对应《世界观设定 v1.3》§3。
 */

export interface Sect {
  name: string;
  /** 正道 / 魔道 / 其他 */
  alignment: '正道' | '魔道' | '其他';
  /** 主修方向 */
  focus: string;
  desc: string;
  region: string;
}

export const SECTS: Sect[] = [
  { name: '太虚剑宗', alignment: '正道', focus: '剑法 / 御剑术', desc: '剑修圣地，战力最强', region: '中州' },
  { name: '百草丹宗', alignment: '正道', focus: '炼丹', desc: '丹药圣地', region: '南疆' },
  { name: '天符宗', alignment: '正道', focus: '制符', desc: '符箓圣地', region: '中州' },
  { name: '万阵宗', alignment: '正道', focus: '阵法', desc: '阵法圣地', region: '北漠' },
  { name: '神兵宗', alignment: '正道', focus: '炼器', desc: '炼器圣地', region: '北漠' },
  { name: '血魔宗', alignment: '魔道', focus: '血道', desc: '血道魔修，功法诡谲嗜血', region: '西域' },
  { name: '阴魂宗', alignment: '魔道', focus: '鬼修 / 魂道', desc: '鬼修魂道', region: '西域' },
  { name: '天邪教', alignment: '魔道', focus: '邪修', desc: '邪修总盟', region: '西域' },
];

/** 宗门晋升线（阶段二叙事素材） */
export const SECT_RANKS = ['外门', '内门', '真传', '长老', '宗主'] as const;
