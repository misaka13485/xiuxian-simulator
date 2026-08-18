/**
 * 世界地理数据 —— 九州五大域、核心地点、境界→活动范围档。
 * 对应《世界观设定 v1.3》§5。
 */

import type { Realm } from '../shared/types';

export type LocationKind = '坊市' | '秘境' | '洞府' | '禁地' | '凡城' | '宗门';

export interface Location {
  name: string;
  kind: LocationKind;
  desc: string;
}

export interface Region {
  id: string;
  name: string;
  desc: string;
  locations: Location[];
}

/** 九州五大域（核心层） */
export const REGIONS: Region[] = [
  {
    id: 'zhongzhou',
    name: '中州',
    desc: '人族核心，灵气最盛。仙门林立，坊市繁盛。',
    locations: [
      { name: '太虚剑宗', kind: '宗门', desc: '剑修圣地，战力最强' },
      { name: '天符宗', kind: '宗门', desc: '符箓圣地' },
      { name: '天枢城', kind: '坊市', desc: '九州最大坊市' },
      { name: '太虚秘境', kind: '秘境', desc: '上古剑仙遗迹' },
      { name: '天枢地宫', kind: '禁地', desc: '天枢城地下上古坊市遗迹' },
    ],
  },
  {
    id: 'donghuang',
    name: '东荒',
    desc: '蛮荒之地，妖族聚集。万兽出没，灵木参天。',
    locations: [
      { name: '万兽山', kind: '禁地', desc: '妖皇巢穴所在' },
      { name: '灵兽森林', kind: '秘境', desc: '灵兽栖息之地' },
      { name: '雷泽', kind: '禁地', desc: '万年雷暴，炼体圣地' },
    ],
  },
  {
    id: 'nanjiang',
    name: '南疆',
    desc: '瘴气毒物遍布，灵药遍地。丹道昌盛。',
    locations: [
      { name: '百草丹宗', kind: '宗门', desc: '丹药圣地' },
      { name: '南疆坊市', kind: '坊市', desc: '灵药交易集市' },
      { name: '南疆瘴海', kind: '禁地', desc: '毒瘴万里，上古药园沉没处' },
    ],
  },
  {
    id: 'xiyu',
    name: '西域',
    desc: '荒漠戈壁，魔道盘踞。杀伐之地。',
    locations: [
      { name: '血魔宗', kind: '宗门', desc: '血道魔修祖庭' },
      { name: '阴魂宗', kind: '宗门', desc: '鬼修魂道' },
      { name: '魔渊禁地', kind: '禁地', desc: '魔气喷涌之地' },
    ],
  },
  {
    id: 'beimo',
    name: '北漠',
    desc: '苦寒之地，风雪千里。炼器与阵法在此传承。',
    locations: [
      { name: '万阵宗', kind: '宗门', desc: '阵法圣地' },
      { name: '神兵宗', kind: '宗门', desc: '炼器圣地' },
      { name: '冰原', kind: '禁地', desc: '万古寒冰覆盖' },
    ],
  },
];

/** 境界 → 活动范围档（AI 叙事硬约束 + 地图可视化依据） */
export const ACTIVITY_RANGE: Record<Realm, string> = {
  练气: '出身地周边',
  筑基: '一域之内',
  金丹: '跨域游历',
  元婴: '全域',
  化神: '出海探索',
  炼虚: '蛮荒秘境深处 / 异域',
  合体: '镇一域（一方巨擘，可开宗）',
  大乘: '游历诸天 / 绝地禁区深处',
  渡劫: '天劫当前（闭死关、行踪收敛）',
  飞升: '无界（通关结局）',
};

/** 当前境界可进入的域（本地地图只读展示用） */
export function accessibleRegions(realm: Realm): Region[] {
  const order: Realm[] = ['练气', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫', '飞升'];
  const idx = order.indexOf(realm);
  if (idx <= 0) return [REGIONS[0]]; // 练气：出身地周边（中州）
  if (idx === 1) return [REGIONS[0]]; // 筑基：一域之内
  return REGIONS; // 金丹+：跨域
}
