/**
 * 修仙模拟器 - UI 控制器 v1.0
 * 负责界面交互、事件绑定、日志输出、状态更新
 */
const App = (() => {
  // 游戏状态
  let state = {
    screen: 'start',    // start | creation | game | battle
    char: null,          // 角色数据
    enemy: null,         // 当前敌人
    battleLog: [],       // 战斗日志
    log: [],             // 游戏日志
    creation: {          // 角色创建临时数据
      step: 1,
      name: '无名修士',
      rootType: '金',
      rootQuality: '中品',
      originId: 'farmer',
      strength: 65, perception: 65, spirit: 65, agility: 65, luck: 65,
      posTraits: [],
      negTraits: [],
    },
  };

  // DOM 缓存
  const $ = id => document.getElementById(id);
  const $$ = sel => document.querySelectorAll(sel);

  // ============================
  // 通知系统
  // ============================
  function notify(text, type='info') {
    const el = document.createElement('div');
    el.className = `notification ${type}`;
    el.textContent = text;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3000);
  }

  // ============================
  // 日志系统
  // ============================
  function addLog(text, cls='') {
    const now = new Date();
    const ts = `${now.getHours().toString().padStart(2,'0')}:${now.getMinutes().toString().padStart(2,'0')}`;
    state.log.push({ text, cls, ts });
    if (state.log.length > 500) state.log.shift();
    renderLog();
  }

  function renderLog() {
    const el = $('gameLog');
    if (!el) return;
    const recent = state.log.slice(-50);
    el.innerHTML = recent.map(l =>
      `<p class="${l.cls}"><span class="timestamp">[${l.ts}]</span> ${l.text}</p>`
    ).join('');
    el.scrollTop = el.scrollHeight;
  }

  // ============================
  // 界面切换
  // ============================
  function showScreen(name) {
    state.screen = name;
    ['startScreen','characterCreation','gameScreen','battleScreen'].forEach(id => {
      const el = $(id);
      if (el) el.classList.toggle('hidden', !id.startsWith(name === 'start' ? 'start' : name === 'creation' ? 'character' : name));
    });
    // 精确匹配
    $('startScreen')?.classList.toggle('hidden', name !== 'start');
    $('characterCreation')?.classList.toggle('hidden', name !== 'creation');
    $('gameScreen')?.classList.toggle('hidden', name !== 'game');
    $('battleScreen')?.classList.toggle('hidden', name !== 'battle');
  }

  // ============================
  // 角色创建流程
  // ============================
  function initCreation() {
    state.creation = {
      step:1, name:'无名修士', rootType:'金', rootQuality:'中品', originId:'farmer',
      strength:65, perception:65, spirit:65, agility:65, luck:65,
      posTraits:[], negTraits:[],
    };
    showScreen('creation');
    renderCreationStep();
  }

  function renderCreationStep() {
    const c = state.creation;
    // 步骤指示器
    $$('.tab[data-step]').forEach(t => t.classList.toggle('active', t.dataset.step == c.step));
    $$('.creation-step').forEach(s => s.classList.toggle('hidden', s.dataset.step != c.step));

    if (c.step === 1) {
      $('inputName').value = c.name;
      renderSelectGroup('rootTypeGroup', GameData.rootTypes, c.rootType);
      renderSelectGroup('rootQualityGroup', Object.keys(GameData.rootQualities), c.rootQuality);
    }
    if (c.step === 2) {
      ['strength','perception','spirit','agility','luck'].forEach(a => {
        $(`slider_${a}`).value = c[a];
        $(`val_${a}`).textContent = c[a];
      });
      updatePointTotal();
    }
    if (c.step === 3) {
      renderOriginCards(c.originId);
    }
    if (c.step === 4) {
      renderTraitCards();
    }
  }

  function renderSelectGroup(groupId, options, selected) {
    const el = $(groupId);
    if (!el) return;
    el.innerHTML = options.map(o =>
      `<div class="select-option${o===selected?' selected':''}" data-value="${o}">${o}</div>`
    ).join('');
    el.querySelectorAll('.select-option').forEach(opt => {
      opt.onclick = () => {
        const field = groupId === 'rootTypeGroup' ? 'rootType' : 'rootQuality';
        state.creation[field] = opt.dataset.value;
        renderCreationStep();
      };
    });
  }

  function renderOriginCards(selected) {
    const el = $('originGroup');
    if (!el) return;
    el.innerHTML = GameData.origins.map(o =>
      `<div class="select-option${o.id===selected?' selected':''}" data-value="${o.id}">
        <strong>${o.name}</strong><br>
        <small>灵石:${o.stones} | ${o.trait}: ${o.traitDesc}</small>
      </div>`
    ).join('');
    el.querySelectorAll('.select-option').forEach(opt => {
      opt.onclick = () => { state.creation.originId = opt.dataset.value; renderCreationStep(); };
    });
  }

  function renderTraitCards() {
    const c = state.creation;
    const posEl = $('posTraitGroup');
    const negEl = $('negTraitGroup');
    if (posEl) {
      posEl.innerHTML = GameData.posTraits.map(t =>
        `<div class="select-option${c.posTraits.includes(t.id)?' selected':''}" data-value="${t.id}">
          <strong>${t.name}</strong><br><small>${t.desc}</small>
        </div>`
      ).join('');
      posEl.querySelectorAll('.select-option').forEach(opt => {
        opt.onclick = () => {
          const id = opt.dataset.value;
          const idx = c.posTraits.indexOf(id);
          if (idx >= 0) c.posTraits.splice(idx, 1);
          else if (c.posTraits.length < 3) c.posTraits.push(id);
          else notify('最多选择3个正面词条', 'warning');
          renderCreationStep();
        };
      });
    }
    if (negEl) {
      negEl.innerHTML = GameData.negTraits.map(t =>
        `<div class="select-option${c.negTraits.includes(t.id)?' selected':''}" data-value="${t.id}">
          <strong>${t.name}</strong><br><small>${t.desc}</small>
        </div>`
      ).join('');
      negEl.querySelectorAll('.select-option').forEach(opt => {
        opt.onclick = () => {
          const id = opt.dataset.value;
          const idx = c.negTraits.indexOf(id);
          if (idx >= 0) c.negTraits.splice(idx, 1);
          else if (c.negTraits.length < 3) c.negTraits.push(id);
          else notify('最多选择3个负面词条', 'warning');
          renderCreationStep();
        };
      });
    }
  }

  function updatePointTotal() {
    const c = state.creation;
    const total = c.strength + c.perception + c.spirit + c.agility + c.luck;
    const el = $('pointTotal');
    if (el) el.textContent = total;
    const btn = $('btnNext2');
    if (btn) btn.disabled = total > 325;
  }

  function creationNext() {
    const c = state.creation;
    if (c.step === 1) {
      c.name = $('inputName').value.trim() || '无名修士';
    }
    if (c.step === 2) {
      const total = c.strength + c.perception + c.spirit + c.agility + c.luck;
      if (total > 325) { notify('属性点总和不能超过325', 'warning'); return; }
    }
    if (c.step < 4) {
      c.step++;
      renderCreationStep();
    }
  }

  function creationPrev() {
    if (state.creation.step > 1) {
      state.creation.step--;
      renderCreationStep();
    }
  }

  function confirmCreation() {
    const c = state.creation;
    state.char = Engine.Character.create({
      name: c.name,
      rootType: c.rootType,
      rootQuality: c.rootQuality,
      originId: c.originId,
      strength: c.strength, perception: c.perception, spirit: c.spirit, agility: c.agility, luck: c.luck,
      posTraits: c.posTraits,
      negTraits: c.negTraits,
    });
    Engine.NPC.initNPCs(state.char);
    Engine.Character.fullRestore(state.char);
    showScreen('game');
    addLog(`角色创建成功！${state.char.name}，${GameData.origins.find(o=>o.id===c.originId).opening}。`, 'system');
    addLog(`灵根: ${c.rootType}灵根·${c.rootQuality}，出身: ${GameData.origins.find(o=>o.id===c.originId).name}`, 'system');
    updateGameUI();
    notify('角色创建成功！', 'success');
  }

  // ============================
  // 游戏主界面更新
  // ============================
  function updateGameUI() {
    const c = state.char;
    if (!c) return;
    const realm = Engine.Character.getRealm(c);

    // 头部状态栏
    $('hdrRealm').textContent = realm.name;
    $('hdrLifespan').textContent = realm.lifespan + '年';
    $('hdrStones').textContent = c.spiritStones;
    $('hdrDay').textContent = `第${c.day}天`;

    // 角色信息
    $('infoName').textContent = c.name;
    $('infoRealm').textContent = realm.name;
    $('infoRoot').textContent = `${c.rootType}灵根·${c.rootQuality} (${c.spiritRoot})`;
    $('infoOrigin').textContent = GameData.origins.find(o=>o.id===c.originId)?.name || c.originId;

    // 五维
    ['strength','perception','spirit','agility','luck'].forEach(a => {
      $(`disp_${a}`).textContent = c[a];
      $(`bar_${a}`).style.width = c[a] + '%';
    });

    // 状态条
    $('hpText').textContent = `${c.hp}/${c.hpMax}`;
    $('hpBar').style.width = (c.hp/c.hpMax*100) + '%';
    $('mpText').textContent = `${c.mp}/${c.mpMax}`;
    $('mpBar').style.width = (c.mp/c.mpMax*100) + '%';
    $('expText').textContent = `${c.exp}/${realm.expReq}`;
    $('expBar').style.width = Math.min(100, c.exp/realm.expReq*100) + '%';
    $('mindText').textContent = `${c.mindState}/100`;
    $('mindBar').style.width = c.mindState + '%';

    // 气运点
    $('qiyunText').textContent = `${c.qiyunPoints}/${c.qiyunMax}`;

    // 突破按钮状态
    const breakBtn = $('btnBreakthrough');
    if (breakBtn) {
      breakBtn.disabled = c.exp < realm.expReq;
      breakBtn.textContent = c.exp >= realm.expReq ? `尝试突破 (${Engine.Cultivation.calcBreakthroughRate(c)*100|0}%)` : `修为不足 (需${realm.expReq})`;
    }

    // 背包
    renderInventory();
    // NPC
    renderNPCs();
  }

  function renderInventory() {
    const el = $('inventoryGrid');
    if (!el || !state.char) return;
    const items = state.char.inventory;
    if (items.length === 0) {
      el.innerHTML = '<div class="empty-hint">背包为空</div>';
      return;
    }
    el.innerHTML = items.map((item, i) => {
      const q = GameData.qualities.find(q=>q.id===item.quality);
      const icon = item.type==='pill'?'💊':item.type==='weapon'?'⚔️':'🛡️';
      return `<div class="item-slot occupied" onclick="App.showItemMenu(${i})" title="${item.desc||''}">
        <span class="item-icon">${icon}</span>
        <span class="item-name" style="color:${q?.color||'#333'}">${item.name}</span>
      </div>`;
    }).join('');
  }

  function renderNPCs() {
    const el = $('npcList');
    if (!el || !state.char) return;
    const npcs = state.char.npcs;
    if (!npcs || npcs.length === 0) { el.innerHTML = '<div class="empty-hint">暂无NPC</div>'; return; }
    el.innerHTML = npcs.map(npc => {
      const stage = Engine.NPC.getStage(npc);
      return `<div class="npc-card">
        <span class="npc-name">${npc.name}</span>
        <span class="npc-stage">${stage.name}</span>
        <span class="npc-aff">❤️${npc.affinity}</span>
        <button class="btn btn-sm" onclick="App.interactNPC('${npc.id}')">互动</button>
      </div>`;
    }).join('');
  }

  // ============================
  // 游戏操作
  // ============================
  function performAction(action) {
    const c = state.char;
    if (!c) return;

    switch(action) {
      case 'cultivate': doCultivate(); break;
      case 'explore':   doExplore();   break;
      case 'rest':      doRest();      break;
      case 'meditate':  doMeditate();  break;
      case 'shop':      doShop();      break;
      case 'advance':   doAdvanceDay();break;
    }
    updateGameUI();
  }

  function doCultivate() {
    const c = state.char;
    const gain = Engine.Cultivation.meditate(c);
    c.exp += gain;
    // 技能成长 (每10日+1)
    if (c.day % 10 === 0) {
      const skills = Object.keys(c.skills);
      const sk = skills[Engine.Dice.randInt(0, skills.length-1)];
      if (c.skills[sk] < 99) c.skills[sk]++;
    }
    const evt = GameData.cultEvents[Engine.Dice.randInt(0, GameData.cultEvents.length-1)];
    addLog(`${evt} 修为 +${gain}`, 'success');
    doAdvanceDay();
  }

  function doExplore() {
    const c = state.char;
    // 奇遇判定 (数值设定 §7.1)
    const luckMod = Math.floor((c.luck - 50) / 4);
    const roll = Engine.Dice.d100() + luckMod;
    const enc = GameData.encounters.find(e => roll >= e.min && roll <= e.max);
    const evtDesc = GameData.exploreEvents[Engine.Dice.randInt(0, GameData.exploreEvents.length-1)];

    addLog(evtDesc.text, '');

    if (enc.type === 'nothing') {
      addLog(enc.desc, 'system');
    } else {
      const realm = Engine.Character.getRealm(c);
      const expRate = Engine.Dice.randFloat(enc.exp[0], enc.exp[1]);
      const gain = Math.floor(realm.expReq * expRate);
      c.exp += gain;
      addLog(`${enc.desc}！修为 +${gain}`, 'success');

      // 小事件/机缘可能获得灵石
      if (enc.type !== 'nothing') {
        const stones = Engine.Dice.randInt(realm.stoneMin, Math.floor(realm.stoneMin + (realm.stoneMax-realm.stoneMin)*0.1));
        c.spiritStones += stones;
        addLog(`获得 ${stones} 灵石`, 'success');
      }

      // 奇遇/大机缘可能获得物品
      if (enc.type === 'adventure' || enc.type === 'great') {
        const quality = enc.type === 'great' ? 'fine' : 'common';
        const item = Engine.Combat.generateItem(c.realmIndex, quality);
        c.inventory.push(item);
        addLog(`获得物品: ${item.name}`, 'success');
      }
    }

    // 探索有概率遇敌 (30%)
    if (Engine.Dice.randInt(1,100) <= 30) {
      startBattle(false);
      return;
    }
    doAdvanceDay();
  }

  function doRest() {
    const c = state.char;
    const hpHeal = Math.floor(c.hpMax * 0.3);
    const mpHeal = Math.floor(c.mpMax * 0.3);
    c.hp = Math.min(c.hpMax, c.hp + hpHeal);
    c.mp = Math.min(c.mpMax, c.mp + mpHeal);
    c.mindState = Math.min(100, c.mindState + 3);
    addLog(`你寻了一处安静之地休息。气血 +${hpHeal}，法力 +${mpHeal}，心境 +3`, 'success');
    doAdvanceDay();
  }

  function doMeditate() {
    const c = state.char;
    c.mindState = Math.min(100, c.mindState + 5);
    const gain = Math.floor(c.spiritRoot * 0.05);
    c.exp += gain;
    addLog(`你闭目冥想，感悟天地大道。心境 +5，修为 +${gain}`, 'success');
    doAdvanceDay();
  }

  function doAdvanceDay() {
    const c = state.char;
    c.day++;
    if (c.day % 365 === 0) c.year = Math.floor(c.day / 365) + 1;
    // 检查寿元
    const realm = Engine.Character.getRealm(c);
    if (c.day > realm.lifespan * 365) {
      addLog('你的寿元已尽……游戏结束。', 'danger');
      notify('寿元已尽，游戏结束', 'error');
      showScreen('start');
    }
  }

  // ============================
  // 战斗系统
  // ============================
  function startBattle(isBoss) {
    const c = state.char;
    const tier = Math.floor(c.realmIndex / 3);
    const enemy = Engine.Combat.createEnemy(tier, isBoss);
    enemy.hpMax = enemy.hp;
    state.enemy = enemy;
    state.battleLog = [];
    state.battleTurn = 0;
    state.playerDefending = false;
    state.playerDodging = false;
    showScreen('battle');
    addBattleLog(`⚠️ 遭遇敌人：${enemy.name}！`, 'system');
    addBattleLog(`敌人气血: ${enemy.hp}，攻击: ${enemy.atk}，防御: ${enemy.def}`, 'system');
    updateBattleUI();
  }

  function addBattleLog(text, cls='') {
    state.battleLog.push({ text, cls, ts: new Date().toLocaleTimeString() });
    renderBattleLog();
  }

  function renderBattleLog() {
    const el = $('battleLog');
    if (!el) return;
    el.innerHTML = state.battleLog.slice(-30).map(l =>
      `<p class="${l.cls}"><span class="timestamp">[${l.ts}]</span> ${l.text}</p>`
    ).join('');
    el.scrollTop = el.scrollHeight;
  }

  function updateBattleUI() {
    const c = state.char;
    const e = state.enemy;
    if (!c || !e) return;

    // 玩家状态
    $('bPlayerName').textContent = c.name;
    $('bPlayerHP').textContent = `${c.hp}/${c.hpMax}`;
    $('bPlayerHPBar').style.width = (c.hp/c.hpMax*100)+'%';
    $('bPlayerMP').textContent = `${c.mp}/${c.mpMax}`;
    $('bPlayerMPBar').style.width = (c.mp/c.mpMax*100)+'%';

    // 敌人状态
    $('bEnemyName').textContent = e.name;
    $('bEnemyHP').textContent = `${e.hp}/${e.hpMax}`;
    $('bEnemyHPBar').style.width = (e.hp/e.hpMax*100)+'%';
  }

  function battleAction(actionId) {
    const c = state.char;
    const e = state.enemy;
    if (!c || !e) return;

    state.battleTurn++;
    state.playerDefending = false;
    state.playerDodging = false;

    // 先攻判定
    const pInit = Engine.Combat.rollInitiative(c);
    const eInit = Engine.Combat.rollEnemyInitiative(e);
    const playerFirst = pInit >= eInit;

    if (playerFirst) {
      doPlayerTurn(actionId);
      if (e.hp > 0 && c.hp > 0) doEnemyTurn();
    } else {
      doEnemyTurn();
      if (e.hp > 0 && c.hp > 0) doPlayerTurn(actionId);
    }

    updateBattleUI();

    // 检查战斗结果
    if (e.hp <= 0) {
      battleVictory();
    } else if (c.hp <= 0) {
      battleDefeat();
    }
  }

  function doPlayerTurn(actionId) {
    const c = state.char;
    const e = state.enemy;
    const action = GameData.actions.find(a=>a.id===actionId);

    if (actionId === 'defend') {
      state.playerDefending = true;
      // 回气: 法力+攻×0.2
      const realm = Engine.Character.getRealm(c);
      const recover = Math.floor(realm.atk * 0.2);
      c.mp = Math.min(c.mpMax, c.mp + recover);
      addBattleLog(`${c.name} 运功护体，法力恢复 ${recover}`, 'info');
      return;
    }

    if (actionId === 'dodge') {
      state.playerDodging = true;
      addBattleLog(`${c.name} 身法闪避`, 'info');
      return;
    }

    // 检查法力消耗
    let mpCost = 0;
    if (action.mp > 0) {
      mpCost = Math.floor(Engine.Character.calcAtk(c) * action.mp);
      if (c.mp < mpCost) {
        addBattleLog('法力不足！改为普通攻击', 'warning');
        actionId = 'sword';
      } else {
        c.mp -= mpCost;
      }
    }

    // 计算命中
    const hitRoll = Engine.Dice.d100();
    const hitBonus = action.hit || 0;
    const dodgePen = state.playerDodging ? 0 : (e.isDodge ? 20 : 0);
    // 简化命中: 基础80% + 命中修正
    const hitRate = 80 + hitBonus;
    if (hitRoll > hitRate && hitRoll > 5) {
      addBattleLog(`${c.name} 使用【${action.name}】——未命中！(骰${hitRoll})`, 'danger');
      return;
    }

    // 计算伤害
    const dmg = Engine.Combat.calcPlayerDamage(c, actionId, e);
    e.hp -= dmg;
    let text = `${c.name} 使用【${action.name}】，造成 ${dmg} 伤害`;
    if (hitRoll <= 5) text += ' 【暴击！】';
    addBattleLog(text, 'success');

    // 法术可能附状态 (简化: 30%概率)
    if (action.id === 'spell' && Engine.Dice.randInt(1,100) <= 30) {
      const statuses = GameData.statusFx;
      const status = statuses[Engine.Dice.randInt(0, statuses.length-1)];
      addBattleLog(`附加状态: ${status.name} (${status.desc})`, 'warning');
    }
  }

  function doEnemyTurn() {
    const c = state.char;
    const e = state.enemy;

    // 检查眩晕
    // (简化处理)

    const actionId = Engine.Combat.enemyChooseAction(e);
    const result = Engine.Combat.execEnemyAction(e, actionId, c);

    switch(result.type) {
      case 'attack': {
        let dmg = result.dmg;
        if (state.playerDefending) dmg = Math.floor(dmg * 0.5);
        if (state.playerDodging) {
          const dodgeRoll = Engine.Dice.d100();
          if (dodgeRoll <= c.skills.dodge) {
            addBattleLog(`${e.name} 使用【${result.text.match(/【(.+?)】/)?.[1]||'攻击'}】——闪避成功！`, 'info');
            return;
          }
        }
        c.hp = Math.max(0, c.hp - dmg);
        addBattleLog(`${result.text}，你受到 ${dmg} 伤害`, 'danger');
        if (result.mpDmg) { c.mp = Math.max(0, c.mp - result.mpDmg); addBattleLog(`法力 -${result.mpDmg}`, 'danger'); }
        break;
      }
      case 'heal':
        e.hp = Math.min(e.hpMax, e.hp + result.heal);
        addBattleLog(result.text, 'info');
        break;
      case 'defend':
        addBattleLog(result.text, 'info');
        break;
      case 'buff':
        e.chargeBonus = result.bonus;
        addBattleLog(result.text, 'warning');
        break;
      default:
        addBattleLog(result.text, 'system');
    }
  }

  function battleVictory() {
    const c = state.char;
    const e = state.enemy;
    addBattleLog(`✨ 击败了 ${e.name}！`, 'success');

    // 掉落
    const loot = Engine.Combat.rollLoot(e, c.luck);
    if (loot) {
      c.spiritStones += loot.stones;
      addBattleLog(`获得 ${loot.stones} 灵石`, 'success');
      for (const item of loot.items) {
        c.inventory.push(item);
        addBattleLog(`获得物品: ${item.name}`, 'success');
      }
    }

    // 修为奖励 (击杀同境敌 5-10%)
    const realm = Engine.Character.getRealm(c);
    const expGain = Math.floor(realm.expReq * Engine.Dice.randFloat(0.05, 0.10));
    c.exp += expGain;
    addBattleLog(`修为 +${expGain}`, 'success');

    // 战斗后自动恢复10%
    c.hp = Math.min(c.hpMax, c.hp + Math.floor(c.hpMax * 0.1));
    c.mp = Math.min(c.mpMax, c.mp + Math.floor(c.mpMax * 0.1));

    state.enemy = null;
    notify('战斗胜利！', 'success');
    setTimeout(() => { showScreen('game'); updateGameUI(); }, 1500);
  }

  function battleDefeat() {
    const c = state.char;
    addBattleLog(`💀 你被 ${state.enemy.name} 击败……`, 'danger');

    // 战败后果 (简化)
    if (c.defeatMit) {
      c.hp = Math.floor(c.hpMax * 0.3);
      c.mp = Math.floor(c.mpMax * 0.3);
      addBattleLog('「不屈意志」发动！折损减半', 'warning');
    } else {
      c.hp = Math.floor(c.hpMax * 0.1);
      c.mp = Math.floor(c.mpMax * 0.1);
    }
    c.mindState = Math.max(1, c.mindState - 10);
    c.exp = Math.floor(c.exp * 0.8);
    addBattleLog('损失20%修为，心境-10', 'danger');

    state.enemy = null;
    notify('战斗失败……', 'error');
    setTimeout(() => { showScreen('game'); updateGameUI(); }, 2000);
  }

  function tryBreakthrough() {
    const c = state.char;
    if (!c) return;
    const result = Engine.Cultivation.tryBreakthrough(c);
    addLog(`--- 尝试突破 ---`, 'system');
    addLog(`突破成功率: ${result.rate}%，骰值: ${result.dice}`, 'system');
    if (result.success) {
      addLog(result.desc, 'success');
      if (result.ascension) {
        notify('飞升通关！', 'success');
        // 计算功德
        c.merit = GameData.realms[c.realmIndex].tier * 5 + (c.achievements.length * 3);
        c.merit = Math.min(c.merit, 50);
      } else {
        notify(`突破成功！进入${result.newRealm}`, 'success');
      }
    } else {
      addLog(result.desc, 'danger');
      if (result.heartDemon) {
        addLog('进入心魔战！', 'danger');
        const hdResult = Engine.Cultivation.heartDemonBattle(c);
        if (hdResult.won) {
          addLog('心魔战胜利！心境+15，随机属性+1', 'success');
        } else {
          addLog('心魔战失败……随机属性-2，修为-20%，心境降至30', 'danger');
        }
      }
    }
    updateGameUI();
  }

  function interactNPC(npcId) {
    const c = state.char;
    if (!c) return;
    const result = Engine.NPC.interact(c, npcId);
    if (result.success) addLog(result.text, 'info');
    else notify(result.text, 'warning');
    updateGameUI();
  }

  // ============================
  // 坊市
  // ============================
  function doShop() {
    const c = state.char;
    if (!c) return;
    const realm = Engine.Character.getRealm(c);
    addLog('--- 坊市 ---', 'system');
    addLog(`当前灵石: ${c.spiritStones}`, 'system');
    // 显示坊市模态
    const el = $('shopModal');
    if (el) {
      el.classList.remove('hidden');
      renderShop();
    }
  }

  function renderShop() {
    const el = $('shopContent');
    if (!el) return;
    const c = state.char;
    el.innerHTML = GameData.pills.map(p =>
      `<div class="shop-item">
        <span>${p.name} - ${p.desc}</span>
        <span>💰${p.price}</span>
        <button class="btn btn-sm btn-primary" onclick="App.buyPill('${p.id}')" ${c.spiritStones<p.price?'disabled':''}>购买</button>
      </div>`
    ).join('');
  }

  function buyPill(pillId) {
    const result = Engine.Items.buyPill(state.char, pillId);
    if (result.success) addLog(result.text, 'success');
    else notify(result.text, 'warning');
    renderShop();
    updateGameUI();
  }

  function closeShop() {
    $('shopModal')?.classList.add('hidden');
  }

  function showItemMenu(index) {
    const item = state.char.inventory[index];
    if (!item) return;
    const q = GameData.qualities.find(q=>q.id===item.quality);
    let actions = '';
    if (item.type === 'pill') {
      actions = `<button class="btn btn-sm btn-success" onclick="App.useItem(${index})">使用</button>`;
    } else if (item.type === 'weapon' || item.type === 'armor') {
      actions = `<button class="btn btn-sm btn-primary" onclick="App.equipItem(${index})">装备</button>`;
    }
    const el = $('itemModal');
    if (el) {
      el.classList.remove('hidden');
      $('itemModalContent').innerHTML = `
        <h4 style="color:${q?.color||'#333'}">${item.name}</h4>
        <p>${item.desc||''}</p>
        <p>品质: ${q?.name||'凡品'}</p>
        <div style="margin-top:10px">${actions}
        <button class="btn btn-sm btn-danger" onclick="App.dropItem(${index})">丢弃</button>
        <button class="btn btn-sm" onclick="App.closeItemModal()">关闭</button></div>`;
    }
  }

  function useItem(index) {
    const result = Engine.Items.usePill(state.char, index);
    if (result.success) addLog(result.text, 'success');
    else notify(result.text, 'warning');
    closeItemModal();
    updateGameUI();
  }

  function equipItem(index) {
    const result = Engine.Items.equip(state.char, index);
    if (result.success) addLog(result.text, 'success');
    else notify(result.text, 'warning');
    closeItemModal();
    updateGameUI();
  }

  function dropItem(index) {
    const item = state.char.inventory[index];
    if (item) {
      state.char.inventory.splice(index, 1);
      addLog(`丢弃了【${item.name}】`, 'system');
    }
    closeItemModal();
    updateGameUI();
  }

  function closeItemModal() {
    $('itemModal')?.classList.add('hidden');
  }

  // ============================
  // 存档系统
  // ============================
  function showSaveModal() {
    const el = $('saveModal');
    if (!el) return;
    el.classList.remove('hidden');
    renderSaveSlots();
  }

  function renderSaveSlots() {
    const el = $('saveSlots');
    if (!el) return;
    const saves = Engine.Save.listSaves();
    let html = '';
    for (let i = 1; i <= 5; i++) {
      const save = saves.find(s => s.id == i);
      if (save) {
        const date = new Date(save.timestamp).toLocaleString();
        html += `<div class="save-slot">
          <span>存档${i}: ${save.name} - ${save.realm} - 第${save.day}天</span>
          <span>${date}</span>
          <button class="btn btn-sm btn-primary" onclick="App.loadSave(${i})">读取</button>
          <button class="btn btn-sm btn-danger" onclick="App.deleteSave(${i})">删除</button>
        </div>`;
      } else {
        html += `<div class="save-slot empty"><span>存档${i}: 空</span></div>`;
      }
    }
    el.innerHTML = html;
  }

  function saveGame(slot) {
    if (!state.char) return;
    Engine.Save.save(slot, state.char, state.log);
    notify(`已保存到存档${slot}`, 'success');
    renderSaveSlots();
  }

  function loadSave(slot) {
    const data = Engine.Save.load(slot);
    if (!data) { notify('存档为空', 'warning'); return; }
    state.char = data.char;
    state.log = data.log || [];
    Engine.Character.refreshStats(state.char);
    if (!state.char.npcs || state.char.npcs.length === 0) Engine.NPC.initNPCs(state.char);
    showScreen('game');
    renderLog();
    updateGameUI();
    notify('存档加载成功', 'success');
    $('saveModal')?.classList.add('hidden');
  }

  function deleteSave(slot) {
    Engine.Save.deleteSave(slot);
    notify(`存档${slot}已删除`, 'info');
    renderSaveSlots();
  }

  function closeSaveModal() {
    $('saveModal')?.classList.add('hidden');
  }

  // ============================
  // 加载存档入口 (开始界面)
  // ============================
  function showLoadModal() {
    const saves = Engine.Save.listSaves();
    if (saves.length === 0) { notify('暂无存档', 'warning'); return; }
    showSaveModal();
  }

  // ============================
  // 公开API
  // ============================
  return {
    initCreation, creationNext, creationPrev, confirmCreation,
    performAction, battleAction, tryBreakthrough,
    interactNPC, buyPill, doShop, closeShop,
    showItemMenu, useItem, equipItem, dropItem, closeItemModal,
    showSaveModal, saveGame, loadSave, deleteSave, closeSaveModal,
    showLoadModal,
    getState: () => state,
  };
})();

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', () => {
  // 绑定滑块事件
  ['strength','perception','spirit','agility','luck'].forEach(attr => {
    const slider = document.getElementById(`slider_${attr}`);
    if (slider) {
      slider.addEventListener('input', () => {
        const c = App.getState().creation;
        c[attr] = parseInt(slider.value);
        document.getElementById(`val_${attr}`).textContent = c[attr];
        const total = c.strength+c.perception+c.spirit+c.agility+c.luck;
        document.getElementById('pointTotal').textContent = total;
        const btn = document.getElementById('btnNext2');
        if (btn) btn.disabled = total > 325;
      });
    }
  });
});
