/**
 * 修仙模拟器 - 核心游戏引擎 v1.0
 * 包含: 骰子系统、角色管理、战斗系统、修炼系统、物品系统、NPC系统、存档系统
 */
const Engine = (() => {
  // ============================
  // 骰子系统 (数值设定 §4)
  // ============================
  const Dice = {
    /** D100 骰子: 返回 1-100 */
    d100() { return Math.floor(Math.random() * 100) + 1; },
    /** NdS 骰子 */
    roll(n, s) { let t=0; for(let i=0;i<n;i++) t+=Math.floor(Math.random()*s)+1; return t; },
    /** 2d6 伤害波动 (数值设定 §3.1): 返回 ×0.29 ~ ×1.71 */
    damageWave() { return (this.roll(2,6))/7; },
    /** 区间随机整数 */
    randInt(a, b) { return a + Math.floor(Math.random()*(b-a+1)); },
    /** 区间随机浮点 */
    randFloat(a, b) { return a + Math.random()*(b-a); },

    /**
     * 六级结果判定 (数值设定 §4.1)
     * @param {number} diceValue - D100 掷出值
     * @param {number} successRate - 成功率 (0-100)
     * @returns {{level:string, name:string, desc:string}}
     */
    sixTierResult(diceValue, successRate) {
      const sr = Math.max(5, Math.min(95, successRate)); // 软上限
      if (diceValue <= 5)                          return { level:'crit',    name:'大成功', desc:'完美达成，额外奖励' };
      if (diceValue <= sr * 0.8)                   return { level:'success', name:'成功',   desc:'顺利达成' };
      if (diceValue <= sr)                         return { level:'cost',    name:'成功但有代价', desc:'达成目标，但付出代价' };
      if (diceValue <= sr + 10)                    return { level:'turn',    name:'失败但有转机', desc:'虽未成功，但有意外收获' };
      if (diceValue <= 95)                         return { level:'fail',    name:'失败',   desc:'未能达成' };
      return                                           { level:'critfail', name:'大失败', desc:'严重失误' };
    }
  };

  // ============================
  // 角色系统
  // ============================
  const Character = {
    /** 创建新角色 */
    create(cfg) {
      const origin = GameData.origins.find(o=>o.id===cfg.originId);
      const qual = GameData.rootQualities[cfg.rootQuality];
      const spiritRootValue = Dice.randInt(qual[0], qual[1]);
      const realm = GameData.realms[0];

      // 计算五维 (基础 + 出身修正 + 词条修正)
      let str = cfg.strength, per = cfg.perception, spi = cfg.spirit, agi = cfg.agility, luk = cfg.luck;
      // 出身效果
      if (origin.effect.strength) str += origin.effect.strength;
      if (origin.effect.luck)     luk += origin.effect.luck;
      let mindState = 70, cultBonus = 0, stoneBonus = 0, hpBonus = 0, mpBonus = 0, swordBonus = 0;
      // 词条效果
      const allTraits = [...(cfg.posTraits||[]),...(cfg.negTraits||[])];
      for (const tid of allTraits) {
        const def = GameData.posTraits.find(t=>t.id===tid) || GameData.negTraits.find(t=>t.id===tid);
        if (!def) continue;
        const fx = def.fx;
        if (fx.strength)    str += fx.strength;
        if (fx.perception)  per += fx.perception;
        if (fx.luck)        luk += fx.luck;
        if (fx.mindState)   mindState += fx.mindState;
        if (fx.cultBonus)   cultBonus += fx.cultBonus;
        if (fx.stoneBonus)  stoneBonus += fx.stoneBonus;
        if (fx.hpBonus)     hpBonus += fx.hpBonus;
        if (fx.mpBonus)     mpBonus += fx.mpBonus;
        if (fx.swordBonus)  swordBonus += fx.swordBonus;
      }
      // 大商贾世家灵根加成
      if (origin.id === 'merchant' && (cfg.rootQuality==='上品'||cfg.rootQuality==='极品')) {
        spiritRootValue + 5 > 100 ? 100 : spiritRootValue + 5;
      }

      const hpMax = Math.floor(realm.hpBase + str + spiritRootValue * (1+hpBonus));
      const mpMax = Math.floor(realm.mpBase + spi + spiritRootValue * 3 * (1+mpBonus));

      return {
        name: cfg.name || '无名修士',
        rootType: cfg.rootType,
        rootQuality: cfg.rootQuality,
        spiritRoot: spiritRootValue,
        originId: cfg.originId,
        traits: allTraits,
        // 五维
        strength: str, perception: per, spirit: spi, agility: agi, luck: luk,
        // 状态
        hp: hpMax, hpMax,
        mp: mpMax, mpMax,
        exp: 0,
        mindState: Math.max(1, Math.min(100, mindState)),
        realmIndex: 0,
        // 技能 (基础50)
        skills: { sword:50, fist:50, spell:50, flysword:50, body:50, dodge:50 },
        // 加成
        cultBonus, stoneBonus, hpBonus, mpBonus, swordBonus, skillCultBonus: origin.effect.skillCultBonus||0,
        defeatMit: allTraits.some(t=>{const d=GameData.posTraits.find(p=>p.id===t);return d&&d.fx.defeatMit;}),
        // 背包
        inventory: [],
        spiritStones: origin.stones,
        equipment: { weapon:null, armor:null, accessory:null },
        // 气运点
        qiyunPoints: 0,
        qiyunMax: Math.floor(luk / 10),
        // 关系
        relations: origin.relations.slice(),
        npcs: [],
        // 时间
        day: 1,
        year: 1,
        // 成就
        achievements: [],
        // 功德
        merit: 0,
      };
    },

    /** 获取当前境界信息 */
    getRealm(char) {
      return GameData.realms[char.realmIndex];
    },

    /** 计算气血上限 (数值设定 §1) */
    calcHpMax(char) {
      const r = this.getRealm(char);
      return Math.floor(r.hpBase + char.strength + char.spiritRoot * (1 + char.hpBonus));
    },

    /** 计算法力上限 */
    calcMpMax(char) {
      const r = this.getRealm(char);
      return Math.floor(r.mpBase + char.spirit + char.spiritRoot * 3 * (1 + char.mpBonus));
    },

    /** 计算攻击基准 */
    calcAtk(char) {
      const r = this.getRealm(char);
      return r.atk;
    },

    /** 计算防御基准 */
    calcDef(char) {
      const r = this.getRealm(char);
      return r.def;
    },

    /** 计算战力 (数值设定 §1，仅同境界比较) */
    calcPower(char) {
      const r = this.getRealm(char);
      const avgAttr = (char.strength+char.perception+char.spirit+char.agility+char.luk)/5;
      const avgSkill = Object.values(char.skills).reduce((a,b)=>a+b,0)/6;
      return r.atk + avgAttr + avgSkill;
    },

    /** 恢复气血法力到上限 */
    fullRestore(char) {
      char.hpMax = this.calcHpMax(char);
      char.mpMax = this.calcMpMax(char);
      char.hp = char.hpMax;
      char.mp = char.mpMax;
    },

    /** 更新属性条上限 (突破后调用) */
    refreshStats(char) {
      char.hpMax = this.calcHpMax(char);
      char.mpMax = this.calcMpMax(char);
      char.qiyunMax = Math.floor(char.luck / 10);
      if (char.hp > char.hpMax) char.hp = char.hpMax;
      if (char.mp > char.mpMax) char.mp = char.mpMax;
      if (char.qiyunPoints > char.qiyunMax) char.qiyunPoints = char.qiyunMax;
    },
  };

  // ============================
  // 战斗系统
  // ============================
  const Combat = {
    /**
     * 创建敌人 (数值设定 §3.6)
     * @param {number} tier - 境界大阶 (0=练气, 1=筑基, ...)
     * @param {boolean} isBoss - 是否Boss
     */
    createEnemy(tier, isBoss=false) {
      const pool = GameData.enemies[Math.min(tier, 2)]; // 最高金丹模板
      const template = pool[Dice.randInt(0, pool.length-1)];
      const realm = GameData.realms[tier*3]; // 该阶初期数据
      const hpMul = isBoss ? Dice.randFloat(1.3,1.6) : Dice.randFloat(template.hpM[0],template.hpM[1]);
      const atkMul = isBoss ? Dice.randFloat(1.1,1.3) : Dice.randFloat(template.atkM[0],template.atkM[1]);
      const defMul = isBoss ? Dice.randFloat(1.1,1.3) : Dice.randFloat(template.defM[0],template.defM[1]);
      return {
        name: (isBoss?'【头目】':'') + template.name,
        type: template.type,
        hp: Math.floor((realm.hpBase+50)*hpMul),
        hpMax: 0, // 下面设置
        atk: Math.floor(realm.atk*atkMul),
        def: Math.floor(realm.def*defMul),
        acts: template.acts,
        isBoss,
        statusEffects: [],
        chargeBonus: 0, // 蓄势加成
        tier,
      };
    },

    /** 先攻判定 (数值设定 §3.4) */
    rollInitiative(char) {
      const dodgeSkill = char.skills.dodge || 50;
      const mod = (dodgeSkill - 50) / 2;
      return Dice.d100() + mod + char.realmIndex * 2;
    },

    rollEnemyInitiative(enemy) {
      return Dice.d100() + enemy.tier * 6;
    },

    /**
     * 计算玩家伤害 (数值设定 §3.1)
     * damage = atk × coeff + attrMod + equipAtk×0.3, 再 × 波动
     */
    calcPlayerDamage(char, actionId, enemy) {
      const action = GameData.actions.find(a=>a.id===actionId);
      if (!action || action.isDefend || action.isDodge) return 0;

      const atk = Character.calcAtk(char);
      const attrVal = action.attr ? char[action.attr] || char.strength : char.strength;
      const attrMod = Math.max(0, Math.floor((attrVal - 50) / 2));
      const equipAtk = char.equipment.weapon ? char.equipment.weapon.atk || 0 : 0;
      let coeff = action.coeff;
      // 剑意天赋加成
      if (actionId === 'sword' && char.swordBonus) coeff *= (1 + char.swordBonus);
      // 蓄势加成 (不适用)

      let dmg = atk * coeff + attrMod + equipAtk * 0.3;
      dmg *= Dice.damageWave();

      // 境界压制 (数值设定 §3.5)
      const charSL = Character.getRealm(char).smallLevel;
      const enemySL = enemy.tier * 3; // 简化，敌人用tier*3
      const suppressMul = Math.max(0.25, Math.min(4, 1 + 0.25 * (charSL - enemySL)));
      dmg *= suppressMul;

      // 敌人减伤
      let defRate = (char.skills.body||0) / 10 * 0.01; // 技能减伤 (简化为百分比)
      defRate = Math.min(0.10, defRate);
      // 装备防御
      const equipDef = char.equipment.armor ? char.equipment.armor.def || 0 : 0;
      const defBase = Character.calcDef(char);
      defRate += equipDef / defBase * 0.10;
      // 总减伤上限 40%
      defRate = Math.min(0.40, defRate);

      return Math.max(1, Math.floor(dmg * (1 - defRate)));
    },

    /** 计算敌人伤害 */
    calcEnemyDamage(enemy, actionId, char) {
      const actDef = GameData.enemyActs[actionId];
      if (!actDef || actDef.type === 'defend' || actDef.type === 'heal' || actDef.type === 'buff') return 0;

      let baseDmg = enemy.atk * actDef.coeff;
      // 蓄势加成
      if (enemy.chargeBonus > 0) {
        baseDmg *= (1 + enemy.chargeBonus);
        enemy.chargeBonus = 0;
      }
      baseDmg *= Dice.damageWave();

      // 玩家减伤
      let defRate = (char.skills.body||0) / 1000; // 简化
      const equipDef = char.equipment.armor ? char.equipment.armor.def || 0 : 0;
      const defBase = Character.calcDef(char);
      defRate += equipDef / defBase * 0.10;
      // 护体动作翻倍
      // (在外部处理)
      defRate = Math.min(0.40, defRate);
      // 无视护体
      if (actDef.ignoreDef) defRate = 0;

      // 境界压制
      const enemySL = enemy.tier * 3;
      const charSL = Character.getRealm(char).smallLevel;
      const suppressMul = Math.max(0.25, Math.min(4, 1 + 0.25 * (enemySL - charSL)));
      baseDmg *= suppressMul;

      return Math.max(1, Math.floor(baseDmg * (1 - defRate)));
    },

    /** 敌人AI选择动作 */
    enemyChooseAction(enemy) {
      // 低血量优先嗑丹/护体
      if (enemy.hp < enemy.hpMax * 0.3) {
        if (enemy.acts.includes('pill') && Math.random() < 0.5) return 'pill';
        if (enemy.acts.includes('defend')) return 'defend';
      }
      // 随机选择
      const pool = enemy.acts.filter(a => a !== 'pill' || enemy.hp < enemy.hpMax * 0.7);
      return pool[Dice.randInt(0, pool.length-1)];
    },

    /** 执行敌人动作 */
    execEnemyAction(enemy, actionId, char) {
      const actDef = GameData.enemyActs[actionId];
      if (!actDef) return { type:'skip', text:`${enemy.name} 无所作为` };

      switch(actDef.type) {
        case 'phys':
        case 'magic':
        case 'mp_drain': {
          const dmg = this.calcEnemyDamage(enemy, actionId, char);
          let text = `${enemy.name} 使出【${actDef.name}】`;
          const result = { type:'attack', dmg, text, canPoison:actDef.canPoison, canFreeze:actDef.canFreeze, canStatus:actDef.canStatus };
          if (actDef.type === 'mp_drain') result.mpDmg = Math.floor(dmg * 0.5);
          return result;
        }
        case 'defend':
          return { type:'defend', text:`${enemy.name} 运功护体` };
        case 'heal': {
          const heal = Math.floor(enemy.hpMax * (actDef.healPct||0.3));
          return { type:'heal', heal, text:`${enemy.name} 服用丹药，恢复 ${heal} 气血` };
        }
        case 'buff':
          return { type:'buff', bonus:actDef.nextBonus||0.3, text:`${enemy.name} 蓄势待发，下次攻击+30%` };
        case 'aoe': {
          const dmg = this.calcEnemyDamage(enemy, actionId, char);
          return { type:'attack', dmg, text:`${enemy.name} 释放【${actDef.name}】，全场攻击` };
        }
        default:
          return { type:'skip', text:`${enemy.name} 行动异常` };
      }
    },

    /** 战斗掉落 (数值设定 §7.2) */
    rollLoot(enemy, charLuk) {
      const roll = Dice.d100() + Math.floor((charLuk - 50)/4);
      const tier = GameData.lootTable.find(t => roll >= t.min && roll <= t.max);
      if (!tier || tier.tier === 'none') return null;

      const realm = GameData.realms[enemy.tier*3];
      const stoneRange = realm.stoneMax - realm.stoneMin;
      let stones = 0, items = [];

      switch(tier.tier) {
        case 'small':
          stones = Dice.randInt(realm.stoneMin, realm.stoneMin + stoneRange*0.2);
          break;
        case 'mid':
          stones = Dice.randInt(realm.stoneMin + stoneRange*0.2, realm.stoneMin + stoneRange*0.5);
          items.push(this.generateItem(enemy.tier, 'common'));
          break;
        case 'large':
          stones = Dice.randInt(realm.stoneMin + stoneRange*0.5, realm.stoneMax);
          items.push(this.generateItem(enemy.tier, 'fine'));
          break;
        case 'rare':
          stones = realm.stoneMax;
          items.push(this.generateItem(enemy.tier, Dice.randFloat(0,1)<0.5?'superior':'rare'));
          break;
      }
      if (enemy.isBoss) {
        stones = Math.max(stones, Math.floor(realm.stoneMax*0.5));
        if (items.length === 0) items.push(this.generateItem(enemy.tier, 'fine'));
      }
      return { stones, items };
    },

    /** 生成随机物品 */
    generateItem(tier, qualityId) {
      const q = GameData.qualities.find(q=>q.id===qualityId) || GameData.qualities[0];
      const realm = GameData.realms[tier*3];
      const types = ['weapon','armor','pill'];
      const type = types[Dice.randInt(0,types.length-1)];
      if (type === 'pill') {
        const pill = GameData.pills[Dice.randInt(0, GameData.pills.length-1)];
        return { ...pill, type:'pill', quality:q.id };
      }
      if (type === 'weapon') {
        const names = ['铁剑','灵剑','飞剑','仙剑','玄铁刀','碧玉杖'];
        return { type:'weapon', name:names[Dice.randInt(0,names.length-1)], quality:q.id,
          atk: Math.floor(realm.atk * q.mul * 0.5), desc:`${q.name}武器，攻击+${Math.floor(realm.atk*q.mul*0.5)}` };
      }
      const names = ['布甲','灵甲','仙袍','护心镜','玄铁铠'];
      return { type:'armor', name:names[Dice.randInt(0,names.length-1)], quality:q.id,
        def: Math.floor(realm.def * q.mul * 0.5), desc:`${q.name}防具，防御+${Math.floor(realm.def*q.mul*0.5)}` };
    },
  };

  // ============================
  // 修炼系统
  // ============================
  const Cultivation = {
    /** 打坐修炼: 修为 = 灵根×0.1/时段 (数值设定 §7.4) */
    meditate(char) {
      const base = char.spiritRoot * 0.1 * (1 + char.cultBonus);
      const bonus = char.skills.sword ? 0 : 0;
      return Math.max(1, Math.floor(base));
    },

    /** 计算突破成功率 (数值设定 §5.1) */
    calcBreakthroughRate(char) {
      const realm = Character.getRealm(char);
      const baseRate = realm.baseRate;
      // 溢出率 = 当前修为超过门槛的百分比
      const overflowRate = Math.min(0.5, (char.exp / realm.expReq - 1) * 0.5); // 超出门槛50%封顶
      // 悟性加成
      const wuxingBonus = Math.min(0.10, (char.perception - 50) / 200);
      // 气运加成
      const luckBonus = Math.min(0.05, (char.luck - 50) / 400);
      // 心境修正
      let mindMod = 0;
      if (char.mindState >= 70) mindMod = 0.05;
      else if (char.mindState <= 30) mindMod = -0.10;
      // 破境丹加成
      let pillBonus = char.breakPillBonus || 0;

      let rate = baseRate + overflowRate + wuxingBonus + luckBonus + mindMod + pillBonus;
      rate = Math.max(0.05, Math.min(0.95, rate)); // 软上限
      return rate;
    },

    /** 尝试突破 */
    tryBreakthrough(char) {
      const rate = this.calcBreakthroughRate(char);
      const dice = Dice.d100();
      const success = dice <= rate * 100;

      const result = { dice, rate: Math.floor(rate*100), success };

      if (success) {
        // 突破成功
        if (char.realmIndex < GameData.realms.length - 1) {
          char.realmIndex++;
          // 属性成长 (数值设定 §5.2)
          const newRealm = Character.getRealm(char);
          const isBigBreak = newRealm.sub === 0; // 大境突破
          const grow = isBigBreak ? 3 : 1;
          const attrs = ['strength','perception','spirit','agility','luck'];
          for (const a of attrs) {
            if (char[a] < 90) char[a] += grow;
            else if (char[a] < 95) char[a] += 1;
            // >=95 不加
          }
          Character.refreshStats(char);
          char.exp = 0;
          char.breakPillBonus = 0;
          result.newRealm = newRealm.name;
          result.desc = `突破成功！你已进入 ${newRealm.name} 境界！`;
        } else {
          // 渡劫后期 → 飞升
          result.newRealm = '飞升';
          result.ascension = true;
          result.desc = '渡劫成功！你已飞升成仙！游戏通关！';
        }
      } else {
        // 突破失败，掷后果表 (数值设定 §5.1)
        // 修正骰: 悟性越高越偏良性
        const wuxingMod = Math.floor((char.perception - 50) / 2);
        const failDice = Math.max(1, Math.min(100, Dice.d100() + wuxingMod));
        const failResult = GameData.breakFail.find(t => failDice >= t.min && failDice <= t.max);
        result.failResult = failResult;
        result.failDice = failDice;

        switch(failResult.result) {
          case 'heart_demon':
            result.heartDemon = true;
            result.desc = failResult.desc;
            break;
          case 'loss':
            char.exp = Math.floor(char.exp * 0.5);
            result.desc = failResult.desc;
            break;
          case 'narrow':
            char.exp = Math.floor(char.exp * 0.8);
            char.insightBuff = true; // 感悟buff
            result.desc = failResult.desc;
            break;
          case 'blessing':
            const attrs = ['strength','perception','spirit','agility','luck'];
            const randAttr = attrs[Dice.randInt(0,attrs.length-1)];
            if (char[randAttr] < 100) char[randAttr]++;
            result.desc = `${failResult.desc}（${randAttr}+1）`;
            break;
        }
      }
      return result;
    },

    /** 心魔战 (数值设定 §5.4) */
    heartDemonBattle(char) {
      const demonPerception = char.perception - 10;
      let charWins = 0, demonWins = 0;
      const rounds = [];

      for (let i = 0; i < 3; i++) {
        const charRoll = Dice.d100() + Math.floor((char.perception - 50)/2) + (char.mindState >= 70 ? 5 : char.mindState <= 30 ? -10 : 0);
        const demonRoll = Dice.d100() + Math.floor((demonPerception - 50)/2);
        if (charRoll > demonRoll) charWins++;
        else demonWins++;
        rounds.push({ charRoll, demonRoll });
        if (charWins >= 2 || demonWins >= 2) break;
      }

      const won = charWins > demonWins;
      if (won) {
        char.mindState = Math.min(100, char.mindState + 15);
        const attrs = ['strength','perception','spirit','agility','luck'];
        const randAttr = attrs[Dice.randInt(0,attrs.length-1)];
        if (char[randAttr] < 100) char[randAttr]++;
        char.insightBuff = true;
      } else {
        const attrs = ['strength','perception','spirit','agility','luck'];
        for (let i = 0; i < 2; i++) {
          const randAttr = attrs[Dice.randInt(0,attrs.length-1)];
          if (char[randAttr] > 1) char[randAttr]--;
        }
        char.exp = Math.floor(char.exp * 0.8);
        char.mindState = 30;
      }
      return { won, rounds, charWins, demonWins };
    },
  };

  // ============================
  // 物品系统
  // ============================
  const Items = {
    /** 使用丹药 */
    usePill(char, pillIndex) {
      const item = char.inventory[pillIndex];
      if (!item || item.type !== 'pill') return { success:false, text:'该物品不是丹药' };
      const fx = item.fx || {};
      let text = `你服用了【${item.name}】。`;

      if (fx.hpPct) {
        const heal = Math.floor(char.hpMax * fx.hpPct);
        char.hp = Math.min(char.hpMax, char.hp + heal);
        text += ` 气血恢复 ${heal}。`;
      }
      if (fx.mpPct) {
        const heal = Math.floor(char.mpMax * fx.mpPct);
        char.mp = Math.min(char.mpMax, char.mp + heal);
        text += ` 法力恢复 ${heal}。`;
      }
      if (fx.expPct) {
        const realm = Character.getRealm(char);
        const gain = Math.floor(realm.expReq * fx.expPct);
        char.exp += gain;
        text += ` 修为 +${gain}。`;
      }
      if (fx.mind) {
        char.mindState = Math.min(100, char.mindState + fx.mind);
        text += ` 心境 +${fx.mind}。`;
      }
      if (fx.breakBonus) {
        char.breakPillBonus = (char.breakPillBonus||0) + fx.breakBonus;
        text += ` 突破成功率 +${Math.floor(fx.breakBonus*100)}%。`;
      }
      if (fx.randAttr) {
        const attrs = ['strength','perception','spirit','agility','luck'];
        for (let i = 0; i < fx.randAttr; i++) {
          const a = attrs[Dice.randInt(0,attrs.length-1)];
          if (char[a] < 100) { char[a]++; text += ` ${a}+1。`; }
        }
        Character.refreshStats(char);
      }

      char.inventory.splice(pillIndex, 1);
      return { success:true, text };
    },

    /** 装备物品 */
    equip(char, invIndex) {
      const item = char.inventory[invIndex];
      if (!item) return { success:false, text:'物品不存在' };
      if (item.type !== 'weapon' && item.type !== 'armor') return { success:false, text:'该物品不可装备' };

      const slot = item.type === 'weapon' ? 'weapon' : 'armor';
      const old = char.equipment[slot];
      char.equipment[slot] = item;
      char.inventory.splice(invIndex, 1);
      if (old) char.inventory.push(old);

      Character.refreshStats(char);
      return { success:true, text:`装备了【${item.name}】` };
    },

    /** 在坊市购买丹药 */
    buyPill(char, pillId) {
      const pillDef = GameData.pills.find(p=>p.id===pillId);
      if (!pillDef) return { success:false, text:'物品不存在' };
      if (char.spiritStones < pillDef.price) return { success:false, text:'灵石不足' };
      char.spiritStones -= pillDef.price;
      char.inventory.push({ ...pillDef, type:'pill', quality:pillDef.q });
      return { success:true, text:`购买了【${pillDef.name}】，消耗 ${pillDef.price} 灵石` };
    },
  };

  // ============================
  // NPC 系统 (简化版)
  // ============================
  const NPC = {
    /** 初始化NPC列表 */
    initNPCs(char) {
      char.npcs = GameData.npcTemplates.map(t => ({
        ...t, affinity: t.aff, stage: GameData.affStages.findIndex(s => t.aff >= s.min && t.aff <= s.max),
      }));
    },

    /** 互动增加好感 */
    interact(char, npcId) {
      const npc = char.npcs.find(n=>n.id===npcId);
      if (!npc) return { success:false, text:'NPC不存在' };
      const gain = Dice.randInt(1, 3);
      npc.affinity = Math.min(100, npc.affinity + gain);
      npc.stage = GameData.affStages.findIndex(s => npc.affinity >= s.min && npc.affinity <= s.max);
      const stage = GameData.affStages[npc.stage];
      return { success:true, text:`与 ${npc.name} 互动，好感 +${gain}（当前: ${stage.name}）` };
    },

    /** 获取NPC当前阶段 */
    getStage(npc) {
      return GameData.affStages[npc.stage] || GameData.affStages[0];
    },
  };

  // ============================
  // 存档系统 (localStorage)
  // ============================
  const Save = {
    SAVE_KEY: 'xiuxian_saves',
    MAX_SLOTS: 5,

    /** 获取所有存档 */
    getAll() {
      try {
        return JSON.parse(localStorage.getItem(this.SAVE_KEY)) || {};
      } catch { return {}; }
    },

    /** 保存到指定槽位 */
    save(slotId, charState, log) {
      const saves = this.getAll();
      saves[slotId] = {
        char: charState,
        log: log.slice(-100), // 只保留最近100条日志
        timestamp: Date.now(),
        version: '1.0',
      };
      localStorage.setItem(this.SAVE_KEY, JSON.stringify(saves));
    },

    /** 加载指定槽位 */
    load(slotId) {
      const saves = this.getAll();
      return saves[slotId] || null;
    },

    /** 删除存档 */
    deleteSave(slotId) {
      const saves = this.getAll();
      delete saves[slotId];
      localStorage.setItem(this.SAVE_KEY, JSON.stringify(saves));
    },

    /** 获取存档列表信息 */
    listSaves() {
      const saves = this.getAll();
      return Object.entries(saves).map(([id, data]) => ({
        id,
        name: data.char?.name || '未知',
        realm: GameData.realms[data.char?.realmIndex]?.name || '未知',
        day: data.char?.day || 0,
        timestamp: data.timestamp,
      }));
    },
  };

  // 公开API
  return { Dice, Character, Combat, Cultivation, Items, NPC, Save };
})();
