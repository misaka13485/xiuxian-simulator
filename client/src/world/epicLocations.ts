/**
 * 史诗绝地 —— 写死的 12 处史诗级剧情地点（仅此清单可用作史诗剧情）。
 * 对应《世界观设定 v1.3》§5.3。
 */

export interface EpicLocation {
  name: string;
  region: string;
  desc: string;
}

export const EPIC_LOCATIONS: EpicLocation[] = [
  { name: '太虚秘境', region: '中州', desc: '上古剑仙遗迹，万剑归宗之地' },
  { name: '魔渊禁地', region: '西域', desc: '魔气喷涌，魔修圣地/禁地' },
  { name: '万兽山巅', region: '东荒', desc: '妖皇巢穴，兽潮源头' },
  { name: '冰原极渊', region: '北漠', desc: '万古寒冰，冰灵与古修坐化之地' },
  { name: '南疆瘴海', region: '南疆', desc: '毒瘴万里，上古药园沉没处' },
  { name: '天枢地宫', region: '中州', desc: '天枢城地下，上古坊市遗迹' },
  { name: '血海秘境', region: '西域', desc: '血魔宗祖地，每甲子开启' },
  { name: '剑冢', region: '中州/东荒交界', desc: '万剑埋骨，剑修试剑之地' },
  { name: '雷泽', region: '东荒', desc: '万年雷暴，炼体与劫雷素材' },
  { name: '梦墟', region: '中州', desc: '心魔滋生之地，神识试炼' },
  { name: '龙骨荒原', region: '北漠', desc: '神兽陨落之地，龙气残留' },
  { name: '潮汐渊', region: '无尽海', desc: '海底灵脉，海族圣地' },
];
