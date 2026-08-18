/**
 * 本地脚本 GM —— 离线运行的「跑团主持人」。
 *
 * 架构（对应《技术架构》§4「GM 层可插拔」）：
 * - 引擎只算数不写剧情；本文件消费引擎结果，填充叙事、组织选项、推进回合。
 * - 通过 GMProvider 接口暴露，未来可替换为真实 LLM 提供商；随机数可注入，便于测试复现。
 */

import {
  ATTRIBUTE_NAMES,
  LAYERS,
  MOVES,
  REALMS,
  SKILL_NAMES,
  STATUS_EFFECTS,
  TRIBULATION,
  TUNING,
  clamp,
  layerCultivationTarget,
  layerIndex,
} from '../shared/constants';
import type { CharacterState, CombatState, DiceLogEntry, GameRuntimeState, Realm, RealmState } from '../shared/types';
import { formatTime } from '../shared/time';
import {
  addCultivation,
  applyBreakthroughSuccess,
  applyHeartDemonResult,
  breakthroughRate,
  canBreakthrough,
  chooseEnemyAction,
  computeDerived,
  enemyAttack,
  fleeCheck,
  generateEnemy,
  gradeDefeat,
  heartDemonBattle,
  initCombat,
  killCultivationReward,
  meditateCultivation,
  meditateRecovery,
  performBreakthrough,
  playerAttack,
  randomAttributeUp,
  rollDrop,
  rollEncounter,
  spendLuckPoints,
  tickStatuses,
  tribulation,
  type BreakthroughOutcome,
} from '../engine';
import { defaultRng, pick, type Rng } from '../engine';
import { getOrigin } from '../world/origins';
import { accessibleRegions, ACTIVITY_RANGE } from '../world/regions';
import type { GMChoice, GMContext, GMIntent, GMProvider, GMResponse } from './types';

const COMBAT_CHOICES: GMChoice[] = [
  { id: 'sword', label: '剑法（稳定普攻）', intent: { type: 'combatMove', move: 'sword' } },
  { id: 'fist', label: '拳掌（命中 +5）', intent: { type: 'combatMove', move: 'fist' } },
  { id: 'spell', label: '法术（威力高，耗法力）', intent: { type: 'combatMove', move: 'spell' } },
  { id: 'flying', label: '御剑术（灵根驱动）', intent: { type: 'combatMove', move: 'flying' } },
  { id: 'guard', label: '护体（减伤翻倍 + 回气）', intent: { type: 'combatMove', move: 'guard' } },
  { id: 'agility', label: '身法（尝试脱离）', intent: { type: 'combatMove', move: 'agility' } },
];

const CALM = ['山风拂过林梢，你独行小径，并无异样。', '云卷云舒，天地静谧，你且行且思。', '溪水潺潺，偶有飞鸟掠过，四野安详。'];
const ENCOUNTER: Record<string, readonly string[]> = {
  小事件: ['路遇老农问路，你顺手相帮，心有所感。', '你在溪边拾得几枚灵草，不虚此行。', '偶遇采药人，闲谈几句，获益匪浅。'],
  机缘: ['崖壁下发现前人刻痕，略有所悟。', '灵风扑面，你福至心灵。', '古树盘根处寻得半卷残经。'],
  奇遇: ['误入灵穴，灵气浓郁，你盘膝吐纳良久。', '救下受伤灵禽，它衔来灵果报恩。', '白雾深处窥见一道剑意残影。'],
  大机缘: ['洞府石门洞开，你在蒲团上入定，灵气如潮。', '天降灵光，你沐浴其中，道行大进！', '你得到一枚上古传承玉简！'],
};
const CULTIVATE = ['你盘膝而坐，五心向天，灵气汇入丹田。', '你默运心法，气行周天，神清气爽。', '晨钟暮鼓间，你心无旁骛，修为渐长。'];
const REST = ['你寻了清静之地，调息吐纳，疲惫渐消。', '你倚树小憩，醒来精神焕发。'];
const TALK = ['你与相识之人闲谈半日，胸中块垒渐消。', '故人重逢，把酒言欢，心境豁达几分。'];
const MARKET = ['坊市熙攘，叫卖声不绝于耳。', '你穿行于琳琅满目的摊贩之间。'];
const COMBAT_INTRO: Record<string, readonly string[]> = {
  野兽: ['一声低吼自林间传来，妖物拦住了去路！', '草木簌簌，一双幽绿兽瞳在暗中亮起。'],
  人型: ['一道人影自树后转出，冷冷盯着你。', '路口，一名修士负手而立，似在等你。'],
  鬼物: ['阴风骤起，一道鬼影自地底缓缓升起。', '四周温度骤降，鬼哭之声若有若无。'],
  头目: ['妖气冲天，一尊庞然大物现出身形，威压如山！'],
};

function shiftRealm(state: RealmState, delta: number): RealmState {
  const idx = clamp(layerIndex(state) + delta, 1, REALMS.length * 3);
  return { stage: REALMS[Math.floor((idx - 1) / 3)], layer: LAYERS[(idx - 1) % 3] };
}

export class LocalGM implements GMProvider {
  readonly id = 'local';
  readonly name = '本地·山海GM';
  private rng: Rng;
  private seq = 0;

  constructor(rng: Rng = defaultRng()) {
    this.rng = rng;
  }

  open(ctx: GMContext): GMResponse {
    const { character, story } = ctx;
    const origin = getOrigin(character.origin);
    const narrations = [
      `—— 欢迎来到九州 ——`,
      `${formatTime(story.time)}，你身处「${story.region}」${story.scene ? '，' + story.scene : ''}。`,
      `你出身「${origin.name}」，身怀${character.spiritRootQuality}${character.spiritRootType}灵根，初入仙途，前路漫漫。`,
      `是逍遥散修，还是拜入仙门，亦或独闯广袤天地？一切皆由你定。`,
    ];
    return this.result(character, narrations, (c) => c, {});
  }

  turn(ctx: GMContext, intent: GMIntent): GMResponse {
    switch (intent.type) {
      case 'explore':
        return this.doExplore(ctx);
      case 'combat':
        return this.doCombat(ctx);
      case 'cultivate':
        return this.doCultivate(ctx);
      case 'breakthrough':
        return this.doBreakthrough(ctx);
      case 'market':
        return this.doMarket(ctx);
      case 'rest':
        return this.doRest(ctx);
      case 'talk':
        return this.doTalk(ctx);
      case 'status':
        return this.doStatus(ctx);
      case 'map':
        return this.doMap(ctx);
      case 'settle':
        return this.doSettle(ctx);
      case 'combatMove':
        return this.doCombatMove(ctx, intent.move);
      case 'flee':
        return this.doCombatMove(ctx, 'agility');
      case 'custom':
        return this.doCustom(ctx, intent.text);
    }
  }

  onCombatEnd(ctx: GMContext, victory: boolean): GMResponse {
    const { character } = ctx;
    const narrations = victory ? ['你收剑而立，环顾四周，尘埃落定。'] : ['你跌坐在地，勉强稳住心神，此战教训深刻。'];
    return this.result(character, narrations, (c) => c, {});
  }

  /* ==== 探索 / 修炼 / 突破 ==== */

  private doExplore(ctx: GMContext): GMResponse {
    const { character, game } = ctx;
    const enc = rollEncounter(character, game.eventCooldown, this.rng);
    const r = enc.result;
    const line = r.kind === '无事' ? pick(CALM, this.rng) : pick(ENCOUNTER[r.kind] ?? CALM, this.rng);
    const narrations = r.cultivationGain > 0 ? [line, `此番历练，修为 +${r.cultivationGain}。`] : [line];
    return this.result(character, narrations, (c) => addCultivation(c, r.cultivationGain), {
      dice: [this.log('event', r.detail, r.adjustedRoll)],
      deltas: r.cultivationGain > 0 ? [`修为 +${r.cultivationGain}`] : [],
      timeAdvance: 4,
      gamePatch: { eventCooldown: enc.nextCooldown },
    });
  }

  private doCultivate(ctx: GMContext): GMResponse {
    const { character } = ctx;
    const gain = meditateCultivation(character, 4);
    const rec = meditateRecovery(character, 4);
    const derived = computeDerived(character.attributes, character.realm, character.skills, character.equipment);
    const narrations = [pick(CULTIVATE, this.rng), `静修两个时辰，修为 +${gain}，气血 +${rec.hp}，法力 +${rec.mp}。`];
    return this.result(
      character,
      narrations,
      (c) => ({
        ...addCultivation(c, gain),
        hp: Math.min(derived.maxHp, c.hp + rec.hp),
        mp: Math.min(derived.maxMp, c.mp + rec.mp),
      }),
      { deltas: [`修为 +${gain}`, `气血 +${rec.hp}`, `法力 +${rec.mp}`], timeAdvance: 4 },
    );
  }

  private doBreakthrough(ctx: GMContext): GMResponse {
    const { character } = ctx;
    if (!canBreakthrough(character)) {
      const need = layerCultivationTarget(character.realm);
      return this.result(character, [`你尚需积攒修为（当前 ${character.cultivation}/${need}），强行突破徒劳无功。`], (c) => c, {});
    }
    const rate = Math.round(breakthroughRate(character) * 100);
    const dice = [this.log('check', `突破成功率 ${rate}%`, rate)];
    const outcome = performBreakthrough(character, {}, this.rng);
    if (outcome.kind === 'heartDemon') return this.resolveHeartDemon(character, dice);
    return this.resolveOutcome(character, outcome, ['你冲击瓶颈……'], dice, []);
  }

  private resolveHeartDemon(character: CharacterState, dice: DiceLogEntry[]): GMResponse {
    const hd = heartDemonBattle(character, this.rng);
    const narrations = hd.rounds.map((r, i) => {
      const w = r.winner === 'self' ? '你胜' : r.winner === 'other' ? '心魔胜' : '平局';
      return `第${i + 1}回合：${w}。`;
    });
    if (hd.won) {
      const after = applyHeartDemonResult(character, hd);
      narrations.push('你战胜心魔，道心更坚，乘势再破关！');
      const outcome = performBreakthrough(after, { retryBonus: 0.1 }, this.rng);
      if (outcome.kind === 'heartDemon') {
        const failed = { ...after, cultivation: Math.floor(after.cultivation * 0.8) };
        return this.result(character, [...narrations, '然而心魔再起，你功亏一篑。'], () => failed, {
          dice,
          deltas: ['心境 +15', '随机属性 +1', '修为 −20%'],
          timeAdvance: 8,
        });
      }
      return this.resolveOutcome(character, outcome, narrations, dice, ['心境 +15', '随机属性 +1']);
    }
    const after = applyHeartDemonResult(character, hd);
    narrations.push('你败给了心魔，道心受创。');
    return this.result(character, narrations, () => after, {
      dice,
      deltas: ['随机属性 −2', '修为 −20%', '心境归 30'],
      timeAdvance: 8,
    });
  }

  private resolveOutcome(
    character: CharacterState,
    outcome: BreakthroughOutcome,
    narrations: string[],
    dice: DiceLogEntry[],
    deltas: string[],
  ): GMResponse {
    if (outcome.kind === 'success') {
      const after = applyBreakthroughSuccess(character, outcome.realm, outcome.isRealmBreakthrough);
      narrations.push(`你已臻至「${outcome.realm.stage}·${outcome.realm.layer}」，实力大增。`);
      return this.result(character, narrations, () => after, {
        dice,
        deltas: [...deltas, `突破至 ${outcome.realm.stage}·${outcome.realm.layer}`],
        timeAdvance: 8,
      });
    }
    if (outcome.kind === 'tribulation') {
      return this.resolveTribulation(character, outcome.targetRealm, narrations, dice, deltas);
    }
    if (outcome.kind === 'heartDemon') {
      const after = { ...character, cultivation: Math.floor(character.cultivation * 0.8) };
      return this.result(character, [...narrations, '心魔反噬，你道心受创，修为倒退。'], () => after, {
        dice,
        deltas: [...deltas, '修为 −20%'],
        timeAdvance: 8,
      });
    }
    const cons = outcome.consequence;
    let after = character;
    if (cons.kind === '塞翁失马') {
      after = { ...character, attributes: randomAttributeUp(character.attributes, 1) };
    } else {
      after = { ...character, cultivation: Math.floor(character.cultivation * (1 - cons.cultivationLoss)) };
    }
    narrations.push(cons.note);
    return this.result(character, narrations, () => after, {
      dice,
      deltas: [...deltas, cons.kind === '塞翁失马' ? '随机属性 +1' : `修为 −${Math.round(cons.cultivationLoss * 100)}%`],
      timeAdvance: 8,
    });
  }

  private resolveTribulation(
    character: CharacterState,
    targetRealm: Realm,
    narrations: string[],
    dice: DiceLogEntry[],
    deltas: string[],
  ): GMResponse {
    const trib = tribulation(character, targetRealm, this.rng);
    narrations.push(...trib.bolts.map((b, i) => `第${i + 1}道天雷：掷 ${b.roll}（需 ≤${b.rate}%），${b.success ? '你扛住了' : '你受创'}。`));
    if (trib.passed) {
      const after = applyBreakthroughSuccess(character, { stage: targetRealm, layer: LAYERS[0] }, true);
      narrations.push(`雷劫消散，你于焦土中起身，已入「${targetRealm}」之境！`);
      return this.result(character, narrations, () => after, {
        dice,
        deltas: [...deltas, `渡劫成功，晋入 ${targetRealm}`],
        timeAdvance: 12,
      });
    }
    const derived = computeDerived(character.attributes, character.realm, character.skills, character.equipment);
    const failCount = trib.bolts.filter((b) => !b.success).length;
    const hpLoss = Math.floor(derived.maxHp * TRIBULATION.failureHpLoss * failCount);
    const after = { ...character, hp: Math.max(1, character.hp - hpLoss), cultivation: Math.floor(character.cultivation * 0.5) };
    narrations.push('你未能扛过天劫，身受重伤，修为倒退。');
    return this.result(character, narrations, () => after, {
      dice,
      deltas: [...deltas, `气血 −${hpLoss}`, '修为 −50%'],
      timeAdvance: 12,
    });
  }

  /* ==== 战斗 ==== */

  private doCombat(ctx: GMContext): GMResponse {
    const { character } = ctx;
    const type = this.rng() < 0.1 ? '头目' : pick(['野兽', '人型', '鬼物'] as const, this.rng);
    const delta = type === '头目' ? 0 : pick([-1, 0, 0, 1] as const, this.rng);
    const enemy = generateEnemy(shiftRealm(character.realm, delta), type, this.rng);
    const combat = initCombat(character, enemy, this.rng);
    const intro = pick(COMBAT_INTRO[type] ?? COMBAT_INTRO['野兽'], this.rng);
    return this.result(
      character,
      [intro, `来敌「${enemy.name}」（${enemy.realm.stage}·${enemy.realm.layer}），气血 ${enemy.maxHp}/${enemy.maxHp}。`],
      (c) => c,
      { phase: 'combat', combat, gamePatch: { combat }, choices: COMBAT_CHOICES, timeAdvance: 0 },
    );
  }

  private doCombatMove(ctx: GMContext, move: 'sword' | 'fist' | 'spell' | 'flying' | 'guard' | 'agility'): GMResponse {
    const { character, game } = ctx;
    const combat = game.combat;
    if (!combat) return this.result(character, ['你并未身处战斗。'], (c) => c, {});

    const derived = computeDerived(character.attributes, character.realm, character.skills, character.equipment);
    const narr: string[] = [];
    const dice: DiceLogEntry[] = [];
    const player: CharacterState = { ...character };
    const enemy = { ...combat.enemy };
    let playerStatuses = [...combat.playerStatuses];
    let guardBoost = false;
    let fled = false;

    const playerStunned = playerStatuses.some((s) => s.id === 'stun');
    const enemyStunned = enemy.statuses.some((s) => s.id === 'stun');

    if (playerStunned) {
      narr.push('你头脑眩晕，无法行动！');
    } else if (move === 'guard') {
      guardBoost = true;
      const mpGain = Math.floor(derived.attack * 0.2);
      player.mp = Math.min(derived.maxMp, player.mp + mpGain);
      narr.push(`你运转护体罡气，本回合减伤翻倍，回气 +${mpGain}。`);
    } else if (move === 'agility') {
      const fc = fleeCheck(player.skills.agility, enemy, this.rng);
      dice.push(this.log('check', `身法脱离 成功率 ${clamp(player.skills.agility, 5, 95)}%`, fc.roll));
      if (fc.success) {
        fled = true;
        narr.push('你身形一晃，脱出战圈！');
      } else {
        player.hp = Math.max(1, player.hp - fc.pursuitDamage);
        narr.push(`你想抽身却被缠住，受追击伤害 ${fc.pursuitDamage}！`);
      }
    } else {
      const spec = MOVES[move];
      const pa = playerAttack(player, derived, move, enemy, this.rng);
      dice.push(this.log('damage', pa.damage.detail, pa.damage.waveRoll));
      const mpCost = Math.round(derived.attack * spec.mpCost);
      player.mp = Math.max(0, player.mp - mpCost);
      enemy.hp = Math.max(0, enemy.hp - pa.damage.final);
      const statusText = pa.status ? `，并令敌人「${pa.status.name}」` : '';
      if (pa.status) enemy.statuses.push(pa.status);
      narr.push(`你施展「${spec.name}」，造成 ${pa.damage.final} 点伤害${statusText}${mpCost > 0 ? `（耗法力 ${mpCost}）` : ''}。`);
    }

    if (!fled && enemy.hp > 0) {
      if (enemyStunned) {
        narr.push('敌人被眩晕，动弹不得！');
      } else {
        const action = chooseEnemyAction(enemy, this.rng);
        if (action.special === 'charge') {
          enemy.flags.charged = true;
          narr.push('敌人蓄势待发，下一击更猛！');
        } else if (action.special === 'guard') {
          narr.push('敌人凝神护体。');
        } else if (action.special === 'enrage') {
          narr.push('敌人陷入狂暴，攻势陡增！');
        } else if (action.coefficient > 0 || action.special === 'manaDrain' || action.special === 'ignoreGuard' || action.special === 'domain') {
          const ea = enemyAttack(enemy, action, player, derived, {
            playerBroken: playerStatuses.some((s) => s.id === 'breakDefense'),
            playerGuardBoost: guardBoost,
            rng: this.rng,
          });
          dice.push(this.log('damage', ea.damage.detail, ea.damage.waveRoll));
          if (ea.manaDamage > 0) player.mp = Math.max(0, player.mp - ea.manaDamage);
          player.hp = Math.max(0, player.hp - ea.damage.final);
          let extra = ea.manaDamage > 0 ? `、吸走 ${ea.manaDamage} 点法力` : '';
          if (ea.status) {
            playerStatuses.push(ea.status);
            extra += `，并令你「${ea.status.name}」`;
          }
          narr.push(`敌人使出「${action.name}」，你受 ${ea.damage.final} 点伤害${extra}。`);
        } else if (action.special === 'control') {
          playerStatuses.push({ id: 'stun', name: STATUS_EFFECTS.stun.name, turns: 1 });
          narr.push('敌人施展缠身之术，你一阵眩晕！');
        } else {
          const heal = Math.floor(enemy.maxHp * 0.2);
          enemy.hp = Math.min(enemy.maxHp, enemy.hp + heal);
          narr.push(`敌人吞服丹药，恢复 ${heal} 点气血。`);
        }
      }
    }

    if (!fled && enemy.hp > 0) {
      const pt = tickStatuses(playerStatuses, enemy.attack);
      if (pt.dotDamage > 0) {
        player.hp = Math.max(0, player.hp - pt.dotDamage);
        narr.push(`你受持续伤害 ${pt.dotDamage}。`);
      }
      playerStatuses = pt.remaining;
      const et = tickStatuses(enemy.statuses, derived.attack);
      if (et.dotDamage > 0) {
        enemy.hp = Math.max(0, enemy.hp - et.dotDamage);
        narr.push(`敌人受持续伤害 ${et.dotDamage}。`);
      }
      enemy.statuses = et.remaining;
    }

    if (enemy.hp <= 0) return this.resolveVictory(player, enemy, dice, narr);
    if (player.hp <= 0) return this.resolveDefeat(player, enemy, dice, narr);
    if (fled) {
      return this.result(character, narr, () => player, {
        dice,
        phase: 'story',
        combat: undefined,
        gamePatch: { combat: undefined },
        timeAdvance: 4,
      });
    }

    const nextCombat: CombatState = { ...combat, enemy, round: combat.round + 1, playerStatuses, playerGuardBoost: guardBoost };
    return this.result(character, narr, () => player, {
      dice,
      phase: 'combat',
      combat: nextCombat,
      gamePatch: { combat: nextCombat },
      choices: COMBAT_CHOICES,
      timeAdvance: 0,
    });
  }

  private resolveVictory(player: CharacterState, enemy: CombatState['enemy'], dice: DiceLogEntry[], narr: string[]): GMResponse {
    const drop = rollDrop(player, enemy, this.rng);
    const cult = killCultivationReward(player, this.rng);
    dice.push(this.log('drop', drop.detail, drop.lingshi));
    narr.push('敌人轰然倒地，战斗结束。');
    if (drop.lingshi > 0) narr.push(`你搜刮战场，得 ${drop.lingshi} 枚灵石。`);
    if (cult > 0) narr.push(`一番厮杀你颇有感悟，修为 +${cult}。`);
    const after = addCultivation({ ...player, lingshi: player.lingshi + drop.lingshi }, cult);
    const deltas: string[] = [];
    if (drop.lingshi > 0) deltas.push(`灵石 +${drop.lingshi}`);
    if (cult > 0) deltas.push(`修为 +${cult}`);
    return this.result(player, narr, () => after, {
      dice,
      deltas,
      phase: 'story',
      combat: undefined,
      gamePatch: { combat: undefined },
      timeAdvance: 4,
    });
  }

  private resolveDefeat(player: CharacterState, enemy: CombatState['enemy'], dice: DiceLogEntry[], narr: string[]): GMResponse {
    const hostile = enemy.type === '人型' || enemy.type === '头目';
    const grade = gradeDefeat({ hostile, fatal: false }, this.rng);
    const derived = computeDerived(player.attributes, player.realm, player.skills, player.equipment);
    narr.push('你力竭倒下……');
    let after = player;
    const deltas: string[] = [];
    if (grade.kind === '重伤苏醒') {
      after = {
        ...player,
        hp: Math.max(1, Math.floor(derived.maxHp * 0.1)),
        mind: Math.max(0, player.mind - 10),
        lingshi: Math.floor(player.lingshi * 0.7),
      };
      narr.push(grade.lossText);
      deltas.push('气血濒危', '心境 −10', '灵石 −30%');
    } else if (grade.kind === '掠夺放逐') {
      after = { ...player, hp: 1, lingshi: 0 };
      narr.push(grade.lossText);
      deltas.push('灵石被洗劫一空');
    } else {
      const spend = spendLuckPoints(player.luckPoints, TUNING.reviveLuckPointCost);
      if (spend.ok) {
        after = { ...player, hp: 1, luckPoints: spend.left };
        narr.push('生死一线之际，你燃烧气运逆天改命，逃得一命！');
        deltas.push('气运点 −2', '气血仅存一息');
      } else {
        after = { ...player, hp: 1, cultivation: Math.floor(player.cultivation * 0.5) };
        narr.push('你被路过之人所救，虽保性命，却元气大伤。');
        deltas.push('修为 −50%', '气血仅存一息');
      }
    }
    return this.result(player, narr, () => after, {
      dice,
      deltas,
      phase: 'story',
      combat: undefined,
      gamePatch: { combat: undefined },
      timeAdvance: 6,
    });
  }

  /* ==== 生活类 ==== */

  private doRest(ctx: GMContext): GMResponse {
    const { character } = ctx;
    const rec = meditateRecovery(character, 4);
    const derived = computeDerived(character.attributes, character.realm, character.skills, character.equipment);
    return this.result(
      character,
      [pick(REST, this.rng), `气血 +${rec.hp}，法力 +${rec.mp}，心境 +2。`],
      (c) => ({
        ...c,
        hp: Math.min(derived.maxHp, c.hp + rec.hp),
        mp: Math.min(derived.maxMp, c.mp + rec.mp),
        mind: Math.min(100, c.mind + 2),
      }),
      { deltas: [`气血 +${rec.hp}`, `法力 +${rec.mp}`, '心境 +2'], timeAdvance: 4 },
    );
  }

  private doSettle(ctx: GMContext): GMResponse {
    const { character } = ctx;
    const gain = meditateCultivation(character, 24);
    const derived = computeDerived(character.attributes, character.realm, character.skills, character.equipment);
    return this.result(
      character,
      ['你觅得一处静室闭关六日，不问外事。', `出关时修为 +${gain}，气血法力尽复。`],
      (c) => ({ ...addCultivation(c, gain), hp: derived.maxHp, mp: derived.maxMp }),
      { deltas: [`修为 +${gain}`, '气血法力回满'], timeAdvance: 24 },
    );
  }

  private doTalk(ctx: GMContext): GMResponse {
    const { character } = ctx;
    return this.result(character, [pick(TALK, this.rng), '心境 +3。'], (c) => ({ ...c, mind: Math.min(100, c.mind + 3) }), {
      deltas: ['心境 +3'],
      timeAdvance: 4,
    });
  }

  private doMarket(ctx: GMContext): GMResponse {
    const { character } = ctx;
    const cost = 20;
    const derived = computeDerived(character.attributes, character.realm, character.skills, character.equipment);
    const line = pick(MARKET, this.rng);
    if (character.lingshi < cost) {
      return this.result(character, [line, '你看中一物却囊中羞涩，只得作罢。'], (c) => c, { timeAdvance: 4 });
    }
    return this.result(character, [line, `你花 ${cost} 枚灵石购得「回春丹」，服下后气血尽复。`], (c) => ({ ...c, lingshi: c.lingshi - cost, hp: derived.maxHp }), {
      deltas: [`灵石 −${cost}`, '气血回满'],
      timeAdvance: 4,
    });
  }

  private doStatus(ctx: GMContext): GMResponse {
    const { character } = ctx;
    const derived = computeDerived(character.attributes, character.realm, character.skills, character.equipment);
    const attrs = (Object.keys(character.attributes) as (keyof typeof character.attributes)[])
      .map((k) => `${ATTRIBUTE_NAMES[k] ?? k} ${character.attributes[k]}`)
      .join('｜');
    const skills = (Object.keys(character.skills) as (keyof typeof character.skills)[])
      .map((k) => `${SKILL_NAMES[k] ?? k} ${character.skills[k]}`)
      .join('｜');
    const narrations = [
      `【状态】${character.name} · ${character.realm.stage}·${character.realm.layer}`,
      `气血 ${character.hp}/${derived.maxHp}｜法力 ${character.mp}/${derived.maxMp}｜心境 ${character.mind}｜灵石 ${character.lingshi}｜气运点 ${character.luckPoints}`,
      `修为 ${character.cultivation}/${layerCultivationTarget(character.realm)}`,
      `属性：${attrs}`,
      `技能：${skills}`,
    ];
    return this.result(character, narrations, (c) => c, {});
  }

  private doMap(ctx: GMContext): GMResponse {
    const { character, story } = ctx;
    const regions = accessibleRegions(character.realm.stage);
    const range = ACTIVITY_RANGE[character.realm.stage] ?? '不限';
    const narrations = [
      `你所在之地：${story.region ?? '未知'}`,
      `以你「${character.realm.stage}」修为，可活动范围：${range}`,
      `可前往的地界：${regions.length ? regions.map((r) => r.name).join('、') : '暂无'}`,
    ];
    return this.result(character, narrations, (c) => c, {});
  }

  private doCustom(ctx: GMContext, text: string): GMResponse {
    const { character } = ctx;
    if (/修炼|打坐|冥想|闭关/.test(text)) return this.doCultivate(ctx);
    if (/突破|冲关|瓶颈/.test(text)) return this.doBreakthrough(ctx);
    if (/探索|历练|游历|走走|出去/.test(text)) return this.doExplore(ctx);
    if (/战斗|寻战|打一架|找架/.test(text)) return this.doCombat(ctx);
    if (/坊市|买|交易|商人|丹药/.test(text)) return this.doMarket(ctx);
    if (/休息|休整|调息|睡觉/.test(text)) return this.doRest(ctx);
    if (/状态|属性|面板/.test(text)) return this.doStatus(ctx);
    if (/地图|位置|在哪|地界/.test(text)) return this.doMap(ctx);
    return this.result(character, [`「${text}」——你尝试一番，却无甚特别之事发生。`], (c) => c, { timeAdvance: 2 });
  }

  /* ==== 工具 ==== */

  private log(kind: DiceLogEntry['kind'], detail: string, roll: number): DiceLogEntry {
    return { seq: ++this.seq, kind, detail, roll, at: Date.now() };
  }

  private result(
    character: CharacterState,
    narrations: string[],
    apply: (c: CharacterState) => CharacterState,
    opts: {
      dice?: DiceLogEntry[];
      deltas?: string[];
      timeAdvance?: number;
      phase?: GameRuntimeState['phase'];
      combat?: CombatState;
      gamePatch?: Partial<GameRuntimeState>;
      choices?: GMChoice[];
    } = {},
  ): GMResponse {
    return {
      narrations,
      choices: opts.choices ?? this.mainChoices(character),
      dice: opts.dice ?? [],
      deltas: opts.deltas ?? [],
      apply,
      timeAdvance: opts.timeAdvance,
      phase: opts.phase,
      combat: opts.combat,
      gamePatch: opts.gamePatch,
    };
  }

  private mainChoices(character: CharacterState): GMChoice[] {
    const ready = canBreakthrough(character);
    return [
      { id: 'explore', label: '探索历练', intent: { type: 'explore' } },
      { id: 'cultivate', label: '打坐修炼', intent: { type: 'cultivate' } },
      { id: 'breakthrough', label: ready ? '尝试突破' : '尝试突破（修为未满）', intent: { type: 'breakthrough' } },
      { id: 'combat', label: '主动寻战', intent: { type: 'combat' } },
      { id: 'rest', label: '休整恢复', intent: { type: 'rest' } },
      { id: 'market', label: '前往坊市', intent: { type: 'market' } },
    ];
  }
}

