/**
 * 出身模板（5 档）—— 初始资源、关系包、专属词条、开局场景。
 * 对应《数值设定 v1.2》§11 与《世界观设定 v1.3》§8.5。
 */

import type { AttributeKey } from '../shared/types';

export interface Origin {
  id: number;
  name: string;
  desc: string;
  /** 初始灵石 */
  lingshi: number;
  /** 初始关系包 */
  relations: string[];
  /** 专属词条 */
  trait: {
    name: string;
    desc: string;
    effect?: Partial<Record<AttributeKey, number>>;
    skillGainBonus?: number;
    lingshiBonus?: number;
  };
  /** 开局场景钩子 */
  opening: string;
}

export const ORIGINS: Origin[] = [
  {
    id: 0,
    name: '凡人农家子',
    desc: '生于田垄之间，家贫而心志坚。',
    lingshi: 5,
    relations: ['父母在堂'],
    trait: { name: '田垄筋骨', desc: '常年劳作，体魄强健', effect: { constitution: 2 } },
    opening: '田间测灵根',
  },
  {
    id: 1,
    name: '宗门外门弟子',
    desc: '自幼入宗门，晨钟暮鼓，勤修不辍。',
    lingshi: 20,
    relations: ['师父', '同门'],
    trait: { name: '晨钟暮鼓', desc: '宗门规训，修炼精进', skillGainBonus: 0.1 },
    opening: '宗门晨课',
  },
  {
    id: 2,
    name: '修真家族子弟',
    desc: '出身修真世家，资源丰厚，亦有宿敌环伺。',
    lingshi: 50,
    relations: ['长辈', '旁系竞争者（潜在宿敌）'],
    trait: { name: '家族秘传', desc: '家传功法，根基扎实', effect: {} },
    opening: '家族祠堂',
  },
  {
    id: 3,
    name: '商贾世家',
    desc: '家财万贯，精于算计，千金散尽还复来。',
    lingshi: 100,
    relations: ['双亲', '青梅竹马'],
    trait: { name: '千金散尽', desc: '生财有道，灵石滚滚', lingshiBonus: 0.2 },
    opening: '告别双亲上山',
  },
  {
    id: 4,
    name: '凡间王朝子弟',
    desc: '天潢贵胄，身负龙气，却向往仙道。',
    lingshi: 80,
    relations: ['皇室亲族', '宫廷师傅'],
    trait: { name: '龙气加身', desc: '紫气东来，运势昌隆', effect: { fortune: 2 } },
    opening: '宫宴遇仙缘',
  },
];

/** 按索引获取出身 */
export function getOrigin(index: number): Origin {
  return ORIGINS[index] ?? ORIGINS[0];
}
