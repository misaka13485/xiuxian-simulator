/**
 * 修仙模拟器 - 游戏数据表 v1.0
 * 数据来源: 跑团修仙器_数值设定_v1.2.md / 世界观设定_v1.3.md
 */
const GameData = (() => {
  // 境界攻击基准表 (数值设定 §2)
  // [name, tier, sub, atk, hpBase, mpBase, def, lifespan, stoneMin, stoneMax, expReq, baseRate]
  const _realms = [
    ['练气初期',0,0,10,40,30,6,100,5,20,100,.50],['练气中期',0,1,10,40,30,6,100,5,20,150,.50],['练气后期',0,2,10,40,30,6,100,5,20,200,.50],
    ['筑基初期',1,0,30,120,90,18,200,30,100,500,.45],['筑基中期',1,1,30,120,90,18,200,30,100,700,.45],['筑基后期',1,2,30,120,90,18,200,30,100,1000,.45],
    ['金丹初期',2,0,80,320,240,48,500,200,600,2000,.40],['金丹中期',2,1,80,320,240,48,500,200,600,2800,.40],['金丹后期',2,2,80,320,240,48,500,200,600,4000,.40],
    ['元婴初期',3,0,200,800,600,120,1000,1500,4000,8000,.35],['元婴中期',3,1,200,800,600,120,1000,1500,4000,11000,.35],['元婴后期',3,2,200,800,600,120,1000,1500,4000,16000,.35],
    ['化神初期',4,0,500,2000,1500,300,2000,10000,30000,30000,.30],['化神中期',4,1,500,2000,1500,300,2000,10000,30000,42000,.30],['化神后期',4,2,500,2000,1500,300,2000,10000,30000,60000,.30],
    ['炼虚初期',5,0,1200,4800,3600,720,5000,80000,200000,100000,.25],['炼虚中期',5,1,1200,4800,3600,720,5000,80000,200000,140000,.25],['炼虚后期',5,2,1200,4800,3600,720,5000,80000,200000,200000,.25],
    ['合体初期',6,0,3000,12000,9000,1800,10000,500000,1200000,400000,.20],['合体中期',6,1,3000,12000,9000,1800,10000,500000,1200000,560000,.20],['合体后期',6,2,3000,12000,9000,1800,10000,500000,1200000,800000,.20],
    ['大乘初期',7,0,8000,32000,24000,4800,20000,3000000,8000000,1500000,.15],['大乘中期',7,1,8000,32000,24000,4800,20000,3000000,8000000,2100000,.15],['大乘后期',7,2,8000,32000,24000,4800,20000,3000000,8000000,3000000,.15],
    ['渡劫初期',8,0,20000,80000,60000,12000,50000,20000000,50000000,5000000,.10],['渡劫中期',8,1,20000,80000,60000,12000,50000,20000000,50000000,7000000,.10],['渡劫后期',8,2,20000,80000,60000,12000,50000,20000000,50000000,10000000,.10],
  ];

  const realms = _realms.map((r, i) => ({
    id: i, name: r[0], tier: r[1], sub: r[2], atk: r[3], hpBase: r[4], mpBase: r[5],
    def: r[6], lifespan: r[7], stoneMin: r[8], stoneMax: r[9], expReq: r[10], baseRate: r[11],
    // 小层级 = 大境序×3 + 层序 (用于境界压制计算)
    smallLevel: r[1] * 3 + r[2]
  }));

  // 出身模板 (数值设定 §11)
  const origins = [
    { id:'farmer',   name:'凡人农家子',    stones:5,  trait:'田垄筋骨',  traitDesc:'根骨+2',   effect:{strength:2},              opening:'田间测灵根',     relations:['父母在堂'] },
    { id:'disciple', name:'宗门外门弟子',  stones:20, trait:'晨钟暮鼓',  traitDesc:'技能修炼+10%', effect:{skillCultBonus:0.1},     opening:'宗门晨课',       relations:['师父','同门'] },
    { id:'family',   name:'修真家族子弟',  stones:50, trait:'家族秘传',  traitDesc:'初始功法+1',   effect:{initKungfu:1},           opening:'家族祠堂',       relations:['长辈','旁系竞争者'] },
    { id:'merchant', name:'商贾世家',      stones:100,trait:'千金散尽',  traitDesc:'灵石获取+20%', effect:{stoneBonus:0.2},         opening:'告别双亲上山',   relations:['双亲','青梅竹马'] },
    { id:'royal',    name:'凡间王朝子弟',  stones:80, trait:'龙气加身',  traitDesc:'气运+2',       effect:{luck:2},                 opening:'宫宴遇仙缘',     relations:['皇室亲族','宫廷师傅'] },
  ];

  // 灵根种类 & 品质
  const rootTypes = ['金','木','水','火','土'];
  const rootQualities = { '下品':[1,25], '中品':[26,50], '上品':[51,75], '极品':[76,100] };

  // 正面词条
  const posTraits = [
    { id:'tianshen',name:'天生神力',desc:'根骨+5',      fx:{strength:5},       cost:5 },
    { id:'wuxing',  name:'悟性超群',desc:'悟性+5',      fx:{perception:5},     cost:5 },
    { id:'linggen', name:'灵根纯净',desc:'修炼速度+10%',fx:{cultBonus:0.1},    cost:5 },
    { id:'fuyuan',  name:'福缘深厚',desc:'气运+5',      fx:{luck:5},           cost:5 },
    { id:'xinru',   name:'心如止水',desc:'初始心境+10',  fx:{mindState:10},     cost:5 },
    { id:'tongling',name:'通灵体质',desc:'法力上限+10%',  fx:{mpBonus:0.1},     cost:5 },
    { id:'jianyi',  name:'剑意天赋',desc:'剑法伤害+10%',  fx:{swordBonus:0.1},  cost:5 },
    { id:'bupan',   name:'不屈意志',desc:'战败折损减半',   fx:{defeatMit:true},  cost:8 },
  ];

  // 负面词条
  const negTraits = [
    { id:'cangruo', name:'根骨孱弱',desc:'根骨-5',       fx:{strength:-5},      refund:5 },
    { id:'yudun',   name:'悟性愚钝',desc:'悟性-5',       fx:{perception:-5},    refund:5 },
    { id:'boza',    name:'灵根驳杂',desc:'修炼速度-10%', fx:{cultBonus:-0.1},   refund:5 },
    { id:'duochuan',name:'命运多舛',desc:'气运-5',       fx:{luck:-5},          refund:5 },
    { id:'xinmo',   name:'心魔深种',desc:'初始心境-10',   fx:{mindState:-10},    refund:5 },
    { id:'tixu',    name:'体虚气弱',desc:'气血上限-10%',  fx:{hpBonus:-0.1},     refund:5 },
  ];

  // 招式/动作表 (数值设定 §3.2)
  // {id, name, coeff, attrMod, mpCostRate, hitBonus, desc}
  const actions = [
    { id:'sword',    name:'剑法',   coeff:1.0,  attr:'strength',   mp:0,     hit:0,  desc:'均衡' },
    { id:'fist',     name:'拳掌',   coeff:0.85, attr:'strength',   mp:0,     hit:5,  desc:'命中+5' },
    { id:'spell',    name:'法术',   coeff:1.15, attr:'perception', mp:1.0,   hit:0,  desc:'可附状态' },
    { id:'flysword', name:'御剑术', coeff:1.1,  attr:'spirit',     mp:0.5,   hit:0,  desc:'射程优势' },
    { id:'defend',   name:'护体',   coeff:0,    attr:null,         mp:0,     hit:0,  desc:'减伤翻倍+回气', isDefend:true },
    { id:'dodge',    name:'身法',   coeff:0,    attr:null,         mp:0,     hit:0,  desc:'敌命中-20',     isDodge:true },
  ];

  // 状态效果 (数值设定 §3.3)
  const statusFx = [
    { id:'poison',   name:'中毒', dur:3, dmgRate:0.2, desc:'每回合攻×0.2伤害' },
    { id:'burn',     name:'灼烧', dur:2, dmgRate:0.3, desc:'每回合攻×0.3伤害' },
    { id:'freeze',   name:'冰冻', dur:2, dodgePen:10, initPen:20, desc:'闪避-10，先攻-20' },
    { id:'stun',     name:'眩晕', dur:1, skip:true,   desc:'跳过下回合' },
    { id:'breakdef', name:'破防', dur:2, defHalved:true, desc:'减伤%减半' },
  ];

  // 敌人模板 (按境界 tier 索引)
  const enemies = {
    0: [ // 练气
      { name:'野狼',     type:'beast',  hpM:[.8,1.2],atkM:[.8,1.1],defM:[.8,1],  acts:['bite','pounce'] },
      { name:'妖鼠',     type:'beast',  hpM:[.8,1],  atkM:[.8,1],  defM:[.8,1],  acts:['bite'] },
      { name:'山贼',     type:'human',  hpM:[.9,1.3],atkM:[.9,1.2],defM:[.9,1.1],acts:['atk','defend'] },
      { name:'低阶妖兽', type:'beast',  hpM:[1,1.5], atkM:[.9,1.2],defM:[.9,1.2],acts:['bite','pounce','charge'] },
    ],
    1: [ // 筑基
      { name:'妖狼',     type:'beast',  hpM:[.9,1.3],atkM:[.9,1.2],defM:[.9,1.1],acts:['bite','pounce','charge'] },
      { name:'散修',     type:'human',  hpM:[.9,1.3],atkM:[.9,1.2],defM:[.9,1.2],acts:['atk','spell','defend','pill'] },
      { name:'妖蛇',     type:'beast',  hpM:[1,1.4], atkM:[1,1.3], defM:[.8,1.1],acts:['bite','poison_bite'] },
    ],
    2: [ // 金丹
      { name:'金丹妖兽', type:'beast',  hpM:[1,1.5], atkM:[1,1.3], defM:[1,1.3], acts:['bite','pounce','charge','roar'] },
      { name:'魔修',     type:'human',  hpM:[1,1.4], atkM:[1,1.3], defM:[1,1.2], acts:['atk','spell','defend','pill'] },
      { name:'厉鬼',     type:'ghost',  hpM:[.9,1.3],atkM:[1.1,1.4],defM:[.8,1], acts:['dark_strike','drain','ignore_def'] },
    ],
  };

  // 敌人动作定义
  const enemyActs = {
    bite:         { name:'撕咬',   coeff:1.0,  type:'phys' },
    pounce:       { name:'重扑',   coeff:1.4,  type:'phys', hitPen:10 },
    charge:       { name:'蓄势',   coeff:0,    type:'buff', nextBonus:0.3 },
    roar:         { name:'怒吼',   coeff:0.5,  type:'aoe' },
    atk:          { name:'攻击',   coeff:1.0,  type:'phys' },
    spell:        { name:'法术',   coeff:1.15, type:'magic', canStatus:true },
    defend:       { name:'护体',   coeff:0,    type:'defend' },
    pill:         { name:'嗑丹',   coeff:0,    type:'heal', healPct:0.3 },
    dark_strike:  { name:'阴袭',   coeff:1.0,  type:'phys', canFreeze:true },
    drain:        { name:'噬灵',   coeff:0.8,  type:'mp_drain' },
    ignore_def:   { name:'无视护体',coeff:1.0, type:'phys', ignoreDef:true },
    poison_bite:  { name:'毒咬',   coeff:1.0,  type:'phys', canPoison:true },
  };

  // 奇遇表 (数值设定 §7.1)
  const encounters = [
    { min:1,  max:30,  type:'nothing',     desc:'无事发生',         exp:[0,0] },
    { min:31, max:70,  type:'minor',        desc:'小事件',           exp:[.01,.03] },
    { min:71, max:90,  type:'opportunity',  desc:'机缘',             exp:[.03,.08] },
    { min:91, max:97,  type:'adventure',    desc:'奇遇',             exp:[.08,.15] },
    { min:98, max:100, type:'great',        desc:'大机缘',           exp:[.15,.25] },
  ];

  // 战斗掉落表 (数值设定 §7.2)
  const lootTable = [
    { min:1,  max:40,  tier:'none' },
    { min:41, max:75,  tier:'small' },
    { min:76, max:92,  tier:'mid' },
    { min:93, max:98,  tier:'large' },
    { min:99, max:100, tier:'rare' },
  ];

  // 突破失败后果 (数值设定 §5.1)
  const breakFail = [
    { min:1,  max:20,  result:'heart_demon',  desc:'心魔反噬 → 进入心魔战' },
    { min:21, max:60,  result:'loss',         desc:'损失50%修为与丹药' },
    { min:61, max:90,  result:'narrow',       desc:'惊险渡过：损失20%修为，得「感悟」(+10%下次突破)' },
    { min:91, max:100, result:'blessing',     desc:'塞翁失马：随机属性+1' },
  ];

  // 物品品质 (数值设定 §9)
  const qualities = [
    { id:'common',   name:'凡品', mul:1.0, color:'#888' },
    { id:'fine',     name:'良品', mul:1.5, color:'#4CAF50' },
    { id:'superior', name:'上品', mul:2.0, color:'#2196F3' },
    { id:'rare',     name:'极品', mul:3.0, color:'#9C27B0' },
    { id:'immortal', name:'仙品', mul:5.0, color:'#FF9800' },
  ];

  // 丹药
  const pills = [
    { id:'heal',   name:'疗伤丹', desc:'恢复30%气血',  fx:{hpPct:.3},  price:5,   q:'common' },
    { id:'mp',     name:'回灵丹', desc:'恢复30%法力',  fx:{mpPct:.3},  price:5,   q:'common' },
    { id:'exp',    name:'聚气丹', desc:'修为+5%',      fx:{expPct:.05},price:10,  q:'common' },
    { id:'mind',   name:'静心丹', desc:'心境+15',      fx:{mind:15},   price:15,  q:'fine' },
    { id:'break',  name:'破境丹', desc:'突破成功率+10%',fx:{breakBonus:.1},price:50,q:'fine' },
    { id:'wash',   name:'洗髓丹', desc:'随机属性+1',   fx:{randAttr:1},price:100, q:'superior' },
  ];

  // 情缘阶段 (数值设定 §6.1)
  const affStages = [
    { min:0,  max:19,  name:'初识', unlock:'交谈互动' },
    { min:20, max:39,  name:'相识', unlock:'日常邀约' },
    { min:40, max:59,  name:'知己', unlock:'专属支线' },
    { min:60, max:79,  name:'心动', unlock:'暧昧/表白' },
    { min:80, max:94,  name:'结缘', unlock:'结缘仪式' },
    { min:95, max:100, name:'道侣', unlock:'双修加成' },
  ];

  // NPC 模板
  const npcTemplates = [
    { id:'shifu',    name:'师父',     gen:'M',pers:'沉稳',aff:30,  rom:false,desc:'传道授业的恩师' },
    { id:'shimei',   name:'师妹',     gen:'F',pers:'热情',aff:20,  rom:true, desc:'活泼开朗的同门' },
    { id:'shijie',   name:'师姐',     gen:'F',pers:'清冷',aff:15,  rom:true, desc:'实力强劲的前辈' },
    { id:'shixiong', name:'师兄',     gen:'M',pers:'温和',aff:25,  rom:false,desc:'可靠的同门师兄' },
    { id:'yaonv',    name:'妖族圣女', gen:'F',pers:'傲娇',aff:5,   rom:true, desc:'妖族高贵的圣女' },
    { id:'moshao',   name:'魔修少主', gen:'M',pers:'腹黑',aff:-10, rom:true, desc:'亦敌亦友的魔修' },
    { id:'qimei',    name:'青梅竹马', gen:'F',pers:'温和',aff:35,  rom:true, desc:'自幼相伴的青梅竹马' },
    { id:'laosan',   name:'散修老者', gen:'M',pers:'神秘',aff:10,  rom:false,desc:'来历不明的散修' },
  ];

  // 探索事件描述池
  const exploreEvents = [
    { text:'你在山间小道上漫步，忽见灵光一闪……', weight:3 },
    { text:'路过一处古洞，洞口隐约有灵气涌动……', weight:2 },
    { text:'集市上有人叫卖奇珍异宝，你上前查看……', weight:3 },
    { text:'天空突然变色，似有大能在此渡劫……', weight:1 },
    { text:'你在溪边打坐，感受天地灵气的流动……', weight:4 },
    { text:'一片竹林深处传来剑气纵横之声……', weight:2 },
    { text:'你进入一片灵药园，灵气浓郁……', weight:2 },
    { text:'路遇受伤的修士，正在被妖兽追杀……', weight:3 },
    { text:'夜晚星空璀璨，你感悟天道……', weight:2 },
    { text:'你发现了一处隐秘的传送阵……', weight:1 },
  ];

  // 修炼事件描述
  const cultEvents = [
    '你盘膝而坐，吸纳天地灵气……',
    '功法运转，灵力在经脉中缓缓流淌……',
    '你闭目冥想，感悟天地法则……',
    '灵石碎裂，化为纯净灵力涌入体内……',
    '你按照功法指引，将灵气化为法力……',
    '丹田中灵气凝聚，修为缓缓增长……',
  ];

  return {
    realms, origins, rootTypes, rootQualities,
    posTraits, negTraits, actions, statusFx,
    enemies, enemyActs, encounters, lootTable,
    breakFail, qualities, pills, affStages,
    npcTemplates, exploreEvents, cultEvents,
  };
})();
